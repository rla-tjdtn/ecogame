--!strict
-- 맵 리모델 검사(remodelqa, STAGE=n 이면 그 장만): 장마다 음파에 보이는 정적 파트를 갈래로 나눠 센다.
--   mesh = 메시 소품(SonarShape Mesh) · trim = 건축 디테일 선(SonarTrim) · prim = 작은 기본 도형(손잡이·살·띠 등 2 스터드 미만 면)
--   round = 원통·구 · bare = 큰 맨 상자/쐐기(두 변 이상이 2 스터드 이상인데 메시도 디테일 선도 없는 것)
-- bare 는 이름·부모별로 묶어 많은 순서로 [BARE] 로그를 남긴다(벽 덩어리 Wall 은 벽면 선을 천장 모서리 쐐기(Haunch)가 대신 내므로
-- 그 벽에 쐐기 run 이 붙어 있으면 trim 으로 센다).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local CollectionService = game:GetService("CollectionService")
local Config = require(ReplicatedStorage.Shared.Config)
local Round = require(script.Parent.Round)

-- 숨는 곳 문짝: 판자 줄·환기 살·문틀·손잡이가 문 위에 따로 선을 내므로 맨 상자가 아니다(테두리를 달면 판자 줄과 겹선이 된다)
local DOOR_DETAIL = { HideDoor = true, HideDoorTop = true }

local function shapeOf(p: BasePart): string
	local f = p:GetAttribute("SonarShape")
	if type(f) == "string" then
		return f
	end
	if p:IsA("WedgePart") then
		return "Wedge"
	end
	if p:IsA("Part") then
		local s = (p :: Part).Shape
		if s == Enum.PartType.Cylinder then
			return "Cylinder"
		elseif s == Enum.PartType.Ball then
			return "Ball"
		end
	end
	return "Box"
end

-- railshot (STAGE=n): 2층 통로 가장자리(계단 구멍 o·두 층 높이 공간 _ 둘레)·구덩이 가장자리 난간을 같은 자리에서 찍는다(전/후 비교).
-- 자리는 격자로만 정한다(난간 모양과 상관없이 전/후 같은 곳): 가장자리 칸 중 서로 가장 먼 3곳, 그 칸에서 구멍 쪽을 비스듬히 본다.
local function railshot(ctx)
	local ask, log = ctx.ask, ctx.log
	local ps = ctx.readyPlayers(1)
	local p = ps and ps[1]
	if not p then
		return
	end
	local only = tonumber(ctx.args.Stage) or 0
	local count = 0
	for i = 1, 10 do
		if only ~= 0 and i ~= only then
			continue
		end
		Round.startStage(i)
		ctx.readyPlayers(1)
		local t0 = os.clock()
		while os.clock() - t0 < 60 do
			local st = ask(p, "stats")
			local stage = workspace:FindFirstChild("Stage")
			if st and st.ready and stage and st.buildId == stage:GetAttribute("BuildId") then
				break
			end
			task.wait(0.5)
		end
		for _, mm in Round.monsters do
			mm.startAt = os.clock() + 1e6
		end
		local stage = workspace:FindFirstChild("Stage")
		if not stage then
			continue
		end
		local r1 = string.split(stage:GetAttribute("Rows") or "", "/")
		local r2s = stage:GetAttribute("Rows2")
		local r2 = if type(r2s) == "string" then string.split(r2s, "/") else nil
		local function at(rows: { string }, x: number, z: number): string
			if z < 1 or z > #rows or x < 1 or x > #rows[1] then
				return "#"
			end
			return rows[z]:sub(x, x)
		end
		local cands = {}
		local D = { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }
		local rows = r2 or r1
		local y = if r2 then 12 else 0
		for z = 1, #rows do
			for x = 1, #rows[1] do
				local c = at(rows, x, z)
				if c == "." then
					for _, d in D do
						local n = at(rows, x + d[1], z + d[2])
						if (r2 and (n == "_" or n == "o")) or (not r2 and n == "p") then
							table.insert(cands, { x = x, z = z, d = d })
							break
						end
					end
				end
			end
		end
		local picks = {}
		local function far(c): number
			local b = math.huge
			for _, q in picks do
				b = math.min(b, math.abs(q.x - c.x) + math.abs(q.z - c.z))
			end
			return b
		end
		for _ = 1, 3 do
			local best, bd = nil, -1
			for _, c in cands do
				local f = far(c)
				if f > bd then
					best, bd = c, f
				end
			end
			if not best or (#picks > 0 and bd < 6) then
				break
			end
			table.insert(picks, best)
		end
		for k, c in picks do
			local center = Vector3.new((c.x - 0.5) * 8, y, (c.z - 0.5) * 8)
			local dv = Vector3.new(c.d[1], 0, c.d[2])
			local along = Vector3.new(dv.Z, 0, -dv.X)
			local stand = center - dv * 2.5
			local eye = stand + Vector3.new(0, 2.1, 0)
			local look = center + dv * 4 + along * 7 + Vector3.new(0, 1.0, 0)
			ctx.place(p, stand + Vector3.new(0, 0.5, 0), look)
			task.wait(0.4)
			ask(p, "lookAt", { eye, look })
			for q = 1, 2 do
				ask(p, "resetCooldown")
				ask(p, "pulseAt", eye)
				task.wait(if q == 1 then 2.0 else 1.3)
			end
			log(("[SHOT] ch%d-r1 rail%d %d,%d eye=%.1f,%.1f,%.1f unixms=%d"):format(i, k, c.x, c.z, eye.X, eye.Y, eye.Z, DateTime.now().UnixTimestampMillis))
			count += 1
			task.wait(1.2)
		end
	end
	ask(p, "lookAt", nil)
	ctx.check("rail shots", count > 0, count)
end

local function census(ctx)
	local check, log = ctx.check, ctx.log
	local only = tonumber(ctx.args.Stage) or 0
	local total = { mesh = 0, trim = 0, prim = 0, round = 0, bare = 0, line = 0, none = 0 }
	for i = 1, 10 do
		if only ~= 0 and i ~= only then
			continue
		end
		Round.startStage(i)
		task.wait(1)
		local stage = Round.info and (Round.info :: any).folder

		check(("stage %d built"):format(i), stage ~= nil)
		if not stage then
			continue
		end
		local c = { mesh = 0, trim = 0, prim = 0, round = 0, bare = 0, line = 0, none = 0 }
		local bareBy: { [string]: number } = {}
		for _, p in CollectionService:GetTagged(Config.Tags.Renderable) do
			if not p:IsA("BasePart") or not p:IsDescendantOf(stage) then
				continue
			end
			if p.Transparency >= 1 or p:GetAttribute("SonarHidden") == true then
				continue
			end
			local sh = shapeOf(p)
			local s = p.Size
			if sh == "Mesh" then
				c.mesh += 1
			elseif p:GetAttribute("SonarTrim") ~= nil then
				c.trim += 1
			elseif sh == "Cylinder" or sh == "Ball" or sh == "Disc" then
				c.round += 1
			elseif sh == "Line" then
				c.line += 1
			elseif sh == "None" then
				c.none += 1
			else
				local d = { s.X, s.Y, s.Z }
				table.sort(d)
				if d[2] >= 2 and p.Name ~= "Wall" and p.Name ~= "WallBase" and not DOOR_DETAIL[p.Name] then
					c.bare += 1
					local k = (p.Parent and p.Parent.Name or "?") .. "/" .. p.Name
					bareBy[k] = (bareBy[k] or 0) + 1
				elseif p.Name == "Wall" then
					c.trim += 1 -- (벽면 선은 쐐기 run 이 낸다)
				else
					c.prim += 1
				end
			end
		end
		local keys = {}
		for k in bareBy do
			table.insert(keys, k)
		end
		table.sort(keys, function(a, b)
			return bareBy[a] > bareBy[b]
		end)
		local top = {}
		for n = 1, math.min(25, #keys) do
			table.insert(top, keys[n] .. "=" .. bareBy[keys[n]])
		end
		log(("[REMODEL] stage %d mesh %d trim %d prim %d round %d line %d bare %d"):format(i, c.mesh, c.trim, c.prim, c.round, c.line, c.bare))
		log(("[BARE] stage %d %s"):format(i, table.concat(top, " ")))
		ctx.R.info["remodel" .. i] = c
		for k, v in c do
			total[k] += v
		end
	end
	ctx.R.info.remodelTotal = total
	log(("[REMODEL] total mesh %d trim %d prim %d round %d bare %d"):format(total.mesh, total.trim, total.prim, total.round, total.bare))
	check("remodel census ran", true)
end

return function(ctx)
	if ctx.args.Test == "railshot" then
		railshot(ctx)
	else
		census(ctx)
	end
end
