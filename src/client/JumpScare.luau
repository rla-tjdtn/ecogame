--!strict
-- 괴물에게 잡혔을 때: 그 스테이지 괴물의 얼굴(흰 선)이 화면 가득 확 튀어나오며 흔들린다(점프스케어). 약 0.9초 뒤 YOU DIED.
-- 메인 괴물 얼굴은 괴물 머리와 같은 공용 모양(Shared/MonsterFaces, 3차 시안): 1 삼각 · 2 사각 · 3 원 · 4 별 · 5 육각.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local ContentProvider = game:GetService("ContentProvider")
local Faces = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("MonsterFaces"))
-- 괴물마다 얼굴 자리(덮침 자세): art/creatures/source/game/game-fx.js 가 만든다
local CreatureFx = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("CreatureFx")) :: any

local JumpScare = {}
JumpScare.count = 0
JumpScare.lastCreature = nil :: any -- (테스트) 마지막 점프스케어에 띄운 3D 시안 괴물
JumpScare.Duration = 1.2 -- (얼굴을 알아볼 만큼)
JumpScare.MaxWait = 1.0 -- 가림막 뒤에서 메시를 기다리는 최대(보통 미리 불러와져 2~3프레임)
JumpScare.lastKind = "monster"
JumpScare.lastFace = nil :: any -- (테스트) 마지막 점프스케어 얼굴 맞춤: { ok, err, dist, r }

local player = Players.LocalPlayer

-- 미리 불러오기: 괴물 몸·흰 선·외곽선·고해상 얼굴 메시는 평소(음파로만 보임)엔 안 불러와진 채라, 점프스케어 때 처음 불러오며 한 층씩 나타났다.
-- 괴물이 나타나는 즉시 그 메시들을 미리 불러 둔다(괴물 종류마다 한 번)
local preloadedMesh: { [string]: boolean } = {}
local preloadQueue: { Instance } = {}
local preloadBusy = false
local function queueMesh(d: Instance)
	if not d:IsA("MeshPart") or d.MeshId == "" or preloadedMesh[d.MeshId] then
		return
	end
	preloadedMesh[d.MeshId] = true
	table.insert(preloadQueue, d)
	if preloadBusy then
		return
	end
	preloadBusy = true
	task.defer(function()
		while #preloadQueue > 0 do
			local list = preloadQueue
			preloadQueue = {}
			pcall(function()
				ContentProvider:PreloadAsync(list)
			end)
		end
		preloadBusy = false
	end)
end
local function creatureOf(d: Instance): boolean
	local m = d:FindFirstAncestorOfClass("Model")
	while m do
		if m:GetAttribute("Creature") ~= nil then
			return true
		end
		m = m:FindFirstAncestorOfClass("Model")
	end
	return false
end
local function preloadModel(m: Instance)
	for _, d in m:GetDescendants() do
		queueMesh(d)
	end
end
for _, d in workspace:GetDescendants() do
	if d:IsA("Model") and d:GetAttribute("Creature") ~= nil then
		preloadModel(d)
	end
end
workspace.DescendantAdded:Connect(function(d)
	if d:IsA("MeshPart") then
		task.defer(function()
			if d.Parent and creatureOf(d) then
				queueMesh(d)
			end
		end)
	elseif d:IsA("Model") then
		if d:GetAttribute("Creature") ~= nil then
			preloadModel(d)
		else
			d:GetAttributeChangedSignal("Creature"):Once(function()
				preloadModel(d)
			end)
		end
	end
end)
-- 점프스케어 화면의 메시가 다 불러와졌는지
local notReady = ""
local function meshesReady(root: Instance): boolean
	for _, d in root:GetDescendants() do
		if d:IsA("MeshPart") and d.Transparency < 1 and d.MeshId ~= "" then
			local st = ContentProvider:GetAssetFetchStatus(d.MeshId)
			if st ~= Enum.AssetFetchStatus.Success then
				notReady = d.Name .. " " .. st.Name .. " " .. d.MeshId
				return false
			end
		end
	end
	return true
end


local gui = Instance.new("ScreenGui")
gui.Name = "JumpScare"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.DisplayOrder = 50
gui.Enabled = false

local back = Instance.new("Frame")
back.Size = UDim2.fromScale(1, 1)
back.BackgroundColor3 = Color3.new(0, 0, 0)
back.BorderSizePixel = 0
back.Parent = gui

-- 가림막: 점프스케어 화면을 이 뒤에서 미리 그린다(숨긴 ViewportFrame 은 안 그려져 메시가 안 만들어지고, 보이는 순간 한 층씩 나타났다)
local cover = Instance.new("Frame")
cover.Name = "Cover"
cover.Size = UDim2.fromScale(1, 1)
cover.BackgroundColor3 = Color3.new(0, 0, 0)
cover.BorderSizePixel = 0
cover.ZIndex = 100
cover.Visible = false
cover.Parent = gui

local face = Instance.new("Frame")
face.Name = "Face"
face.AnchorPoint = Vector2.new(0.5, 0.5)
face.Position = UDim2.fromScale(0.5, 0.5)
face.Size = UDim2.fromScale(0.95, 0.95)
face.BackgroundTransparency = 1
face.Parent = back
local aspect = Instance.new("UIAspectRatioConstraint")
aspect.AspectRatio = 1
aspect.Parent = face
local scale = Instance.new("UIScale")
scale.Parent = face
-- 시안 그림 챕터 괴물: 그 괴물의 덮침 그림(정면)을 화면 가득
local creatureImg = Instance.new("ImageLabel")
creatureImg.Name = "Creature"
creatureImg.BackgroundTransparency = 1
creatureImg.AnchorPoint = Vector2.new(0.5, 0.5)
creatureImg.Position = UDim2.fromScale(0.5, 0.58)
creatureImg.Size = UDim2.fromScale(1.6, 1.6)
creatureImg.ScaleType = Enum.ScaleType.Fit
creatureImg.Visible = false
creatureImg.ZIndex = 5
creatureImg.Parent = face

gui.Parent = player:WaitForChild("PlayerGui")

local WHITE = Color3.new(1, 1, 1)

-- 메인 괴물: 괴물 머리와 똑같은 얼굴(공용 MonsterFaces). 기울어진 그대로 화면을 거의 채운다
local function draw(shape: number)
	for _, c in face:GetChildren() do
		if c:IsA("Frame") then
			c:Destroy()
		end
	end
	local size = face.AbsoluteSize.X
	if size < 10 then
		size = math.min(back.AbsoluteSize.X, back.AbsoluteSize.Y) * 0.95
	end
	local f = Faces.build(shape)
	local c, s = math.cos(math.rad(f.deg)), math.sin(math.rad(f.deg))
	local function rot(u: number, v: number): (number, number)
		u, v = u * f.scale, v * f.scale
		return u * c - v * s, u * s + v * c
	end
	-- 얼굴 전체가 들어가는 크기(혀·침까지)
	local minX, minY, maxX, maxY = math.huge, math.huge, -math.huge, -math.huge
	for _, l in f.lines do
		for _, q in l.pts do
			local x, y = rot(q[1], q[2])
			minX, minY, maxX, maxY = math.min(minX, x), math.min(minY, y), math.max(maxX, x), math.max(maxY, y)
		end
	end
	local cx, cy = (minX + maxX) / 2, (minY + maxY) / 2
	local k = 0.9 / math.max(maxX - minX, maxY - minY)
	local thick = math.max(4, size * 0.012)
	local function px(x: number, y: number): Vector2
		return Vector2.new((0.5 + (x - cx) * k) * size, (0.5 + (y - cy) * k) * size)
	end
	local function line(a: Vector2, b: Vector2, w: number, color: Color3?)
		local d = b - a
		local fr = Instance.new("Frame")
		fr.BackgroundColor3 = color or WHITE
		fr.BorderSizePixel = 0
		fr.AnchorPoint = Vector2.new(0.5, 0.5)
		fr.Position = UDim2.fromOffset((a.X + b.X) / 2, (a.Y + b.Y) / 2)
		fr.Size = UDim2.fromOffset(d.Magnitude + w, w)
		fr.Rotation = math.deg(math.atan2(d.Y, d.X))
		fr.Parent = face
	end
	for _, l in f.lines do
		local w = thick * math.clamp(l.r / 0.03, 0.4, 1)
		local n = #l.pts
		for i = 1, (if l.closed then n else n - 1) do
			local a, b = l.pts[i], l.pts[i % n + 1]
			local ax, ay = rot(a[1], a[2])
			local bx, by = rot(b[1], b[2])
			line(px(ax, ay), px(bx, by), w, l.tint) -- 이빨은 붉은색
		end
	end
	for _, e in f.circles do
		local x, y = rot(e.u, e.v)
		local p = px(x, y)
		local d = math.max(e.rad * f.scale * k * size * 2, thick * 1.5)
		local fr = Instance.new("Frame")
		fr.AnchorPoint = Vector2.new(0.5, 0.5)
		fr.Position = UDim2.fromOffset(p.X, p.Y)
		fr.Size = UDim2.fromOffset(d, d)
		local corner = Instance.new("UICorner")
		corner.CornerRadius = UDim.new(1, 0)
		corner.Parent = fr
		if e.pupil then
			-- 눈동자: 꽉 찬 점
			fr.BackgroundColor3 = WHITE
			fr.BorderSizePixel = 0
		else
			fr.BackgroundTransparency = 1
			local st = Instance.new("UIStroke")
			st.Color = WHITE
			st.Thickness = thick * 0.8
			st.Parent = fr
		end
		fr.Parent = face
	end
end

-- 도플갱어: 둥근 머리의 빛나는 두 눈 + 머리에서 배까지 세로로 벌어진 입(양쪽 이빨), 솟은 어깨
-- (좌표는 Monster.luau 도플갱어 시안과 같은 그림에서 가져와, 머리~가슴이 화면을 채우게 맞춘다)
local function drawDoppel()
	for _, c in face:GetChildren() do
		if c:IsA("Frame") then
			c:Destroy()
		end
	end
	local size = face.AbsoluteSize.X
	if size < 10 then
		size = math.min(back.AbsoluteSize.X, back.AbsoluteSize.Y) * 0.95
	end
	local thick = math.max(4, size * 0.011)
	local function px(x: number, y: number): Vector2
		-- 시안 픽셀(가운데 x=130, 화면 가운데 y=234) → 화면
		return Vector2.new((0.5 + (x - 130) / 190) * size, (0.5 + (y - 234) / 190) * size)
	end
	local function line(ax: number, ay: number, bx: number, by: number, w: number?)
		local a, b = px(ax, ay), px(bx, by)
		local d = b - a
		local f = Instance.new("Frame")
		f.BackgroundColor3 = WHITE
		f.BorderSizePixel = 0
		f.AnchorPoint = Vector2.new(0.5, 0.5)
		f.Position = UDim2.fromOffset((a.X + b.X) / 2, (a.Y + b.Y) / 2)
		f.Size = UDim2.fromOffset(d.Magnitude + (w or thick), w or thick)
		f.Rotation = math.deg(math.atan2(d.Y, d.X))
		f.Parent = face
	end
	local function bez(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, n: number, w: number?)
		local px0, py0 = x0, y0
		for i = 1, n do
			local t = i / n
			local u = 1 - t
			local x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3
			local y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3
			line(px0, py0, x, y, w)
			px0, py0 = x, y
		end
	end
	local function dot(x: number, y: number, r: number)
		local c = px(x, y)
		local f = Instance.new("Frame")
		f.BackgroundColor3 = WHITE
		f.AnchorPoint = Vector2.new(0.5, 0.5)
		f.Position = UDim2.fromOffset(c.X, c.Y)
		f.Size = UDim2.fromOffset(r * 2 * size / 190, r * 2 * size / 190)
		local corner = Instance.new("UICorner")
		corner.CornerRadius = UDim.new(1, 0)
		corner.Parent = f
		f.Parent = face
	end
	-- 머리
	bez(112, 186, 108, 160, 116, 146, 130, 146, 8)
	bez(130, 146, 144, 146, 152, 160, 148, 186, 8)
	bez(148, 186, 146, 198, 140, 206, 135, 207, 4)
	bez(112, 186, 114, 198, 120, 206, 125, 207, 4)
	-- 빛나는 두 눈(벌어진 입 양옆으로 밀려남)
	dot(118, 166, 4.2)
	dot(142, 166, 4.2)
	-- 어깨·목
	line(118, 204, 112, 218)
	line(142, 204, 148, 218)
	bez(112, 218, 98, 220, 86, 226, 78, 240, 4)
	bez(148, 218, 162, 220, 174, 226, 182, 240, 4)
	-- 세로로 벌어진 입(머리~배)
	bez(130, 160, 112, 192, 106, 236, 108, 270, 10)
	bez(108, 270, 110, 300, 118, 318, 130, 334, 6)
	bez(130, 334, 142, 318, 150, 300, 152, 270, 6)
	bez(152, 270, 154, 236, 148, 192, 130, 160, 10)
	-- 이빨(양쪽 가장자리에서 안쪽으로)
	local rows = { { 120, 176 }, { 116, 190 }, { 113, 204 }, { 110, 218 }, { 109, 232 }, { 108, 246 }, { 108, 260 }, { 109, 274 }, { 111, 288 }, { 115, 302 }, { 120, 316 } }
	for k, t in rows do
		local len = 7 + (k % 2) * 3
		line(t[1], t[2], t[1] + len, t[2] + 2, thick * 0.7)
		line(260 - t[1], t[2], 260 - t[1] - len, t[2] + 2, thick * 0.7)
	end
end

-- 꽃괴물: 뾰족한 꽃잎 6장(바깥 가시)이 화면 가득 펼쳐지고 가운데 작은 눈 7개
local function drawFlower()
	for _, c in face:GetChildren() do
		if c:IsA("Frame") then
			c:Destroy()
		end
	end
	local size = face.AbsoluteSize.X
	if size < 10 then
		size = math.min(back.AbsoluteSize.X, back.AbsoluteSize.Y) * 0.95
	end
	local thick = math.max(4, size * 0.011)
	local function px(x: number, y: number): Vector2
		-- 꽃 가운데가 화면 가운데, 꽃잎 길이 62 가 화면 반쯤
		return Vector2.new((0.5 + x / 140) * size, (0.5 + y / 140) * size)
	end
	local function line(ax: number, ay: number, bx: number, by: number, w: number?)
		local a, b = px(ax, ay), px(bx, by)
		local d = b - a
		local fr = Instance.new("Frame")
		fr.BackgroundColor3 = WHITE
		fr.BorderSizePixel = 0
		fr.AnchorPoint = Vector2.new(0.5, 0.5)
		fr.Position = UDim2.fromOffset((a.X + b.X) / 2, (a.Y + b.Y) / 2)
		fr.Size = UDim2.fromOffset(d.Magnitude + (w or thick), w or thick)
		fr.Rotation = math.deg(math.atan2(d.Y, d.X))
		fr.Parent = face
	end
	local function bez(p0: { number }, p1: { number }, p2: { number }, p3: { number }, n: number, w: number?)
		local ax, ay = p0[1], p0[2]
		for i = 1, n do
			local t = i / n
			local u = 1 - t
			local x = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
			local y = u * u * u * p0[2] + 3 * u * u * t * p1[2] + 3 * u * t * t * p2[2] + t * t * t * p3[2]
			line(ax, ay, x, y, w)
			ax, ay = x, y
		end
	end
	local function dot(x: number, y: number, r: number)
		local c = px(x, y)
		local fr = Instance.new("Frame")
		fr.BackgroundColor3 = WHITE
		fr.AnchorPoint = Vector2.new(0.5, 0.5)
		fr.Position = UDim2.fromOffset(c.X, c.Y)
		fr.Size = UDim2.fromOffset(r * 2 * size / 140, r * 2 * size / 140)
		local corner = Instance.new("UICorner")
		corner.CornerRadius = UDim.new(1, 0)
		corner.Parent = fr
		fr.Parent = face
	end
	for k = 0, 5 do
		local a = math.rad(k * 60 + 30)
		local function R(x: number, y: number): { number }
			return { x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a) }
		end
		bez(R(-4, -6), R(-10, -24), R(-8, -46), R(0, -62), 8)
		bez(R(0, -62), R(8, -46), R(10, -24), R(4, -6), 8)
		local m0, m1 = R(0, -14), R(0, -52)
		line(m0[1], m0[2], m1[1], m1[2], thick * 0.6)
		for _, t in { { 6, -30, 11, -32 }, { 6, -40, 11, -43 }, { -6, -30, -11, -32 }, { -6, -40, -11, -43 } } do
			local q0, q1 = R(t[1], t[2]), R(t[3], t[4])
			line(q0[1], q0[2], q1[1], q1[2], thick * 0.7)
		end
	end
	for _, e in { { 0, 0, 3.4 }, { -8, -6, 2.3 }, { 8, -6, 2.3 }, { -10, 4, 2.1 }, { 10, 4, 2.1 }, { -3, 10, 1.8 }, { 3, 10, 1.8 } } do
		dot(e[1], e[2], e[3])
	end
end

-- 얼굴을 띄운다(이미 떠 있으면 무시). kind = "doppel" 이면 도플갱어 얼굴, "flower" 면 꽃괴물
local busy = false
export type Sprite = { url: string, offset: Vector2, size: Vector2 }

-- ── 3D 시안 괴물 점프스케어: 잡은 괴물의 몸(검정) + 흰 선 메시를 덮침 자세로 화면 가득. 빛 없음 ──
-- ViewportFrame 은 조명이 Ambient/LightColor 로만 정해진다: Ambient 흰색 + LightColor 검정 → 각 부품이 제 색 그대로(몸 검정, 선 흰색).
-- 바깥 테두리: 같은 몸을 흰색으로 그린 창을 몇 픽셀씩 어긋나게 뒤에 깔아 흰 외곽선(뷰포트에는 Highlight 가 안 그려진다)
local creatureView: Frame? = nil
-- 얼굴 클로즈업 카메라(창마다 하나): 멀리서 얼굴로 확 달려든다(play 가 매 프레임 거리를 바꾼다)
local faceCams: { Camera } = {}
local faceShot: { target: Vector3, dir: Vector3, up: Vector3, dist: number }? = nil
local function clearCreatureView()
	if creatureView then
		creatureView:Destroy()
		creatureView = nil
	end
	table.clear(faceCams)
	faceShot = nil
end
local function rigOf(id: string): any
	local folder = ReplicatedStorage.Shared:FindFirstChild("CreatureRigs")
	local ms = folder and (folder:FindFirstChild(id) or folder:FindFirstChild((string.gsub(id, "%l$", ""))))
	return if ms and ms:IsA("ModuleScript") then require(ms) :: any else nil
end
local function fxOf(id: string): any
	return CreatureFx[id] or CreatureFx[(string.gsub(id, "%l$", ""))]
end
-- 게임 좌표(rig·fx 자료) → 이 괴물 몸의 월드 좌표. 뼈(쉬는 자리) 셋으로 크기·자리를 맞추고, 다른 뼈들로 맞는지 확인한다
local function rigToWorld(model: Model, rig: any): ((Vector3) -> Vector3)?
	local bones: { [number]: Bone } = {}
	for _, d in model:GetDescendants() do
		if d:IsA("Bone") then
			local k = tonumber(string.match(d.Name, "^B(%d+)$"))
			if k then
				bones[k] = d
			end
		end
	end
	local C = rig.bones
	-- 기준 뼈: 있는 뼈 중 번호가 가장 작은 것(웨이트 없는 뼈는 로블록스가 빼므로 1번이 없을 수 있다)
	local k0: number? = nil
	for k in bones do
		if C and C[k] and (k0 == nil or k < k0) then
			k0 = k
		end
	end
	if not C or not k0 then
		JumpScare.lastFace = { ok = false, why = "no bones" }
		return nil
	end
	local ref = bones[k0 :: number]
	local part = ref:FindFirstAncestorWhichIsA("BasePart")
	if not part then
		JumpScare.lastFace = { ok = false, why = "bone has no part" }
		return nil
	end
	local function c(k: number): Vector3
		return Vector3.new(C[k][1], C[k][2], C[k][3])
	end
	local c0 = c(k0 :: number)
	-- 기준 뼈에서 가장 먼 뼈로 크기를 잰다
	local far, fd = nil :: number?, 0
	for k in bones do
		if C[k] then
			local d = (c(k) - c0).Magnitude
			if d > fd then
				far, fd = k, d
			end
		end
	end
	if not far or fd < 0.1 then
		JumpScare.lastFace = { ok = false, why = "no far bone" }
		return nil
	end
	local w0 = ref.WorldPosition
	local s = (bones[far :: number].WorldPosition - w0).Magnitude / fd
	local rot = part.CFrame.Rotation
	local function map(p: Vector3): Vector3
		return w0 + rot:VectorToWorldSpace((p - c0) * s)
	end
	-- 확인: 뼈 몇 개의 예상 자리와 실제 자리(몸 크기의 3% 안)
	local worst, n = 0, 0
	for k, b in bones do
		if C[k] and n < 16 then
			n += 1
			worst = math.max(worst, (map(c(k)) - b.WorldPosition).Magnitude)
		end
	end
	if worst > math.max(0.05, fd * s * 0.03) then
		JumpScare.lastFace = { ok = false, err = worst, why = "bone mismatch" }
		return nil
	end
	JumpScare.lastFace = { ok = true, err = worst, scale = s }
	return map
end
local function makeViewport(meshFolder: Instance, pose: { CFrame }?, mode: string, cam: CFrame): ViewportFrame
	local vp = Instance.new("ViewportFrame")
	vp.BackgroundTransparency = 1
	vp.Size = UDim2.fromScale(1, 1)
	vp.Ambient = Color3.new(1, 1, 1)
	vp.LightColor = Color3.new(0, 0, 0)
	local wm = Instance.new("WorldModel")
	wm.Parent = vp
	local copy = meshFolder:Clone()
	for _, d in copy:GetDescendants() do
		if d:IsA("WeldConstraint") then
			d:Destroy()
		elseif d:IsA("BasePart") then
			d.Anchored = true
			if d:IsA("MeshPart") then
				local isLine = string.find(d.Name, "Lines", 1, true) ~= nil or string.find(d.Name, "Outline", 1, true) ~= nil
				d.Transparency = if mode == "outline" and isLine then 1 else 0
				d.Material = Enum.Material.SmoothPlastic
				d.Color = if mode == "outline" then Color3.new(1, 1, 1) elseif isLine then Color3.fromRGB(245, 243, 236) else Color3.new(0, 0, 0)
			else
				d.Transparency = 1
			end
		elseif d:IsA("Bone") then
			local k = tonumber(string.match(d.Name, "^B(%d+)$"))
			d.Transform = if pose and k and pose[k] then pose[k] else CFrame.identity
		end
	end
	copy.Parent = wm
	local camera = Instance.new("Camera")
	camera.FieldOfView = if faceShot then 40 else 50
	camera.CFrame = cam
	camera.Parent = vp
	table.insert(faceCams, camera)
	vp.CurrentCamera = camera
	return vp
end
function JumpScare.buildCreature(model: Model, pose: { CFrame }?): boolean
	clearCreatureView()
	JumpScare.lastFace = nil
	local mesh = model:FindFirstChild("Mesh")
	local body: BasePart? = nil
	if mesh then
		for _, d in mesh:GetDescendants() do
			if d:IsA("MeshPart") and (body == nil or string.find(d.Name, "Body", 1, true)) then
				body = d
			end
		end
	end
	if not mesh or not body then
		return false
	end
	-- 얼굴만 화면 가득: 덮침 자세의 얼굴 자리(CreatureFx.face)를 얼굴이 바라보는 쪽 정면에서.
	-- 자료가 없거나 좌표가 안 맞으면 예전처럼 몸 위쪽 3분의 1을 앞에서
	local bcf, size = (body :: BasePart).CFrame, (body :: BasePart).Size
	local id = model:GetAttribute("Creature")
	local fx = if typeof(id) == "string" then fxOf(id) else nil
	local rig = if typeof(id) == "string" then rigOf(id) else nil
	local map = if fx and fx.face and rig then rigToWorld(model, rig) else nil
	if not map and not JumpScare.lastFace then
		JumpScare.lastFace = { ok = false, why = string.format("fx %s face %s rig %s id %s", tostring(fx ~= nil), tostring(fx and fx.face ~= nil), tostring(rig ~= nil), tostring(id)) }
	end
	local cam: CFrame
	if map and fx then
		local F = fx.face
		local target = map(Vector3.new(F.c[1], F.c[2], F.c[3]))
		local s = (map(Vector3.new(F.c[1] + 1, F.c[2], F.c[3])) - target).Magnitude
		-- 얼굴 자료(CreatureFx)는 서 있는 자세 기준 → 화면 속 괴물도 서 있는 자세(뼈 움직임 없음)로 그려 카메라와 늘 맞춘다
		local c0 = Vector3.new(F.c[1], F.c[2], F.c[3])
		local dir = (map(c0 + Vector3.new(F.n[1], F.n[2], F.n[3])) - target).Unit
		-- 화면 위쪽 = 얼굴의 위쪽 → 얼굴이 똑바로 서서 화면을 정면으로 본다
		local up = if F.u then (map(c0 + Vector3.new(F.u[1], F.u[2], F.u[3])) - target) elseif math.abs(dir.Y) > 0.8 then -bcf.LookVector else Vector3.yAxis
		up = (up - dir * up:Dot(dir)).Unit
		-- 시야 40°: 다가온 끝에서 얼굴 반지름이 화면 반 높이의 약 70%(잘리지 않고 얼굴 전체가 꽉 차게)
		local dist = math.max(0.6, F.r * s / (math.tan(math.rad(20)) * 0.7))
		faceShot = { target = target, dir = dir, up = up, dist = dist }
		cam = CFrame.lookAt(target + dir * dist * 2.6, target, up)
		JumpScare.lastFace.dist = dist
		JumpScare.lastFace.r = F.r * s
	else
		local target = bcf * Vector3.new(0, size.Y * 0.22, 0)
		local dist = math.max(size.Y * 0.55, math.max(size.X, size.Z) * 0.9)
		cam = CFrame.lookAt(target + bcf.LookVector * dist + bcf.UpVector * size.Y * 0.04, target)
	end
	local holder = Instance.new("Frame")
	holder.Name = "CreatureView"
	holder.BackgroundTransparency = 1
	holder.AnchorPoint = Vector2.new(0.5, 0.5)
	holder.Position = UDim2.fromScale(0.5, 0.5)
	holder.Size = if faceShot then UDim2.fromScale(1, 1) else UDim2.fromScale(1.5, 1.5)
	holder.ZIndex = 5
	-- (흰 껍질 외곽선(Outline)이 있는 메시는 그것이 테두리를 그린다. 없는 예전 메시만 흰 실루엣을 어긋나게 깔아 테두리)
	local hasShell = mesh:FindFirstChild("Outline", true) ~= nil
	local vpose = if faceShot then nil else pose
	for _, o in (if hasShell then {} else { { -3, 0 }, { 3, 0 }, { 0, -3 }, { 0, 3 }, { -2, -2 }, { 2, 2 }, { -2, 2 }, { 2, -2 } }) do
		local vp = makeViewport(mesh, vpose, "outline", cam)
		vp.Position = UDim2.fromOffset(o[1], o[2])
		vp.ZIndex = 5
		vp.Parent = holder
	end
	local main = makeViewport(mesh, vpose, "art", cam)
	main.ZIndex = 6
	main.Parent = holder
	-- 얼굴 클로즈업은 화면 전체에(가운데 정사각형 틀에 그리면 얼굴보다 넓은 귀·머리카락·손이 틀 양옆에서 잘렸다)
	holder.Parent = if faceShot then back else face
	creatureView = holder
	return true
end

function JumpScare.play(scream: (() -> ())?, kind: string?, sprite: Sprite?, creatureModel: Model?, creaturePose: { CFrame }?)
	if busy then
		return
	end
	busy = true
	JumpScare.count += 1
	JumpScare.lastReveal = nil

	gui.Enabled = true
	clearCreatureView()
	-- (괴물 장면을 짓다 오류가 나도 검은 화면이 남지 않게: 실패하면 그림(sprite)으로)
	local has3D = false
	if creatureModel ~= nil then
		local ok, r = pcall(JumpScare.buildCreature, creatureModel :: Model, creaturePose)
		has3D = ok and r == true
		if not ok then
			warn("[JumpScare] creature view failed: " .. tostring(r))
			clearCreatureView()
		end
	end
	creatureImg.Visible = sprite ~= nil and not has3D
	if has3D then
		for _, c in face:GetChildren() do
			if c:IsA("Frame") and c.Name ~= "CreatureView" then
				c:Destroy()
			end
		end
		JumpScare.lastCreature = (creatureModel :: Model):GetAttribute("Creature")
	elseif sprite then
		for _, c in face:GetChildren() do
			if c:IsA("Frame") then
				c:Destroy()
			end
		end
		creatureImg.Image = sprite.url
		creatureImg.ImageRectOffset = sprite.offset
		creatureImg.ImageRectSize = sprite.size
	elseif kind == "doppel" then
		drawDoppel()
	elseif kind == "flower" then
		drawFlower()
	else
		draw(Faces.BONE)
	end
	JumpScare.lastKind = kind or "monster"
	local t0 = os.clock()
	local view = creatureView
	-- 3D 화면은 가림막 뒤에서 그리며 기다린다: 메시가 다 불러와진 뒤 몇 프레임 더 그려(GPU 에 다 올라간 뒤) 한 번에 걷는다
	local waiting = view ~= nil
	local readyFrames = 0
	cover.Visible = waiting
	if waiting and faceShot then
		for _, c in faceCams do
			c.CFrame = CFrame.lookAt(faceShot.target + faceShot.dir * faceShot.dist * 3, faceShot.target, faceShot.up)
		end
	end
	if not waiting and scream then
		task.spawn(scream)
	end
	local conn
	conn = RunService.RenderStepped:Connect(function()
		if waiting then
			if view and meshesReady(view) then
				readyFrames += 1
			end
			if readyFrames >= 3 or os.clock() - t0 > JumpScare.MaxWait then
				waiting = false
				cover.Visible = false
				JumpScare.lastReveal = { wait = os.clock() - t0, ready = readyFrames >= 3, why = if readyFrames >= 3 then nil else notReady }
				t0 = os.clock()
				if scream then
					task.spawn(scream)
				end
			else
				return
			end
		end
		local t = os.clock() - t0
		-- 확 다가온다(0.12초) → 세게 흔들림 → 살짝 커지며 사라진다
		local s = if t < 0.12 then 0.35 + (t / 0.12) * 0.9 else 1.25 + t * 0.15
		local shot = faceShot
		if shot then
			-- 얼굴 클로즈업: 화면 크기는 그대로 두고 카메라가 얼굴로 확 달려든다(멀리 → 아주 가까이) + 머리가 덜덜 떨림
			scale.Scale = 1
			local k = if t < 0.12 then 3 - 2 * (t / 0.12) ^ 0.6 elseif t < 0.22 then 1 + 0.06 * math.sin((t - 0.12) / 0.1 * math.pi) else 1 - math.min(0.12, (t - 0.22) * 0.12)
			local j = if t < 0.4 then 0.02 else 0.008
			local wob = Vector3.new((math.random() - 0.5) * j, (math.random() - 0.5) * j, 0) * shot.dist
			local cf = CFrame.lookAt(shot.target + shot.dir * shot.dist * k, shot.target, shot.up) * CFrame.new(wob)
			for _, c in faceCams do
				c.CFrame = cf
			end
		else
			scale.Scale = s
		end
		local shake = if shot then 0.006 elseif t < JumpScare.Duration * 0.8 then 0.025 else 0.008
		face.Position = UDim2.fromScale(0.5 + (math.random() - 0.5) * shake, 0.5 + (math.random() - 0.5) * shake)
		back.BackgroundColor3 = if t < 0.05 or (t > 0.25 and t < 0.29) then Color3.fromRGB(60, 60, 60) else Color3.new(0, 0, 0)
		if t >= JumpScare.Duration then
			conn:Disconnect()
			cover.Visible = false
			gui.Enabled = false
			clearCreatureView()
			face.Position = UDim2.fromScale(0.5, 0.5)
			busy = false
		end
	end)
end

function JumpScare.state()
	return { count = JumpScare.count, showing = gui.Enabled, kind = JumpScare.lastKind, creature = JumpScare.lastCreature, view3d = creatureView ~= nil, face = JumpScare.lastFace, reveal = JumpScare.lastReveal }
end

return JumpScare
