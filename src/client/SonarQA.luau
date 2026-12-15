--!strict
-- (시험 전용) 음파 선 품질 검사: 지금 스테이지의 선 데이터(SonarWorld)를 훑어 깔끔하지 않은 선을 센다.
--   dupes      : 겹선 — 거의 같은 자리(0.12스터드 안)에 나란히 겹친 선분 조각(앞의 것과 0.05스터드 넘게 겹치는 조각 수)
--   dupLen     : 겹친 길이 합(스터드)
--   tiny       : 너무 짧은 조각(0.2스터드 미만)
--   isolated   : 떠 있는 잡선 — 0.6스터드 미만인데 양 끝 어디에도 다른 선이 닿지 않는 조각
--   unattached : 음파를 받을 빈 칸이 없어 영영 안 켜지는 정적 선분(World.unattached)
--   silPieces / silUnattached : 원통·구 실루엣 조각 수 / 그중 음파를 받을 칸이 없어 안 켜지는 조각(보는 자리 몇 곳에서)
--   silGap     : 이어진 관(같은 소품의 원통 둘이 끝을 맞댄 곳)에서 두 실루엣 선 끝이 어긋난(0.05스터드 넘게) 이음 수
-- Main 의 시험 probe "lineQA" 가 부른다. 게임 중에는 쓰지 않는다.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Geo = require(ReplicatedStorage.Shared.SonarGeometry)
local World = require(script.Parent:WaitForChild("SonarWorld"))

local S = Config.Sonar
local QA = {}

local B = 2.5 -- 공간 해시 칸(조각 최대 길이)
local function hkey(x: number, y: number, z: number): number
	return (x + 2048) + (y + 256) * 4096 + (z + 2048) * 4096 * 512
end

-- 실루엣 조각이 음파를 받을 수 있는가(게임과 같은 판정: World.attachView 가 있으면 그것, 없으면 가까운 빈 칸만)
local function attachSil(m: Vector3, cam: Vector3): boolean
	local f = (World :: any).attachView
	if f then
		return #f(m, cam - m) > 0
	end
	return #World.attachCells(m) > 0
end

-- 점 p 에서 선분 a-b 까지 거리
local function pointSeg(p: Vector3, a: Vector3, b: Vector3): number
	local d = b - a
	local L2 = d:Dot(d)
	if L2 < 1e-9 then
		return (p - a).Magnitude
	end
	local t = math.clamp((p - a):Dot(d) / L2, 0, 1)
	return (p - (a + d * t)).Magnitude
end

function QA.run(): { [string]: any }
	local t0 = os.clock()
	local SA, SB = World.SA, World.SB
	local n = World.segCount
	local hash: { [number]: { number } } = {}
	for i = 1, n do
		local m = (SA[i] + SB[i]) / 2
		local k = hkey(m.X // B, m.Y // B, m.Z // B)
		local l = hash[k]
		if l then
			table.insert(l, i)
		else
			hash[k] = { i }
		end
	end
	local function eachNear(p: Vector3, fn: (j: number) -> ())
		local x, y, z = p.X // B, p.Y // B, p.Z // B
		for dz = -1, 1 do
			for dy = -1, 1 do
				for dx = -1, 1 do
					local l = hash[hkey(x + dx, y + dy, z + dz)]
					if l then
						for _, j in l do
							fn(j)
						end
					end
				end
			end
		end
	end
	local dupes, dupLen, tiny, isolated = 0, 0, 0, 0
	local srcDup: { [string]: number } = {}
	local SPart = (World :: any).SPart :: { BasePart }?
	local lastYield = os.clock()
	for i = 1, n do
		local a, b = SA[i], SB[i]
		local d = b - a
		local L = d.Magnitude
		if L < 0.2 then
			tiny += 1
		end
		if L > 1e-4 then
			local u = d / L
			local m = (a + b) / 2
			local best = 0
			local touchA, touchB = false, false
			eachNear(m, function(j: number)
				if j == i then
					return
				end
				local a2, b2 = SA[j], SB[j]
				if L < 0.6 and (not touchA or not touchB) then
					if not touchA and pointSeg(a, a2, b2) < 0.1 then
						touchA = true
					end
					if not touchB and pointSeg(b, a2, b2) < 0.1 then
						touchB = true
					end
				end
				if j < i then
					local d2 = b2 - a2
					local L2 = d2.Magnitude
					if L2 > 1e-4 and math.abs(u:Dot(d2 / L2)) > 0.996 then
						-- 수직 거리(두 끝 모두 0.12 안)
						local pa, pb = a2 - a, b2 - a
						local ta, tb = pa:Dot(u), pb:Dot(u)
						if (pa - u * ta).Magnitude < 0.12 and (pb - u * tb).Magnitude < 0.12 then
							local lo, hi = math.max(0, math.min(ta, tb)), math.min(L, math.max(ta, tb))
							if hi - lo > best then
								best = hi - lo
							end
						end
					end
				end
			end)
			if best > 0.05 then
				dupes += 1
				dupLen += best
				if SPart then
					local p = SPart[i]
					local key = if p then (if Geo.shapeOf(p) == "Mesh" then "mesh" else p.Name) else "?"
					srcDup[key] = (srcDup[key] or 0) + 1
				end
			end
			if L < 0.6 and not touchA and not touchB then
				isolated += 1
			end
		end
		if os.clock() - lastYield > 0.05 then
			task.wait()
			lastYield = os.clock()
		end
	end
	-- 실루엣: 소품마다 보는 자리 몇 곳(가운데에서 수평 6~12스터드, 빈 칸)
	local silPieces, silUn, silGap, silViews = 0, 0, 0, 0
	local list = Geo.newList()
	local silFn = (World :: any).silhouette :: ((i: number, cam: Vector3, out: any) -> ())?
	local segLen = S.SegmentLength
	local nv = #World.viewParts
	local function silhouette(i: number, cam: Vector3)
		list.n = 0
		if silFn then
			silFn(i, cam, list)
			return
		end
		local cf, size = World.viewCF[i], World.viewSize[i]
		local taper = World.viewTaper[i]
		if World.viewBall[i] then
			Geo.ballSilhouette(cf, size, cam, list)
		elseif taper then
			Geo.coneSilhouette(cf, size, taper, cam, list)
		else
			Geo.cylinderSilhouette(cf, size, cam, list)
		end
	end
	local cams: { [number]: { Vector3 } } = {}
	for i = 1, nv do
		local c = World.viewCF[i].Position
		local out = {}
		for _, off in { Vector3.new(9, 0, 0), Vector3.new(-9, 0, 0), Vector3.new(0, 0, 9), Vector3.new(0, 0, -9), Vector3.new(6, 0, 6), Vector3.new(-6, 0, -6) } do
			local p = c + off
			local x, y, z = World.cellOf(p)
			if x and World.free(World.index(x :: number, y :: number, z :: number)) then
				table.insert(out, p)
				if #out >= 3 then
					break
				end
			end
		end
		cams[i] = out
		for _, cam in out do
			silhouette(i, cam)
			silViews += 1
			for k = 1, list.n do
				local a, b = list.A[k], list.B[k]
				local L = (b - a).Magnitude
				if L > 0.02 then
					local pieces = math.max(1, math.ceil(L / segLen))
					for s = 0, pieces - 1 do
						local m = a + (b - a) * ((s + 0.5) / pieces)
						silPieces += 1
						if not attachSil(m, cam) then
							silUn += 1
						end
					end
				end
			end
		end
		if os.clock() - lastYield > 0.05 then
			task.wait()
			lastYield = os.clock()
		end
	end
	-- 이어진 관의 이음: 같은 파트의 원통 항목 둘이 끝을 맞대고(0.02 안) 반지름이 같으면, 한 시점에서 두 실루엣 끝이 맞는가
	local byPart: { [BasePart]: { number } } = {}
	for i = 1, nv do
		if not World.viewBall[i] then
			local p = World.viewParts[i]
			local l = byPart[p]
			if l then
				table.insert(l, i)
			else
				byPart[p] = { i }
			end
		end
	end
	local joints = 0
	local gapSamples = {}
	for _, l in byPart do
		for x = 1, #l do
			for y = x + 1, #l do
				local i, j = l[x], l[y]
				local ci, cj = World.viewCF[i], World.viewCF[j]
				local si, sj = World.viewSize[i], World.viewSize[j]
				local ia, ib = ci * Vector3.new(-si.X / 2, 0, 0), ci * Vector3.new(si.X / 2, 0, 0)
				local ja, jb = cj * Vector3.new(-sj.X / 2, 0, 0), cj * Vector3.new(sj.X / 2, 0, 0)
				local J: Vector3? = nil
				for _, pr in { { ia, ja }, { ia, jb }, { ib, ja }, { ib, jb } } do
					if (pr[1] - pr[2]).Magnitude < 0.02 then
						J = pr[1]
					end
				end
				if J and math.abs(si.Y - sj.Y) < 0.02 * si.Y + 0.002 and (ci.XVector:Dot(cj.XVector)) < 0.9995 then
					joints += 1
					local cam = (cams[i] and cams[i][1]) or (J :: Vector3) + Vector3.new(9, 2, 0)
					-- 두 실루엣의 J 쪽 끝점들
					local pts: { { Vector3 } } = {}
					for _, k in { i, j } do
						silhouette(k, cam)
						local e = {}
						-- (실루엣 선마다 이음 쪽 끝 하나)
						for q = 1, list.n do
							local pa, pb = list.A[q], list.B[q]
							local pnt = if (pa - (J :: Vector3)).Magnitude <= (pb - (J :: Vector3)).Magnitude then pa else pb
							if (pnt - (J :: Vector3)).Magnitude < si.Y * 0.75 + 0.05 then
								table.insert(e, pnt)
							end
						end
						table.insert(pts, e)
					end
					-- 한쪽 끝마다 다른 쪽에 0.05 안 짝이 있어야 이어진 것
					local bad = false
					for _, p1 in pts[1] do
						local ok = false
						for _, p2 in pts[2] do
							if (p1 - p2).Magnitude < 0.05 then
								ok = true
							end
						end
						if not ok then
							bad = true
						end
					end
					if bad then
						silGap += 1
						if #gapSamples < 4 and (World :: any).viewPrev then -- (예전 SonarWorld 에는 이음 표가 없다)
							local W = World :: any
							table.insert(gapSamples, string.format("i%d(p%s n%s) j%d(p%s n%s) ri %.3f rj %.3f taper %s/%s pts %d/%d d=%.3f key %s", i, tostring(W.viewPrev[i]), tostring(W.viewNext[i]), j, tostring(W.viewPrev[j]), tostring(W.viewNext[j]), si.Y / 2, sj.Y / 2, tostring(W.viewTaper[i]), tostring(W.viewTaper[j]), #pts[1], #pts[2], ((pts[1][1] or Vector3.zero) - (pts[2][1] or Vector3.zero)).Magnitude, tostring(World.viewParts[i]:GetAttribute("SonarMesh"))))
						end
					end
				end
			end
		end
	end
	-- flatSeam: 평평한 바닥·천장 한가운데를 가로지르는 선(같은 높이로 이어진 바닥 이음·줄눈). 양옆 0.3 모두 같은 높이 면이고 선 위(바닥)·아래(천장)가 비었으면 센다
	local flatSeam = 0
	local flatSamples = {}
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	local ex = {}
	for _, pl in game:GetService("Players"):GetPlayers() do
		if pl.Character then
			table.insert(ex, pl.Character)
		end
	end
	rp.FilterDescendantsInstances = ex
	local op = OverlapParams.new()
	op.FilterType = Enum.RaycastFilterType.Exclude
	op.FilterDescendantsInstances = ex
	local UP = Vector3.yAxis
	for i = 1, n do
		local a, b = SA[i], SB[i]
		local d = b - a
		local L = d.Magnitude
		if L > 0.3 and math.abs(d.Y) < 0.01 * L then
			local m = (a + b) / 2
			local p = Vector3.new(-d.Z, 0, d.X).Unit
			for _, sg in { 1, -1 } do
				local up = UP * sg
				local function face(q: Vector3): boolean
					local h = workspace:Raycast(q + up * 0.2, -up * 0.4, rp)
					return h ~= nil and math.abs(h.Position.Y - m.Y) < 0.03 and h.Normal:Dot(up) > 0.99
				end
				local function open(q: Vector3): boolean
					-- (빛줄기는 파트 속에서 시작하면 그 파트를 못 맞히므로, 시작점이 파트 속인지 따로 본다)
					return workspace:Raycast(q + up * 0.02, up * 1.0, rp) == nil
						and #workspace:GetPartBoundsInBox(CFrame.new(q + up * 0.1), Vector3.one * 0.05, op) == 0
				end
				if face(m + p * 0.3) and face(m - p * 0.3) and open(m) and open(m + p * 0.3) and open(m - p * 0.3) and open(m + p * 1.2) and open(m - p * 1.2) and workspace:Raycast(m + up * 0.02, up * 40, rp) ~= nil then -- (지붕 위처럼 맵 밖 면은 뺀다)
					flatSeam += 1
					if #flatSamples < 12 then
						table.insert(flatSamples, string.format("%s %.1f,%.1f,%.1f len %.1f part %s", if sg > 0 then "floor" else "ceil", m.X, m.Y, m.Z, L, World.SPart and World.SPart[i] and World.SPart[i]:GetFullName() or "?"))
					end
					break
				end
			end
		end
		if i % 4000 == 0 then
			task.wait()
		end
	end
	return {
		flatSeam = flatSeam,
		creases = (World :: any).creases,
		flatSamples = flatSamples,
		segs = n,
		dupes = dupes,
		dupLen = math.floor(dupLen * 10 + 0.5) / 10,
		tiny = tiny,
		isolated = isolated,
		unattached = World.unattached,
		viewParts = nv,
		silViews = silViews,
		silPieces = silPieces,
		silUnattached = silUn,
		joints = joints,
		silGap = silGap,
		gapSamples = gapSamples,
		srcDup = srcDup,
		ms = math.floor((os.clock() - t0) * 1000),
		buildCpu = math.floor(World.buildCpu * 1000), -- (ms) 선 데이터 만들기 CPU(겹선 합치기 포함)
		merged = (World :: any).merged,
		isolatedDropped = (World :: any).isolatedDropped,
	}
end

return QA
