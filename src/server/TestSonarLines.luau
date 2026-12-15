--!nonstrict
-- (자동 테스트 전용) 음파 선 품질(docs/sonar-lines-qa.md).
--   lineqa  (STAGE=n 이면 그 장만, 0 이면 1~10장): 장마다 SonarQA 숫자(겹선·짧은 조각·떠 있는 선·못 붙는 선분·실루엣 누락·관 이음 어긋남)
--           + 팀원 넷이 한꺼번에 쏘는 장면에서 선 풀 부족(dropped)
--   lineshot (STAGE=n 이면 그 장만): 장마다 같은 자리(탱크·배관 기계, 기둥, 계단, 문, 배관)에서 음파를 쏜 장면.
--           로그 [SHOT] 줄(unixms)에 맞춰 측정 담당이 창을 캡처한다(전·후 같은 자리).
-- TestHarness 가 ctx(ask·check·log·place·readyPlayers·R·args)를 넘겨 부른다.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local CollectionService = game:GetService("CollectionService")
local Config = require(ReplicatedStorage.Shared.Config)
local Round = require(script.Parent.Round)

local function waitClient(ctx, p)
	local t = os.clock()
	while os.clock() - t < 60 do
		local st = ctx.ask(p, "stats")
		local stage = workspace:FindFirstChild("Stage")
		if st and st.ready and stage and st.buildId == stage:GetAttribute("BuildId") then
			return st
		end
		task.wait(0.5)
	end
	return nil
end

local function freezeMonsters()
	for _, mm in Round.monsters do
		mm.startAt = os.clock() + 1e6
	end
end

local function stageList(ctx): { number }
	local only = tonumber(ctx.args.Stage) or 0
	local out = {}
	for i = 1, #Config.Stages do
		if only == 0 or i == only then
			table.insert(out, i)
		end
	end
	return out
end

local function lineqa(ctx)
	local ask, check, log = ctx.ask, ctx.check, ctx.log
	local ps = ctx.readyPlayers(1)
	local p = ps and ps[1]
	check("player ready", p ~= nil)
	if not p then
		return
	end
	local total = { dupes = 0, tiny = 0, isolated = 0, unattached = 0, silUnattached = 0, silGap = 0, dropped = 0, segs = 0 }
	for _, i in stageList(ctx) do
		Round.startStage(i)
		ctx.readyPlayers(1)
		local st = waitClient(ctx, p)
		freezeMonsters()
		check(("stage %d client world ready"):format(i), st ~= nil)
		if st then
			ask(p, "lineQA")
			local q = nil
			local t = os.clock()
			while os.clock() - t < 120 do
				q = ask(p, "lineQAResult")
				if q then
					break
				end
				task.wait(0.5)
			end
			check(("stage %d line QA finished"):format(i), q ~= nil and q.error == nil, q and q.error)
			-- 선 풀: 배회 지점 넷(서로 20스터드 넘게 떨어진 곳)에서 팀원 음파를 한꺼번에, 1.5초마다 4번
			local nodes = (Round.info :: any).nodes or {}
			local picks = {}
			local start = Round.info.spawns and Round.info.spawns[1] and Round.info.spawns[1].Position or Vector3.zero
			-- (시작에서 가까운 곳부터: 플레이어 넷이 한 구역에 있을 때)
			local sorted = table.clone(nodes)
			table.sort(sorted, function(a, b)
				return (a - start).Magnitude < (b - start).Magnitude
			end)
			for _, n in sorted do
				local far = true
				for _, q2 in picks do
					if (q2 - n).Magnitude < 16 then
						far = false
					end
				end
				if far then
					table.insert(picks, n)
					if #picks >= 4 then
						break
					end
				end
			end
			ctx.place(p, picks[1] or start, (picks[2] or start) + Vector3.new(0, 0, 1))
			task.wait(1)
			local s0 = ask(p, "stats")
			for _ = 1, 4 do
				for _, n in picks do
					ask(p, "pulseRemote", n + Vector3.new(0, 1.5, 0))
				end
				task.wait(1.5)
			end
			task.wait(3)
			local s1 = ask(p, "stats")
			local dropped = (s1 and s0) and (s1.lines.dropped - s0.lines.dropped) or -1
			local shown = (s1 and s0) and (s1.lines.shown - s0.lines.shown) or -1
			if q and q.error == nil then
				q.dropped = dropped
				q.shown = shown
				q.stage = i
				log(("[LINEQA] stage %d segs %d dupes %d (%.1f studs) tiny %d isolated %d unattached %d silPieces %d silUnattached %d joints %d silGap %d dropped %d shown %d build %dms qa %dms"):format(
					i, q.segs, q.dupes, q.dupLen, q.tiny, q.isolated, q.unattached, q.silPieces, q.silUnattached, q.joints, q.silGap, dropped, shown, q.buildCpu or -1, q.ms))
				log(("[FLAT] stage %d flatSeam %d"):format(i, q.flatSeam or -1))
				for _, g in q.flatSamples or {} do
					log("[FLAT-S] " .. g)
				end
				q.flatSamples = nil
				ctx.R.info["lineqa" .. i] = q
				for _, g in q.gapSamples or {} do
					log("[GAP] " .. g)
				end
				for k in total do
					total[k] += (q[k] or 0)
				end
			end
		end
	end
	ctx.R.info.lineqaTotal = total
	log(("[LINEQA] total segs %d dupes %d tiny %d isolated %d unattached %d silUnattached %d silGap %d dropped %d"):format(total.segs, total.dupes, total.tiny, total.isolated, total.unattached, total.silUnattached, total.silGap, total.dropped))
end

-- 장면 대상: 메시 키(또는 이름) 패턴 순서대로 첫 것
local TARGETS = {
	{ tag = "machine", keys = { "Kit.Machine", "Generator", "Tank", "Pump", "Boiler", "Furnace", "Projector" } },
	{ tag = "pillar", keys = { "Kit.Pillar" } },
	{ tag = "stairs", keys = { "Kit.Stairs" } },
	{ tag = "door", door = true },
	{ tag = "pipes", pipe = true },
}

local function findTarget(stage: Instance, t): BasePart?
	if t.door then
		for _, m in CollectionService:GetTagged(Config.Tags.Door) do
			if m:IsDescendantOf(stage) and m:IsA("Model") then
				local panel = m:FindFirstChild("Panel")
				if panel and panel:IsA("BasePart") then
					return panel
				end
			end
		end
		return nil
	end
	if t.pipe then
		-- 바닥에서 천장까지 선 굵은 배관(Kit.pipe 몸통 원통, 반지름 0.6 이상)
		for _, d in stage:GetDescendants() do
			if d:IsA("Part") and d.Shape == Enum.PartType.Cylinder and d.Parent and d.Parent.Name == "Pipe" and math.min(d.Size.Y, d.Size.Z) >= 1.2 and d.Size.X > 8 then
				return d
			end
		end
		return nil
	end
	local all = stage:GetDescendants()
	for _, k in t.keys do
		for _, d in all do
			if d:IsA("MeshPart") then
				local key = d:GetAttribute("SonarMesh")
				if type(key) == "string" and string.find(key, k, 1, true) then
					return d
				end
			end
		end
	end
	return nil
end

local function lineshot(ctx)
	local ask, log = ctx.ask, ctx.log
	local ps = ctx.readyPlayers(1)
	local p = ps and ps[1]
	if not p then
		return
	end
	local count = 0
	for _, i in stageList(ctx) do
		Round.startStage(i)
		ctx.readyPlayers(1)
		waitClient(ctx, p)
		freezeMonsters()
		local stage = workspace:FindFirstChild("Stage")
		if not stage then
			continue
		end
		local nodes = (Round.info :: any).nodes or {}
		for _, t in TARGETS do
			local part = findTarget(stage, t)
			if not part then
				continue
			end
			local at = part.Position
			local floorY = at.Y - part.Size.Y / 2
			if t.pipe or t.tag == "pillar" then
				floorY = at.Y - part.Size.Y / 2
				at = Vector3.new(at.X, math.min(at.Y, floorY + 4), at.Z)
			end
			-- 7~11 스터드, 같은 층, 사이가 트인 배회 지점(가장 9에 가까운 것)
			local best, bestD = nil, math.huge
			local rp = RaycastParams.new()
			rp.FilterType = Enum.RaycastFilterType.Include
			rp.FilterDescendantsInstances = { stage }
			rp.RespectCanCollide = true
			for _, n in nodes do
				local d = (Vector3.new(n.X, at.Y, n.Z) - at).Magnitude
				if d >= 6 and d <= 13 and math.abs(n.Y - at.Y) < 7 then
					local eye = n + Vector3.new(0, 1.6, 0)
					local hit = workspace:Raycast(eye, at - eye, rp)
					local clear = not hit or (hit.Position - at).Magnitude < part.Size.Magnitude / 2 + 1
					if clear and math.abs(d - 9) < bestD then
						best, bestD = n, math.abs(d - 9)
					end
				end
			end
			if not best then
				continue
			end
			local eye = best + Vector3.new(0, 1.6, 0)
			ctx.place(p, best + Vector3.new(0, 0.5, 0), at)
			task.wait(0.4)
			ask(p, "lookAt", { eye, at })
			-- 음파 두 번(2초 간격), 두 번째 1.3초 뒤에 찍는다(파동이 끝까지 간 뒤, 사라지기 전)
			for k = 1, 2 do
				ask(p, "resetCooldown")
				ask(p, "pulseAt", eye)
				task.wait(if k == 1 then 2.0 else 1.3)
			end
			log(("[SHOT] ch%d %s %s eye=%.1f,%.1f,%.1f unixms=%d"):format(i, t.tag, tostring(part:GetAttribute("SonarMesh") or part.Name), eye.X, eye.Y, eye.Z, DateTime.now().UnixTimestampMillis))
			count += 1
			task.wait(1.5)
		end
	end
	ask(p, "lookAt", nil)
	ctx.check("line shots staged", count > 0, count)
end

-- partqa (STAGE=n 이면 그 장만, ROUNDS=k 면 장마다 k판: 물건·장치·출구 자리가 판마다 바뀐다):
--   부품마다 음파 선이 켜지는가(SonarPartQA). 결함 = noLine(선 없는 부품)·partial(보이는데 안 켜지는 선분)·dynNoLine·untracked·late
local function partqa(ctx)
	local ask, check, log = ctx.ask, ctx.check, ctx.log
	local ps = ctx.readyPlayers(1)
	local p = ps and ps[1]
	check("player ready", p ~= nil)
	if not p then
		return
	end
	local rounds = tonumber(ctx.args.Rounds) or 1
	local total = {}
	for _, i in stageList(ctx) do
		for rd = 1, rounds do
			Round.startStage(i)
			ctx.readyPlayers(1)
			local st = waitClient(ctx, p)
			freezeMonsters()
			check(("stage %d r%d client world ready"):format(i, rd), st ~= nil)
			if not st then
				continue
			end
			local start = Round.info.spawns and Round.info.spawns[1] and Round.info.spawns[1].Position or Vector3.zero
			ask(p, "partQA", start + Vector3.new(0, 2, 0))
			local q = nil
			local t = os.clock()
			while os.clock() - t < 300 do
				q = ask(p, "partQAResult")
				if q then
					break
				end
				task.wait(1)
			end
			check(("stage %d r%d part QA finished"):format(i, rd), q ~= nil and q.error == nil, q and q.error)
			if q and q.counts then
				local c = q.counts
				log(("[PARTQA] stage %d r%d buried %d noneShape %d parts %d ok %d covered %d noLine %d partial %d unreached %d meshed %d dyn %d dynNoLine %d dynUnreached %d untracked %d late %d missSegs %d missPieces %d reach %d qa %dms"):format(
					i, rd, c.buried, c.noneShape, c.parts, c.ok, c.covered, c.noLine, c.partial, c.unreached, c.meshed, c.dyn, c.dynNoLine, c.dynUnreached, c.untracked, c.late, c.missSegs, c.missPieces, c.reachCells, c.ms))
				for cat, l in q.samples do
					for _, sline in l do
						log(("[PARTQA-%s] ch%d r%d %s"):format(cat, i, rd, sline))
					end
				end
				for k, v in c do
					if k ~= "ms" and k ~= "reachCells" then
						total[k] = (total[k] or 0) + v
					end
				end
				ctx.R.info[("partqa%d_%d"):format(i, rd)] = c
			end
		end
	end
	local keys = {}
	for k in total do
		table.insert(keys, k)
	end
	table.sort(keys)
	local parts = {}
	for _, k in keys do
		table.insert(parts, k .. " " .. total[k])
	end
	log("[PARTQA] total " .. table.concat(parts, " "))
	ctx.R.info.partqaTotal = total
end

-- zoneshot (STAGE=n, ROUNDS=k): 장마다 구역 곳곳(배회 지점 중 서로 가장 먼 8곳)과 무작위 자리 물건(꽂는 장치·출구·뒤지는 상자·숨는 곳)에서
--   음파를 쏜 장면. 로그 [SHOT] ch%d-r%d tag name … unixms → 측정 담당이 창을 캡처해 눈으로 검수한다.
local function zoneshot(ctx)
	local ask, log = ctx.ask, ctx.log
	local ps = ctx.readyPlayers(1)
	local p = ps and ps[1]
	if not p then
		return
	end
	local rounds = tonumber(ctx.args.Rounds) or 1
	local count = 0
	local function shoot(i: number, rd: number, tag: string, name: string, stand: Vector3, look: Vector3)
		local eye = stand + Vector3.new(0, 1.6, 0)
		ctx.place(p, stand + Vector3.new(0, 0.5, 0), look)
		task.wait(0.4)
		ask(p, "lookAt", { eye, look })
		local s0 = ask(p, "stats")
		local okAll = true
		for k = 1, 2 do
			ask(p, "resetCooldown")
			okAll = ask(p, "pulseAt", eye) and okAll
			task.wait(if k == 1 then 2.0 else 1.3)
		end
		local s1 = ask(p, "stats")
		local shown = (s0 and s1) and (s1.lines.shown - s0.lines.shown) or -1
		log(("[SHOT] ch%d-r%d %s %s eye=%.1f,%.1f,%.1f unixms=%d pulse=%s shown=%d"):format(i, rd, tag, name, eye.X, eye.Y, eye.Z, DateTime.now().UnixTimestampMillis, tostring(okAll), shown))
		count += 1
		task.wait(1.2)
	end
	for _, i in stageList(ctx) do
		for rd = 1, rounds do
			Round.startStage(i)
			ctx.readyPlayers(1)
			waitClient(ctx, p)
			freezeMonsters()
			local stage = workspace:FindFirstChild("Stage")
			if not stage then
				continue
			end
			local nodes = (Round.info :: any).nodes or {}
			local start = Round.info.spawns and Round.info.spawns[1] and Round.info.spawns[1].Position or Vector3.zero
			local rp = RaycastParams.new()
			rp.FilterType = Enum.RaycastFilterType.Include
			rp.FilterDescendantsInstances = { stage }
			rp.RespectCanCollide = true
			-- 구역: 시작 자리에서 출발해 이미 고른 곳들에서 가장 먼 배회 지점을 차례로(층 차이는 3배로 친다)
			local picks: { Vector3 } = {}
			local function far(n: Vector3): number
				local best = math.huge
				for _, q in picks do
					local d = Vector3.new(n.X - q.X, (n.Y - q.Y) * 3, n.Z - q.Z).Magnitude
					best = math.min(best, d)
				end
				return best
			end
			table.insert(picks, start)
			for _ = 1, 8 do
				local bn, bd = nil, 0
				for _, n in nodes do
					local d = far(n)
					if d > bd then
						bn, bd = n, d
					end
				end
				if not bn or bd < 12 then
					break
				end
				table.insert(picks, bn)
			end
			for k, n in picks do
				-- 8방향 중 25스터드 안쪽에서 가장 트인 쪽을 조금 내려다본다
				local eye = n + Vector3.new(0, 1.6, 0)
				local bestDir, bestLen = Vector3.new(0, 0, -1), -1
				for a = 0, 7 do
					local dir = Vector3.new(math.cos(a * math.pi / 4), 0, math.sin(a * math.pi / 4))
					local hit = workspace:Raycast(eye, dir * 40, rp)
					local L = if hit then (hit.Position - eye).Magnitude else 40
					-- (음파 반경(35) 안에 막는 것이 있는 가장 트인 쪽: 반경보다 훨씬 트인 쪽은 볼 것이 없다)
					L = if L <= 25 then L else 25 - (L - 25) * 0.6
					if L > bestLen then
						bestDir, bestLen = dir, L
					end
				end
				shoot(i, rd, "zone" .. k, ("%.0f,%.0f,%.0f"):format(n.X, n.Y, n.Z), n, eye + bestDir * 12 - Vector3.new(0, 2, 0))
			end
			-- 무작위 자리 물건: 꽂는 장치, 출구, 뒤지는 상자 둘, 숨는 곳 하나
			local objs: { { any } } = {}
			local obj = stage:FindFirstChild("Objective")
			local sock = obj and obj:FindFirstChild("Socket", true)
			if sock then
				table.insert(objs, { "socket", sock })
			end
			local ex = stage:FindFirstChild("Exit", true)
			if ex then
				table.insert(objs, { "exit", ex })
			end
			local ss = 0
			for _, m in CollectionService:GetTagged(Config.Tags.SearchSpot) do
				if m:IsDescendantOf(stage) and ss < 2 then
					ss += 1
					table.insert(objs, { "search" .. ss, m })
				end
			end
			for _, m in CollectionService:GetTagged(Config.Tags.HideSpot) do
				if m:IsDescendantOf(stage) then
					table.insert(objs, { "hide", m })
					break
				end
			end
			for _, e in objs do
				local inst = e[2] :: Instance
				local at: Vector3, ext: number
				if inst:IsA("Model") then
					local cf, sz = inst:GetBoundingBox()
					at, ext = cf.Position, sz.Magnitude / 2
				else
					at, ext = (inst :: BasePart).Position, (inst :: BasePart).Size.Magnitude / 2
				end
				local best, bestD = nil, math.huge
				for _, n in nodes do
					local d = (Vector3.new(n.X, at.Y, n.Z) - at).Magnitude
					if d >= 5 and d <= 14 and math.abs(n.Y - at.Y) < 7 then
						local eye = n + Vector3.new(0, 1.6, 0)
						local hit = workspace:Raycast(eye, at - eye, rp)
						local clear = not hit or (hit.Position - at).Magnitude < ext + 1
						if clear and math.abs(d - 9) < bestD then
							best, bestD = n, math.abs(d - 9)
						end
					end
				end
				if best then
					shoot(i, rd, e[1], inst.Name, best, at)
				else
					log(("[SHOT-SKIP] ch%d-r%d %s no view spot"):format(i, rd, e[1]))
				end
			end
		end
	end
	ask(p, "lookAt", nil)
	ctx.check("zone shots staged", count > 0, count)
end

return function(ctx)
	if ctx.args.Test == "zoneshot" then
		zoneshot(ctx)
	elseif ctx.args.Test == "lineshot" then
		lineshot(ctx)
	elseif ctx.args.Test == "partqa" then
		partqa(ctx)
	else
		lineqa(ctx)
	end
end
