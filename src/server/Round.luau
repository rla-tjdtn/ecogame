--!strict
-- 라운드(스테이지) 진행: 스테이지 짓기 → 플레이어 배치 → 괴물 → 탈출/사망 판정 → 다음 스테이지 또는 재시작.
-- 플레이어 상태(Player 속성 "Status"): "Waiting" | "Alive" | "Dead" | "Escaped"
-- ReplicatedStorage 속성: StageIndex, StageName, RoundState("Waiting"|"Lobby"|"Loading"|"Playing"|"Result"), RoundId, Mode("Lobby"|"Game")
-- 로비(RoundState "Lobby"): 로비 맵을 스테이지처럼 지어 음파로 본다. 방(Lobby.luau)에서 시작하면 그 방 사람만 참가자(Round.members).

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage.Shared.Config)
local Builder = require(script.Parent.StageBuilder)
local HomeProps = require(script.Parent.HomeProps)
local Doors = require(script.Parent.Doors)
local SoundBus = require(script.Parent.SoundBus)
local Monster = require(script.Parent.Monster)
local Rejoin = require(script.Parent.Rejoin)
local Hiding = require(script.Parent.Hiding)
local Search = require(script.Parent.Search)
local Objective = require(script.Parent.Objective)
local ExitPick = require(script.Parent.ExitPick)

local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local RoundEvent = Remotes:WaitForChild("RoundEvent") :: RemoteEvent
local MapShare = Remotes:WaitForChild("MapShare") :: RemoteEvent
local RateLimit = require(script.Parent.RateLimit)

local Round = {}

-- ── 팀 지도 공유: 이번 스테이지에서 팀이 밝힌 칸(행*1024+열). 스테이지를 새로 지으면 비운다 ──
Round.explored = {} :: { [number]: boolean }
MapShare.OnServerEvent:Connect(function(p: Player, data: any)
	local build = Round.roundId
	if data == "sync" then
		-- (팀 기록 전부를 돌려주는 큰 응답: 스테이지를 받을 때 한 번이면 된다)
		if not RateLimit.allow(p, "MapSync", 0.5, 3) then
			return
		end
		-- 이 사람 지도에 지금까지 팀 기록 전부
		local all = {}
		for k in Round.explored do
			table.insert(all, k)
		end
		MapShare:FireClient(p, { build = build, tiles = all })
		return
	end
	if type(data) ~= "table" or data.build ~= build or type(data.tiles) ~= "table" then
		return
	end
	if not RateLimit.allow(p, "MapTiles", 4, 10) then
		return -- (음파가 끝날 때마다 한 번: 1.5초에 한 번 정도)
	end
	-- (보낸 사람 둘레에서 음파가 닿을 수 있는 칸만 믿는다: 조작한 클라이언트가 출구 칸을 보내 "출구 발견"을 알리거나
	--  남의 지도를 엉터리로 채우지 못하게. 음파 반경 + 보고 간격 동안 움직인 거리만큼 여유)
	local char = p.Character
	local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then
		return
	end
	local reach = Config.Sonar.Radius + 30
	local rp = root.Position
	local fresh = {}
	for i = 1, math.min(#data.tiles, 800) do
		local k = data.tiles[i]
		local near = false
		if type(k) == "number" and k == math.floor(k) and k > 0 and k < 200000 then
			local r = k % 100000
			local cx, cz = (r % 1024 - 1) * 8 + 4, (r // 1024 - 1) * 8 + 4
			near = (Vector2.new(cx, cz) - Vector2.new(rp.X, rp.Z)).Magnitude <= reach
		end
		if near and not Round.explored[k] then
			Round.explored[k] = true
			table.insert(fresh, k)
		end
	end
	-- 출구 칸이 처음 밝혀졌다: 팀 전체에 알린다(지도에도 이미 공유된다)
	local info = Round.info
	if #fresh > 0 and not Round.exitAnnounced and info then
		local ep = info.exitCFrame.Position
		local exitKey = (math.floor(ep.Z / 8) + 1) * 1024 + math.floor(ep.X / 8) + 1 + (if ep.Y > 9 then 100000 else 0) -- (2층 칸은 +100000)
		if table.find(fresh, exitKey) then
			Round.exitAnnounced = true
			RoundEvent:FireAllClients("ExitFound", { by = p.DisplayName, userId = p.UserId })
		end
	end
	if #fresh > 0 then
		for _, other in Players:GetPlayers() do
			if other ~= p then
				MapShare:FireClient(other, { build = build, tiles = fresh })
			end
		end
	end
end)

Round.stageIndex = 1
Round.state = "Waiting"
Round.roundId = 0
Round.lastBuildMs = 0
Round.info = nil :: Builder.StageInfo?
Round.monsters = {} :: { any }
Round.exitTile = nil :: { number }? -- 이번 판 출구 칸(1부터 열, 행, 층), ExitPick
Round.doppels = {} :: { any } -- 도플갱어(서브 괴물): 메인 괴물 수와 따로 센다
Round.flowers = {} :: { any } -- 꽃괴물(서브 괴물)
Round.autoLoop = true -- 테스트가 끌 수 있다
Round.lastOutcome = "" :: string
Round.events = {} :: { string }
Round.members = nil :: { [Player]: boolean }? -- nil 이면 서버의 모든 플레이어가 참가자
Round.returnToLobby = false -- 로비에서 시작한 게임: 마지막 스테이지를 깨거나 참가자가 모두 나가면 로비로
Round.lastAllClear = false

local stageFolder: Folder? = nil
local spawnCursor = 0
local monsterFolder: Folder = Instance.new("Folder")
monsterFolder.Name = "Monsters"
monsterFolder.Parent = workspace

local function note(s: string)
	table.insert(Round.events, string.format("%.1f %s", os.clock(), s))
	if #Round.events > 80 then
		table.remove(Round.events, 1)
	end
end

local function setStatus(p: Player, s: string)
	p:SetAttribute("Status", s)
end

function Round.status(p: Player): string
	return (p:GetAttribute("Status") :: string?) or "Waiting"
end

-- 이번 게임 참가자(로비에서 방으로 시작했으면 그 방 사람만)
function Round.participants(): { Player }
	local out = {}
	for _, p in Players:GetPlayers() do
		if not Round.members or Round.members[p] then
			table.insert(out, p)
		end
	end
	return out
end

function Round.alivePlayers(): { Player }
	local out = {}
	for _, p in Round.participants() do
		if Round.status(p) == "Alive" then
			table.insert(out, p)
		end
	end
	return out
end

local function stageDef(i: number)
	return Config.Stages[i]
end

local function stageModule(i: number): any?
	local def = stageDef(i)
	if not def then
		return nil
	end
	local m = script.Parent.Stages:FindFirstChild(def.Module)
	if not m then
		return nil
	end
	return require(m :: ModuleScript)
end

-- ── 안전 구역: 시작 칸(S)이 있는 방(벽·문·아치로 둘러싸인 곳) ──
Round.safe = {} :: { [string]: boolean }
Round.safeTop = math.huge -- 안전 구역 높이 한계(두 층 건물은 1층 천장 아래만)
local function computeSafe(rows: { string }): { [string]: boolean }
	local H = #rows
	local W = if H > 0 then #rows[1] else 0
	local function at(x: number, y: number): string
		if y < 0 or y >= H or x < 0 or x >= W then
			return "#"
		end
		return string.sub(rows[y + 1], x + 1, x + 1)
	end
	local set: { [string]: boolean } = {}
	local q: { { number } } = {}
	for y = 0, H - 1 do
		for x = 0, W - 1 do
			if at(x, y) == "S" then
				set[x .. "," .. y] = true
				table.insert(q, { x, y, 0 })
			end
		end
	end
	-- 시작 방만: 벽·문·아치에서 멈추고, 문이 없는 맵(5장 미로)도 시작 칸에서 MaxDepth 칸 안까지만
	-- (예전에는 문 없이 이어진 5장이 맵 전체가 안전 구역이라 괴물이 아무도 잡지 못했다)
	local maxDepth = (Config.SafeZone :: any).MaxDepth or 6
	local head = 1
	while head <= #q do
		local c = q[head]
		head += 1
		if c[3] >= maxDepth then
			continue
		end
		for _, d in { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } } do
			local nx, ny = c[1] + d[1], c[2] + d[2]
			local ch = at(nx, ny)
			local k = nx .. "," .. ny
			if ch ~= "#" and ch ~= "D" and ch ~= "A" and not set[k] then
				set[k] = true
				table.insert(q, { nx, ny, c[3] + 1 })
			end
		end
	end
	return set
end

-- 이 위치가 안전 구역 안인가(맵 칸 8스터드)
function Round.inSafe(pos: Vector3): boolean
	if not Config.SafeZone.Enabled or Round.state == "Lobby" then
		return false
	end
	if pos.Y > Round.safeTop then
		return false -- (두 층 건물: 시작 방은 1층. 그 위 2층 방은 안전 구역이 아니다)
	end
	return Round.safe[math.floor(pos.X / 8) .. "," .. math.floor(pos.Z / 8)] == true
end
Monster.isSafe = Round.inSafe

local function buildLayout(layout: any, label: string, stageId: number?)
	if stageFolder then
		stageFolder:Destroy()
		stageFolder = nil
	end
	Doors.clear()
	local b0 = os.clock()
	local info = Builder.build(layout, workspace, "Stage")
	Round.lastBuildMs = (os.clock() - b0) * 1000
	local folder = info.folder
	folder:SetAttribute("Rows", table.concat(layout.Rows, "/")) -- 클라이언트 지도(Q)용 격자(행을 / 로 구분)
	folder:SetAttribute("Rows2", if layout.Rows2 then table.concat(layout.Rows2, "/") else nil) -- 겹쳐 쌓은 2층 건물의 2층 격자(같은 크기)
	-- 안전 구역: 클라이언트 안내용 목록 + 괴물 길찾기가 피해 가도록 PathfindingModifier(SafeZone) 칸
	Round.safe = computeSafe(layout.Rows)
	Round.safeTop = if layout.Rows2 then 10 else math.huge -- (2층 바닥 12: 1층 캐릭터 몸통 높이 약 3, 2층 약 15)
	folder:SetAttribute("SafeTop", if layout.Rows2 then 10 else nil)
	local keys = {}
	for k in Round.safe do
		table.insert(keys, k)
	end
	folder:SetAttribute("SafeTiles", table.concat(keys, ";"))
	if Config.SafeZone.Enabled and label ~= "lobby" then
		local zone = Instance.new("Folder")
		zone.Name = "SafeZone"
		zone.Parent = folder
		for _, k in keys do
			local xy = string.split(k, ",")
			local x, y = tonumber(xy[1]) :: number, tonumber(xy[2]) :: number
			local part = Instance.new("Part")
			part.Name = "Safe"
			part.Anchored = true
			part.CanCollide = false
			part.CanQuery = false
			part.CanTouch = false
			part.Transparency = 1
			part.CastShadow = false
			part.Size = Vector3.new(8, 12, 8)
			part.Position = Vector3.new(x * 8 + 4, 5, y * 8 + 4)
			local mod = Instance.new("PathfindingModifier")
			mod.Label = "SafeZone"
			mod.Parent = part
			part.Parent = zone
		end
	end
	local count = 0
	for _, d in folder:GetDescendants() do
		if d:IsA("BasePart") then
			count += 1
		end
	end
	Round.roundId += 1
	table.clear(Round.explored) -- (새 스테이지: 팀 지도 기록 비우기)
	Round.exitAnnounced = false
	folder:SetAttribute("PartCount", count)
	folder:SetAttribute("BuildId", Round.roundId)
	folder:SetAttribute("BoundsMin", info.bounds.min)
	folder:SetAttribute("BoundsMax", info.bounds.max)
	-- 서브 괴물 자리에 맵에 없던 소품(욕조·칠판·풍금·모빌·천장 봉)
	if label ~= "lobby" then
		local cl = Round.chapterCreatures()
		local hm = ReplicatedStorage.Shared:FindFirstChild("CreatureHomes")
		if cl and hm then
			local ids = {}
			for _, e in cl do
				if e.sub then
					table.insert(ids, e.id)
				end
			end
			local props = folder:FindFirstChild("Props") or folder
			local n = HomeProps.place(info, require(hm) :: any, ids, props)
			if n > 0 then
				note("home props " .. n)
			end
		end
	end
	-- 목표 "모아서 꽂기": 장치(무작위 자리) + 꽂힐·떨어질 물건. 음파 렌더러가 스테이지를 받기 전에 지어야 보인다
	do
		local avoid = {}
		local cl = if label ~= "lobby" then Round.chapterCreatures() else nil
		local hm = ReplicatedStorage.Shared:FindFirstChild("CreatureHomes")
		if cl and hm then
			local homes = require(hm) :: any
			for _, e in cl do
				local h = e.sub and homes[e.id]
				if h and h.rect then
					table.insert(avoid, { h.rect[1] - 1, h.rect[2] - 1, h.rect[3] - 1, h.rect[4] - 1 }) -- (1부터 → 0부터)
				end
			end
		end
		Objective.build(folder, if label ~= "lobby" then layout else nil, info, if label ~= "lobby" then stageId else nil, avoid)
	end
	-- (파트 수는 홈 소품·장치·물건까지 다 넣은 뒤에 다시 센다: 클라이언트는 이 수만큼 받은 뒤 음파 선을 만든다.
	--  예전에는 그 전에 세어, 덜 받은 채로 만들면 물건·장치 일부가 음파에 안 나왔다)
	count = 0
	for _, d in folder:GetDescendants() do
		if d:IsA("BasePart") then
			count += 1
		end
	end
	folder:SetAttribute("PartCount", count)
	folder.Parent = workspace
	stageFolder = folder
	Round.info = info
	SoundBus.setGeometry(folder)
	note("built " .. label .. " parts=" .. count)
end

function Round.buildStage(i: number)
	local layout = stageModule(i)
	assert(layout, "stage module missing: " .. tostring(i))
	-- 출구 자리: 판마다 무작위(ExitPick — 맵 파일은 그대로, 사본만 바꾼다)
	Round.exitTile = nil
	if Config.Exit.Random then
		layout, Round.exitTile = ExitPick.pick(layout)
	end
	-- 장치·출구 모양: 장 번호로 Landmarks 에서 고른다
	layout = table.clone(layout)
	layout.ExitStyle = (stageDef(i) or {}).Id or i
	buildLayout(layout, "stage " .. i, (stageDef(i) or {}).Id or i)
end

local function nextSpawn(): CFrame
	local info = Round.info :: Builder.StageInfo
	spawnCursor += 1
	local n = #info.spawns
	local cf = info.spawns[((spawnCursor - 1) % n) + 1]
	-- 시작 칸보다 사람이 많으면(최대 6명, 시작 칸 4개) 같은 칸 안에서 옆으로 비켜 선다(겹치지 않게)
	local lap = math.floor((spawnCursor - 1) / n)
	if lap > 0 then
		cf = cf * CFrame.new(if lap % 2 == 1 then 2.5 else -2.5, 0, 0)
	end
	return cf
end

function Round.spawnPlayer(p: Player)
	if not Round.info then
		return
	end
	setStatus(p, "Alive")
	p:LoadCharacter()
	local char = p.Character
	if not char or Round.status(p) ~= "Alive" then
		return
	end
	local hum = char:WaitForChild("Humanoid", 5) :: Humanoid?
	local root = char:WaitForChild("HumanoidRootPart", 5) :: BasePart?
	if not hum or not root then
		return
	end
	hum.WalkSpeed = Config.Move.Walk
	hum.UseJumpPower = true
	hum.JumpPower = Config.Move.JumpPower
	-- 착지 소리: 괴물이 듣는다
	hum.StateChanged:Connect(function(_, new)
		if new == Enum.HumanoidStateType.Landed and Round.state == "Playing" and Round.status(p) == "Alive" and p.Character == char then
			SoundBus.emit(root.Position - Vector3.new(0, 2.5, 0), Config.Noise.Land, p, "StepLand")
		end
	end)
	hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	hum.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	hum.BreakJointsOnDeath = false
	char:SetAttribute("MoveMode", "Walk")
	char:PivotTo(nextSpawn())
	-- 다른 원인으로 죽어도(맵 밖 등) 사망 처리
	hum.Died:Connect(function()
		if Round.status(p) == "Alive" and p.Character == char then
			Round.kill(p, "fell")
		end
	end)
end

function Round.kill(p: Player, why: string?, by: any?)
	-- by = 잡은 괴물(Monster): 점프스케어에 그 괴물의 그림·괴성
	local byVoice = by and by.model and by.model:GetAttribute("Voice")
	local byCreature = by and by.creature
	if Round.status(p) ~= "Alive" then
		return
	end
	if Round.state == "Lobby" then
		-- 로비에서는 죽지 않는다(떨어지면 다시 세운다)
		task.delay(1, function()
			if Round.state == "Lobby" and p.Parent then
				Round.spawnPlayer(p)
			end
		end)
		return
	end
	-- 목숨이 남아 있으면: 하나 잃고 잠시 뒤 그 스테이지 시작 방에서 다시
	local lives = ((p:GetAttribute("Lives") :: number?) or 1) - 1
	p:SetAttribute("Lives", math.max(0, lives))
	if lives > 0 and Round.state == "Playing" then
		setStatus(p, "Respawning")
		note("life lost " .. p.Name .. " " .. (why or "") .. " left " .. lives)
		RoundEvent:FireAllClients("LifeLost", { userId = p.UserId, lives = lives, why = why, seconds = Config.Lives.RespawnDelay, voice = byVoice, creature = byCreature })
		local char0 = p.Character
		if char0 then
			local root0 = char0:FindFirstChild("HumanoidRootPart") :: BasePart?
			if root0 then
				root0.Anchored = true
			end
			task.delay(Config.Round.DeadBodyLinger, function()
				if p.Character == char0 then
					p.Character = nil
				end
				char0:Destroy()
			end)
		end
		local rid = Round.roundId
		task.delay(Config.Lives.RespawnDelay, function()
			if Round.state == "Playing" and Round.roundId == rid and Round.status(p) == "Respawning" and p.Parent then
				Round.spawnPlayer(p)
				note("respawned " .. p.Name)
			end
		end)
		return
	end
	setStatus(p, "Dead")
	note("dead " .. p.Name .. " " .. (why or ""))
	local others = #Round.alivePlayers()
	RoundEvent:FireAllClients("Died", { userId = p.UserId, solo = #Round.participants() == 1, othersAlive = others, why = why, voice = byVoice, creature = byCreature })
	local char = p.Character
	if char then
		local root = char:FindFirstChild("HumanoidRootPart") :: BasePart?
		if root then
			root.Anchored = true
		end
		task.delay(Config.Round.DeadBodyLinger, function()
			if p.Character == char then
				p.Character = nil
			end
			char:Destroy()
		end)
	end
end

function Round.escape(p: Player)
	if Round.status(p) ~= "Alive" then
		return
	end
	setStatus(p, "Escaped")
	note("escaped " .. p.Name)
	RoundEvent:FireAllClients("Escaped", { userId = p.UserId, othersAlive = #Round.alivePlayers() })
	local char = p.Character
	if char then
		p.Character = nil
		char:Destroy()
	end
end

local function clearMonsters()
	for _, m in Round.monsters do
		m:destroy()
	end
	table.clear(Round.monsters)
	for _, m in Round.doppels do
		m:destroy()
	end
	table.clear(Round.doppels)
	for _, m in Round.flowers do
		m:destroy()
	end
	table.clear(Round.flowers)
	monsterFolder:ClearAllChildren()
end

-- 도플갱어가 흉내 낼 사람:
--  · 여럿이 할 때: 지금 같이 플레이 중인 친구들(참가자) 중 한 명의 실제 외형(진짜 친구와 헷갈리게)
--  · 혼자 할 때: 내 친구 목록 중 한 명의 아바타, 못 가져오면 내 모습
function Round.pickDisguise(): (HumanoidDescription?, string?)
	local function applied(p: Player): HumanoidDescription?
		local hum = p.Character and p.Character:FindFirstChildOfClass("Humanoid")
		if not hum then
			return nil
		end
		local ok, desc = pcall(function()
			return hum:GetAppliedDescription()
		end)
		return if ok then desc else nil
	end
	local ps = Round.participants()
	if #ps >= 2 then
		local order = table.clone(ps)
		for i = #order, 2, -1 do
			local j = math.random(1, i)
			order[i], order[j] = order[j], order[i]
		end
		for _, p in order do
			local desc = applied(p)
			if desc then
				return desc, p.DisplayName
			end
		end
		return nil, nil
	end
	-- 혼자: 친구 목록에서
	local me = ps[1]
	if me and me.UserId > 0 then
		local ok, pages = pcall(function()
			return Players:GetFriendsAsync(me.UserId)
		end)
		if ok and pages then
			local friends = {}
			for _, fr in (pages :: FriendPages):GetCurrentPage() do
				table.insert(friends, { id = fr.Id, name = fr.DisplayName or fr.Username })
			end
			for _ = 1, math.min(4, #friends) do
				local fr = table.remove(friends, math.random(1, #friends))
				local ok2, desc = pcall(function()
					return Players:GetHumanoidDescriptionFromUserId(fr.id)
				end)
				if ok2 and desc then
					return desc, fr.name
				end
			end
		end
	end
	if me then
		local desc = applied(me)
		if desc then
			return desc, me.DisplayName
		end
	end
	return nil, nil
end

-- 괴물끼리 한 곳에 몰려 나오지 않게: 이미 놓인 괴물들과 minD 이상 떨어진 후보 중 무작위(없으면 가장 먼 곳)
local function spreadPick(list: { Vector3 }, placed: { Vector3 }, minD: number): Vector3
	local ok = {}
	local best, bestD = list[1], -1
	for _, n in list do
		local d = math.huge
		for _, q in placed do
			d = math.min(d, (n - q).Magnitude)
		end
		if d >= minD then
			table.insert(ok, n)
		end
		if d > bestD then
			best, bestD = n, d
		end
	end
	if #ok > 0 then
		return ok[math.random(1, #ok)]
	end
	return best
end
local MONSTER_GAP = 70 -- 괴물끼리 처음 자리 사이 최소 거리(스터드)

-- 이 챕터의 시안 괴물(Config.Creatures.Chapters): { {id, sub}... } 또는 nil(기존 메인 괴물)
function Round.chapterCreatures(): { { id: string, sub: boolean } }?
	local def = Config.Stages[Round.stageIndex]
	local ch = def and Config.Creatures.On and Config.Creatures.Chapters[def.Id]
	if not ch then
		return nil
	end
	local out = {}
	-- 3D 메시까지 준비된(ready) 괴물만. 메인 괴물이 하나도 준비되지 않았으면 이 챕터는 예전 괴물 그대로
	local function ok(id: string): boolean
		local mod = Monster.creatureModule(id)
		return mod ~= nil and (mod.ready == nil or mod.ready())
	end
	local mains = 0
	for _, id in ch.main do
		if ok(id) then
			table.insert(out, { id = id, sub = false })
			mains += 1
		end
	end
	if mains == 0 then
		return nil
	end
	for _, id in ch.sub do
		if ok(id) then
			table.insert(out, { id = id, sub = true })
		end
	end
	return out
end
function Round.creatureFor(_k: number): string?
	return nil -- (예전 방식: 메인 괴물 자리를 번갈아 채움. 이제 chapterCreatures 가 따로 띄운다)
end

-- 메인 괴물 구역: 맵을 긴 변 쪽으로 n 등분(4마리면 2×2), 이웃 구역과 살짝(Overlap) 겹치게
type Zone = { x0: number, x1: number, z0: number, z1: number, y0: number?, y1: number? }
local function mainZones(nodes: { Vector3 }, n: number): { Zone }
	local x0, x1, z0, z1 = math.huge, -math.huge, math.huge, -math.huge
	for _, p in nodes do
		x0, x1 = math.min(x0, p.X), math.max(x1, p.X)
		z0, z1 = math.min(z0, p.Z), math.max(z1, p.Z)
	end
	local cols, rows = n, 1
	if n == 4 then
		cols, rows = 2, 2
	end
	if z1 - z0 > x1 - x0 then
		cols, rows = rows, cols
	end
	local cw, rd = (x1 - x0) / cols, (z1 - z0) / rows
	local ox, oz = cw * Config.Creatures.Overlap, rd * Config.Creatures.Overlap
	local out = {}
	for rr = 0, rows - 1 do
		for c = 0, cols - 1 do
			table.insert(out, { x0 = x0 + c * cw - ox, x1 = x0 + (c + 1) * cw + ox, z0 = z0 + rr * rd - oz, z1 = z0 + (rr + 1) * rd + oz })
		end
	end
	return out
end

-- 서브 괴물 자기 방(Shared/CreatureHomes: 칸 좌표 사각형 + 층): 방 + 둘레 HomeMargin 칸
local function homeZone(id: string, nodes: { Vector3 }): Zone?
	local ok, H = pcall(require, ReplicatedStorage.Shared:FindFirstChild("CreatureHomes") :: ModuleScript)
	local h = ok and (H :: any)[id]
	if not h then
		return nil
	end
	local T, m = Builder.Tile, Config.Creatures.HomeMargin
	local z: Zone = { x0 = (h.rect[1] - 1 - m) * T, x1 = (h.rect[3] + m) * T, z0 = (h.rect[2] - 1 - m) * T, z1 = (h.rect[4] + m) * T }
	-- 층: 맵에서 가장 낮은 배회 지점 + 8 스터드를 경계로 위층(upper) / 아래층(lower). 없으면 층 구분 없음
	local low = math.huge
	for _, p in nodes do
		low = math.min(low, p.Y)
	end
	if h.band == "upper" then
		z.y0, z.y1 = low + 8, math.huge
	elseif h.band == "lower" then
		z.y0, z.y1 = -math.huge, low + 8
	end
	return z
end

-- 안전 구역 밖 칸(하나도 없으면 전부: 그런 맵은 없지만 빈 목록으로 무작위 뽑기가 깨지지 않게)
local function outsideSafe(nodes: { Vector3 }): { Vector3 }
	local out = {}
	for _, n in nodes do
		if not Round.inSafe(n) then
			table.insert(out, n)
		end
	end
	return if #out > 0 then out else nodes
end

local function nodesIn(nodes: { Vector3 }, z: Zone): { Vector3 }
	local out = {}
	for _, n in nodes do
		if n.X >= z.x0 and n.X <= z.x1 and n.Z >= z.z0 and n.Z <= z.z1 and (not z.y0 or (n.Y >= z.y0 and n.Y <= (z.y1 :: number))) and not Round.inSafe(n) then
			table.insert(out, n)
		end
	end
	return out
end

-- 시안 괴물: 메인은 맵을 나눈 구역 하나씩(시작점이 든 구역은 늦게 채운다), 서브는 생김새에 맞는 자기 방
function Round.spawnCreatures(list: { { id: string, sub: boolean } }, placed: { Vector3 })
	local info = Round.info :: Builder.StageInfo
	local spawnPos = info.spawns[1].Position
	local mains, subs = {}, {}
	for _, e in list do
		table.insert(if e.sub then subs else mains, e)
	end
	local zones = mainZones(info.nodes, math.max(1, #mains))
	-- 시작점에서 먼 구역부터 메인 괴물에게
	table.sort(zones, function(a, b)
		local ca = Vector3.new((a.x0 + a.x1) / 2, 0, (a.z0 + a.z1) / 2)
		local cb = Vector3.new((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2)
		local s = Vector3.new(spawnPos.X, 0, spawnPos.Z)
		return (ca - s).Magnitude > (cb - s).Magnitude
	end)
	local function spawnOne(e: { id: string, sub: boolean }, z: Zone, label: string)
		local inZ = nodesIn(info.nodes, z)
		local far = {}
		for _, n in inZ do
			if (n - spawnPos).Magnitude >= Config.Monster.MinSpawnDistance * 0.6 then
				table.insert(far, n)
			end
		end
		-- (구역에 쓸 칸이 없을 때의 마지막 후보도 안전 구역(시작 방) 밖에서만: 예전엔 시작 방에 나타날 수 있었다)
		local pool = if #far > 0 then far elseif #inZ > 0 then inZ else outsideSafe(info.nodes)
		local pick = spreadPick(pool, placed, if e.sub then 12 else 40)
		if e.sub and #inZ > 0 then
			-- 서브 괴물: 자기 자리 한가운데에서 시작
			local c = Vector3.new((z.x0 + z.x1) / 2, 0, (z.z0 + z.z1) / 2)
			local bd = math.huge
			for _, n in inZ do
				local d = (Vector3.new(n.X, 0, n.Z) - c).Magnitude
				if d < bd then
					pick, bd = n, d
				end
			end
		end
		local m = Monster.new(monsterFolder, pick, info.nodes, info.folder, function(player, by)
			Round.kill(player, "monster", by)
		end, Round.stageIndex, nil, e.id)
		m.route = info.route
		;(m :: any).territory = if #inZ > 0 then z else nil
		m.model:SetAttribute("Zone", label)
		m.model:SetAttribute("Sub", e.sub)
		table.insert(placed, pick)
		table.insert(Round.monsters, m)
		m:run()
	end
	for k, e in mains do
		spawnOne(e, zones[k], "main" .. k)
	end
	for _, e in subs do
		local z = homeZone(e.id, info.nodes)
		if z then
			spawnOne(e, z, "home " .. e.id)
		else
			-- (방이 정해지지 않았으면 맵 아무 곳)
			spawnOne(e, { x0 = -math.huge, x1 = math.huge, z0 = -math.huge, z1 = math.huge }, "free " .. e.id)
		end
	end
	note("creatures " .. #mains .. " mains (zones) + " .. #subs .. " subs (homes)")
end

function Round.spawnMonsters(count: number)
	local placed: { Vector3 } = {}
	local info = Round.info :: Builder.StageInfo
	local spawnPos = info.spawns[1].Position
	local candidates = {}
	for _, n in info.nodes do
		if (n - spawnPos).Magnitude >= Config.Monster.MinSpawnDistance then
			table.insert(candidates, n)
		end
	end
	if #candidates == 0 then
		candidates = outsideSafe(info.nodes)
	end
	table.sort(candidates, function(a, b)
		return (a - spawnPos).Magnitude > (b - spawnPos).Magnitude
	end)
	-- 맵을 반으로 나눠(긴 쪽 기준) 반쪽마다 메인 괴물 한 마리: 그 반쪽에서 나타나 그 안을 돌아다닌다(쫓을 때는 넘어온다)
	local halves: { { axis: string, mid: number, side: number } }? = nil
	if count == 2 then
		local x0, x1, z0, z1 = math.huge, -math.huge, math.huge, -math.huge
		for _, n in info.nodes do
			x0, x1 = math.min(x0, n.X), math.max(x1, n.X)
			z0, z1 = math.min(z0, n.Z), math.max(z1, n.Z)
		end
		local axis = if x1 - x0 >= z1 - z0 then "X" else "Z"
		local mid = if axis == "X" then (x0 + x1) / 2 else (z0 + z1) / 2
		halves = { { axis = axis, mid = mid, side = -1 }, { axis = axis, mid = mid, side = 1 } }
	end
	local cl = Round.chapterCreatures()
	if cl then
		Round.spawnCreatures(cl, placed)
		count = 0
	end
	for k = 1, count do
		-- 멀리 있는 지점들 중 서로 떨어진 곳
		local pick = candidates[math.min(#candidates, 1 + (k - 1) * math.max(1, math.floor(#candidates / (count + 1))))]
		local half = halves and halves[k]
		if half then
			-- 그 반쪽 안, 안전 구역 밖에서 시작점과 먼 곳 중 하나
			local inHalf = {}
			for _, n in candidates do
				local v = if half.axis == "X" then n.X else n.Z
				if (v - half.mid) * half.side >= 0 and not Round.inSafe(n) then
					table.insert(inHalf, n)
				end
			end
			if #inHalf == 0 then
				for _, n in info.nodes do
					local v = if half.axis == "X" then n.X else n.Z
					if (v - half.mid) * half.side >= 0 and not Round.inSafe(n) then
						table.insert(inHalf, n)
					end
				end
			end
			if #inHalf > 0 then
				-- (candidates 는 시작점에서 먼 순: 먼 쪽 3분의 1 중 무작위)
				local far = {}
				for i = 1, math.max(1, math.ceil(#inHalf / 3)) do
					table.insert(far, inHalf[i])
				end
				pick = spreadPick(far, placed, MONSTER_GAP)
			end
		end
		local m = Monster.new(monsterFolder, pick, info.nodes, info.folder, function(player, by)
			Round.kill(player, "monster", by)
		end, Round.stageIndex, nil, Round.creatureFor(k))
		m.route = info.route
		;(m :: any).territory = half
		table.insert(placed, pick)
		table.insert(Round.monsters, m)
		m:run()
	end
	note("monsters " .. count)
	-- 도플갱어: 시작점에서 적당히 떨어진(너무 멀지 않은) 곳에, 플레이어처럼 돌아다니게
	local D = Config.Doppel
	if D.Enabled and Round.stageIndex > 0 then
		local near = {}
		for _, n in info.nodes do
			local d = (n - spawnPos).Magnitude
			if d >= D.SpawnDistance[1] and d <= D.SpawnDistance[2] then
				table.insert(near, n)
			end
		end
		if #near == 0 then
			near = candidates
		end
		for _ = 1, D.PerStage do
			local pick = spreadPick(near, placed, MONSTER_GAP)
			table.insert(placed, pick)
			local m = Monster.new(monsterFolder, pick, info.nodes, info.folder, function(player)
				Round.kill(player, "doppel")
			end, Round.stageIndex, "doppel")
			m.route = info.route
			table.insert(Round.doppels, m)
			m:run()
			-- 진짜 사람(친구 또는 플레이어)의 아바타로 갈아입힌다(가져오는 데 잠깐 걸린다)
			task.spawn(function()
				for _ = 1, 20 do
					if not m.alive or m.form ~= "Disguise" then
						return
					end
					local desc, who = Round.pickDisguise()
					if desc and who and m:applyAvatar(desc, who) then
						note("doppel looks like " .. who)
						return
					end
					-- (아직 캐릭터가 없거나 입히기에 실패: 잠깐 뒤 다시)
					task.wait(0.5) -- (플레이어 캐릭터가 아직 안 생겼다)
				end
			end)
		end
		note("doppels " .. D.PerStage)
	end
	-- 꽃괴물: 늘 맵 한가운데쯤(안전 구역 밖, 시작점에서 떨어진 곳)에 가만히 서 있게
	local F = Config.Flower
	local stageDef = Config.Stages[Round.stageIndex]
	if F.Enabled and stageDef and table.find(F.Stages, stageDef.Id) and not Round.chapterCreatures() then -- (시안 괴물이 나오는 챕터는 꽃괴물 대신 서브 괴물)
		local x0, x1, z0, z1 = math.huge, -math.huge, math.huge, -math.huge
		for _, n in info.nodes do
			x0, x1 = math.min(x0, n.X), math.max(x1, n.X)
			z0, z1 = math.min(z0, n.Z), math.max(z1, n.Z)
		end
		local cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
		local function toMid(n: Vector3): number
			return math.sqrt((n.X - cx) ^ 2 + (n.Z - cz) ^ 2)
		end
		local pool = {}
		for _, n in info.nodes do
			if (n - spawnPos).Magnitude >= F.SpawnDistance[1] and not Round.inSafe(n) then
				table.insert(pool, n)
			end
		end
		if #pool == 0 then
			pool = candidates
		end
		table.sort(pool, function(a, b)
			return toMid(a) < toMid(b)
		end)
		-- 가운데에서 가까운 순으로, 맵 크기의 MidRadius 안(최소 몇 곳은 확보)
		local limit = math.max(x1 - x0, z1 - z0) * F.MidRadius
		local spots = {}
		for i, n in pool do
			if toMid(n) <= limit or i <= 6 then
				table.insert(spots, n)
			end
		end
		for _ = 1, F.PerStage do
			local pick = spreadPick(spots, placed, MONSTER_GAP)
			table.insert(placed, pick)
			local m = Monster.new(monsterFolder, pick, info.nodes, info.folder, function(player)
				Round.kill(player, "flower")
			end, Round.stageIndex, "flower")
			m.route = info.route
			;(m :: any).home = pick -- 쫓아갔다가 이 자리로 돌아온다
			;(m :: any).keepOut = spawnPos -- 시작점 둘레로는 들어오지 않는다
			table.insert(Round.flowers, m)
			m:run()
		end
		note("flowers " .. F.PerStage)
	end
end

function Round.startStage(i: number)
	clearMonsters()
	Round.stageIndex = i
	Round.state = "Loading"
	ReplicatedStorage:SetAttribute("RoundState", "Loading")
	ReplicatedStorage:SetAttribute("Mode", "Game")
	for _, p in Players:GetPlayers() do
		setStatus(p, "Waiting")
		if p.Character then
			p.Character:Destroy()
			p.Character = nil
		end
	end
	Round.buildStage(i)
	local def = stageDef(i)
	ReplicatedStorage:SetAttribute("StageIndex", i)
	ReplicatedStorage:SetAttribute("StageName", def.Name)
	ReplicatedStorage:SetAttribute("RoundId", Round.roundId)
	spawnCursor = 0
	for _, p in Round.participants() do
		p:SetAttribute("Lives", Config.Lives.PerStage)
		task.spawn(Round.spawnPlayer, p)
	end
	Round.state = "Playing"
	ReplicatedStorage:SetAttribute("RoundState", "Playing")
	Search.assignKey((Round.info :: Builder.StageInfo).spawns[1].Position)
	Objective.start()
	RoundEvent:FireAllClients("Start", { stage = i, name = def.Name })
	Round.spawnMonsters(def.Monsters)
	note("start " .. i)
end

-- 라운드가 끝났는가: 살아 있는 플레이어가 없다
function Round.finished(): boolean
	if Round.state ~= "Playing" then
		return false
	end
	if #Round.participants() == 0 then
		return true
	end
	for _, p in Round.participants() do
		local s = Round.status(p)
		if s == "Alive" or s == "Waiting" or s == "Respawning" then
			return false
		end
	end
	return true
end

function Round.finish(): string
	local anyEscaped = false
	Round.lastAllClear = false
	for _, p in Round.participants() do
		if Round.status(p) == "Escaped" then
			anyEscaped = true
		end
	end
	Round.state = "Result"
	ReplicatedStorage:SetAttribute("RoundState", "Result")
	clearMonsters()
	local i = Round.stageIndex
	local outcome
	if anyEscaped then
		local nextI = i + 1
		local allClear = nextI > #Config.Stages or stageModule(nextI) == nil
		if allClear then
			nextI = 1
		end
		outcome = "Clear"
		RoundEvent:FireAllClients("Clear", { stage = i, nextStage = nextI, nextName = stageDef(nextI).Name, allClear = allClear, toLobby = Round.returnToLobby, seconds = Config.Round.ResultSeconds })
		Round.stageIndex = nextI
		Round.lastAllClear = allClear
		if allClear and Round.returnToLobby then
			-- (다 깨고 로비로 돌아가며 끝난다: 끊긴 사람을 이 게임으로 다시 끌어오지 않는다.
			--  예약 게임 서버는 다 깬 뒤 1장부터 다시 하므로 다시 들어오기를 그대로 둔다 — 예전엔 여기서 꺼져 그 뒤로 끊긴 사람이 못 돌아왔다)
			Rejoin.gameOver()
		end
	else
		outcome = "Failed"
		RoundEvent:FireAllClients("Failed", { stage = i, nextName = stageDef(i).Name, seconds = Config.Round.ResultSeconds })
	end
	Round.lastOutcome = outcome
	note("finish " .. outcome)
	return outcome
end

-- 출구·잡기 판정
RunService.Heartbeat:Connect(function(dt)
	if Round.state ~= "Playing" then
		return
	end
	for _, m in Round.monsters do
		m:checkCatch()
		m:animate(dt)
	end
	for _, m in Round.doppels do
		m:checkCatch()
		m:animate(dt)
	end
	for _, m in Round.flowers do
		m:checkCatch()
		m:animate(dt)
	end
	local info = Round.info
	if not info then
		return
	end
	for _, p in Round.participants() do
		if Round.status(p) == "Alive" then
			local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if root then
				local lp = info.exitCFrame:PointToObjectSpace(root.Position)
				local s = info.exitSize / 2
				if math.abs(lp.X) <= s.X and math.abs(lp.Y) <= s.Y and math.abs(lp.Z) <= s.Z then
					if Config.Key.Required and ReplicatedStorage:GetAttribute("HasKey") ~= true then
						-- 잠긴 출구: 몇 초에 한 번 알려 준다
						local last = (p:GetAttribute("ExitLockedAt") :: number?) or 0
						if os.clock() - last > 3 then
							p:SetAttribute("ExitLockedAt", os.clock())
							RoundEvent:FireClient(p, "ExitLocked", {})
						end
					else
						Round.escape(p)
					end
				end
			end
		end
	end
end)

-- 발소리 소음: 서버가 실제 이동 속도로 판정(클라이언트 값을 믿지 않는다)
task.spawn(function()
	local N = Config.Noise
	while true do
		task.wait(N.StepInterval)
		if Round.state == "Playing" then
			for _, p in Players:GetPlayers() do
				if Round.status(p) == "Alive" then
					local char = p.Character
					local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
					if char and root then
						local v = root.AssemblyLinearVelocity
						local speed = Vector3.new(v.X, 0, v.Z).Magnitude
						if speed > N.MovingAbove then
							local radius, kind = N.Crouch, "StepCrouch"
							if speed > N.RunSpeedAbove then
								radius, kind = N.Run, "StepRun"
							elseif speed > N.WalkSpeedAbove then
								radius, kind = N.Walk, "StepWalk"
							end
							SoundBus.emit(root.Position - Vector3.new(0, 2.5, 0), radius, p, kind)
						end
					end
				end
			end
		end
	end
end)

SoundBus.listen(function(pos, radius, source, kind)
	for _, m in Round.monsters do
		m:hear(pos, radius, source, kind)
	end
	for _, m in Round.doppels do
		m:hear(pos, radius, source, kind)
	end
	for _, m in Round.flowers do
		m:hear(pos, radius, source, kind)
	end
end)

-- 숨는 순간: 쫓던 괴물이 그 모습을 봤는지
Hiding.onHide(function(p, spot)
	for _, m in Round.monsters do
		m:onHide(p, spot.front)
	end
	for _, m in Round.doppels do
		m:onHide(p, spot.front)
	end
end)

-- 끊겼다 다시 들어온 사람: 같은 스테이지면 남은 목숨·상태를 그대로(끊겼다고 목숨이 다시 차지 않게)
local saved: { [number]: { lives: number?, status: string, rid: number } } = {}

Players.PlayerAdded:Connect(function(p)
	setStatus(p, "Waiting")
	if Round.state == "Lobby" then
		task.defer(Round.spawnPlayer, p)
	elseif Round.state == "Playing" and not Round.members then
		-- 늦게 들어온(또는 끊겼다 돌아온) 플레이어도 시작 지점에서 함께 한다(방에서 시작한 게임은 그 방 사람만)
		local sv = saved[p.UserId]
		saved[p.UserId] = nil
		if sv and sv.rid == Round.roundId then
			p:SetAttribute("Lives", sv.lives or Config.Lives.PerStage)
			if sv.status == "Dead" or sv.status == "Escaped" or (sv.lives or 1) <= 0 then
				setStatus(p, sv.status == "Escaped" and "Escaped" or "Dead") -- (관전)
				note("rejoined " .. p.Name .. " as " .. Round.status(p))
				return
			end
			note("rejoined " .. p.Name .. " lives " .. tostring(sv.lives))
		else
			p:SetAttribute("Lives", Config.Lives.PerStage)
		end
		task.defer(Round.spawnPlayer, p)
	end
end)

Players.PlayerRemoving:Connect(function(p)
	if Round.state == "Playing" then
		saved[p.UserId] = { lives = p:GetAttribute("Lives") :: number?, status = Round.status(p), rid = Round.roundId }
	end
	if Round.members then
		Round.members[p] = nil
	end
end)

-- 로비: 로비 맵을 짓고 모두 그 안에 세운다
function Round.enterLobby()
	clearMonsters()
	Round.members = nil
	Round.returnToLobby = false
	Round.state = "Loading"
	ReplicatedStorage:SetAttribute("RoundState", "Loading")
	ReplicatedStorage:SetAttribute("Mode", "Lobby")
	for _, p in Players:GetPlayers() do
		setStatus(p, "Waiting")
		if p.Character then
			p.Character:Destroy()
			p.Character = nil
		end
	end
	buildLayout(require(script.Parent.Stages.Lobby) :: any, "lobby")
	ReplicatedStorage:SetAttribute("HasKey", false)
	ReplicatedStorage:SetAttribute("Keys", 0)
	Objective.clear()
	ReplicatedStorage:SetAttribute("StageIndex", 0)
	ReplicatedStorage:SetAttribute("StageName", "로비")
	ReplicatedStorage:SetAttribute("RoundId", Round.roundId)
	spawnCursor = 0
	Round.state = "Lobby"
	ReplicatedStorage:SetAttribute("RoundState", "Lobby")
	for _, p in Players:GetPlayers() do
		task.spawn(Round.spawnPlayer, p)
	end
	RoundEvent:FireAllClients("Lobby", {})
	note("lobby")
end

-- 게임 진행(스테이지 → 결과 → 다음/재시작).
-- returnToLobby 면 다섯 스테이지를 모두 깨거나 참가자가 모두 나가면 로비로 돌아가며 끝난다.
function Round.loop()
	while true do
		while #Round.participants() == 0 do
			if Round.returnToLobby then
				Round.enterLobby()
				return
			end
			task.wait(0.5)
		end
		task.wait(Config.Round.FirstStartDelay)
		Round.startStage(Round.stageIndex)
		while not Round.finished() do
			task.wait(0.2)
		end
		Round.finish()
		task.wait(Config.Round.ResultSeconds)
		while not Round.autoLoop do
			task.wait(0.2)
		end
		if Round.returnToLobby and (Round.lastAllClear or #Round.participants() == 0) then
			Round.enterLobby()
			return
		end
	end
end

return Round
