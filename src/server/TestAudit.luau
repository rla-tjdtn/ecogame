--!strict
-- 전체 검수용(whatshere, STAGE=n PICK="ex,ey,ez>lx,ly,lz|..."): 그 장을 띄우고, 눈 자리에서 보는 쪽 원뿔(40°, 32 스터드) 안의
--   보이는 파트를 소품(맨 위 Model)·부모별로 묶어 [HERE] 로그를 남긴다(구역 화면에서 정체 모를 선이 무엇인지 찾는다).
local Round = require(script.Parent.Round)

local function topOf(p: Instance, stage: Instance): Instance
	local cur = p
	while cur.Parent and cur.Parent ~= stage and cur.Parent.Parent ~= stage do
		cur = cur.Parent
	end
	return cur
end

return function(ctx)
	local log, check = ctx.log, ctx.check
	if ctx.args.Test == "nookqa" then
		-- nookqa (STAGE=n PICK="cx,cz>gx,gz|..." 칸 번호, ROUNDS=반복): 괴물마다 그 칸에 세우고 목표 칸으로 길을 걷게 해
		--   8초 안에 6 스터드 벗어나는지(좁은 곳 끼임 재현)
		check("player ready", ctx.readyPlayers(1) ~= nil)
		Round.startStage(tonumber(ctx.args.Stage) or 1)
		ctx.readyPlayers(1)
		task.wait(2)
		local reps = math.max(1, tonumber(ctx.args.Rounds) or 3)
		for item in string.gmatch(tostring(ctx.args.Pick or ""), "[^|]+") do
			local cx, cz, gx, gz = item:match("^(%d+),(%d+)>(%d+),(%d+)$")
			if not cx then
				continue
			end
			local fails = {}
			for _, m in Round.monsters do
				for r = 1, reps do
					local nook = Vector3.new(tonumber(cx) :: number * 8 + 4, 0, tonumber(cz) :: number * 8 + 4)
					local goal = Vector3.new(tonumber(gx) :: number * 8 + 4, 0.5, tonumber(gz) :: number * 8 + 4)
					local rp = m.root.Position
					m.model:PivotTo(m.model:GetPivot() + Vector3.new(nook.X - rp.X, 0, nook.Z - rp.Z) + Vector3.new(math.random() * 2 - 1, 0, math.random() * 2 - 1))
					m.root.AssemblyLinearVelocity = Vector3.zero
					task.wait(0.3)
					m.startAt = 0
					m:setState("Wander")
					m.waypoints = {}
					local start = m.root.Position
					local okPath = m:pathTo(goal)
					local t0, outT = os.clock(), nil
					while os.clock() - t0 < 8 do
						task.wait(0.1)
						local d = m.root.Position - start
						if Vector3.new(d.X, 0, d.Z).Magnitude > 6 then
							outT = os.clock() - t0
							break
						end
					end
					m.startAt = math.huge
					m.waypoints = {}
					m.hum:MoveTo(m.root.Position)
					local tail = {}
					for i = math.max(1, #m.log - 3), #m.log do
						table.insert(tail, m.log[i])
					end
					log(string.format("[NOOK] %s r%d c%s,r%s -> c%s,r%s path=%s out=%s | %s", tostring(m.model:GetAttribute("CreatureId") or m.kind), r, cx, cz, gx, gz, tostring(okPath), if outT then string.format("%.1fs", outT) else "NO", table.concat(tail, "; ")))
					if not outT then
						table.insert(fails, tostring(m.model:GetAttribute("CreatureId") or m.kind) .. "#" .. r)
					end
				end
			end
			check(string.format("monsters leave c%s,r%s toward c%s,r%s within 8 s", cx, cz, gx, gz), #fails == 0, table.concat(fails, " "))
		end
		return
	end
	local ps = ctx.readyPlayers(1)
	check("player ready", ps ~= nil)
	local si = tonumber(ctx.args.Stage) or 1
	Round.startStage(si)
	ctx.readyPlayers(1)
	task.wait(2)
	local stage = workspace:FindFirstChild("Stage")
	check("stage built", stage ~= nil)
	if not stage then
		return
	end
	local n = 0
	for item in string.gmatch(tostring(ctx.args.Pick or ""), "[^|]+") do
		local ex, ey, ez, lx, ly, lz = item:match("^([%d%.%-]+),([%d%.%-]+),([%d%.%-]+)>([%d%.%-]+),([%d%.%-]+),([%d%.%-]+)$")
		if not ex then
			-- (보는 쪽 없이 눈 자리만: 둘레 전체 26 스터드)
			ex, ey, ez = item:match("^([%d%.%-]+),([%d%.%-]+),([%d%.%-]+)$")
			lx, ly, lz = ex, ey, ez
		end
		if not ex then
			continue
		end
		n += 1
		local eye = Vector3.new(tonumber(ex) :: number, tonumber(ey) :: number, tonumber(ez) :: number)
		local look = Vector3.new(tonumber(lx) :: number, tonumber(ly) :: number, tonumber(lz) :: number)
		if (look - eye).Magnitude < 0.1 then
			-- (zoneshot 과 같은 규칙으로 보는 쪽을 고른다: 8방향 중 25 스터드 안쪽에서 가장 트인 쪽을 조금 내려다봄)
			local rp = RaycastParams.new()
			rp.FilterType = Enum.RaycastFilterType.Include
			rp.FilterDescendantsInstances = { stage }
			rp.RespectCanCollide = true
			local bestDir, bestLen = Vector3.new(0, 0, -1), -1
			for a = 0, 7 do
				local dir8 = Vector3.new(math.cos(a * math.pi / 4), 0, math.sin(a * math.pi / 4))
				local hit = workspace:Raycast(eye, dir8 * 40, rp)
				local L = if hit then (hit.Position - eye).Magnitude else 40
				L = if L <= 25 then L else 25 - (L - 25) * 0.6
				if L > bestLen then
					bestDir, bestLen = dir8, L
				end
			end
			look = eye + bestDir * 12 - Vector3.new(0, 2, 0)
		end
		local all = false
		local dir = (look - eye).Unit
		local groups: { [Instance]: { near: number, count: number, sample: string } } = {}
		for _, d in stage:GetDescendants() do
			if not d:IsA("BasePart") then
				continue
			end
			local p = d :: BasePart
			if p.Transparency >= 1 and p:GetAttribute("SonarShape") ~= "Line" then
				continue
			end
			local v = p.Position - eye
			local dist = v.Magnitude
			if dist > (if all then 26 else 32) or dist < 0.5 or (not all and v.Unit:Dot(dir) < math.cos(math.rad(40))) then
				continue
			end
			local top = topOf(p, stage)
			local g = groups[top]
			if not g then
				g = { near = dist, count = 0, sample = "" }
				groups[top] = g
			end
			g.count += 1
			if dist <= g.near then
				g.near = dist
				g.sample = string.format("%s %s size=%.2f,%.2f,%.2f at=%.1f,%.1f,%.1f mesh=%s", p.Name, p.ClassName, p.Size.X, p.Size.Y, p.Size.Z, p.Position.X, p.Position.Y, p.Position.Z, tostring(p:GetAttribute("SonarMesh") or p:GetAttribute("SonarShape") or ""))
			end
		end
		local list = {}
		for top, g in groups do
			table.insert(list, { top = top, g = g })
		end
		table.sort(list, function(a, b)
			return a.g.near < b.g.near
		end)
		log(("[HERE] #%d eye=%s look=%s groups=%d"):format(n, tostring(eye), tostring(look), #list))
		for k = 1, math.min(#list, 40) do
			local e = list[k]
			log(("[HERE] #%d %.1f %s (%s) n=%d | %s"):format(n, e.g.near, e.top:GetFullName():gsub("^Workspace%.Stage%.", ""), e.top.ClassName, e.g.count, e.g.sample))
		end
	end
	check("picks done", n > 0, n)
end
