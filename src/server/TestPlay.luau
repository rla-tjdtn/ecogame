--!strict
-- 실제 플레이처럼 끝까지(2차 검수):
--   playthru (env STAGE=시작 장(기본 1), ROUNDS=몇 장 이어서(기본 10), PLAYERS=n, PICK="Hard" 면 하드):
--     장마다 물건 3개 찾기 → (잡혀서 목숨 잃기: 일반은 들고 있음, 하드는 떨어뜨리고 다시 줍기) → 잠긴 출구 확인 → 장치에 꽂기 →
--     (여럿이면 한 명은 목숨을 다 잃고 관전) → 남은 사람 탈출 → STAGE CLEAR → 게임 흐름이 스스로 다음 장을 연다(관전자도 다시 산다).
--     LOOK="kick" 이면 마지막 장에서 물건을 든 사람을 내보내고(중간에 나가기) 떨어진 물건을 남은 사람이 주워 끝낸다.
--   placeqa (env ROUNDS=장마다 다시 짓는 횟수(기본 4)): 무작위 자리(장치·물건 상자·출구)가 막힌 곳·숨는 곳에 생기지 않고
--     시작 → 물건 → 장치 → 출구를 실제로 걸어갈 수 있는가(여러 시드).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local PathfindingService = game:GetService("PathfindingService")
local Config = require(ReplicatedStorage.Shared.Config)
local Round = require(script.Parent.Round)
local Search = require(script.Parent.Search)
local Objective = require(script.Parent.Objective)
local Hiding = require(script.Parent.Hiding)

local function keySpots(): { { spot: any, idx: number } }
	local out = {}
	for _, s in Search.all() do
		for i, c in s.comps do
			if c.hasKey then
				table.insert(out, { spot = s, idx = i })
			end
		end
	end
	return out
end

local function carry(p: Player): number
	return (p:GetAttribute("Carry") :: number?) or 0
end

return function(ctx)
	local log, check, ask, place, waitFor = ctx.log, ctx.check, ctx.ask, ctx.place, ctx.waitFor
	local args = ctx.args
	local n = tonumber(args.Players) or 1
	local saved = { count = Config.Key.Count, req = Config.Key.Required, lives = Config.Lives.PerStage, safe = Config.SafeZone.Enabled, hint = Config.Key.HintAfter }
	Config.Key.HintAfter = 1 -- (마지막 하나 남으면 1초 뒤 힌트: 시험 시간 줄이기)
	Config.Key.Count = 3
	Config.Key.Required = true
	Config.Lives.PerStage = 3
	Config.SafeZone.Enabled = true

	local function restore()
		Config.Key.Count = saved.count
		Config.Key.Required = saved.req
		Config.Lives.PerStage = saved.lives
		Config.SafeZone.Enabled = saved.safe
		Config.Key.HintAfter = saved.hint
		ReplicatedStorage:SetAttribute("Difficulty", Config.Objective.DefaultDifficulty)
	end

	local function alive(p: Player): boolean
		return p.Parent ~= nil and p:GetAttribute("Status") == "Alive"
	end

	local function dropPrompts(): { ProximityPrompt }
		local out = {}
		local folder = workspace:FindFirstChild("Stage")
		for _, d in (if folder then folder:GetDescendants() else {}) do
			if d:IsA("ProximityPrompt") and d.Enabled and d.Parent and d.Parent.Parent and string.find(d.Parent.Parent.Name, "Dropped", 1, true) then
				table.insert(out, d)
			end
		end
		return out
	end

	local function pickAllDrops(p: Player)
		for _, pr in dropPrompts() do
			local part = pr.Parent :: BasePart
			place(p, part.Position + Vector3.new(2, 3, 0), part.Position)
			task.wait(0.15)
			Objective.pickUpModel(p, part.Parent :: Model)
		end
	end

	-- ── placeqa ──
	if args.Test == "placeqa" then
		check("player ready", ctx.readyPlayers(1) ~= nil)
		local reps = tonumber(args.Rounds) or 4
		if reps <= 1 then
			reps = 4
		end
		local agent = { r = 1.2, h = 5.5 }
		for si = 1, #Config.Stages do
			local bad = {}
			for rep = 1, reps do
				Round.startStage(si)
				if not ctx.readyPlayers(1) then
					table.insert(bad, "r" .. rep .. ":notReady")
					continue
				end
				local info = Round.info
				local exitPos = info.exitCFrame.Position - Vector3.new(0, 3.5, 0)
				local front = Objective.socketFront
				local tileS = Objective.socketTile
				local tag = string.format("r%d sock=%s", rep, if tileS then table.concat(tileS, ",") else "-")
				if not front then
					table.insert(bad, tag .. ":noSocket")
					continue
				end
				-- 장치 앞 서는 자리가 비었나(충돌 파트, 캐릭터 몸 크기)
				local op = OverlapParams.new()
				op.FilterType = Enum.RaycastFilterType.Include
				op.FilterDescendantsInstances = { workspace:FindFirstChild("Stage") :: Instance }
				op.RespectCanCollide = true
				local hits = workspace:GetPartBoundsInBox(CFrame.new(front + Vector3.new(0, 3, 0)), Vector3.new(1.6, 4.4, 1.6), op)
				local blockers = {}
				for _, h in hits do
					if not h:IsDescendantOf((workspace:FindFirstChild("Stage") :: Instance):FindFirstChild("Objective") :: Instance) then
						table.insert(blockers, h:GetFullName():gsub("^Workspace%.Stage%.", ""))
					end
				end
				if #blockers > 0 then
					table.insert(bad, tag .. ":frontBlocked " .. table.concat(blockers, ",", 1, math.min(3, #blockers)))
				end
				-- 숨는 곳과 겹치지 않나
				for _, hs in Hiding.all() do
					local d = Vector3.new(hs.center.X - front.X, 0, hs.center.Z - front.Z).Magnitude
					if d < 3.5 and math.abs(hs.center.Y - front.Y) < 6 then
						table.insert(bad, string.format("%s:nearHide %.1f", tag, d))
					end
				end
				-- 프롬프트가 서는 자리에서 닿나
				local pr = Objective.state().prompt
				if pr and pr.Parent and pr.Parent:IsA("BasePart") then
					local dd = ((pr.Parent :: BasePart).Position - (front + Vector3.new(0, 3, 0))).Magnitude
					if dd > Config.Objective.PromptDistance then
						table.insert(bad, string.format("%s:promptFar %.1f", tag, dd))
					end
				end
				-- 걸어갈 수 있나: 시작 → 물건 상자마다 → 장치 → 출구
				local fromStart = info.spawns[1].Position - Vector3.new(0, 2.5, 0)
				local s1 = ctx.routeWalkable(agent, false, fromStart, front + Vector3.new(0, 0.5, 0))
				local s2 = ctx.routeWalkable(agent, false, front + Vector3.new(0, 0.5, 0), exitPos)
				if s1 ~= "Success" or s2 ~= "Success" then
					table.insert(bad, tag .. ":walk " .. s1 .. "/" .. s2)
				end
				for _, ks in keySpots() do
					local f = ks.spot.front
					local s3 = ctx.routeWalkable(agent, false, fromStart, Vector3.new(f.X, f.Y + 0.5, f.Z))
					if s3 ~= "Success" then
						table.insert(bad, string.format("%s:key(%d,%d) %s", tag, f.X // 8, f.Z // 8, s3))
					end
					if (ks.spot.center - ks.spot.front).Magnitude > Config.Key.PromptDistance + 2 then
						table.insert(bad, tag .. ":keyFar")
					end
					task.wait()
				end
				if #keySpots() ~= math.min(3, #Search.all()) then
					table.insert(bad, tag .. ":keys " .. #keySpots())
				end
				log(string.format("[PLACE] st%d %s exit=%d,%d keys=%d", si, tag, exitPos.X // 8, exitPos.Z // 8, #keySpots()))
			end
			check(string.format("stage %d: random socket/items/exit reachable and clear (%d builds)", si, reps), #bad == 0, table.concat(bad, " | "))
		end
		restore()
		return
	end

	-- ── playthru ──
	local hard = args.Pick == "Hard"
	ReplicatedStorage:SetAttribute("Difficulty", if hard then "Hard" else "Normal")
	local first = tonumber(args.Stage) or 1
	if first < 1 then
		first = 1
	end
	local count = tonumber(args.Rounds) or 10
	if count <= 1 then
		count = #Config.Stages - first + 1
	end
	local ps0 = ctx.readyPlayers(n)
	check(string.format("%d player(s) ready", n), ps0 ~= nil)
	if not ps0 then
		restore()
		return
	end
	Round.startStage(first)
	local errAt = #ctx.R.errors
	for k = 0, count - 1 do
		local si = ((first - 1 + k) % #Config.Stages) + 1
		local ps = ctx.readyPlayers(if k == count - 1 and args.Look == "kick" then n else #Players:GetPlayers())
		if not ps then
			check(string.format("stage %d ready", si), false, Round.state)
			break
		end
		local tag = string.format("st%d %s %dP", si, if hard then "hard" else "normal", #ps)
		check(tag .. ": started at the right stage, everyone alive with full lives", Round.stageIndex == si and (function()
			for _, p in ps do
				if not alive(p) or p:GetAttribute("Lives") ~= Config.Lives.PerStage or carry(p) ~= 0 then
					return false
				end
			end
			return true
		end)(), string.format("idx %d", Round.stageIndex))
		local need = (ReplicatedStorage:GetAttribute("KeysNeeded") :: number?) or 0
		local keys = keySpots()
		check(tag .. ": 3 items hidden in search spots", need == 3 and #keys == 3, string.format("need %d keys %d", need, #keys))
		-- 잠긴 출구: 물건 없이 출구에 가도 안 나간다
		local exitPos = Round.info.exitCFrame.Position
		place(ps[1], exitPos + Vector3.new(0, -0.5, 0))
		task.wait(0.6)
		check(tag .. ": exit stays locked before the items are in", alive(ps[1]) and ReplicatedStorage:GetAttribute("HasKey") ~= true, ps[1]:GetAttribute("Status"))
		-- 물건 찾기(사람마다 돌아가며)
		local got = 0
		for i, ks in keys do
			local p = ps[((i - 1) % #ps) + 1]
			place(p, ks.spot.front + Vector3.new(0, 3, 0), ks.spot.center + Vector3.new(0, 3, 0))
			task.wait(0.2)
			local r = Search.toggle(p, ks.spot, ks.idx)
			if r == "key" then
				got += 1
			end
			if i == #keys - 1 then
				-- 마지막 하나 남음 → 힌트(H): 목숨 1개로 그 상자 위치를 지도에
				local hp = ps[#ps]
				local ready = waitFor(function()
					return ReplicatedStorage:GetAttribute("KeyHintReady") == true or nil
				end, 5)
				local kh0 = waitFor(function()
					local x = ask(hp, "keyHud")
					return x and x.hint or nil
				end, 3)
				local lb = (hp:GetAttribute("Lives") :: number?) or 0
				ask(hp, "requestHint")
				local pos = waitFor(function()
					return ReplicatedStorage:GetAttribute("KeyHintPos")
				end, 4)
				local last = keys[#keys].spot
				check(tag .. ": last-item hint (H) shows that spot on the map for one life", ready ~= nil and kh0 ~= nil and typeof(pos) == "Vector3" and (pos - last.center).Magnitude < 0.5 and hp:GetAttribute("Lives") == lb - 1, string.format("ready %s hud %s pos %s lives %s->%s", tostring(ready), tostring(kh0), tostring(pos), tostring(lb), tostring(hp:GetAttribute("Lives"))))
			end
		end
		local held = 0
		for _, p in ps do
			held += carry(p)
		end
		check(tag .. ": found all 3 items (finders carry them, socket shown on map)", got == 3 and held == 3 and ReplicatedStorage:GetAttribute("ObjFound") == 3 and ReplicatedStorage:GetAttribute("SocketPos") ~= nil, string.format("got %d held %d", got, held))
		-- 잡혀서 목숨 하나 잃기
		local carrier = ps[1]
		local c0 = carry(carrier)
		local l0 = (carrier:GetAttribute("Lives") :: number?) or 0
		Round.kill(carrier, "test")
		task.wait(0.25)
		if hard then
			check(tag .. ": hard — caught carrier drops items where caught", carry(carrier) == 0 and Objective.state().dropped == c0, string.format("carry %d dropped %d", carry(carrier), Objective.state().dropped))
		else
			check(tag .. ": normal — caught carrier keeps items", carry(carrier) == c0 and Objective.state().dropped == 0, string.format("carry %d", carry(carrier)))
		end
		local back = waitFor(function()
			return alive(carrier) and carrier.Character and carrier.Character:FindFirstChild("HumanoidRootPart") and true or nil
		end, Config.Lives.RespawnDelay + 6)
		check(tag .. ": respawned with one life less", back ~= nil and carrier:GetAttribute("Lives") == l0 - 1, tostring(carrier:GetAttribute("Lives")))
		if hard and back then
			task.wait(0.5)
			pickAllDrops(carrier)
			check(tag .. ": hard — dropped items picked up again", carry(carrier) == c0 and Objective.state().dropped == 0, string.format("carry %d", carry(carrier)))
		end
		-- 지도(Q)에 장치 표시
		local mv = ask(carrier, "toggleMap")
		if mv and mv.open then
			task.wait(0.4)
			mv = ask(carrier, "map")
			local tileS = Objective.socketTile
			local want = tileS ~= nil and tileS[3] == mv.viewFloor
			check(tag .. ": map (Q) opens and marks the socket on its floor", mv.socketShown == want and mv.meShown == true, string.format("shown %s want %s floor %s", tostring(mv.socketShown), tostring(want), tostring(mv.viewFloor)))
			ask(carrier, "toggleMap")
		else
			check(tag .. ": map (Q) opens", false)
		end
		-- 중간에 나가기(마지막 장, LOOK=kick): 물건 든 사람이 나가면 그 자리에 떨어진다
		if args.Look == "kick" and k == count - 1 and #ps >= 2 then
			local leaver = ps[#ps]
			if carry(leaver) == 0 then
				-- (든 것이 없으면 하나 넘겨 준다)
				for _, p in ps do
					if carry(p) > 0 and p ~= leaver then
						p:SetAttribute("Carry", carry(p) - 1)
						leaver:SetAttribute("Carry", 1)
						break
					end
				end
			end
			local lc = carry(leaver)
			leaver:Kick("test: leave mid-round")
			local gone = waitFor(function()
				return leaver.Parent == nil or nil
			end, 10)
			task.wait(0.5)
			check(tag .. ": player leaving mid-round drops what they carried", gone ~= nil and Objective.state().dropped == lc, string.format("dropped %d of %d", Objective.state().dropped, lc))
			local rest = {}
			for _, p in ps do
				if p ~= leaver then
					table.insert(rest, p)
				end
			end
			ps = rest
			pickAllDrops(ps[1])
		end
		-- 꽂기
		local front = Objective.socketFront :: Vector3
		local prompt = Objective.state().prompt
		for _, p in ps do
			local c = carry(p)
			if c > 0 then
				place(p, front + Vector3.new(0, 3, 0), if prompt and prompt.Parent then (prompt.Parent :: BasePart).Position else front)
				task.wait(0.2)
				for _ = 1, c do
					Objective.insert(p)
				end
			end
		end
		task.wait(0.4)
		check(tag .. ": all 3 inserted — exit opens", ReplicatedStorage:GetAttribute("Keys") == 3 and ReplicatedStorage:GetAttribute("HasKey") == true, tostring(ReplicatedStorage:GetAttribute("Keys")))
		local kh = ask(ps[1], "keyHud")
		check(tag .. ": HUD says go to the exit", kh ~= nil and kh.text ~= nil and kh.text:find("출구로", 1, true) ~= nil, kh and kh.text)
		-- 관전: 여럿이면 한 명은 목숨을 다 잃는다
		local spectator: Player? = nil
		if #ps >= 2 then
			local v = ps[#ps]
			spectator = v
			v:SetAttribute("Lives", 1)
			Round.kill(v, "test")
			task.wait(0.3)
			check(tag .. ": out of lives -> Dead (spectating), round goes on", v:GetAttribute("Status") == "Dead" and Round.state == "Playing", v:GetAttribute("Status"))
			local sp = waitFor(function()
				local st = ask(v, "stats")
				return st and st.ui and st.ui.spectate or nil
			end, 6)
			check(tag .. ": spectator sees the spectate bar", sp ~= nil, sp)
		end
		-- 탈출
		Round.lastOutcome = ""
		for _, p in ps do
			if alive(p) then
				place(p, exitPos + Vector3.new(0, -0.5, 0))
				task.wait(0.15)
			end
		end
		local esc = waitFor(function()
			for _, p in ps do
				if p ~= spectator and p:GetAttribute("Status") ~= "Escaped" then
					return nil
				end
			end
			return true
		end, 5)
		check(tag .. ": everyone left alive escapes", esc ~= nil)
		local clear = waitFor(function()
			return Round.lastOutcome == "Clear" or nil
		end, 6)
		check(tag .. ": STAGE CLEAR", clear ~= nil, Round.lastOutcome)
		local ui = waitFor(function()
			local st = ask(ps[1], "stats")
			return st and st.ui and st.ui.overlayTitle == "STAGE CLEAR" and st.ui or nil
		end, 3)
		check(tag .. ": STAGE CLEAR screen", ui ~= nil)
		local nextI = si % #Config.Stages + 1
		check(tag .. ": next stage queued", Round.stageIndex == nextI, Round.stageIndex)
		if k == count - 1 then
			-- 마지막: 다음 장이 실제로 열리고 관전자도 다시 사는지까지 본다
			local again = ctx.readyPlayers(#ps)
			check(tag .. ": next stage starts, spectator alive again", again ~= nil and (spectator == nil or alive(spectator)), Round.stageIndex)
		end
	end
	local errs = {}
	for i = errAt + 1, #ctx.R.errors do
		table.insert(errs, ctx.R.errors[i])
	end
	check("no script errors during the playthrough", #errs == 0, table.concat(errs, " || "))
	restore()
end
