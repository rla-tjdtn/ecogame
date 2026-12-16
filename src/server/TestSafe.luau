--!strict
-- 안전 구역 검사(safeqa): 1~10장마다 시작 방 안전 칸 수가 적당한지(맵 전체로 번지지 않는지),
--   시작 칸 1층은 안전이고, 두 층 건물이면 시작 칸 바로 위 2층은 안전이 아닌지 본다.
local Config = require(game:GetService("ReplicatedStorage").Shared.Config)
local Round = require(script.Parent.Round)
local Players = game:GetService("Players")

return function(ctx)
	local log, check = ctx.log, ctx.check
	check("player ready", ctx.readyPlayers(1) ~= nil)
	local was = Config.SafeZone.Enabled
	Config.SafeZone.Enabled = true -- (시험 하네스는 평소 꺼 둔다)
	for si = 1, if ctx.args.Test ~= "safeqa" then 0 else #Config.Stages do
		Round.startStage(si)
		ctx.readyPlayers(1)
		task.wait(1)
		local stage = workspace:FindFirstChild("Stage")
		local rows = stage and stage:GetAttribute("Rows")
		if type(rows) ~= "string" then
			check("stage " .. si .. " rows", false)
			continue
		end
		local n = 0
		for _ in Round.safe do
			n += 1
		end
		local sx, sy
		for y, row in string.split(rows, "/") do
			local x = string.find(row, "S", 1, true)
			if x then
				sx, sy = x - 1, y - 1
				break
			end
		end
		local two = stage:GetAttribute("Rows2") ~= nil
		log(string.format("[SAFE] st%d tiles=%d two=%s top=%s", si, n, tostring(two), tostring(stage:GetAttribute("SafeTop"))))
		check("st" .. si .. " safe zone is a start room (1..90 tiles)", n >= 1 and n <= 90, tostring(n))
		if sx then
			local p = Vector3.new(sx * 8 + 4, 3, sy * 8 + 4)
			check("st" .. si .. " start tile is safe", Round.inSafe(p))
			if two then
				check("st" .. si .. " 2F above start is not safe", not Round.inSafe(p + Vector3.new(0, 12, 0)))
			end
		end
	end
	-- safeshot: 장마다 시작 방(안전), 시작 방 밖 1층(안전 아님), 두 층 건물이면 시작 방 바로 위 2층(안전 아님)에 서서
	--   HUD "안전 구역" 표시를 확인하고 [SHOT] 줄(unixms)을 남긴다(창 캡처로 눈 확인)
	if ctx.args.Test == "safeshot" then
		local p = Players:GetPlayers()[1]
		for si = 1, #Config.Stages do
			Round.startStage(si)
			ctx.readyPlayers(1)
			task.wait(1)
			local stage = workspace:FindFirstChild("Stage") :: Instance
			local rows = string.split(stage:GetAttribute("Rows") :: string, "/")
			local two = stage:GetAttribute("Rows2") ~= nil
			local sx, sy
			for y, row in rows do
				local x = string.find(row, "S", 1, true)
				if x then
					sx, sy = x - 1, y - 1
					break
				end
			end
			-- 안전 구역 밖 1층 칸: 안전 칸이 아니고 바닥(.)인 칸 중 시작에서 가장 가까운 곳
			local ox, oy, bd = nil, nil, math.huge
			for y, row in rows do
				for x = 1, #row do
					if string.sub(row, x, x) == "." and not Round.safe[(x - 1) .. "," .. (y - 1)] then
						local d = math.abs(x - 1 - sx) + math.abs(y - 1 - sy)
						if d < bd then
							ox, oy, bd = x - 1, y - 1, d
						end
					end
				end
			end
			local spots = { { "in", Vector3.new(sx * 8 + 4, 3, sy * 8 + 4), true } }
			if ox then
				table.insert(spots, { "out", Vector3.new(ox * 8 + 4, 3, oy * 8 + 4), false })
			end
			if two then
				local r2 = string.split(stage:GetAttribute("Rows2") :: string, "/")
				local c = string.sub(r2[sy + 1], sx + 1, sx + 1)
				if c ~= "#" and c ~= "_" and c ~= " " then
					table.insert(spots, { "up", Vector3.new(sx * 8 + 4, 15, sy * 8 + 4), false })
				else
					-- (바로 위가 벽이면 시작 방 안 다른 칸 위 2층 바닥)
					for k in Round.safe do
						local xy = string.split(k, ",")
						local x, y = tonumber(xy[1]) :: number, tonumber(xy[2]) :: number
						local c2 = string.sub(r2[y + 1], x + 1, x + 1)
						if c2 == "." then
							table.insert(spots, { "up", Vector3.new(x * 8 + 4, 15, y * 8 + 4), false })
							break
						end
					end
				end
			end
			for _, sp in spots do
				ctx.place(p, sp[2], sp[2] + Vector3.new(6, -1, 0))
				task.wait(1.4)
				local kh = ctx.ask(p, "keyHud")
				local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
				log(("[SHOT] ch%d safe-%s y=%.1f hud=%s unixms=%d"):format(si, sp[1], if root then root.Position.Y else -1, tostring(kh and kh.safe), DateTime.now().UnixTimestampMillis))
				check(("st%d %s: HUD safe label %s"):format(si, sp[1], if sp[3] then "shown" else "hidden"), kh ~= nil and kh.safe == sp[3], tostring(kh and kh.safe))
				task.wait(0.6)
			end
		end
	end
	-- dotshot: 장마다 시작 칸(과 가장 가까운 바깥 칸)에서 발밑·앞을 음파 전·후로 찍는다([SHOT] dot-*),
	--   플레이어 둘레 6스터드 안 짧은 선(0.4 이하)을 [DOT] 로 남긴다(사용자 "캐릭터 주변에 이상한 점들")
	if ctx.args.Test == "dotshot" then
		local p = Players:GetPlayers()[1]
		local function shot(si: number, tag: string)
			log(("[SHOT] ch%d dot-%s y=0 hud=- unixms=%d"):format(si, tag, DateTime.now().UnixTimestampMillis))
		end
		local only = if (tonumber(ctx.args.Stage) or 0) > 0 then tonumber(ctx.args.Stage) else nil
		for si = 1, #Config.Stages do
			if only and si ~= only then
				continue
			end
			Round.startStage(si)
			ctx.readyPlayers(1)
			task.wait(1)
			local stage = workspace:FindFirstChild("Stage") :: Instance
			local rows = string.split(stage:GetAttribute("Rows") :: string, "/")
			local sx, sy
			for y, row in rows do
				local x = string.find(row, "S", 1, true)
				if x then
					sx, sy = x - 1, y - 1
					break
				end
			end
			-- 보는 쪽: 시작 칸 4방향 중 바닥(.)인 이웃
			local dir = Vector3.new(1, 0, 0)
			for _, d in { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } } do
				local r = rows[sy + 1 + d[2]]
				local c = r and string.sub(r, sx + 1 + d[1], sx + 1 + d[1])
				if c and c ~= "#" and c ~= "" then
					dir = Vector3.new(d[1], 0, d[2])
					break
				end
			end
			local pos = Vector3.new(sx * 8 + 4, 3, sy * 8 + 4)
			ctx.place(p, pos, pos + dir * 6)
			task.wait(1.5)
			local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not root then
				check("st" .. si .. " root", false)
				continue
			end
			local eye = root.Position + Vector3.new(0, 1.5, 0)
			local feet = root.Position - Vector3.new(0, 2.5, 0)
			ctx.ask(p, "lookAt", { eye, feet + dir * 2.5 })
			task.wait(0.4)
			shot(si, "pre")
			ctx.ask(p, "resetCooldown")
			ctx.ask(p, "fire")
			task.wait(0.6)
			shot(si, "down")
			local near = ctx.ask(p, "linesDump", { root.Position, 6, 0.4 }) or {}
			local all = ctx.ask(p, "linesDump", { root.Position, 6 }) or {}
			local parts = {}
			for i = 1, math.min(#near, 12) do
				local l = near[i]
				local m = (l.a + l.b) / 2
				table.insert(parts, ("%.2f@%.1f,%.1f,%.1f"):format(l.len, m.X, m.Y, m.Z))
			end
			log(("[DOT] ch%d near6=%d short<=0.4=%d %s"):format(si, #all, #near, table.concat(parts, " ")))
			ctx.ask(p, "lookAt", { eye, feet + dir * 0.4 })
			task.wait(0.4)
			shot(si, "fwd")
			task.wait(2)
			shot(si, "late")
			ctx.ask(p, "lookAt", nil)
		end
	end
	Config.SafeZone.Enabled = was
end
