--!strict
-- 음파 렌더링용 월드 데이터(클라이언트). 스테이지가 로드되면 한 번만 만든다(매 프레임 다시 스캔하지 않음).
--   1) 윤곽선 선분: SonarRenderable 태그 파트의 모서리 → 같은 평면 이음매·묻힌 모서리 제거 → 짧게 분할
--   2) 전파 격자: 소리를 막는 구조물을 복셀(CellSize)로 칠한 점유 격자. 닫힌 문은 열고 닫을 때 갱신.
--   3) 선분 ↔ 복셀 연결: 각 선분은 가까운 빈 복셀을 통해 음파를 받는다(벽 너머 복셀은 거리 제한으로 제외).

local CollectionService = game:GetService("CollectionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Geo = require(ReplicatedStorage.Shared.SonarGeometry)

local S = Config.Sonar
local TAGS = Config.Tags

local World = {}
World.ready = false
World.buildId = 0
World.stage = nil :: Folder?

-- 정적 선분
World.SA = {} :: { Vector3 }
World.SB = {} :: { Vector3 }
World.SM = {} :: { Vector3 }
World.segCount = 0
World.buildSeconds = 0
World.buildCpu = 0
World.culled = 0
World.unattached = 0
World.cellSegs = {} :: { [number]: { number } }
-- 보는 위치에 따라 선이 바뀌는 정적 파트(원통·구): 위치·크기·모양을 빌드할 때 한 번만 읽어 두고,
-- 그 선이 음파를 받을 수 있는 구역(복셀 4칸 = 8스터드)마다 번호를 적어 둔다 → 파동이 그 구역에 들어갈 때만 계산한다
World.viewParts = {} :: { BasePart }
World.viewCF = {} :: { CFrame }
World.viewSize = {} :: { Vector3 }
World.viewBall = {} :: { boolean }
World.viewBlocks = {} :: { [number]: { number } }
-- (소품 메시는 파트 하나에 실루엣 항목이 여럿: 항목마다 고유 키(선 번호가 겹치지 않게)·원뿔대 비율)
World.viewKey = {} :: { [number]: any }
World.viewTaper = {} :: { [number]: number }
-- (이어진 관: 같은 소품의 원통 항목이 끝을 맞대면 a 끝·b 끝의 이웃(+j = j 의 a 끝, -j = b 끝) — 실루엣 선 끝을 이음에서 맞춘다, World.silhouette)
World.viewPrev = {} :: { [number]: number }
World.viewNext = {} :: { [number]: number }
-- (시험·진단) 정적 선분마다 어느 파트의 선인가, 합친 토막 수, 뺀 잡선 수
World.SPart = {} :: { BasePart }
World.merged = 0
World.isolatedDropped = 0
World.runCount = 0
World.BLOCK = 4
World.bnx, World.bny, World.bnz = 0, 0, 0
-- 격자
World.cs = S.CellSize
World.origin = Vector3.zero
World.nx, World.ny, World.nz = 0, 0, 0
World.occ = buffer.create(1)
World.doors = {} :: { { model: Model, cells: { number }, blocked: boolean, conn: RBXScriptConnection? } }

local function vkey(x: number, y: number, z: number): number
	return (x + 512) + (y + 64) * 1024 + (z + 512) * 1024 * 128
end

-- ── 판정 도우미 ──
local function isDynamic(inst: Instance, stage: Instance?): boolean
	local cur: Instance? = inst
	while cur and cur ~= stage and cur ~= workspace do
		if cur:GetAttribute(TAGS.Dynamic) == true then
			return true
		end
		cur = cur.Parent
	end
	return false
end

-- 태그가 붙은 인스턴스(파트 또는 모델)의 파트들
local function taggedParts(tag: string, within: Instance): { BasePart }
	local out = {}
	for _, inst in CollectionService:GetTagged(tag) do
		if inst:IsDescendantOf(within) then
			if inst:IsA("BasePart") then
				table.insert(out, inst)
			else
				for _, d in inst:GetDescendants() do
					if d:IsA("BasePart") then
						table.insert(out, d)
					end
				end
			end
		end
	end
	return out
end

local function blocksSound(p: BasePart): boolean
	local b = p:GetAttribute("SonarBlocks")
	if type(b) == "boolean" then
		return b
	end
	if not p.CanCollide or p.Transparency >= 1 then
		return false
	end
	local s = p.Size
	local dims = { s.X, s.Y, s.Z }
	table.sort(dims)
	return dims[1] >= 0.9 and dims[2] >= 0.9
end

-- ── 격자 ──
function World.index(x: number, y: number, z: number): number
	return x + World.nx * (y + World.ny * z) + 1
end

function World.coords(idx: number): (number, number, number)
	local c = idx - 1
	local nx, ny = World.nx, World.ny
	local x = c % nx
	local t = c // nx
	return x, t % ny, t // ny
end

function World.cellCenter(idx: number): Vector3
	local x, y, z = World.coords(idx)
	local cs = World.cs
	return World.origin + Vector3.new((x + 0.5) * cs, (y + 0.5) * cs, (z + 0.5) * cs)
end

function World.cellOf(p: Vector3): (number?, number?, number?)
	local r = (p - World.origin) / World.cs
	local x, y, z = math.floor(r.X), math.floor(r.Y), math.floor(r.Z)
	if x < 0 or y < 0 or z < 0 or x >= World.nx or y >= World.ny or z >= World.nz then
		return nil, nil, nil
	end
	return x, y, z
end

function World.free(idx: number): boolean
	return buffer.readu8(World.occ, idx - 1) == 0
end

local function addOcc(idx: number, delta: number)
	local v = buffer.readu8(World.occ, idx - 1) + delta
	buffer.writeu8(World.occ, idx - 1, math.clamp(v, 0, 255))
end

-- 파트가 겹치는 복셀 목록(분리축: 파트 축 기준, 보수적)
local function rasterCells(cf: CFrame, size: Vector3): { number }
	local out = {}
	local cs = World.cs
	local h = cs / 2
	local X, Y, Z = cf.XVector, cf.YVector, cf.ZVector
	local ex = h * (math.abs(X.X) + math.abs(X.Y) + math.abs(X.Z))
	local ey = h * (math.abs(Y.X) + math.abs(Y.Y) + math.abs(Y.Z))
	local ez = h * (math.abs(Z.X) + math.abs(Z.Y) + math.abs(Z.Z))
	local hx, hy, hz = size.X / 2 + ex - 0.01, size.Y / 2 + ey - 0.01, size.Z / 2 + ez - 0.01
	-- 월드 AABB
	local ax = math.abs(X.X) * size.X / 2 + math.abs(Y.X) * size.Y / 2 + math.abs(Z.X) * size.Z / 2
	local ay = math.abs(X.Y) * size.X / 2 + math.abs(Y.Y) * size.Y / 2 + math.abs(Z.Y) * size.Z / 2
	local az = math.abs(X.Z) * size.X / 2 + math.abs(Y.Z) * size.Y / 2 + math.abs(Z.Z) * size.Z / 2
	local p = cf.Position
	local o = World.origin
	local x0 = math.max(0, math.floor((p.X - ax - o.X) / cs))
	local x1 = math.min(World.nx - 1, math.floor((p.X + ax - o.X) / cs))
	local y0 = math.max(0, math.floor((p.Y - ay - o.Y) / cs))
	local y1 = math.min(World.ny - 1, math.floor((p.Y + ay - o.Y) / cs))
	local z0 = math.max(0, math.floor((p.Z - az - o.Z) / cs))
	local z1 = math.min(World.nz - 1, math.floor((p.Z + az - o.Z) / cs))
	local Xx, Xy, Xz, Yx, Yy, Yz, Zx, Zy, Zz = X.X, X.Y, X.Z, Y.X, Y.Y, Y.Z, Z.X, Z.Y, Z.Z
	local px, py, pz, ox, oy, oz = p.X, p.Y, p.Z, o.X, o.Y, o.Z
	local nx, ny = World.nx, World.ny
	for z = z0, z1 do
		local dz = oz + (z + 0.5) * cs - pz
		for y = y0, y1 do
			local dy = oy + (y + 0.5) * cs - py
			for x = x0, x1 do
				local dx = ox + (x + 0.5) * cs - px
				if math.abs(dx * Xx + dy * Xy + dz * Xz) < hx and math.abs(dx * Yx + dy * Yy + dz * Yz) < hy and math.abs(dx * Zx + dy * Zy + dz * Zz) < hz then
					table.insert(out, x + nx * (y + ny * z) + 1)
				end
			end
		end
	end
	return out
end

-- mid 근처에서 음파를 받을 수 있는 빈 복셀들
function World.attachCells(mid: Vector3): { number }
	local out = {}
	-- (매우 자주 불린다: Vector3 를 만들지 않고 숫자로만 계산)
	local o, cs = World.origin, World.cs
	local ox, oy, oz = o.X, o.Y, o.Z
	local mx, my, mz = mid.X, mid.Y, mid.Z
	local nx, ny, nz = World.nx, World.ny, World.nz
	local x, y, z = math.floor((mx - ox) / cs), math.floor((my - oy) / cs), math.floor((mz - oz) / cs)
	if x < 0 or y < 0 or z < 0 or x >= nx or y >= ny or z >= nz then
		return out
	end
	local occ = World.occ
	local lim = S.AttachDistance * S.AttachDistance
	for zz = math.max(0, z - 1), math.min(nz - 1, z + 1) do
		local cz = oz + (zz + 0.5) * cs - mz
		for yy = math.max(0, y - 1), math.min(ny - 1, y + 1) do
			local cy = oy + (yy + 0.5) * cs - my
			local base = nx * (yy + ny * zz)
			for xx = math.max(0, x - 1), math.min(nx - 1, x + 1) do
				local cx = ox + (xx + 0.5) * cs - mx
				if cx * cx + cy * cy + cz * cz <= lim and buffer.readu8(occ, xx + base) == 0 then
					table.insert(out, xx + base + 1)
				end
			end
		end
	end
	return out
end

-- 가까운 빈 칸이 없을 때: 2칸(최대 4.6스터드) 안, 바깥 방향(out) 쪽 빈 칸 중 가장 가까운 것(거의 같은 거리면 함께)
function World.attachFar(mid: Vector3, out: Vector3?): { number }
	local res = {}
	local o, cs = World.origin, World.cs
	local nx, ny, nz = World.nx, World.ny, World.nz
	local x, y, z = math.floor((mid.X - o.X) / cs), math.floor((mid.Y - o.Y) / cs), math.floor((mid.Z - o.Z) / cs)
	local occ = World.occ
	local best = 4.6 * 4.6
	local found: { { number } } = {}
	for zz = math.max(0, z - 2), math.min(nz - 1, z + 2) do
		for yy = math.max(0, y - 2), math.min(ny - 1, y + 2) do
			local base = nx * (yy + ny * zz)
			for xx = math.max(0, x - 2), math.min(nx - 1, x + 2) do
				if buffer.readu8(occ, xx + base) == 0 then
					local c = o + Vector3.new((xx + 0.5) * cs, (yy + 0.5) * cs, (zz + 0.5) * cs)
					local v = c - mid
					local d2 = v:Dot(v)
					if d2 <= best + 1.5 and (not out or v:Dot(out) > 0) then
						table.insert(found, { xx + base + 1, d2 })
						best = math.min(best, d2)
					end
				end
			end
		end
	end
	for _, f in found do
		if f[2] <= best + 1.5 then
			table.insert(res, f[1])
		end
	end
	return res
end

-- 실루엣·움직이는 부품 선 조각이 음파를 받을 칸: 가까운 빈 칸, 없으면 보이는 쪽(out = 조각에서 카메라 쪽) 2칸 안
-- (예전에는 가까운 칸만 봐서 벽·바닥·다른 소품에 붙은 원통 실루엣 조각이 영영 안 켜져 탱크 윤곽이 군데군데 끊겼다)
function World.attachView(m: Vector3, out: Vector3?): { number }
	local c = World.attachCells(m)
	if #c == 0 then
		c = World.attachFar(m, out)
	end
	return c
end

-- ── 원통·원뿔대·구 실루엣(보는 위치 cam) ──
local function silOf(i: number, cam: Vector3, out: Geo.EdgeList)
	local cf, size = World.viewCF[i], World.viewSize[i]
	local taper = World.viewTaper[i]
	if World.viewBall[i] then
		Geo.ballSilhouette(cf, size, cam, out)
	elseif taper then
		Geo.coneSilhouette(cf, size, taper, cam, out)
	else
		Geo.cylinderSilhouette(cf, size, cam, out)
	end
end
local jointList = Geo.newList()
-- 항목 i 의 실루엣을 out 에 더한다. 이어진 관이면 이음마다 이웃 원통 실루엣 끝과 같은 점(두 끝의 가운데를 관 표면으로)으로 맞춘다
-- (예전에는 꺾인 관의 마디마다 두 원통 실루엣 끝이 어긋나 선이 끊기거나 엇갈려 여러 줄 겹친 띠처럼 보였다)
function World.silhouette(i: number, cam: Vector3, out: Geo.EdgeList)
	local n0 = out.n
	silOf(i, cam, out)
	local prev, nxt = World.viewPrev[i], World.viewNext[i]
	-- (실루엣 2줄, 가는 원통이면 끝막음 짧은 선 2줄이 더: n0+3 = a 끝, n0+4 = b 끝)
	local got = out.n - n0
	if (got ~= 2 and got ~= 4) or not (prev or nxt) then
		return
	end
	local cf, size = World.viewCF[i], World.viewSize[i]
	local r1 = math.min(size.Y, size.Z) / 2
	local hx = size.X / 2
	for side = 1, 2 do
		-- side 1 = 내 a 끝(-hx, out.A), 2 = 내 b 끝(+hx, out.B). 이웃 번호: +j 면 j 의 a 끝, -j 면 b 끝이 이음
		local link = if side == 1 then prev else nxt
		if link then
			local nb = math.abs(link)
			local theirB = link < 0
			jointList.n = 0
			silOf(nb, cam, jointList)
			if jointList.n >= 2 then
				local ncf, nsize = World.viewCF[nb], World.viewSize[nb]
				local mine = if side == 1 then cf * Vector3.new(-hx, 0, 0) else cf * Vector3.new(hx, 0, 0)
				local theirs = if theirB then ncf * Vector3.new(nsize.X / 2, 0, 0) else ncf * Vector3.new(-nsize.X / 2, 0, 0)
				local J = (mine + theirs) / 2
				-- 이음 쪽 끝막음 선은 관 속이라 그리지 않는다(길이 0 → 조각을 만들지 않는다)
				if got == 4 then
					out.A[n0 + 2 + side] = J
					out.B[n0 + 2 + side] = J
				end
				local r = if side == 1 then r1 else r1 * (World.viewTaper[i] or 1)
				local Q1 = if theirB then jointList.B[1] else jointList.A[1]
				local Q2 = if theirB then jointList.B[2] else jointList.A[2]
				for k = n0 + 1, n0 + 2 do
					local P = if side == 1 then out.A[k] else out.B[k]
					local Q = if (Q1 - P).Magnitude <= (Q2 - P).Magnitude then Q1 else Q2
					if (Q - P).Magnitude < r * 1.6 then
						local M = (P + Q) / 2
						local v = M - J
						if v.Magnitude > 1e-4 then
							M = J + v.Unit * r
						end
						if side == 1 then
							out.A[k] = M
						else
							out.B[k] = M
						end
					end
				end
			end
		end
	end
end

-- ── 문(닫히면 막고 열리면 통과) ──
local function refreshDoor(d)
	local open = d.model:GetAttribute("Open") == true
	local want = not open
	if want ~= d.blocked then
		for _, idx in d.cells do
			addOcc(idx, if want then 1 else -1)
		end
		d.blocked = want
	end
end

-- ── 구역(복셀 4칸) ──
-- 가운데 p, 반폭 (hx, hy, hz) 인 상자(음파를 받는 거리만큼 넓힌다)에 걸치는 구역마다 fn(구역 번호)
function World.eachBlock(p: Vector3, hx: number, hy: number, hz: number, fn: (b: number) -> ())
	local o, size = World.origin, World.cs * World.BLOCK
	local pad = S.AttachDistance + 0.1
	local bnx, bny, bnz = World.bnx, World.bny, World.bnz
	local x0 = math.clamp((p.X - hx - pad - o.X) // size, 0, bnx - 1)
	local x1 = math.clamp((p.X + hx + pad - o.X) // size, 0, bnx - 1)
	local y0 = math.clamp((p.Y - hy - pad - o.Y) // size, 0, bny - 1)
	local y1 = math.clamp((p.Y + hy + pad - o.Y) // size, 0, bny - 1)
	local z0 = math.clamp((p.Z - hz - pad - o.Z) // size, 0, bnz - 1)
	local z1 = math.clamp((p.Z + hz + pad - o.Z) // size, 0, bnz - 1)
	for z = z0, z1 do
		for y = y0, y1 do
			for x = x0, x1 do
				fn(x + bnx * (y + bny * z))
			end
		end
	end
end

-- 움직이는 대상(문, 괴물, 다른 플레이어 캐릭터)
-- 움직이는 파트: 스테이지 안(문·서랍·뚜껑)은 빌드할 때 모아 두고, 괴물은 모델마다 한 번만 모은다
-- (예전처럼 음파마다 태그된 파트 전부를 훑으면 큰 맵에서 한 번에 수십~수백 ms 가 걸린다)
World.stageDynamics = {} :: { BasePart }
-- (도플갱어는 몸이 바뀐다: 사람 → 괴물, 틈 ↔ 벌어진 입. 바뀔 때마다 BodyVersion 이 올라가면 다시 모은다)
local monsterParts: { [Model]: { BasePart } } = setmetatable({}, { __mode = "k" }) :: any
local monsterVer: { [Model]: number } = setmetatable({}, { __mode = "k" }) :: any
local function partsOfMonster(m: Model): { BasePart }
	local l = monsterParts[m]
	local ver = (m:GetAttribute("BodyVersion") :: number?) or 0
	if not l or monsterVer[m] ~= ver then
		l = {}
		for _, d in m:GetDescendants() do
			if d:IsA("BasePart") and CollectionService:HasTag(d, TAGS.Renderable) then
				table.insert(l, d)
			end
		end
		monsterParts[m] = l
		monsterVer[m] = ver
	end
	return l
end

-- 굳은 선을 그리지 않을 괴물(Main 이 Reveal.has 로 채운다)
World.skipMonster = function(_m: Model): boolean
	return false
end

function World.dynamicParts(near: Vector3, radius: number, exclude: Model?): { BasePart }
	local out = {}
	local reach = radius + 4
	for _, p in World.stageDynamics do
		if (p.Position - near).Magnitude <= reach and p.Parent then
			table.insert(out, p)
		end
	end
	for _, m in CollectionService:GetTagged(TAGS.Monster) do
		-- (음파에 맞아 지금 모습 그대로 보이는 괴물은 굳은 선(잔상)을 따로 그리지 않는다)
		if m:IsA("Model") and World.skipMonster(m :: Model) then
			continue
		end
		if m:IsA("Model") and m.Parent and m ~= exclude and m.PrimaryPart and (m.PrimaryPart.Position - near).Magnitude <= radius + 12 then
			for _, p in partsOfMonster(m) do
				if (p.Position - near).Magnitude <= reach then
					table.insert(out, p)
				end
			end
		end
	end
	-- (다른 플레이어는 Mates 의 윤곽선으로 늘 보이므로 음파 선은 만들지 않는다)
	return out
end

-- ── 빌드(양보하며 진행) ──
function World.build(stage: Folder)
	World.ready = false
	World.stage = stage
	local t0 = os.clock()
	local wall0 = t0
	local cpu = 0
	local function yieldSometimes()
		if os.clock() - t0 > 0.012 then
			cpu += os.clock() - t0
			task.wait()
			t0 = os.clock()
		end
	end
	for _, d in World.doors do
		if d.conn then
			d.conn:Disconnect()
		end
	end
	World.doors = {}
	World.SA, World.SB, World.SM = {}, {}, {}
	World.segCount = 0
	World.culled = 0
	World.unattached = 0
	World.cellSegs = {}
	World.viewParts, World.viewCF, World.viewSize, World.viewBall, World.viewBlocks = {}, {}, {}, {}, {}
	World.viewKey, World.viewTaper = {}, {}
	World.viewPrev, World.viewNext = {}, {}

	-- 정적 파트
	local statics: { BasePart } = {}
	World.stageDynamics = {}
	for _, p in taggedParts(TAGS.Renderable, stage) do
		if not isDynamic(p, stage) then
			table.insert(statics, p)
		else
			table.insert(World.stageDynamics, p)
		end
	end

	-- 격자 범위
	local bmin = stage:GetAttribute("BoundsMin") :: Vector3?
	local bmax = stage:GetAttribute("BoundsMax") :: Vector3?
	if not bmin or not bmax then
		local lo, hi = Vector3.one * math.huge, -Vector3.one * math.huge
		for _, p in statics do
			lo = lo:Min(p.Position - p.Size)
			hi = hi:Max(p.Position + p.Size)
		end
		bmin, bmax = lo, hi
	end
	local cs = World.cs
	local lo = ((bmin :: Vector3) - Vector3.one * 4) / cs
	local hi = ((bmax :: Vector3) + Vector3.one * 4) / cs
	World.origin = Vector3.new(math.floor(lo.X), math.floor(lo.Y), math.floor(lo.Z)) * cs
	World.nx = math.ceil(hi.X) - math.floor(lo.X)
	World.ny = math.ceil(hi.Y) - math.floor(lo.Y)
	World.nz = math.ceil(hi.Z) - math.floor(lo.Z)
	World.occ = buffer.create(World.nx * World.ny * World.nz)
	World.bnx = (World.nx + World.BLOCK - 1) // World.BLOCK
	World.bny = (World.ny + World.BLOCK - 1) // World.BLOCK
	World.bnz = (World.nz + World.BLOCK - 1) // World.BLOCK

	-- 공간 해시(점 포함 판정용, 4스터드 버킷)
	local HB = 4
	-- 파트마다 위치·축·크기·모양을 숫자로 한 번만 읽어 둔다(속성 읽기는 느리다)
	type Info = { px: number, py: number, pz: number, xx: number, xy: number, xz: number, yx: number, yy: number, yz: number, zx: number, zy: number, zz: number, hx: number, hy: number, hz: number, shape: string }
	local hbuckets: { [number]: { Info } } = {}
	for _, p in statics do
		-- (소품 메시는 상자 크기로 다른 선을 묻지 않게 뺀다: 메시 둘레 상자는 실제 몸보다 훨씬 크다)
		if Geo.shapeOf(p) == "Mesh" then
			continue
		end
		local cf, sz = p.CFrame, p.Size / 2
		local info: Info = {
			px = cf.Position.X, py = cf.Position.Y, pz = cf.Position.Z,
			xx = cf.XVector.X, xy = cf.XVector.Y, xz = cf.XVector.Z,
			yx = cf.YVector.X, yy = cf.YVector.Y, yz = cf.YVector.Z,
			zx = cf.ZVector.X, zy = cf.ZVector.Y, zz = cf.ZVector.Z,
			hx = sz.X, hy = sz.Y, hz = sz.Z,
			shape = Geo.shapeOf(p),
		}
		local X, Y, Z = cf.XVector, cf.YVector, cf.ZVector
		local half = Vector3.new(
			math.abs(X.X) * sz.X + math.abs(Y.X) * sz.Y + math.abs(Z.X) * sz.Z,
			math.abs(X.Y) * sz.X + math.abs(Y.Y) * sz.Y + math.abs(Z.Y) * sz.Z,
			math.abs(X.Z) * sz.X + math.abs(Y.Z) * sz.Y + math.abs(Z.Z) * sz.Z
		) + Vector3.one * 0.2
		local a = (p.Position - half) / HB
		local b = (p.Position + half) / HB
		for z = math.floor(a.Z), math.floor(b.Z) do
			for y = math.floor(a.Y), math.floor(b.Y) do
				for x = math.floor(a.X), math.floor(b.X) do
					local k = vkey(x, y, z)
					local l = hbuckets[k]
					if not l then
						l = {}
						hbuckets[k] = l
					end
					table.insert(l, info)
				end
			end
		end
		yieldSometimes()
	end
	-- 점이 어떤 정적 파트 안에 있는가(Geo.pointInside 와 같은 판정, 숫자만 사용)
	local function inside(pt: Vector3): boolean
		local x, y, z = pt.X, pt.Y, pt.Z
		local l = hbuckets[vkey(math.floor(x / HB), math.floor(y / HB), math.floor(z / HB))]
		if not l then
			return false
		end
		for _, i in l do
			local dx, dy, dz = x - i.px, y - i.py, z - i.pz
			local lx = dx * i.xx + dy * i.xy + dz * i.xz
			local ly = dx * i.yx + dy * i.yy + dz * i.yz
			local lz = dx * i.zx + dy * i.zy + dz * i.zz
			local sh = i.shape
			if sh == "Cylinder" then
				local r = math.min(i.hy, i.hz)
				if math.abs(lx) <= i.hx and ly * ly + lz * lz <= r * r then
					return true
				end
			elseif sh == "Ball" then
				local r = math.min(i.hx, i.hy, i.hz)
				if lx * lx + ly * ly + lz * lz <= r * r then
					return true
				end
			elseif math.abs(lx) <= i.hx and math.abs(ly) <= i.hy and math.abs(lz) <= i.hz then
				if sh ~= "Wedge" or (ly + i.hy) * i.hz <= (lz + i.hz) * i.hy then
					return true
				end
			end
		end
		return false
	end

	-- 점유 격자
	for _, p in statics do
		if blocksSound(p) then
			for _, idx in rasterCells(p.CFrame, p.Size) do
				addOcc(idx, 1)
			end
		end
		yieldSometimes()
	end
	-- 문
	for _, m in CollectionService:GetTagged(TAGS.Door) do
		if m:IsA("Model") and m:IsDescendantOf(stage) then
			local panel = m:FindFirstChild("Panel") :: BasePart?
			local closed = panel and panel:GetAttribute("ClosedCFrame") :: CFrame?
			if panel and closed then
				local d = { model = m, cells = rasterCells(closed, panel.Size), blocked = false, conn = nil :: RBXScriptConnection? }
				refreshDoor(d)
				d.conn = m:GetAttributeChangedSignal("Open"):Connect(function()
					refreshDoor(d)
				end)
				table.insert(World.doors, d)
			end
		end
	end

	-- 선분
	local EPS = 0.08
	local list = Geo.newList()
	local SA, SB, SM = World.SA, World.SB, World.SM
	local SOut: { [number]: Vector3? } = {} -- 선분이 바깥(보이는 쪽)으로 향하는 방향(두 면 법선의 합)
	local segLen = S.SegmentLength
	local n = 0
	-- 모서리 토막(아직 SegmentLength 로 나누기 전): 모은 뒤 겹선을 합치고 떠 있는 잡선을 빼고 나서 나눈다
	local RA: { Vector3 }, RB: { Vector3 }, RL: { number } = {}, {}, {}
	local ROut: { Vector3 | false } = {}
	local RPart: { BasePart } = {}
	local nr = 0
	local MIN_RUN, MIN_CUT = 0.06, 0.25
	for _, p in statics do
		-- (SonarHidden: 메시로 바꿔 입힌 소품의 숨긴 기본 도형 — 충돌·음파 막기·묻힌 선 판정은 그대로, 선만 없음)
		local hidden = p:GetAttribute("SonarHidden") == true
		if not hidden and Geo.shapeOf(p) ~= "None" then
			list.n = 0
			Geo.staticEdges(p, list)
			for i = 1, list.n do
				local a, b = list.A[i], list.B[i]
				local n1, n2 = list.N1[i], list.N2[i]
				local d = b - a
				local len = d.Magnitude
				if len > 0.03 then
					-- 모서리 위 한 점이 보이는가(이음매·묻힌 모서리가 아닌가)
					local function keepAt(t: number): boolean
						if not (n1 and n2) then
							return true
						end
						local m = a + d * t
						local u1 = (n1 :: Vector3) * EPS
						local u2 = (n2 :: Vector3) * EPS
						if not inside(m + u1 + u2) then
							-- 한쪽 면이 모서리 너머로 같은 평면으로 이어지면 이음매
							return not (inside(m + u2 - u1) or inside(m + u1 - u2))
						end
						return not (inside(m + u1 - u2) and inside(m - u1 + u2)) -- 묻힌 모서리
					end
					-- 조각(SegmentLength) 가운데마다 판정하고, 이웃 조각과 결과가 다르면 그 사이 경계를 이분 탐색으로 정확히 잡는다
					-- (가운데 한 점으로만 자르면 벽 모서리에 걸친 조각이 통째로 빠져 선이 모서리 앞에서 끊긴다)
					local samples = math.max(1, math.ceil(len / segLen))
					local runs: { { number } } = {}
					local prevT = 0.5 / samples
					local prevKeep = keepAt(prevT)
					local runStart: number? = if prevKeep then 0 else nil
					for s = 1, samples - 1 do
						local t = (s + 0.5) / samples
						local k = keepAt(t)
						if k ~= prevKeep then
							local lo, hi = prevT, t
							for _ = 1, 7 do
								local mid = (lo + hi) / 2
								if keepAt(mid) == prevKeep then
									lo = mid
								else
									hi = mid
								end
							end
							local cut = (lo + hi) / 2
							if prevKeep then
								table.insert(runs, { runStart :: number, cut })
								runStart = nil
							else
								runStart = cut
							end
							prevKeep = k
						end
						prevT = t
					end
					if prevKeep and runStart then
						table.insert(runs, { runStart, 1 })
					end
					for _, run in runs do
						local t0, t1 = run[1], run[2]
						local rl = (t1 - t0) * len
						-- (묻힌 부분에 잘리고 남은 짧은 토막은 버린다: 다른 도형 모서리에 걸쳐 남은 조각이 점처럼 흩어져 보였다)
						local cut = t0 > 1e-4 or t1 < 1 - 1e-4
						if rl > (if cut then MIN_CUT else MIN_RUN) then
							nr += 1
							RA[nr] = a + d * t0
							RB[nr] = a + d * t1
							RL[nr] = rl
							ROut[nr] = if n1 and n2 then (n1 :: Vector3) + (n2 :: Vector3) else false
							RPart[nr] = p
						end
					end
					if #runs == 0 then
						World.culled += 1
					end
				end
			end
		end
		local function addView(cf: CFrame, sz: Vector3, ball: boolean, taper: number?, key: any)
			table.insert(World.viewParts, p)
			local i = #World.viewParts
			World.viewCF[i] = cf
			World.viewSize[i] = sz
			World.viewBall[i] = ball
			World.viewKey[i] = key
			if taper then
				World.viewTaper[i] = taper
			end
			local X, Y, Z = cf.XVector, cf.YVector, cf.ZVector
			local h = sz / 2
			local blocks = World.viewBlocks
			World.eachBlock(
				cf.Position,
				math.abs(X.X) * h.X + math.abs(Y.X) * h.Y + math.abs(Z.X) * h.Z,
				math.abs(X.Y) * h.X + math.abs(Y.Y) * h.Y + math.abs(Z.Y) * h.Z,
				math.abs(X.Z) * h.X + math.abs(Y.Z) * h.Y + math.abs(Z.Z) * h.Z,
				function(b: number)
					local l = blocks[b]
					if not l then
						l = {}
						blocks[b] = l
					end
					table.insert(l, i)
				end
			)
		end
		if not hidden then
			local shape = Geo.shapeOf(p)
			if shape == "Mesh" then
				local first = #World.viewParts + 1
				Geo.meshViews(p, function(cf: CFrame, sz: Vector3, ball: boolean, taper: number?)
					addView(cf, sz, ball, taper, {}) -- (항목마다 새 키)
				end)
				-- 이어진 관: 같은 소품의 원통·원뿔대 항목 둘이 끝을 맞대고(0.03 안) 그 끝 반지름이 같으면 잇는다
				-- (m.tube 는 마디마다 원통 하나씩, 회전체는 구간마다 원뿔대 하나씩 넣는다). 한 끝에 이웃이 하나일 때만.
				local last = #World.viewParts
				local function endOf(i: number, b: boolean): (Vector3, number)
					local c, sz = World.viewCF[i], World.viewSize[i]
					local r = math.min(sz.Y, sz.Z) / 2
					if b then
						return c * Vector3.new(sz.X / 2, 0, 0), r * (World.viewTaper[i] or 1)
					end
					return c * Vector3.new(-sz.X / 2, 0, 0), r
				end
				do
					local cnt: { [number]: number } = {}
					local link: { [number]: number } = {}
					-- 끝점을 0.02 격자로 모아 같은 칸끼리만 비교한다(항목이 많은 소품도 빠르게)
					local grid: { [string]: { number } } = {}
					for i = first, last do
						if not World.viewBall[i] then
							for e = 0, 1 do
								local pnt = endOf(i, e == 1)
								local key = math.floor(pnt.X * 50 + 0.5) .. "," .. math.floor(pnt.Y * 50 + 0.5) .. "," .. math.floor(pnt.Z * 50 + 0.5)
								local l = grid[key]
								if l then
									table.insert(l, i * 2 + e)
								else
									grid[key] = { i * 2 + e }
								end
							end
						end
					end
					for _, l in grid do
						for x = 1, #l do
							for y = x + 1, #l do
								local ki, kj = l[x], l[y]
								local i, ei, j, ej = ki // 2, ki % 2, kj // 2, kj % 2
								if i ~= j then
									local _, ri = endOf(i, ei == 1)
									local _, rj = endOf(j, ej == 1)
									if math.abs(ri - rj) < 0.02 * ri + 0.002 then
										-- 이웃 = 부호 있는 번호(+j = j 의 a 끝, -j = b 끝)
										cnt[ki] = (cnt[ki] or 0) + 1
										cnt[kj] = (cnt[kj] or 0) + 1
										link[ki] = if ej == 1 then -j else j
										link[kj] = if ei == 1 then -i else i
									end
								end
							end
						end
					end
					for k, nb in link do
						if cnt[k] == 1 and cnt[math.abs(nb) * 2 + (if nb < 0 then 1 else 0)] == 1 then
							if k % 2 == 0 then
								World.viewPrev[k // 2] = nb
							else
								World.viewNext[k // 2] = nb
							end
						end
					end
				end
			elseif Geo.hasViewEdges(p) then
				addView(p.CFrame, p.Size, shape == "Ball", nil, nil)
			end
		end
		yieldSometimes()
	end

	-- ── 겹선 합치기 ──
	-- 같은 자리(또는 MERGE_TOL 안 나란히)에 겹친 모서리는 한 줄만 남긴다: 맞붙은 상자 둘의 같은 모서리, 얇은 판의 위·아래 윤곽(0.06 간격),
	-- 메시 선과 남은 기본 도형 선 등. 예전에는 두 줄이 조금 어긋나 겹쳐 두껍고 들쭉날쭉한 띠처럼 보였다.
	-- 긴 토막부터 받아들이고, 뒤 토막은 이미 받아들인 토막과 겹치는 구간을 빼고 남은 부분만 받는다.
	local MERGE_TOL, MERGE_COS, KEEP_MIN = 0.12, 0.995, 0.15
	local MB = 4 -- 버킷(스터드)
	local order = table.create(nr)
	for i = 1, nr do
		order[i] = i
	end
	-- (길이가 거의 같으면 위쪽 선을 먼저: 얇은 판의 위·아래 윤곽 중 아래 선은 판·받침 몸에 가려 가늘게만 보인다)
	local RY: { number } = table.create(nr)
	local RQ: { number } = table.create(nr) -- 길이 0.02스터드 단계(정렬 기준이 일관되게)
	for i = 1, nr do
		RY[i] = RA[i].Y + RB[i].Y
		RQ[i] = math.floor(RL[i] * 50)
	end
	table.sort(order, function(x, y)
		if RQ[x] ~= RQ[y] then
			return RQ[x] > RQ[y]
		end
		if RY[x] ~= RY[y] then
			return RY[x] > RY[y]
		end
		return x < y
	end)
	local PA: { Vector3 }, PB: { Vector3 }, PU: { Vector3 }, PL: { number } = {}, {}, {}, {}
	local POut: { Vector3 | false } = {}
	local PPart: { BasePart } = {}
	local np = 0
	local pbk: { [number]: { number } } = {}
	local stamp: { number } = {}
	local stampN = 0
	-- 상자(가운데 c, 반폭 h)에 걸치는 버킷마다 fn
	local function eachBucket(a: Vector3, b: Vector3, pad: number, fn: (k: number) -> ())
		local x0, x1 = math.min(a.X, b.X) - pad, math.max(a.X, b.X) + pad
		local y0, y1 = math.min(a.Y, b.Y) - pad, math.max(a.Y, b.Y) + pad
		local z0, z1 = math.min(a.Z, b.Z) - pad, math.max(a.Z, b.Z) + pad
		for z = z0 // MB, z1 // MB do
			for y = y0 // MB, y1 // MB do
				for x = x0 // MB, x1 // MB do
					fn(vkey(x, y, z))
				end
			end
		end
	end
	local function addPiece(a: Vector3, b: Vector3, u: Vector3, L: number, out: Vector3 | false, part: BasePart)
		np += 1
		PA[np], PB[np], PU[np], PL[np], POut[np], PPart[np] = a, b, u, L, out, part
		stamp[np] = 0
		local id = np
		eachBucket(a, b, 0, function(k: number)
			local l = pbk[k]
			if l then
				table.insert(l, id)
			else
				pbk[k] = { id }
			end
		end)
	end
	local merged = 0
	for oi = 1, nr do
		local r = order[oi]
		local a, b, L = RA[r], RB[r], RL[r]
		local u = (b - a) / L
		stampN += 1
		local cover: { { number } } = {}
		eachBucket(a, b, MERGE_TOL, function(k: number)
			local l = pbk[k]
			if not l then
				return
			end
			for _, q in l do
				if stamp[q] ~= stampN then
					stamp[q] = stampN
					local uq = PU[q]
					if math.abs(u:Dot(uq)) > MERGE_COS then
						local qa, qb = PA[q], PB[q]
						-- 두 토막이 같은 직선 위(MERGE_TOL 안)인가: 이 토막 직선까지 q 의 두 끝 거리
						local va, vb = qa - a, qb - a
						local ta, tb = va:Dot(u), vb:Dot(u)
						if (va - u * ta).Magnitude < MERGE_TOL and (vb - u * tb).Magnitude < MERGE_TOL then
							local lo, hi = math.max(0, math.min(ta, tb)), math.min(L, math.max(ta, tb))
							if hi - lo > 0.02 then
								table.insert(cover, { lo, hi })
							end
						end
					end
				end
			end
		end)
		if #cover == 0 then
			addPiece(a, b, u, L, ROut[r], RPart[r])
		else
			merged += 1
			table.sort(cover, function(x, y)
				return x[1] < y[1]
			end)
			-- 덮이지 않은 구간만 남긴다
			local pos = 0
			local function keep(t0: number, t1: number)
				if t1 - t0 > KEEP_MIN then
					addPiece(a + u * t0, a + u * t1, u, t1 - t0, ROut[r], RPart[r])
				end
			end
			for _, c in cover do
				if c[1] > pos then
					keep(pos, c[1])
				end
				pos = math.max(pos, c[2])
			end
			if pos < L then
				keep(pos, L)
			end
		end
		if oi % 200 == 0 then
			yieldSometimes()
		end
	end
	-- ── 떠 있는 잡선 빼기 ──
	-- 짧은데(ISO_LEN 미만) 양 끝 어디에도 다른 선이 닿지 않는 토막(묻힌 선 자르기에 남은 부스러기·메시 선 부스러기)
	local ISO_LEN, ISO_TOUCH = 0.5, 0.1
	local function touches(p: Vector3, self: number): boolean
		local l = pbk[vkey(p.X // MB, p.Y // MB, p.Z // MB)]
		if l then
			for _, q in l do
				if q ~= self then
					local qa = PA[q]
					local t = math.clamp((p - qa):Dot(PU[q]), 0, PL[q])
					if (p - (qa + PU[q] * t)).Magnitude < ISO_TOUCH then
						return true
					end
				end
			end
		end
		-- (버킷 경계 근처는 이웃 버킷도 본다)
		for _, o in { Vector3.new(ISO_TOUCH, 0, 0), Vector3.new(-ISO_TOUCH, 0, 0), Vector3.new(0, ISO_TOUCH, 0), Vector3.new(0, -ISO_TOUCH, 0), Vector3.new(0, 0, ISO_TOUCH), Vector3.new(0, 0, -ISO_TOUCH) } do
			local p2 = p + o
			local k2 = vkey(p2.X // MB, p2.Y // MB, p2.Z // MB)
			if k2 ~= vkey(p.X // MB, p.Y // MB, p.Z // MB) then
				local l2 = pbk[k2]
				if l2 then
					for _, q in l2 do
						if q ~= self then
							local qa = PA[q]
							local t = math.clamp((p - qa):Dot(PU[q]), 0, PL[q])
							if (p - (qa + PU[q] * t)).Magnitude < ISO_TOUCH then
								return true
							end
						end
					end
				end
			end
		end
		return false
	end
	local isolated = 0
	World.SPart = {}
	local SPart = World.SPart
	for q = 1, np do
		local L = PL[q]
		if L < ISO_LEN and not touches(PA[q], q) and not touches(PB[q], q) then
			isolated += 1
			continue
		end
		-- 긴 모서리를 SegmentLength 이하로 나눈다(가까운 쪽부터 그려지게)
		local a, d = PA[q], PB[q] - PA[q]
		local k = math.max(1, math.ceil(L / segLen))
		local out = POut[q]
		for s = 0, k - 1 do
			local pa = a + d * (s / k)
			local pb = a + d * ((s + 1) / k)
			n += 1
			SA[n] = pa
			SB[n] = pb
			SM[n] = (pa + pb) / 2
			SOut[n] = if out then out else nil
			SPart[n] = PPart[q]
		end
		if q % 500 == 0 then
			yieldSometimes()
		end
	end
	World.merged = merged
	World.isolatedDropped = isolated
	World.runCount = nr
	World.segCount = n

	-- 선분 ↔ 복셀
	local cellSegs = World.cellSegs
	for s = 1, n do
		local cells = World.attachCells(SM[s])
		if #cells == 0 then
			-- 가까운 빈 칸이 없는 모서리(벽·천장 모서리 등)는 선이 영영 켜지지 않아 끊겨 보였다:
			-- 조금 더 멀리(2칸) 보이는 쪽(바깥 방향)의 빈 칸 중 가장 가까운 것에 붙인다(벽 너머 칸에는 붙이지 않는다)
			cells = World.attachFar(SM[s], SOut[s])
			if #cells == 0 then
				World.unattached += 1
			end
		end
		for _, idx in cells do
			local l = cellSegs[idx]
			if not l then
				l = {}
				cellSegs[idx] = l
			end
			table.insert(l, s)
		end
		if s % 400 == 0 then
			yieldSometimes()
		end
	end

	World.buildId = (stage:GetAttribute("BuildId") :: number?) or 0
	cpu += os.clock() - t0
	World.buildSeconds = os.clock() - wall0
	World.buildCpu = cpu
	World.ready = true
end

return World
