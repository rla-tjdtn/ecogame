--!strict
-- 목표 "모아서 꽂기"(Config.Objective): 상자·서랍에서 찾은 물건(퓨즈·배터리·필름 릴…)을 들고 다니다가 장치에 꽂는다.
--   · 장치 자리: 라운드마다 무작위(벽에 붙은 빈 바닥 칸, 막다른 방·좁은 통로·문 옆·시작 방·출구 앞·서브 괴물 자리 제외, 시작점에서 먼 쪽)
--   · 들고 있는 수: Player 속성 Carry. 잡히거나(목숨 잃음·아웃) 나가면 그 자리에 떨어뜨리고, 누구나 E 로 줍는다
--   · 꽂기: 장치 앞에서 E 를 꾹(Config.Objective.HoldSeconds). 누르기 시작할 때와 꽂힐 때 소리(괴물이 듣는다)
--   · 다 꽂으면 ReplicatedStorage HasKey = true → 출구가 열린다(Round 의 출구 판정은 그대로)
-- 음파 선: 장치 몸통은 정적, 꽂힌 물건·떨어진 물건은 미리 만들어 둔 움직이는 모델(SonarDynamic)을 옮겨 보여 준다
-- (음파 렌더러는 스테이지를 받을 때 파트를 모으므로, 나중에 새로 만든 파트는 보이지 않는다).

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Kit = require(script.Parent.MapKit)
local SoundBus = require(script.Parent.SoundBus)
local Landmarks = require(script.Parent.Landmarks)

local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local RoundEvent = Remotes:WaitForChild("RoundEvent") :: RemoteEvent

local Objective = {}

local T = 8
local UP = 12 -- 2층 바닥 높이(StageBuilder.Up)
local PARK = Vector3.new(0, -400, 0) -- 안 쓰는 움직이는 모델을 치워 두는 곳(음파 범위 밖)
local NC = { blocks = false, collide = false }

type Def = { Item: string, ItemO: string, Socket: string, SocketE: string, Done: string, Shape: string? }
type Piece = { model: Model, prompt: ProximityPrompt?, used: boolean }

local def: Def? = nil
local socketCF: CFrame? = nil
local socketPrompt: ProximityPrompt? = nil
local slots: { Piece } = {}
local drops: { Piece } = {}
local slotCFs: { CFrame } = {}
local doneFired = false
local stageId: number? = nil
Objective.socketFront = nil :: Vector3?
Objective.socketTile = nil :: { number }?

function Objective.active(): boolean
	return def ~= nil
end

function Objective.def(): Def?
	return def
end

local function need(): number
	return (ReplicatedStorage:GetAttribute("KeysNeeded") :: number?) or 0
end

local function carry(p: Player): number
	return (p:GetAttribute("Carry") :: number?) or 0
end

-- ── 물건 모양(꽂힌 것·떨어진 것 같은 모양): box = 작은 상자, disc = 납작한 원판 ──
local function itemParts(m: Model, cf: CFrame, shape: string?, scale: number)
	if shape == "disc" then
		local p = Kit.cylinder(m, (cf * CFrame.new(0, -0.08 * scale, 0)).Position, (cf * CFrame.new(0, 0.08 * scale, 0)).Position, 0.7 * scale, NC)
		p.CanQuery = true
		Kit.cylinder(m, (cf * CFrame.new(0, 0.08 * scale, 0)).Position, (cf * CFrame.new(0, 0.2 * scale, 0)).Position, 0.18 * scale, NC)
	else
		local p = Kit.box(m, cf, Vector3.new(0.9, 0.5, 0.6) * scale, NC)
		p.CanQuery = true
		Kit.box(m, cf * CFrame.new(0, 0.32 * scale, 0), Vector3.new(0.5, 0.14, 0.3) * scale, NC)
	end
end

local function newPiece(parent: Instance, name: string, shape: string?, scale: number): Model
	local m = Instance.new("Model")
	m.Name = name
	m:SetAttribute(Config.Tags.Dynamic, true)
	m.Parent = parent
	itemParts(m, CFrame.new(), shape, scale)
	m:PivotTo(CFrame.new(PARK))
	return m
end

-- ── 장치 자리 고르기 ──
-- rows/rows2: 1층·2층 격자(문자열, 0부터 좌표), avoid: 제외할 칸 사각형(0부터, 끝 포함) 목록
local DIRS = { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }
local function pickTile(layout: any, info: any, avoid: { { number } }): (number?, number?, number?, number?, number?)
	local floors = { layout.Rows :: { string } }
	if layout.Rows2 then
		table.insert(floors, layout.Rows2 :: { string })
	end
	local H = #layout.Rows
	local W = #layout.Rows[1]
	local function at(f: number, i: number, j: number): string
		local rs = floors[f]
		if not rs or j < 0 or j >= H or i < 0 or i >= W then
			return "#"
		end
		return string.sub(rs[j + 1], i + 1, i + 1)
	end
	-- 방 나누기: 벽·문·아치·계단 구멍으로 끊긴 칸 덩어리. 덩어리마다 드나드는 곳(문·아치·계단) 수
	local region: { [number]: number } = {}
	local exits: { [number]: number } = {}
	local sizes: { [number]: number } = {}
	local nreg = 0
	local function key(f: number, i: number, j: number): number
		return (f - 1) * 100000 + j * 1000 + i
	end
	local PASS = { D = true, A = true, ["1"] = true, ["2"] = true, o = true }
	for f = 1, #floors do
		for j = 0, H - 1 do
			for i = 0, W - 1 do
				local ch = at(f, i, j)
				if ch ~= "#" and not PASS[ch] and ch ~= "_" and not region[key(f, i, j)] then
					nreg += 1
					local seen: { [number]: boolean } = {}
					local q = { { i, j } }
					region[key(f, i, j)] = nreg
					local n = 0
					local size = 1
					while #q > 0 do
						local c = table.remove(q) :: { number }
						for _, d in DIRS do
							local x, y = c[1] + d[1], c[2] + d[2]
							local c2 = at(f, x, y)
							local k = key(f, x, y)
							if PASS[c2] then
								if not seen[k] then
									seen[k] = true
									n += 1
								end
							elseif c2 ~= "#" and c2 ~= "_" and not region[k] then
								region[k] = nreg
								size += 1
								table.insert(q, { x, y })
							end
						end
					end
					exits[nreg] = n
					sizes[nreg] = size
				end
			end
		end
	end
	local start = info.spawns[1].Position
	local exitPos = info.exitCFrame.Position
	local cands = {}
	for f = 1, #floors do
		for j = 0, H - 1 do
			for i = 0, W - 1 do
				if at(f, i, j) ~= "." then
					continue
				end
				-- 등을 댈 벽: 그 반대쪽(앞)과 양옆이 열려 있어야(좁은 통로를 막지 않게)
				local back = nil
				for _, d in DIRS do
					local bx, by = i + d[1], j + d[2]
					if at(f, bx, by) == "#" and at(f, i - d[1], j - d[2]) == "." and at(f, i + d[2], j + d[1]) ~= "#" and at(f, i - d[2], j - d[1]) ~= "#" and at(f, i - 2 * d[1], j - 2 * d[2]) ~= "#" then
						back = d
						break
					end
				end
				if not back then
					continue
				end
				local nearDoor = false
				for dj = -1, 1 do
					for di = -1, 1 do
						local c = at(f, i + di, j + dj)
						if PASS[c] or c == "S" or c == "E" then
							nearDoor = true
						end
					end
				end
				-- 막다른 방(드나드는 곳 1개 이하)은 뺀다. 문 없이 이어진 큰 공간(5장 갱도망처럼 맵 대부분)은 방이 아니라 길이다
				local rg = region[key(f, i, j)]
				if nearDoor or ((exits[rg] or 0) < 2 and (sizes[rg] or 0) < 120) then
					continue
				end
				local inAvoid = false
				for _, r in avoid do
					if i >= r[1] and i <= r[3] and j >= r[2] and j <= r[4] then
						inAvoid = true
						break
					end
				end
				if inAvoid then
					continue
				end
				local pos = Vector3.new(i * T + T / 2, if f == 2 then UP else 0, j * T + T / 2)
				if (pos - exitPos).Magnitude < (Config.Objective.ExitClear or 48) then
					continue
				end
				table.insert(cands, { i = i, j = j, f = f, bx = back[1], by = back[2], d = (pos - start).Magnitude, pos = pos })
			end
		end
	end
	if #cands == 0 then
		return nil
	end
	table.sort(cands, function(a, b)
		return a.d > b.d
	end)
	local far = math.max(1, math.floor(#cands * (Config.Objective.FarFraction or 0.6)))
	-- 무작위로 고르되 시작점에서 실제로 걸어갈 수 있는 곳(타일 경로가 있는 곳)
	for _ = 1, 12 do
		local c = cands[math.random(1, far)]
		local ok = true
		if info.route then
			local r = info.route(start, c.pos + Vector3.new(0, 0.5, 0))
			ok = r ~= nil and #r > 0
		end
		if ok then
			return c.i, c.j, c.f, c.bx, c.by
		end
	end
	local c = cands[1]
	return c.i, c.j, c.f, c.bx, c.by
end

-- ── 장치 모델: 벽에 붙은 함 + 구멍(꽂을 자리)마다 테두리 + 위로 올라가는 전선관 ──
local function makePrompt(body: BasePart, d: Def): ProximityPrompt
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = d.Item .. " 꽂기"
	prompt.ObjectText = d.Socket
	prompt.KeyboardKeyCode = Enum.KeyCode.E
	prompt.HoldDuration = Config.Objective.HoldSeconds
	prompt.MaxActivationDistance = Config.Objective.PromptDistance
	prompt.RequiresLineOfSight = false
	prompt.Style = Enum.ProximityPromptStyle.Custom
	prompt:SetAttribute("Socket", true)
	prompt.Parent = body
	return prompt
end

local function buildSocket(parent: Instance, cf: CFrame, n: number, d: Def)
	-- 챕터마다 다른 장치 모양(Landmarks). 없는 장이면 아래 기본 함
	local lm, lbody, lslots = Landmarks.device(stageId, parent, cf, n)
	if lm and lbody and lslots then
		lm:SetAttribute("Label", d.Socket)
		table.clear(slotCFs)
		for _, c in lslots do
			table.insert(slotCFs, c)
		end
		return lm, makePrompt(lbody, d)
	end
	local m = Instance.new("Model")
	m.Name = "Socket"
	m:SetAttribute("Label", d.Socket)
	m.Parent = parent
	local w, h, dep = math.max(3.2, n * 1.25 + 1), 3.6, 1.3
	local function box(local_: CFrame, size: Vector3, opts: any?): Part
		return Kit.box(m, cf * local_, size, opts)
	end
	-- 받침 다리 + 몸통 + 앞판(구멍 줄) + 지붕 판 + 전선관
	box(CFrame.new(0, 0.6, dep / 2 - 0.4), Vector3.new(w - 0.6, 1.2, 0.8))
	local body = box(CFrame.new(0, 1.2 + h / 2, 0), Vector3.new(w, h, dep))
	box(CFrame.new(0, 1.2 + h + 0.1, -0.1), Vector3.new(w + 0.3, 0.2, dep + 0.4), NC)
	Kit.cylinder(m, (cf * CFrame.new(w / 2 - 0.5, 1.2 + h + 0.2, dep / 2 - 0.3)).Position, (cf * CFrame.new(w / 2 - 0.5, 10.6, dep / 2 - 0.3)).Position, 0.22, NC)
	-- 손잡이(옆): 장치마다 같은 모양이지만 음파로 "기계"로 읽히게
	box(CFrame.new(-w / 2 - 0.2, 1.2 + h * 0.55, -0.1), Vector3.new(0.25, 1.4, 0.25), NC)
	table.clear(slotCFs)
	for k = 1, n do
		local x = (k - (n + 1) / 2) * 1.25
		local y = 1.2 + h * 0.55
		local face = cf * CFrame.new(x, y, -dep / 2 - 0.06)
		-- 꽂을 자리 테두리(네 변)
		Kit.box(m, face * CFrame.new(0, 0.5, 0), Vector3.new(1.05, 0.1, 0.12), NC)
		Kit.box(m, face * CFrame.new(0, -0.5, 0), Vector3.new(1.05, 0.1, 0.12), NC)
		Kit.box(m, face * CFrame.new(0.5, 0, 0), Vector3.new(0.1, 1.05, 0.12), NC)
		Kit.box(m, face * CFrame.new(-0.5, 0, 0), Vector3.new(0.1, 1.05, 0.12), NC)
		-- 꽂힌 물건이 설 자리(앞으로 살짝 튀어나오게, 원판은 세워서)
		local sc = cf * CFrame.new(x, y, -dep / 2 - 0.3)
		if d.Shape == "disc" then
			sc = sc * CFrame.Angles(math.rad(90), 0, 0)
		end
		table.insert(slotCFs, sc)
	end
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = d.Item .. " 꽂기"
	prompt.ObjectText = d.Socket
	prompt.KeyboardKeyCode = Enum.KeyCode.E
	prompt.HoldDuration = Config.Objective.HoldSeconds
	prompt.MaxActivationDistance = Config.Objective.PromptDistance
	prompt.RequiresLineOfSight = false
	prompt.Style = Enum.ProximityPromptStyle.Custom
	prompt:SetAttribute("Socket", true)
	prompt.Parent = body
	return m, prompt
end

-- ── 꽂기 ──
local function insert(p: Player)
	local d = def
	if not d or not socketCF or p:GetAttribute("Status") ~= "Alive" or p:GetAttribute("Hidden") then
		return
	end
	if carry(p) <= 0 then
		RoundEvent:FireClient(p, "ObjNeed", { item = d.Item, itemO = d.ItemO })
		return
	end
	local placed = (ReplicatedStorage:GetAttribute("Keys") :: number?) or 0
	local total = need()
	if placed >= total then
		return
	end
	p:SetAttribute("Carry", carry(p) - 1)
	placed += 1
	ReplicatedStorage:SetAttribute("Keys", placed)
	local piece = slots[placed]
	if piece and slotCFs[placed] then
		piece.model:PivotTo(slotCFs[placed])
		piece.used = true
	end
	SoundBus.emit(socketCF.Position + Vector3.new(0, 3, 0), Config.Objective.Noise, p, "Insert")
	if placed >= total and not doneFired then
		doneFired = true
		ReplicatedStorage:SetAttribute("HasKey", true)
		ReplicatedStorage:SetAttribute("KeyHintReady", false)
		ReplicatedStorage:SetAttribute("KeyHintPos", nil)
		RoundEvent:FireAllClients("ObjectiveDone", { by = p.DisplayName, userId = p.UserId, text = d.Done })
	else
		RoundEvent:FireAllClients("ItemInserted", { by = p.DisplayName, userId = p.UserId, placed = placed, need = total, item = d.Item, socket = d.Socket })
	end
end
Objective.insert = insert

-- ── 떨어뜨리기·줍기 ──
local function freeDrop(): Piece?
	for _, pc in drops do
		if not pc.used then
			return pc
		end
	end
	return nil
end

local function dropAt(pos: Vector3, count: number, who: Player?)
	local d = def
	if not d or count <= 0 then
		return
	end
	-- 바닥 찾기(캐릭터·괴물은 빼고)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	local ex = {}
	for _, pl in Players:GetPlayers() do
		if pl.Character then
			table.insert(ex, pl.Character)
		end
	end
	params.FilterDescendantsInstances = ex
	local hit = workspace:Raycast(pos + Vector3.new(0, 1, 0), Vector3.new(0, -14, 0), params)
	local floorY = if hit then hit.Position.Y else pos.Y - 3
	for k = 1, count do
		local pc = freeDrop()
		if not pc then
			break
		end
		pc.used = true
		local off = Vector3.new(math.cos(k * 2.1), 0, math.sin(k * 2.1)) * (if count > 1 then 1.2 else 0)
		pc.model:PivotTo(CFrame.new(Vector3.new(pos.X, floorY + 0.35, pos.Z) + off) * CFrame.Angles(0, math.random() * 6.28, 0))
		if pc.prompt then
			pc.prompt.Enabled = true
		end
	end
	RoundEvent:FireAllClients("ItemDropped", { by = if who then who.DisplayName else "", userId = if who then who.UserId else 0, count = count, item = d.Item })
end

local function pickUp(p: Player, pc: Piece)
	local d = def
	if not d or not pc.used or p:GetAttribute("Status") ~= "Alive" or p:GetAttribute("Hidden") then
		return
	end
	pc.used = false
	if pc.prompt then
		pc.prompt.Enabled = false
	end
	pc.model:PivotTo(CFrame.new(PARK))
	p:SetAttribute("Carry", carry(p) + 1)
	RoundEvent:FireAllClients("ItemPicked", { by = p.DisplayName, userId = p.UserId, item = d.Item, carry = carry(p) })
end

-- 하드 모드인가(방장이 방에서 고른다: ReplicatedStorage 속성 Difficulty = "Normal" | "Hard")
if ReplicatedStorage:GetAttribute("Difficulty") == nil then
	ReplicatedStorage:SetAttribute("Difficulty", Config.Objective.DefaultDifficulty or "Normal")
end
function Objective.hard(): boolean
	return ReplicatedStorage:GetAttribute("Difficulty") == "Hard"
end

-- (시험용) 떨어진 물건 모델을 줍는다
function Objective.pickUpModel(p: Player, m: Model)
	for _, pc in drops do
		if pc.model == m then
			pickUp(p, pc)
		end
	end
end

-- 잡혀서 상태가 바뀌는 순간(아직 캐릭터가 남아 있다):
--   하드 모드 — 목숨을 잃으면 그 자리에 떨어뜨린다
--   일반 모드 — 들고 있는 채로 다시 시작한다. 단 목숨을 다 잃어 아웃되면(관전) 팀이 끝낼 수 있게 그 자리에 떨어뜨린다
local lastPos: { [Player]: Vector3 } = {}
local function watch(p: Player)
	p:GetAttributeChangedSignal("Status"):Connect(function()
		local st = p:GetAttribute("Status")
		if st == "Dead" or (st == "Respawning" and Objective.hard()) then
			local n = carry(p)
			if n > 0 and def then
				local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
				local pos = if root then root.Position else lastPos[p]
				p:SetAttribute("Carry", 0)
				if pos then
					dropAt(pos, n, p)
				end
			end
		end
	end)
end
for _, p in Players:GetPlayers() do
	watch(p)
end
Players.PlayerAdded:Connect(watch)
Players.PlayerRemoving:Connect(function(p)
	local n = carry(p)
	if n > 0 and def then
		local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
		local pos = if root then root.Position else lastPos[p]
		if pos then
			dropAt(pos, n, p)
		end
	end
	lastPos[p] = nil
end)
task.spawn(function()
	while true do
		task.wait(1)
		if def then
			for _, p in Players:GetPlayers() do
				local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
				if root and p:GetAttribute("Status") == "Alive" then
					lastPos[p] = root.Position
				end
			end
		end
	end
end)

-- ── 스테이지 짓기(폴더가 workspace 에 들어가기 전): 장치 + 꽂힐 물건 + 떨어질 물건 ──
-- id = Config.Stages 의 Id(로비·목표 없는 장이면 nil), avoid = 제외할 칸 사각형(0부터)
function Objective.build(folder: Instance, layout: any, info: any, id: number?, avoid: { { number } }?)
	def = nil
	socketCF = nil
	socketPrompt = nil
	doneFired = false
	stageId = id
	table.clear(slots)
	table.clear(drops)
	table.clear(slotCFs)
	Objective.socketFront = nil
	Objective.socketTile = nil
	local d = if Config.Objective.On and id then Config.Objective.Chapters[id] else nil
	if not d or not layout or not info then
		return
	end
	local i, j, f, bx, by = pickTile(layout, info, avoid or {})
	if not i then
		warn("[Objective] no socket tile for stage " .. tostring(id))
		return
	end
	local n = Config.Key.Count or 3
	local back = Vector3.new(bx :: number, 0, by :: number)
	local floorY = if f == 2 then UP else 0
	local tileC = Vector3.new((i :: number) * T + T / 2, floorY, (j :: number) * T + T / 2)
	local center = tileC + back * (T / 2 - 0.65 - 0.15)
	local cf = CFrame.lookAt(center, center - back)
	local objFolder = Instance.new("Folder")
	objFolder.Name = "Objective"
	objFolder.Parent = folder
	local _, prompt = buildSocket(objFolder, cf, n, d)
	prompt.Triggered:Connect(insert)
	prompt.PromptButtonHoldBegan:Connect(function(p: Player)
		if carry(p) > 0 and p:GetAttribute("Status") == "Alive" then
			SoundBus.emit(center + Vector3.new(0, 3, 0), Config.Objective.Noise * 0.6, p, "Insert")
		end
	end)
	for k = 1, n do
		local m = newPiece(objFolder, "Placed" .. k, d.Shape, 1)
		table.insert(slots, { model = m, prompt = nil, used = false })
	end
	for k = 1, n do
		local m = newPiece(objFolder, "Dropped" .. k, d.Shape, 1.4)
		local part = m:FindFirstChildWhichIsA("BasePart") :: BasePart
		local pp = Instance.new("ProximityPrompt")
		pp.ActionText = d.Item .. " 줍기"
		pp.ObjectText = ""
		pp.KeyboardKeyCode = Enum.KeyCode.E
		pp.HoldDuration = 0
		pp.MaxActivationDistance = 6
		pp.RequiresLineOfSight = false
		pp.Style = Enum.ProximityPromptStyle.Custom
		pp.Enabled = false
		pp.Parent = part
		local pc: Piece = { model = m, prompt = pp, used = false }
		pp.Triggered:Connect(function(p: Player)
			pickUp(p, pc)
		end)
		table.insert(drops, pc)
	end
	def = d
	socketCF = cf
	socketPrompt = prompt
	Objective.socketFront = center - back * 2.6
	Objective.socketTile = { i :: number, j :: number, f :: number }
end

-- ── 라운드 시작(열쇠 배치 뒤): 들고 있는 것·표시 비우기 ──
function Objective.start()
	for _, p in Players:GetPlayers() do
		p:SetAttribute("Carry", 0)
	end
	local d = def
	ReplicatedStorage:SetAttribute("ObjItem", if d then d.Item else nil)
	ReplicatedStorage:SetAttribute("ObjItemO", if d then d.ItemO else nil)
	ReplicatedStorage:SetAttribute("ObjSocket", if d then d.Socket else nil)
	ReplicatedStorage:SetAttribute("ObjSocketE", if d then d.SocketE else nil)
	ReplicatedStorage:SetAttribute("SocketPos", nil)
	ReplicatedStorage:SetAttribute("ObjFound", 0)
	if d then
		ReplicatedStorage:SetAttribute("Keys", 0)
	end
end

-- 로비로 돌아갈 때
function Objective.clear()
	def = nil
	for _, p in Players:GetPlayers() do
		p:SetAttribute("Carry", 0)
	end
	for _, a in { "ObjItem", "ObjItemO", "ObjSocket", "ObjSocketE", "SocketPos" } do
		ReplicatedStorage:SetAttribute(a, nil)
	end
	ReplicatedStorage:SetAttribute("ObjFound", 0)
end

-- ── 상자에서 물건을 찾았다(Search 가 부른다): 찾은 사람이 든다. 첫 물건이면 장치 위치를 지도에 ──
function Objective.found(p: Player, found: number, total: number)
	local d = def
	if not d then
		return
	end
	p:SetAttribute("Carry", carry(p) + 1)
	if socketCF and ReplicatedStorage:GetAttribute("SocketPos") == nil then
		ReplicatedStorage:SetAttribute("SocketPos", socketCF.Position)
	end
	RoundEvent:FireAllClients("ItemFound", { by = p.DisplayName, userId = p.UserId, found = found, need = total, item = d.Item, socketE = d.SocketE })
end

-- 시험용
function Objective.state()
	local used = 0
	for _, pc in drops do
		if pc.used then
			used += 1
		end
	end
	return { active = def ~= nil, stage = stageId, tile = Objective.socketTile, front = Objective.socketFront, dropped = used, prompt = socketPrompt }
end

return Objective
