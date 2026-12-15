--!nonstrict
-- (시험) 한 자리에서 음파 한 번이 실제로 켜는 선과 그 자리에서 눈에 보이는 선을 비교한다.
-- 켜짐 = 붙은 칸 중 하나라도 (그 칸까지 빈 칸 경로 거리 + 칸→선 가운데 거리) <= Radius.
-- 보임 = 눈에서 선 가운데까지 곧은 거리 <= 30 이고, 그 사이를 막는 것이 없다(선이 놓인 면 바로 앞(0.25 안)에서 맞는 것은 보임).
local World = require(script.Parent.SonarWorld)
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local V = {}

function V.run(eye: Vector3): { [string]: any }
	local t0 = os.clock()
	local S = Config.Sonar
	local R = S.Radius
	local o, cs = World.origin, World.cs
	local nx, ny, nz = World.nx, World.ny, World.nz
	local occ = World.occ
	local function idx(x, y, z)
		return x + nx * (y + ny * z)
	end
	local ex, ey, ez = math.floor((eye.X - o.X) / cs), math.floor((eye.Y - o.Y) / cs), math.floor((eye.Z - o.Z) / cs)
	-- 거리(경로): 26 이웃 다익스트라(간단한 버킷 큐)
	local dist: { [number]: number } = {}
	local start = idx(ex, ey, ez)
	dist[start] = 0
	local q = { { start, 0 } }
	local head = 1
	local nbr = {}
	for dz = -1, 1 do
		for dy = -1, 1 do
			for dx = -1, 1 do
				if dx ~= 0 or dy ~= 0 or dz ~= 0 then
					table.insert(nbr, { dx, dy, dz, cs * math.sqrt(dx * dx + dy * dy + dz * dz) })
				end
			end
		end
	end
	-- (단순 반복 완화: 칸 수가 적어 충분히 빠르다)
	while head <= #q do
		local c, d = q[head][1], q[head][2]
		head += 1
		if d > dist[c] then
			continue
		end
		local x = c % nx
		local y = (c // nx) % ny
		local z = c // (nx * ny)
		for _, n in nbr do
			local xx, yy, zz = x + n[1], y + n[2], z + n[3]
			if xx >= 0 and yy >= 0 and zz >= 0 and xx < nx and yy < ny and zz < nz then
				local j = idx(xx, yy, zz)
				if buffer.readu8(occ, j) == 0 then
					-- (대각선은 두 곁 칸이 다 비어야: 벽 모서리를 새지 않게)
					local ok = true
					if n[1] ~= 0 and (n[2] ~= 0 or n[3] ~= 0) then
						ok = buffer.readu8(occ, idx(xx, y, z)) == 0
					end
					if ok and n[3] ~= 0 and (n[1] ~= 0 or n[2] ~= 0) then
						ok = buffer.readu8(occ, idx(x, y, zz)) == 0
					end
					local nd = d + n[4]
					if ok and nd <= R and (dist[j] == nil or nd < dist[j]) then
						dist[j] = nd
						table.insert(q, { j, nd })
					end
				end
			end
		end
	end
	-- 선분마다 켜지는가
	local lit: { [number]: boolean } = {}
	for c, d in dist do
		local segs = World.cellSegs[c + 1]
		if segs then
			local x = c % nx
			local y = (c // nx) % ny
			local z = c // (nx * ny)
			local center = o + Vector3.new((x + 0.5) * cs, (y + 0.5) * cs, (z + 0.5) * cs)
			for _, s in segs do
				if not lit[s] and d + (World.SM[s] - center).Magnitude <= R then
					lit[s] = true
				end
			end
		end
	end
	-- 거꾸로: 선분 → 붙은 칸
	local segCells: { [number]: { number } } = {}
	for c, segs in World.cellSegs do
		for _, s in segs do
			local l = segCells[s]
			if l then
				table.insert(l, c)
			else
				segCells[s] = { c }
			end
		end
	end
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Include
	rp.FilterDescendantsInstances = { World.stage }
	local vis, unlit, unlitLen = 0, 0, 0
	local why = { noCell = 0, farCell = 0 }
	local samples = {}
	for s = 1, World.segCount do
		local m = World.SM[s]
		local v = m - eye
		local L = v.Magnitude
		if L <= 30 and L > 0.5 then
			local hit = workspace:Raycast(eye, v.Unit * (L + 0.05), rp)
			if not hit or (hit.Position - m).Magnitude < 0.25 or (hit.Position - eye).Magnitude >= L - 0.25 then
				vis += 1
				if not lit[s] then
					unlit += 1
					unlitLen += (World.SB[s] - World.SA[s]).Magnitude
					local cells = segCells[s]
					local w = if not cells then "noCell" else "farCell"
					why[w] += 1
					if #samples < 25 then
						local best = math.huge
						for _, c in cells or {} do
							local d = dist[c - 1]
							if d then
								best = math.min(best, d)
							end
						end
						local pt = World.SPart and World.SPart[s]
						table.insert(samples, string.format("%s %.1f,%.1f,%.1f L%.1f cells %d best %s part %s", w, m.X, m.Y, m.Z, L, cells and #cells or 0, if best < math.huge then string.format("%.1f", best) else "-", pt and pt:GetFullName() or "?"))
					end
				end
			end
		end
		if s % 20000 == 0 then
			task.wait()
		end
	end
	-- 그려졌나: 지금 화면(카메라 시야) 안에 있고 보이며 켜져야 할 선분이 실제로 밝게 칠해진 선 파트로 있는가
	local drawMiss, drawCheck = 0, 0
	local drawSamples = {}
	if V.lineMids then
		local Lmid = {}
		for _, m in V.lineMids do
			Lmid[string.format("%.1f,%.1f,%.1f", m.X, m.Y, m.Z)] = true
		end
		local cam = workspace.CurrentCamera
		local cf = cam.CFrame
		local vs = cam.ViewportSize
		local tv = math.tan(math.rad(cam.FieldOfView) / 2)
		local th = tv * (if vs.Y > 0 then vs.X / vs.Y else 16 / 9)
		for s = 1, World.segCount do
			if lit[s] then
				local m = World.SM[s]
				local d = m - cf.Position
				local z = d:Dot(cf.LookVector)
				local L = (m - eye).Magnitude
				if z > 1 and L <= 30 and math.abs(d:Dot(cf.RightVector)) <= z * th * 0.95 and math.abs(d:Dot(cf.UpVector)) <= z * tv * 0.95 then
					local hit = workspace:Raycast(eye, (m - eye).Unit * (L + 0.05), rp)
					if not hit or (hit.Position - m).Magnitude < 0.25 or (hit.Position - eye).Magnitude >= L - 0.25 then
						drawCheck += 1
						local found = false
						for _, dx in { 0, -0.05, 0.05 } do
							local k = string.format("%.1f,%.1f,%.1f", m.X + dx, m.Y + dx, m.Z + dx)
							if Lmid[k] then
								found = true
								break
							end
						end
						if not found then
							drawMiss += 1
							if #drawSamples < 10 then
								table.insert(drawSamples, string.format("%.1f,%.1f,%.1f L%.1f", m.X, m.Y, m.Z, L))
							end
						end
					end
				end
			end
		end
	end
	-- 가까운(12 안) 부품마다: 이름·모양·크기·속성·선분 수
	local near = {}
	if V.listNear then
		local segOf: { [Instance]: number } = {}
		for s = 1, World.segCount do
			local pt = World.SPart[s]
			if pt then
				segOf[pt] = (segOf[pt] or 0) + 1
			end
		end
		local op = OverlapParams.new()
		op.FilterType = Enum.RaycastFilterType.Include
		op.FilterDescendantsInstances = { World.stage }
		for _, q in workspace:GetPartBoundsInRadius(eye, 12, op) do
			local sz = q.Size
			if true then
				table.insert(near, string.format("%s %s(%s cc=%s tr=%.1f) sz %.2f,%.2f,%.2f @%.1f,%.1f,%.1f trim=%s hid=%s shape=%s segs %d", q:GetFullName():gsub("Workspace.Stage.", ""), q.ClassName, require(game:GetService("ReplicatedStorage").Shared.SonarGeometry).shapeOf(q), tostring(q.CanCollide), q.Transparency, sz.X, sz.Y, sz.Z, q.Position.X, q.Position.Y, q.Position.Z, tostring(q:GetAttribute("SonarTrim")), tostring(q:GetAttribute("SonarHidden")), tostring(q:GetAttribute("SonarShape")), segOf[q] or 0))
			end
		end
	end
	-- 한 직선(점 pt, 방향 dir) 위 선분 목록: 켜짐·그려짐
	local probe = {}
	if V.probe then
		local pt, dir = V.probe[1], V.probe[2].Unit
		local Lmid = {}
		for _, m in V.lineMids or {} do
			Lmid[string.format("%.1f,%.1f,%.1f", m.X, m.Y, m.Z)] = true
		end
		for s = 1, World.segCount do
			local m = World.SM[s]
			local v = m - pt
			local off = v - dir * v:Dot(dir)
			local d = World.SB[s] - World.SA[s]
			if off.Magnitude < 0.3 and math.abs(v:Dot(dir)) < 25 and math.abs(d.Unit:Dot(dir)) > 0.9 then
				table.insert(probe, string.format("%.2f,%.2f,%.2f len%.1f lit=%s drawn=%s cells=%d part=%s", m.X, m.Y, m.Z, d.Magnitude, tostring(lit[s] == true), tostring(Lmid[string.format("%.1f,%.1f,%.1f", m.X, m.Y, m.Z)] == true), #(segCells[s] or {}), World.SPart[s] and World.SPart[s].Name or "?"))
			end
		end
	end
	return { probe = probe, near = near, drawCheck = drawCheck, drawMiss = drawMiss, drawSamples = drawSamples, litTotal = (function() local n = 0 for _ in lit do n += 1 end return n end)(), vis = vis, unlit = unlit, unlitLen = math.floor(unlitLen), noCell = why.noCell, farCell = why.farCell, samples = samples, reach = head - 1, ms = math.floor((os.clock() - t0) * 1000) }
end

return V
