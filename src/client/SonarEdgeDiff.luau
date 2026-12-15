--!nonstrict
-- (시험) 기준선(fbf6348 SonarWorld)에 있던 선분 중 지금 선분으로 덮이지 않는 것(빠진 진짜 모서리 후보)을 찾는다.
-- 둘 다 "칸에 붙은(음파로 켜질 수 있는)" 선분만 비교한다. 0.5 간격 점마다 지금 선분 0.08 안·나란한 것이 있으면 덮임.
local World = require(script.Parent.SonarWorld)
local D = {}

local function attachedSet(W): { [number]: boolean }
	local s = {}
	for _, l in W.cellSegs do
		for _, i in l do
			s[i] = true
		end
	end
	return s
end

function D.run(stage: Instance): { [string]: any }
	local t0 = os.clock()
	World.debugKeep = true
	World.build(stage)
	World.debugKeep = false
	local Base = require(script.Parent.SonarWorldBase)
	Base.build(stage)
	for _, d in Base.doors or {} do
		if d.conn then
			d.conn:Disconnect()
		end
	end
	local nowAtt = attachedSet(World)
	local baseAtt = attachedSet(Base)
	local B = 1
	local function key(x, y, z)
		return (x + 2048) + (y + 2048) * 4096 + (z + 2048) * 16777216
	end
	local TOL = 0.13 -- (겹선 합치기 MERGE_TOL 0.12 보다 조금 크게: 합쳐서 남은 한 줄은 덮인 것으로 본다)
	local function mkHash(SA, SB, n, filt)
		local hash = {}
		for i = 1, n do
			if filt == nil or filt[i] then
				local a, b = SA[i], SB[i]
				local L = (b - a).Magnitude
				local k = math.max(1, math.ceil(L / 0.5))
				local seen = {}
				for s = 0, k do
					local p = a + (b - a) * (s / k)
					local kk = key(p.X // B, p.Y // B, p.Z // B)
					if not seen[kk] then
						seen[kk] = true
						local l = hash[kk]
						if l then
							table.insert(l, i)
						else
							hash[kk] = { i }
						end
					end
				end
			end
			if i % 20000 == 0 then
				task.wait()
			end
		end
		return function(p: Vector3, dir: Vector3): boolean
			local x, y, z = p.X // B, p.Y // B, p.Z // B
			for dz = -1, 1 do
				for dy = -1, 1 do
					for dx = -1, 1 do
						local l = hash[key(x + dx, y + dy, z + dz)]
						if l then
							for _, j in l do
								local a, b = SA[j], SB[j]
								local d = b - a
								local L = d.Magnitude
								if L > 1e-4 then
									local u = d / L
									if math.abs(u:Dot(dir)) > 0.95 then
										local t = math.clamp((p - a):Dot(u), 0, L)
										if (a + u * t - p).Magnitude < TOL then
											return true
										end
									end
								end
							end
						end
					end
				end
			end
			return false
		end
	end
	local dbg = World.dbg
	local inRaw = dbg and mkHash(dbg.raw[1], dbg.raw[2], dbg.raw[3])
	local inDedup = dbg and mkHash(dbg.dedup[1], dbg.dedup[2], dbg.dedup[3])
	local inJoined = dbg and mkHash(dbg.joined[1], dbg.joined[2], dbg.joined[3])
	local inFinal = mkHash(World.SA, World.SB, World.segCount, nil)
	local stageMiss = { raw = 0, dedup = 0, joined = 0, final = 0, attach = 0 }
	local hash = {}
	local SA, SB = World.SA, World.SB
	for i = 1, World.segCount do
		if nowAtt[i] then
			local a, b = SA[i], SB[i]
			local L = (b - a).Magnitude
			local k = math.max(1, math.ceil(L / 0.5))
			local seen = {}
			for s = 0, k do
				local p = a + (b - a) * (s / k)
				local kk = key(p.X // B, p.Y // B, p.Z // B)
				if not seen[kk] then
					seen[kk] = true
					local l = hash[kk]
					if l then
						table.insert(l, i)
					else
						hash[kk] = { i }
					end
				end
			end
		end
		if i % 20000 == 0 then
			task.wait()
		end
	end
	local function covered(p: Vector3, dir: Vector3): boolean
		local x, y, z = p.X // B, p.Y // B, p.Z // B
		for dz = -1, 1 do
			for dy = -1, 1 do
				for dx = -1, 1 do
					local l = hash[key(x + dx, y + dy, z + dz)]
					if l then
						for _, j in l do
							local a, b = SA[j], SB[j]
							local d = b - a
							local L = d.Magnitude
							if L > 1e-4 then
								local u = d / L
								if math.abs(u:Dot(dir)) > 0.95 then
									local t = math.clamp((p - a):Dot(u), 0, L)
									if (a + u * t - p).Magnitude < TOL then
										return true
									end
								end
							end
						end
					end
				end
			end
		end
		return false
	end
	local missLen, baseLen, missRuns = 0, 0, 0
	local byPart: { [string]: { n: number, len: number, s: string } } = {}
	local op = OverlapParams.new()
	op.FilterType = Enum.RaycastFilterType.Include
	op.FilterDescendantsInstances = { stage }
	local BA, BB = Base.SA, Base.SB
	for i = 1, Base.segCount do
		if baseAtt[i] then
			local a, b = BA[i], BB[i]
			local d = b - a
			local L = d.Magnitude
			if L > 0.05 then
				baseLen += L
				local u = d / L
				local k = math.max(1, math.ceil(L / 0.5))
				local miss = 0
				local where = ""
				for s = 0, k - 1 do
					local p = a + d * ((s + 0.5) / k)
					if not covered(p, u) then
						miss += 1
						-- 어느 단계에서 사라졌나: 묻힘 판정(raw) → 겹선 합치기(dedup) → 잇기(joined) → 잡선·턱 빼기(final) → 칸 붙이기(attach)
						local st = if inRaw and not inRaw(p, u) then "raw" elseif inDedup and not inDedup(p, u) then "dedup" elseif inJoined and not inJoined(p, u) then "joined" elseif not inFinal(p, u) then "final" else "attach"
						stageMiss[st] += L / k
						where = st
					end
				end
				if miss > 0 then
					local ml = L * miss / k
					missLen += ml
					if ml >= 0.15 then
						missRuns += 1
						local m = (a + b) / 2
						local ps = workspace:GetPartBoundsInRadius(m, 0.05, op)
						local nm = "?"
						if #ps > 0 then
							local names = {}
							for _, q in ps do
								table.insert(names, q.Name .. "(" .. (q:GetAttribute("SonarHidden") and "hid," or "") .. (q:GetAttribute("SonarTrim") or "") .. ")")
							end
							table.sort(names)
							nm = table.concat(names, "+")
						end
						nm = where .. " " .. nm
						local e = byPart[nm]
						if not e then
							e = { n = 0, len = 0, s = "" }
							byPart[nm] = e
						end
						e.n += 1
						e.len += ml
						if e.n <= 3 then
							e.s ..= string.format(" [%.1f,%.1f,%.1f→%.1f,%.1f,%.1f %.1f/%.1f %s]", a.X, a.Y, a.Z, b.X, b.Y, b.Z, ml, L, where)
						end
					end
				end
			end
		end
		if i % 5000 == 0 then
			task.wait()
		end
	end
	local list = {}
	for nm, e in byPart do
		table.insert(list, { nm = nm, n = e.n, len = e.len, s = e.s })
	end
	table.sort(list, function(x, y)
		return x.len > y.len
	end)
	local top = {}
	for i = 1, math.min(40, #list) do
		local e = list[i]
		table.insert(top, string.format("%s n%d len%.1f%s", e.nm, e.n, e.len, e.s))
	end
	-- 기준선 데이터 풀기(메모리)
	Base.SA, Base.SB, Base.SM, Base.cellSegs = {}, {}, {}, {}
	World.dbg = nil
	return {
		stageMiss = string.format("raw %.0f dedup %.0f joined %.0f final %.0f attach %.0f", stageMiss.raw, stageMiss.dedup, stageMiss.joined, stageMiss.final, stageMiss.attach),
		baseSegs = Base.segCount,
		nowSegs = World.segCount,
		baseLen = math.floor(baseLen),
		missLen = math.floor(missLen * 10) / 10,
		missRuns = missRuns,
		top = top,
		ms = math.floor((os.clock() - t0) * 1000),
	}
end

return D
