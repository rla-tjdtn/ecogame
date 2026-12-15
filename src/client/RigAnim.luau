--!strict
-- 3D 챕터 괴물(Rig = 4, 메시 있음): 시안 조각 몸을 그대로 옮긴 뼈 메시의 뼈(B1..Bn)를 디자인 자세 프레임으로 움직인다.
--  · 걷기 8장 / 추격 8장(실제 이동 거리로 위상 → 미끄러지지 않음), 서 있으면 걷기 0, 쫓다가 바로 앞이면 덮침
--  · 프레임 사이·자세 사이는 부드럽게 섞는다(미리 만든 CFrame 을 엔진 Lerp 로). 반 주기마다 걸음 소리(onStep)
-- 데이터: Shared/CreatureRigs/<id> (art/creatures/source/game/rig.js 가 만든다)
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local RigAnim = {}
RigAnim.onStep = nil :: ((Model, Vector3, number) -> ())?
RigAnim.stats = {} :: { [string]: { frames: number, steps: number, bones: number, err: string?, chaseMax: number? } }

-- 지금 음파에 드러나 있는가(Main 이 Reveal.active 로 채운다). 보이지 않는 동안에는 걸음 박자만 세고 뼈는 움직이지 않는다
RigAnim.culledFrames = 0 -- (측정) 화면 밖이라 뼈를 안 움직인 횟수
RigAnim.visible = nil :: ((Model) -> boolean)?

type Body = {
	model: Model,
	root: BasePart,
	R: any,
	fx: any,
	C: Compiled,
	bones: { Bone },
	hip: number,
	phase: number,
	moveW: number,
	tick: number?,
	radius: number,
	culled: boolean,
	chaseW: number,
	attackW: number,
	idleT: number,
	idleRate: number,
	stat: { frames: number, steps: number, bones: number, err: string?, chaseMax: number?, sounds: number? },
	look: { { ks: { number }, pivot: Vector3 } }?,
	lookSet: { [number]: boolean }?,
	lookM: { [number]: CFrame },
	lookYaw: number,
	lookPitch: number,
	lookW: number,
	notice: number, -- 추격이 막 시작됐다: 1 → 0(멈칫 웅크렸다 달려드는 짧은 강조)
	wasChase: boolean,
}
local bodies: { [Model]: Body } = {}

-- 괴물마다 발이 땅에 닿는 박자(game-fx.js): { walk = {{박자, 세기}}, chase = ... }. 빈 목록 = 떠다님(발소리 없음)
local DEFAULT_STEPS = { { 0, 0.7 }, { 0.5, 0.7 } } -- (자료 없는 괴물: 예전처럼 반 주기마다)
local CreatureFx = require(ReplicatedStorage.Shared:WaitForChild("CreatureFx")) :: any
local function rigData(id: string): any
	local folder = ReplicatedStorage.Shared:FindFirstChild("CreatureRigs")
	local ms = folder and folder:FindFirstChild(id)
	return if ms and ms:IsA("ModuleScript") then require(ms) :: any else nil
end

-- 디자인별 자세를 한 번만 CFrame 으로 바꿔 둔다(괴물 여러 마리가 같이 쓴다). 모든 자세에서 거의 안 움직이는 뼈는 static
type Compiled = { walk: { { CFrame } }, chase: { { CFrame } }, attack: { CFrame }, idle: { { CFrame } }?, attackSeq: { { CFrame } }?, live: { number }, static: { number } }
local compiled: { [string]: Compiled } = {}
local function toCF(f: { number }?): CFrame
	if not f then
		return CFrame.identity
	end
	local l = math.sqrt(f[1] * f[1] + f[2] * f[2] + f[3] * f[3] + f[4] * f[4])
	if l < 1e-6 then
		l = 1
	end
	return CFrame.new(f[5], f[6], f[7], f[1] / l, f[2] / l, f[3] / l, f[4] / l)
end
-- slice = true: 한 프레임에 SLICE 초 넘게 쓰지 않고 다음 프레임으로 넘긴다(미리 데우기 RigAnim.prewarm 이 쓴다)
local SLICE = 0.002
local function compile(id: string, R: any, slice: boolean?): Compiled
	local c = compiled[id]
	if c then
		return c
	end
	local nb = #R.bones
	local t0 = os.clock()
	local function pause()
		if slice and os.clock() - t0 > SLICE then
			task.wait()
			t0 = os.clock()
		end
	end
	local function conv(frames: { any }): { { CFrame } }
		local out = {}
		for i, fr in frames do
			local row = table.create(nb)
			for k = 1, nb do
				row[k] = toCF(fr[k])
			end
			out[i] = row
			pause()
		end
		return out
	end
	local walk, chase = conv(R.walk), conv(R.chase)
	local attack = conv({ R.attack })[1]
	-- 대기 8장(서 있을 때 숨 쉬듯 반복) · 덮침 연속 5장(예비 동작 → 덮침). 예전 데이터에는 없을 수 있다
	local idle = if R.idle then conv(R.idle) else nil
	local attackSeq = if R.attackSeq then conv(R.attackSeq) else nil
	local live, static = {}, {}
	for k = 1, nb do
		local base = walk[1][k]
		local moves = false
		local function far(cf: CFrame): boolean
			local d = base:ToObjectSpace(cf)
			local _, ang = d:ToAxisAngle()
			return d.Position.Magnitude > 0.004 or math.abs(ang) > 0.01
		end
		for i = 1, #walk do
			if far(walk[i][k]) or far(chase[i][k]) then
				moves = true
				break
			end
		end
		if not moves and far(attack[k]) then
			moves = true
		end
		for _, set in { idle or {}, attackSeq or {} } do
			for i = 1, #set do
				if not moves and far(set[i][k]) then
					moves = true
				end
			end
		end
		table.insert(if moves then live else static, k)
		if k % 16 == 0 then
			pause()
		end
	end
	if compiled[id] then
		return compiled[id] -- (나눠 만드는 사이 다른 곳에서 먼저 만들었다)
	end
	c = { walk = walk, chase = chase, attack = attack, idle = idle, attackSeq = attackSeq, live = live, static = static }
	compiled[id] = c
	return c
end

-- 미리 데우기: 괴물이 장에 생기면(아직 멀어도) 그 디자인의 리그 데이터 require + CFrame 변환을 대기열에서 한 종씩, 프레임당 2ms 씩 해 둔다.
-- (예전에는 괴물이 처음 170 스터드 안에 들어오는 프레임에 이 일이 한꺼번에 일어나 한 프레임이 90~170ms 걸렸다)
local warmQueue: { string } = {}
local warmSeen: { [string]: boolean } = {}
local warmFailed: { [string]: boolean } = {}
local warming = false
function RigAnim.prewarm(id: string)
	if warmSeen[id] or compiled[id] then
		return
	end
	warmSeen[id] = true
	table.insert(warmQueue, id)
	if warming then
		return
	end
	warming = true
	-- (defer: 부른 프레임 처리(괴물 애니메이션 루프) 안에서 큰 모듈을 require 하지 않게 — 그 프레임 끝에 한 종씩)
	task.defer(function()
		while #warmQueue > 0 do
			local wid = table.remove(warmQueue, 1) :: string
			if not compiled[wid] then
				local okR, R = pcall(rigData, wid) -- (큰 모듈 require: 한 프레임에 한 종만)
				task.wait()
				local okC, errC = false, if okR then "no rig data" else tostring(R)
				if okR and R then
					okC, errC = pcall(compile, wid, R, true)
				end
				if not okC then
					-- (데우기 실패: 영원히 '데우는 중'으로 남지 않게(다시 데우지는 않는다) 이유를 남긴다 — 몸 만들기가 직접 시도해 오류를 알린다)
					warmFailed[wid] = true
					RigAnim.why[wid] = "warm failed: " .. tostring(errC)
				end
				task.wait()
			end
		end
		warming = false
	end)
end
-- 아직 데우는 중인가(그동안 몸 만들기를 미룬다: 같은 일을 한 프레임에 다시 하지 않게)
function RigAnim.warming(id: string): boolean
	return warmSeen[id] == true and compiled[id] == nil and not warmFailed[id]
end

RigAnim.why = {} :: { [string]: string } -- (테스트) 몸 만들기 실패 이유
local function build(model: Model): Body?
	local root = model.PrimaryPart
	local id = model:GetAttribute("Creature")
	if not root or typeof(id) ~= "string" then
		return nil
	end
	if RigAnim.warming(id) then
		RigAnim.why[id] = "warming"
		return nil -- (미리 데우는 중: 끝나면 만든다)
	end
	local R = rigData(id)
	if not R then
		RigAnim.why[id] = "no rig data"
		return nil
	end
	local bones: { Bone } = {}
	for _, d in model:GetDescendants() do
		if d:IsA("Bone") then
			local k = tonumber(string.match(d.Name, "^B(%d+)$"))
			if k then
				bones[k] = d
			end
		end
	end
	-- (웨이트가 없는 뼈는 로블록스가 가져올 때 빼므로 개수가 적을 수 있다: 있는 뼈만 움직인다)
	local n = 0
	for _ in bones do
		n += 1
	end
	if n == 0 then
		local names = {}
		for _, d in model:GetDescendants() do
			if d:IsA("Bone") and #names < 5 then
				table.insert(names, d.Name)
			end
		end
		RigAnim.why[id] = "no B<n> bones (" .. table.concat(names, ",") .. ")"
		return nil -- (아직 복제되지 않음)
	end
	RigAnim.stats[id] = RigAnim.stats[id] or { frames = 0, steps = 0, bones = n }
	local C = compile(id, R)
	-- 움직이지 않는 뼈는 처음 한 번만 자리 잡는다
	for _, k in C.static do
		local bone = bones[k]
		if bone then
			bone.Transform = C.walk[1][k]
		end
	end
	-- 시선 추적 머리(rig.js 의 look): 머리 뼈 번호 + 머리 중심(뼈 부모 공간)
	local looks, lookSet = nil, nil
	if R.look then
		looks, lookSet = {}, {}
		for _, h in R.look do
			local ks = {}
			for _, k in h.bones do
				if bones[k] then
					table.insert(ks, k)
					lookSet[k] = true
				end
			end
			if #ks > 0 then
				-- (모델 크기를 바꿨으면 실제 뼈 자리/데이터 뼈 자리 비율만큼 머리 중심도)
				local rb = R.bones[ks[1]]
				local rest = Vector3.new(rb[1], rb[2], rb[3])
				local sc = if rest:Dot(rest) > 1e-4 then bones[ks[1]].CFrame.Position:Dot(rest) / rest:Dot(rest) else 1
				table.insert(looks, { ks = ks, pivot = Vector3.new(h.pivot[1], h.pivot[2], h.pivot[3]) * sc })
			end
		end
		if #looks == 0 then
			looks, lookSet = nil, nil
		end
	end
	-- (기준 자세: 움직이지 않는 머리 뼈는 이 값, 움직이는 뼈는 매 프레임 새 자세로 바뀐다 → 돌림이 쌓이지 않는다)
	local lookM = {}
	if lookSet then
		for k in lookSet do
			lookM[k] = C.walk[1][k]
		end
	end
	return {
		C = C,
		model = model,
		root = root,
		R = R,
		fx = CreatureFx[id] or CreatureFx[(string.gsub(id, "%l$", ""))],
		bones = bones,
		hip = (model:GetAttribute("Hip") :: number?) or 2,
		phase = math.random(),
		tick = math.random(0, 5),
		radius = (function()
			local bb = R.bounds
			if type(bb) ~= "table" then
				return 6
			end
			return Vector3.new(bb[4] - bb[1], bb[5] - bb[2], bb[6] - bb[3]).Magnitude / 2
		end)(),
		culled = false,
		moveW = 0,
		chaseW = 0,
		attackW = 0,
		idleT = math.random(),
		idleRate = 1 / (3.0 + math.random() * 1.2), -- (대기 한 번 들썩이는 데 3~4.2초, 마리마다 조금 다르게)
		stat = RigAnim.stats[id],
		look = looks,
		lookSet = lookSet,
		lookM = lookM,
		lookYaw = 0,
		lookPitch = 0,
		lookW = 0,
		notice = 0,
		wasChase = false,
	}
end

local function approach(cur: number, target: number, rate: number, dt: number): number
	return cur + (target - cur) * (1 - math.exp(-rate * dt))
end


-- 시선: 머리 뼈들을 머리 중심(지금 자세로 움직인 자리)을 축으로 대상 쪽으로 돌린다. 좌우 ±55°, 위아래 ±22°, 부드럽게 따라간다
local UP = Vector3.yAxis
local MAXYAW, MAXPITCH = math.rad(55), math.rad(22)
local LOOK_ON = false
local function applyLook(b: Body, target: Vector3?, w: number, rate: number, dt: number)
	local looks = b.look :: { { ks: { number }, pivot: Vector3 } }
	local bones, M = b.bones, b.lookM
	b.lookW = approach(b.lookW, if target then w else 0, rate * 0.6, dt)
	local first = bones[looks[1].ks[1]]
	local parent = first and first.Parent
	if not parent then
		return
	end
	local pw: CFrame = if parent:IsA("Bone") then (parent :: Bone).WorldCFrame elseif parent:IsA("BasePart") then (parent :: BasePart).CFrame else b.root.CFrame
	local yaw, pitch = 0, 0
	local fL = pw:VectorToObjectSpace(b.root.CFrame.LookVector)
	fL = Vector3.new(fL.X, 0, fL.Z)
	if target then
		local h = looks[1]
		local b0 = bones[h.ks[1]]
		local m0 = M[h.ks[1]]
		local pA = (b0.CFrame * m0):PointToWorldSpace(b0.CFrame:PointToObjectSpace(h.pivot))
		local d = pw:PointToObjectSpace(target) - pA
		local dH = Vector3.new(d.X, 0, d.Z)
		if fL.Magnitude > 1e-3 and dH.Magnitude > 1e-3 then
			local hl = dH.Magnitude
			local f1 = fL.Unit
			dH = dH.Unit
			fL = f1
			yaw = math.clamp(math.atan2(fL:Cross(dH).Y, fL:Dot(dH)), -MAXYAW, MAXYAW)
			pitch = math.clamp(math.atan2(d.Y, hl) * 0.6, -MAXPITCH, MAXPITCH)
		end
	end
	b.lookYaw = approach(b.lookYaw, yaw, rate, dt)
	b.lookPitch = approach(b.lookPitch, pitch, rate, dt)
	local lw = b.lookW
	if lw < 0.01 then
		for _, h in looks do
			for _, k in h.ks do
				bones[k].Transform = M[k]
			end
		end
		return
	end
	local fwd = CFrame.fromAxisAngle(UP, b.lookYaw * lw):VectorToWorldSpace(if fL.Magnitude > 1e-3 then fL.Unit else Vector3.zAxis)
	local side = Vector3.new(fwd.X, 0, fwd.Z):Cross(UP)
	local rot = CFrame.fromAxisAngle(if side.Magnitude > 1e-3 then side.Unit else Vector3.xAxis, b.lookPitch * lw) * CFrame.fromAxisAngle(UP, b.lookYaw * lw)
	for _, h in looks do
		local b0 = bones[h.ks[1]]
		local pA = (b0.CFrame * M[h.ks[1]]):PointToWorldSpace(b0.CFrame:PointToObjectSpace(h.pivot))
		local Rp = CFrame.new(pA) * rot * CFrame.new(-pA)
		for _, k in h.ks do
			local bone = bones[k]
			local m = M[k]
			bone.Transform = bone.CFrame:Inverse() * Rp * bone.CFrame * m
		end
	end
end

local function update(b: Body, dt: number)
	local R = b.R
	local v = b.root.AssemblyLinearVelocity
	local speed = Vector3.new(v.X, 0, v.Z).Magnitude
	local state = b.model:GetAttribute("State")
	local chasing = state == "Chase"
	local frozen = b.model:GetAttribute("Frozen") == true
	local near = math.huge
	local me = Players.LocalPlayer.Character
	local hrp = me and me:FindFirstChild("HumanoidRootPart") :: BasePart?
	if hrp then
		near = (hrp.Position - b.root.Position).Magnitude
	end
	b.moveW = approach(b.moveW, if frozen then 0 else math.clamp(speed / 2.5, 0, 1), 8, dt)
	b.chaseW = approach(b.chaseW, if chasing then 1 else 0, 3, dt)
	-- 추격 시작: 머리가 먼저 홱 돌고, 잠깐 웅크렸다(덮침 예비 자세) 풀리며 달려든다(0.7초)
	if chasing and not b.wasChase then
		b.notice = 1
	end
	b.wasChase = chasing
	b.notice = math.max(0, b.notice - dt / 0.7)
	local nz = b.notice
	local crouch = if nz > 0 then math.clamp((1 - nz) / 0.25, 0, 1) * math.clamp(nz / 0.45, 0, 1) * 0.55 else 0
	b.attackW = approach(b.attackW, if chasing and near < 6 then 1 else crouch, 6, dt)
	b.stat.chaseMax = math.max(b.stat.chaseMax or 0, b.chaseW)
	local before = b.phase
	if not frozen then
		b.phase = (b.phase + speed * dt / (R.stride * 2)) % 1
	end
	if speed > 0.5 and not frozen then
		local after = b.phase
		local wrapped = after < before
		if (before < 0.5 and after >= 0.5) or wrapped then
			b.stat.steps += 1 -- (걸음 주기 반 바퀴마다: 몸 움직임 시험용)
		end
		-- 발소리: 이 괴물 발이 실제로 땅에 닿는 박자마다(다리 수·뛰기·끌기에 맞게), 세기는 내딛는 높이 × 속도
		local fx = b.fx
		local list = if fx then (if b.chaseW > 0.5 then fx.chase else fx.walk) else nil
		if list == nil then
			list = DEFAULT_STEPS
		end
		if RigAnim.onStep and #list > 0 then
			local base = math.clamp(speed / 10, 0.3, 1.4)
			for _, e in list do
				local p = e[1]
				if (if wrapped then (p > before or p <= after) else (p > before and p <= after)) then
					b.stat.sounds = (b.stat.sounds or 0) + 1
					RigAnim.onStep(b.model, b.root.Position + Vector3.new(0, -(b.hip + 1), 0), base * (0.55 + 0.45 * e[2]))
				end
			end
		end
	end
	b.idleT = (b.idleT + dt * b.idleRate) % 1
	local vis = RigAnim.visible
	if vis and not vis(b.model) then
		b.stat.hidden = (b.stat.hidden or 0) + 1
		return -- (몸이 투명하다: 걸음 소리 박자와 섞기 비율만 이어 간다 → 드러나는 순간 자세가 튀지 않는다)
	end
	-- 거리별 갱신 간격(멀면 뼈를 덜 자주): 15 스터드 안 매 프레임, 15 밖 2프레임, 70 밖 3프레임, 140 밖 멈춤
	local cam = workspace.CurrentCamera
	local dist = if cam then (cam.CFrame.Position - b.root.Position).Magnitude else 0
	-- (가까운 괴물은 매 프레임: 2~3프레임마다 갱신하면 머리·얼굴이 뚝뚝 끊겨 보였다)
	local every = if dist > 140 then 0 elseif dist > 70 then 2 else 1
	if every == 0 then
		b.stat.far = (b.stat.far or 0) + 1
		return
	end
	-- 카메라 시야(+몸 크기 여유) 밖이면 뼈를 움직이지 않는다(걸음 박자·섞기 비율은 위에서 이미 이어 간다).
	-- 다시 시야에 들어오는 프레임에는 간격과 상관없이 바로 지금 자세로 맞춘다 → 튀지 않는다
	if cam and dist > b.radius + 2 then
		local rel = cam.CFrame:PointToObjectSpace(b.root.Position)
		local z = -rel.Z
		local r = b.radius * 1.3 + 1
		local off = z < -r
		if not off then
			local vs = cam.ViewportSize
			local tv = math.tan(math.rad(cam.FieldOfView) / 2)
			local th = tv * (if vs.Y > 0 then vs.X / vs.Y else 16 / 9)
			local zz = math.max(z, 0)
			off = math.abs(rel.X) > zz * th + r or math.abs(rel.Y) > zz * tv + r
		end
		if off then
			b.culled = true
			b.stat.off = (b.stat.off or 0) + 1
			RigAnim.culledFrames += 1
			return
		end
	end
	if b.culled then
		b.culled = false
		b.tick = 0
	else
		b.tick = ((b.tick or 0) + 1) % every
		if b.tick ~= 0 then
			return
		end
	end
	local n = #R.walk
	local f = b.phase * n
	local i0 = math.floor(f) % n + 1
	local i1 = i0 % n + 1
	local t = f - math.floor(f)
	local mw, cw, aw = b.moveW, b.chaseW, b.attackW
	-- 섞는 비율이 0·1 에 가까우면 그 섞기는 건너뛴다(대부분의 프레임: 걷기만, 또는 추격만)
	local E = 0.01
	local useW, useC = cw < 1 - E, cw > E
	local still = mw < 1 - E
	local moving = mw > E
	-- 엔진의 CFrame:Lerp 로 섞는다(Lua 숫자 섞기보다 훨씬 싸다). 움직이는 뼈(live)만
	local Cc = b.C
	-- (시선 추적이 꺼져 있으면 머리 뼈 자세를 따로 적어 둘 일이 없다: 뼈마다 표 찾기를 하지 않는다 — 결과 같음)
	local lookSet = if LOOK_ON then b.lookSet else nil
	local WC, CC, WS, CS, AT = Cc.walk, Cc.chase, Cc.walk[1], Cc.chase[1], Cc.attack
	local W0, W1, C0, C1 = WC[i0], WC[i1], CC[i0], CC[i1]
	local bones = b.bones
	local useA = aw > E
	-- 대기: 서 있을 때 기준 자세 = 대기 장면(없으면 걷기 첫 장)
	local ID = Cc.idle
	local nI = if ID then #ID else 0
	local fI = b.idleT * nI
	local j0 = if ID then math.floor(fI) % nI + 1 else 1
	local j1 = if ID then j0 % nI + 1 else 1
	local tI = fI - math.floor(fI)
	-- 덮침: 덮침 비율(0→1)로 연속 장면을 차례로 지나간다(예비 동작 → 덮침). 비율이 줄면 거꾸로 되돌아온다
	local AS = Cc.attackSeq
	local nA = if AS then #AS else 0
	local fA = if AS then math.clamp(aw, 0, 1) * (nA - 1) else 0
	local a0 = math.floor(fA) + 1
	local a1 = math.min(a0 + 1, nA)
	local tA = fA - math.floor(fA)
	local wA = math.clamp(aw / 0.2, 0, 1)
	for _, k in Cc.live do
		local bone = bones[k]
		if bone then
			local m: CFrame
			if moving then
				if useW and useC then
					m = W0[k]:Lerp(W1[k], t):Lerp(C0[k]:Lerp(C1[k], t), cw)
				elseif useC then
					m = C0[k]:Lerp(C1[k], t)
				else
					m = W0[k]:Lerp(W1[k], t)
				end
			end
			if still then
				local stand = if ID then ID[j0][k]:Lerp(ID[j1][k], tI) else WS[k]
				local s0 = if useW and useC then stand:Lerp(CS[k], cw) elseif useC then CS[k] else stand
				-- (거의 서 있으면 걷기 자세는 섞어도 보이지 않는다: 계산하지 않는다)
				m = if moving then s0:Lerp(m, mw) else s0
			end
			if useA then
				if AS then
					m = m:Lerp(AS[a0][k]:Lerp(AS[a1][k], tA), wA)
				else
					m = m:Lerp(AT[k], aw)
				end
			end
			bone.Transform = m
			if lookSet and lookSet[k] then
				b.lookM[k] = m
			end
		end
	end
	-- (시선 추적은 끔: 머리 뼈만 따로 돌리면 목·머리 안에서 뼈 몫이 갈린 정점이 늘어나 걸을 때 머리가 늘었다 줄었다 했다.
	--  qa-look.js: 55°에서 28종 모두 0.2~1.4 늘어남, 20°로 줄여도 0.4~0.9. 머리 움직임은 괴물별 특징 동작(motion/<id>.js, 찢어짐 검사 통과)만 쓴다)
	if LOOK_ON and b.look and dist < 70 then
		-- 쫓을 때(또는 바로 가까이): 그 사람 쪽 / 소리를 들었으면(4초) 그 자리 쪽
		local target: Vector3? = nil
		local w, rate = 0, 6
		if hrp and (chasing or near < 18) and not frozen then
			target, w = hrp.Position + Vector3.new(0, 1.5, 0), if chasing then 1 else 0.7
			rate = if b.notice > 0 then 16 else 7
		else
			local heard = b.model:GetAttribute("Heard")
			local focus = b.model:GetAttribute("Focus")
			if typeof(focus) == "Vector3" and typeof(heard) == "number" and os.clock() - heard < 4 then
				target, w, rate = focus, 0.8, 5
			end
		end
		applyLook(b, target, w * (1 - 0.6 * b.attackW), rate, dt * every)
	end
	b.stat.frames += 1
end

-- (점프스케어) 이 디자인의 덮침 자세: 뼈 번호 → Transform
function RigAnim.attackPose(id: string): { CFrame }?
	local R = rigData(id)
	if not R then
		return nil
	end
	return compile(id, R).attack
end

local hasCache: { [Model]: { t: number, v: boolean } } = {}
function RigAnim.has(model: Model): boolean
	local b = bodies[model]
	if b and b.root == model.PrimaryPart then
		return true -- (매 프레임 자손을 훑지 않는다)
	end
	-- (메시가 없다는 답도 1초 기억: 시안 그림 괴물마다 매 프레임 재귀 검색하지 않게)
	local c = hasCache[model]
	local now = os.clock()
	if c and now - c.t < 1 then
		return c.v
	end
	local v = model:FindFirstChild("Mesh", true) ~= nil
	hasCache[model] = { t = now, v = v }
	return v
end

local failedAt: { [Model]: number } = {} -- (몸 만들기 실패: 1초 동안 다시 훑지 않는다)
function RigAnim.step(model: Model, dt: number)
	local b = bodies[model]
	if not b or b.root ~= model.PrimaryPart then
		local f = failedAt[model]
		if f and os.clock() - f < 1 then
			return
		end
		local okB, nbOrErr = pcall(build, model)
		local nb = if okB then nbOrErr else nil
		if not okB then
			RigAnim.why[tostring(model:GetAttribute("Creature"))] = "build error: " .. tostring(nbOrErr)
		end
		if not nb then
			failedAt[model] = os.clock()
			return
		end
		failedAt[model] = nil
		bodies[model] = nb
		b = nb
	end
	local ok, err = pcall(update, b :: Body, dt)
	if not ok then
		(b :: Body).stat.err = tostring(err)
	end
end

function RigAnim.cleanup()
	for m in failedAt do
		if not m.Parent then
			failedAt[m] = nil
		end
	end
	for m in hasCache do
		if not m.Parent then
			hasCache[m] = nil
		end
	end
	for m in bodies do
		if not m.Parent then
			bodies[m] = nil
		end
	end
end

function RigAnim.reset()
	for _, st in RigAnim.stats do
		st.frames, st.steps, st.chaseMax, st.hidden, st.far, st.off = 0, 0, 0, 0, 0, 0
	end
end

return RigAnim
