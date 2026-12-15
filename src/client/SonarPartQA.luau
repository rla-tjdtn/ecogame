--!strict
-- (시험 전용) 부품마다 음파 선이 실제로 켜지는가: 지금 스테이지의 모든 부품(파트·메시)을 훑는다.
--   음파가 닿을 수 있는 칸 = 시작 자리에서 빈 칸(문은 열린 것으로)을 따라 이어지는 모든 칸(음파는 빈 칸을 따라 퍼진다).
--   선이 켜진다 = 그 선분이 붙은 칸 중 하나라도 닿을 수 있는 칸(게임과 같은 cellSegs).
--   부품 하나가
--     ok        : 켜지는 선(자기 선분·실루엣, 또는 겹선 합치기로 맞붙은 부품이 대신 그린 같은 자리 선)이 있다
--     noLine    : 닿을 수 있는 칸 옆에 있는데 켜지는 선이 하나도 없다(결함)
--     partial   : 켜지는 선은 있지만, 닿을 수 있는 칸에서 가려지지 않고 보이는 선분·실루엣 조각 중 안 켜지는 것이 있다(결함)
--     unreached : 음파가 닿는 칸 근처에 없다(벽 속·맵 바깥: 누구도 볼 수 없다)
--     meshed    : 메시로 바꿔 입히고 숨긴 기본 도형(선은 메시 파트가 낸다)
--   움직이는 부품(문·서랍·셔터·꽂는 물건): 선을 만들 수 있는가(모서리·실루엣이 있는가), 닿는 칸 옆인가
--   untracked : 보이는(투명하지 않은) 파트인데 음파 선 대상이 아니다(태그가 없거나 빌드 뒤에 생겼다)
-- Main 의 시험 probe "partQA" 가 부른다. 게임 중에는 쓰지 않는다.

local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Geo = require(ReplicatedStorage.Shared.SonarGeometry)
local World = require(script.Parent:WaitForChild("SonarWorld"))

local S = Config.Sonar
local TAGS = Config.Tags
local PQ = {}

local function nameOf(p: Instance, stage: Instance): string
	local parts = {}
	local cur: Instance? = p
	while cur and cur ~= stage and #parts < 3 do
		table.insert(parts, 1, cur.Name)
		cur = cur.Parent
	end
	return table.concat(parts, "/")
end

function PQ.run(spawn: Vector3): { [string]: any }
	local t0 = os.clock()
	local lastYield = os.clock()
	local function yieldSometimes()
		if os.clock() - lastYield > 0.03 then
			task.wait()
			lastYield = os.clock()
		end
	end
	local stage = World.stage :: Instance
	local nx, ny, nz = World.nx, World.ny, World.nz
	local N = nx * ny * nz
	local occ = World.occ
	local cs, o = World.cs, World.origin
	-- 문 칸은 열린 것으로 본다
	local doorCell: { [number]: boolean } = {}
	for _, d in World.doors do
		for _, idx in d.cells do
			doorCell[idx] = true
		end
	end
	local function freeIdx(i1: number): boolean
		return buffer.readu8(occ, i1 - 1) == 0 or doorCell[i1] == true
	end
	-- ── 닿을 수 있는 칸(시작 자리에서 6방향 채우기; 18방향 대각선은 옆 두 칸이 비어야 하므로 같은 집합) ──
	local reach = buffer.create(N)
	local sx, sy, sz = World.cellOf(spawn)
	local start: number? = nil
	if sx then
		local best = math.huge
		for r = 0, 4 do
			for dz = -r, r do
				for dy = -r, r do
					for dx = -r, r do
						local x, y, z = (sx :: number) + dx, (sy :: number) + dy, (sz :: number) + dz
						if x >= 0 and y >= 0 and z >= 0 and x < nx and y < ny and z < nz then
							local i1 = World.index(x, y, z)
							if freeIdx(i1) then
								local dd = (World.cellCenter(i1) - spawn).Magnitude
								if dd < best then
									best, start = dd, i1
								end
							end
						end
					end
				end
			end
			if start then
				break
			end
		end
	end
	if not start then
		return { error = "no start cell" }
	end
	local queue = buffer.create(N * 4)
	local qh, qt = 0, 0
	buffer.writeu32(queue, 0, (start :: number) - 1)
	qt = 1
	buffer.writeu8(reach, (start :: number) - 1, 1)
	local nxy = nx * ny
	local reached = 1
	while qh < qt do
		local g = buffer.readu32(queue, qh * 4)
		qh += 1
		local x = g % nx
		local y = (g // nx) % ny
		local z = g // nxy
		local function try(ng: number)
			if buffer.readu8(reach, ng) == 0 and (buffer.readu8(occ, ng) == 0 or doorCell[ng + 1]) then
				buffer.writeu8(reach, ng, 1)
				buffer.writeu32(queue, qt * 4, ng)
				qt += 1
				reached += 1
			end
		end
		if x > 0 then try(g - 1) end
		if x < nx - 1 then try(g + 1) end
		if y > 0 then try(g - nx) end
		if y < ny - 1 then try(g + nx) end
		if z > 0 then try(g - nxy) end
		if z < nz - 1 then try(g + nxy) end
		if qh % 20000 == 0 then
			yieldSometimes()
		end
	end
	local function reachable(i1: number): boolean
		return buffer.readu8(reach, i1 - 1) == 1
	end
	local function anyReach(cells: { number }): boolean
		for _, c in cells do
			if reachable(c) then
				return true
			end
		end
		return false
	end

	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Include
	rp.FilterDescendantsInstances = { stage }
	-- 점 m 을 닿을 수 있는 칸 중심에서 가려지지 않고 볼 수 있는가(3.2스터드 안 칸, 가까운 것부터 4곳)
	local function visibleFromReach(m: Vector3, rad: number): Vector3?
		local x, y, z = World.cellOf(m)
		if not x then
			return nil
		end
		local k = math.ceil(rad / cs)
		local cand: { { any } } = {}
		for dz = -k, k do
			for dy = -k, k do
				for dx = -k, k do
					local xx, yy, zz = (x :: number) + dx, (y :: number) + dy, (z :: number) + dz
					if xx >= 0 and yy >= 0 and zz >= 0 and xx < nx and yy < ny and zz < nz then
						local i1 = World.index(xx, yy, zz)
						if reachable(i1) then
							local c = o + Vector3.new((xx + 0.5) * cs, (yy + 0.5) * cs, (zz + 0.5) * cs)
							local dd = (c - m).Magnitude
							if dd <= rad then
								table.insert(cand, { c, dd })
							end
						end
					end
				end
			end
		end
		table.sort(cand, function(a, b)
			return a[2] < b[2]
		end)
		for i = 1, math.min(4, #cand) do
			local c = cand[i][1] :: Vector3
			local v = m - c
			local L = v.Magnitude
			if L < 0.2 then
				return c
			end
			if not workspace:Raycast(c, v.Unit * (L - 0.12), rp) then
				return c
			end
		end
		return nil
	end

	-- ── 정적 선분: 켜지는가 ──
	local n = World.segCount
	local lit = buffer.create(n + 1)
	for idx, segs in World.cellSegs do
		if reachable(idx) then
			for _, s in segs do
				buffer.writeu8(lit, s, 1)
			end
		end
	end
	type PI = { segs: number, lit: number, miss: number, views: number, vlit: number, vmiss: number, missAt: Vector3?, why: string? }
	local info: { [BasePart]: PI } = {}
	local function infoOf(p: BasePart): PI
		local r = info[p]
		if not r then
			r = { segs = 0, lit = 0, miss = 0, views = 0, vlit = 0, vmiss = 0 }
			info[p] = r
		end
		return r
	end
	local SPart, SM = World.SPart, World.SM
	-- 켜지는 선분 가운데 공간 해시(겹선 합치기로 맞붙은 부품이 대신 그린 선 찾기)
	local HB = 4
	local function hk(x: number, y: number, z: number): number
		return (x + 2048) + (y + 256) * 4096 + (z + 2048) * 4096 * 512
	end
	local litHash: { [number]: { number } } = {}
	local missSegs = 0
	for s = 1, n do
		local p = SPart[s]
		local r = infoOf(p)
		r.segs += 1
		local m = SM[s]
		if buffer.readu8(lit, s) == 1 then
			r.lit += 1
			local k = hk(m.X // HB, m.Y // HB, m.Z // HB)
			local l = litHash[k]
			if l then
				table.insert(l, s)
			else
				litHash[k] = { s }
			end
		else
			local eye = visibleFromReach(m, 3.2)
			if eye then
				r.miss += 1
				missSegs += 1
				if not r.missAt then
					r.missAt = m
					local ac = World.attachCells(m)
					local nf = 0
					for _, c in ac do
						if World.free(c) then
							nf += 1
						end
					end
					local ex, ey, ez = World.cellOf(eye)
					local so = (World :: any).SOut[s]
					local far = World.attachFar(m, so)
					local fr = 0
					for _, c in far do
						if reachable(c) then
							fr += 1
						end
					end
					local cx, cy, cz = World.cellOf(m)
					r.why = string.format("seg %s→%s att %d free %d far %d reach %d out %s/%s eye %s,%s,%s m %s,%s,%s trim %s", tostring(World.SA[s]), tostring(World.SB[s]), #ac, nf, #far, fr, tostring(so and so[1]), tostring(so and so[2]), tostring(ex), tostring(ey), tostring(ez), tostring(cx), tostring(cy), tostring(cz), tostring(SPart[s]:GetAttribute("SonarTrim")))
				end
			end
		end
		if s % 300 == 0 then
			yieldSometimes()
		end
	end
	-- ── 실루엣(원통·구·메시의 원통 항목): 닿을 수 있는 칸에서 본 조각이 켜지는가 ──
	local list = Geo.newList()
	local segLen = S.SegmentLength
	local missPieces = 0
	for i = 1, #World.viewParts do
		local p = World.viewParts[i]
		local r = infoOf(p)
		r.views += 1
		local cf, size = World.viewCF[i], World.viewSize[i]
		local c = cf.Position
		local ext = size.Magnitude / 2
		-- 보는 자리: 닿을 수 있는 칸 중 가장 가까운 것, 그리고 그 반대편에서 가장 가까운 것
		local x, y, z = World.cellOf(c)
		local cams: { Vector3 } = {}
		if x then
			local k = math.min(8, math.ceil((ext + 3) / cs))
			local best1, c1 = math.huge, nil :: Vector3?
			local all: { Vector3 } = {}
			for dz = -k, k do
				for dy = -k, k do
					for dx = -k, k do
						local xx, yy, zz = (x :: number) + dx, (y :: number) + dy, (z :: number) + dz
						if xx >= 0 and yy >= 0 and zz >= 0 and xx < nx and yy < ny and zz < nz and reachable(World.index(xx, yy, zz)) then
							local cc = o + Vector3.new((xx + 0.5) * cs, (yy + 0.5) * cs, (zz + 0.5) * cs)
							local dd = (cc - c).Magnitude
							if dd > ext * 0.6 + 0.8 then
								table.insert(all, cc)
								if dd < best1 then
									best1, c1 = dd, cc
								end
							end
						end
					end
				end
			end
			if c1 then
				table.insert(cams, c1)
				local d1 = ((c1 :: Vector3) - c).Unit
				local best2, c2 = math.huge, nil :: Vector3?
				for _, cc in all do
					local v = cc - c
					if v.Unit:Dot(d1) < -0.3 and v.Magnitude < best2 then
						best2, c2 = v.Magnitude, cc
					end
				end
				if c2 then
					table.insert(cams, c2)
				end
			end
		end
		local anyLit = false
		for _, cam in cams do
			list.n = 0
			World.silhouette(i, cam, list)
			for q = 1, list.n do
				local a, b = list.A[q], list.B[q]
				local L = (b - a).Magnitude
				if L > 0.02 then
					local pieces = math.max(1, math.ceil(L / segLen))
					for sidx = 0, pieces - 1 do
						local m = a + (b - a) * ((sidx + 0.5) / pieces)
						if anyReach(World.attachView(m, cam - m)) then
							anyLit = true
						else
							local v = m - cam
							if v.Magnitude < 0.2 or not workspace:Raycast(cam, v.Unit * (v.Magnitude - 0.12), rp) then
								r.vmiss += 1
								missPieces += 1
								r.missAt = r.missAt or m
							end
						end
					end
				end
			end
		end
		if anyLit then
			r.vlit += 1
		end
		if i % 50 == 0 then
			yieldSometimes()
		end
	end

	-- ── 부품별 판정 ──
	local inBuild: { [BasePart]: boolean } = {}
	local counts = { buried = 0, noneShape = 0, parts = 0, ok = 0, covered = 0, noLine = 0, partial = 0, unreached = 0, meshed = 0, dyn = 0, dynNoLine = 0, dynUnreached = 0, untracked = 0, late = 0 }
	local samples: { [string]: { [string]: { n: number, at: string } } } = { buried = {}, noLine = {}, partial = {}, unreached = {}, dynNoLine = {}, untracked = {}, late = {} }
	-- 진단: 점을 품은 다른 정적 파트 이름(최대 2)
	local statics = (World :: any).statics :: { BasePart }
	local function containers(pt: Vector3, self: BasePart): string
		local out = {}
		for _, q in statics do
			if q ~= self and (q.Position - pt).Magnitude <= q.Size.Magnitude / 2 + 0.1 and Geo.pointInside(q, pt, 0.02) then
				table.insert(out, string.format("%s(%s%s %.2f,%.2f,%.2f @%.1f,%.1f,%.1f)", q.Name, Geo.shapeOf(q), if q:GetAttribute("SonarHidden") then ",hid" else "", q.Size.X, q.Size.Y, q.Size.Z, q.Position.X, q.Position.Y, q.Position.Z))
				if #out >= 2 then
					break
				end
			end
		end
		return table.concat(out, "+")
	end
	local function sample(cat: string, p: BasePart, at: Vector3?)
		local key = nameOf(p, stage)
		local l = samples[cat]
		local e = l[key]
		if e then
			e.n += 1
		else
			local w = at or p.Position
			local r = info[p]
			l[key] = { n = 1, at = string.format("%.1f,%.1f,%.1f %s %s sz %.2f,%.2f,%.2f segs %d views %d mesh %s in[%s] %s", w.X, w.Y, w.Z, p.ClassName, Geo.shapeOf(p), p.Size.X, p.Size.Y, p.Size.Z, r and r.segs or 0, r and r.views or 0, tostring(p:GetAttribute("SonarMesh")), containers(p.Position, p), (r and r.why) or "") }
		end
	end
	-- 부품 둘레(+pad) 안에 닿을 수 있는 칸이 있는가 / 켜지는 선분 가운데가 있는가
	local function nearReach(p: BasePart, pad: number): boolean
		local cf, sz = p.CFrame, p.Size / 2
		local X, Y, Z = cf.XVector, cf.YVector, cf.ZVector
		local h = Vector3.new(
			math.abs(X.X) * sz.X + math.abs(Y.X) * sz.Y + math.abs(Z.X) * sz.Z,
			math.abs(X.Y) * sz.X + math.abs(Y.Y) * sz.Y + math.abs(Z.Y) * sz.Z,
			math.abs(X.Z) * sz.X + math.abs(Y.Z) * sz.Y + math.abs(Z.Z) * sz.Z
		) + Vector3.one * pad
		local lo, hi = cf.Position - h, cf.Position + h
		local x0, y0, z0 = math.floor((lo.X - o.X) / cs), math.floor((lo.Y - o.Y) / cs), math.floor((lo.Z - o.Z) / cs)
		local x1, y1, z1 = math.floor((hi.X - o.X) / cs), math.floor((hi.Y - o.Y) / cs), math.floor((hi.Z - o.Z) / cs)
		for zz = math.max(0, z0), math.min(nz - 1, z1) do
			for yy = math.max(0, y0), math.min(ny - 1, y1) do
				for xx = math.max(0, x0), math.min(nx - 1, x1) do
					if reachable(World.index(xx, yy, zz)) then
						return true
					end
				end
			end
		end
		return false
	end
	local function buriedFully(p: BasePart): boolean
		local h = p.Size / 2
		for _, sx in { -1, 1 } do
			for _, sy in { -1, 1 } do
				for _, sz in { -1, 1 } do
					local pt = p.CFrame:PointToWorldSpace(Vector3.new(sx * h.X, sy * h.Y, sz * h.Z) * 0.98)
					local found = false
					for _, q in statics do
						if q ~= p and q:GetAttribute("SonarHidden") ~= true and Geo.shapeOf(q) ~= "Mesh" and q.CanCollide and (q.Position - pt).Magnitude <= q.Size.Magnitude / 2 + 0.1 and Geo.pointInside(q, pt, 0.01) then
							found = true
							break
						end
					end
					if not found then
						return false
					end
				end
			end
		end
		return true
	end
	local function coveredByLit(p: BasePart): boolean
		local cf, sz = p.CFrame, p.Size / 2 + Vector3.one * 0.15
		local r = math.max(sz.X, sz.Y, sz.Z) * 1.8 + 1.3
		local c = cf.Position
		for kz = (c.Z - r) // HB, (c.Z + r) // HB do
			for ky = (c.Y - r) // HB, (c.Y + r) // HB do
				for kx = (c.X - r) // HB, (c.X + r) // HB do
					local l = litHash[hk(kx, ky, kz)]
					if l then
						for _, sid in l do
							-- (선분 위 9점 중 하나라도 부품 둘레 안이면 그 부품 자리 선이 켜진다)
							local A, B = World.SA[sid], World.SB[sid]
							for k = 0, 8 do
								local lp = cf:PointToObjectSpace(A + (B - A) * (k / 8))
								if math.abs(lp.X) <= sz.X and math.abs(lp.Y) <= sz.Y and math.abs(lp.Z) <= sz.Z then
									return true
								end
							end
						end
					end
				end
			end
		end
		return false
	end
	for _, p in (World :: any).statics :: { BasePart } do
		inBuild[p] = true
		counts.parts += 1
		if p:GetAttribute("SonarHidden") == true then
			counts.meshed += 1
			continue
		end
		local r = info[p]
		if Geo.shapeOf(p) == "None" then
			counts.noneShape += 1 -- (일부러 선 없는 판: 물·아치 채움 등)
			continue
		end
		local hasLit = r ~= nil and (r.lit > 0 or r.vlit > 0)
		if hasLit then
			if r.miss > 0 or r.vmiss > 0 then
				counts.partial += 1
				sample("partial", p, r.missAt)
			else
				counts.ok += 1
			end
		elseif coveredByLit(p) then
			counts.covered += 1
			if r and (r.miss > 0 or r.vmiss > 0) then
				counts.partial += 1
				sample("partial", p, r.missAt)
			end
		elseif buriedFully(p) then
			counts.buried += 1 -- (모서리 여덟 점이 모두 다른 도형 속: 눈에도 안 보인다)
			sample("buried", p, nil)
		elseif nearReach(p, 1.5) then
			counts.noLine += 1
			sample("noLine", p, nil)
		else
			counts.unreached += 1
			sample("unreached", p, nil)
		end
		yieldSometimes()
	end
	-- 움직이는 부품
	for _, p in World.stageDynamics do
		inBuild[p] = true
		if not p.Parent or p:GetAttribute("SonarHidden") == true then
			continue
		end
		counts.dyn += 1
		list.n = 0
		Geo.staticEdges(p, list, true)
		local edges = list.n + (if Geo.hasViewEdges(p) then 2 else 0)
		if edges == 0 and p.Transparency < 1 then
			counts.dynNoLine += 1
			sample("dynNoLine", p, nil)
		elseif not nearReach(p, 2) then
			counts.dynUnreached += 1
		end
	end
	-- 보이는데 선 대상이 아닌 파트 / 빌드 뒤에 생긴 파트
	for _, d in stage:GetDescendants() do
		if d:IsA("BasePart") and not inBuild[d] and d.Transparency < 1 and d:GetAttribute("SonarHidden") ~= true then
			local tagged = CollectionService:HasTag(d, TAGS.Renderable)
			local anc = d.Parent
			while not tagged and anc and anc ~= stage do
				tagged = CollectionService:HasTag(anc, TAGS.Renderable)
				anc = anc.Parent
			end
			if tagged then
				counts.late += 1
				sample("late", d, nil)
			else
				counts.untracked += 1
				sample("untracked", d, nil)
			end
		end
	end
	-- 표본: 결함 종류마다 많은 이름부터 25개
	local out: { [string]: { string } } = {}
	for cat, l in samples do
		local arr = {}
		for k, e in l do
			table.insert(arr, { k, e.n, e.at })
		end
		table.sort(arr, function(a, b)
			return a[2] > b[2]
		end)
		local o2 = {}
		for i = 1, math.min(25, #arr) do
			table.insert(o2, string.format("%s x%d @%s", arr[i][1], arr[i][2], arr[i][3]))
		end
		out[cat] = o2
	end
	counts.missSegs = missSegs
	counts.missPieces = missPieces
	counts.reachCells = reached
	counts.ms = math.floor((os.clock() - t0) * 1000)
	return { counts = counts, samples = out }
end

return PQ
