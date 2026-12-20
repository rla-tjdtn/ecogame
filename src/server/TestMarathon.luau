--!strict
-- 장시간·스트레스(3차 검수): marathon (env PLAYERS=n, ROUNDS=바퀴 수(기본 2))
--   실제 게임 흐름(Round.loop)으로 1~10장을 바퀴 수만큼 이어 돈다. 장마다:
--     · 시작 상태(장 번호, 모두 생존, 목숨 가득, 든 것 0, 장치 0)
--     · 여럿을 계속 잡았다 살리기(Respawning → 다시 Alive), 한 명은 목숨을 다 잃고 관전(Dead), 나머지가 탈출 → 다음 장
--     · 3·6·9장: 모두 아웃 → Failed → 같은 장을 목숨 가득으로 다시 → 그다음 탈출
--   둘째 바퀴는 하드. 마지막 바퀴 10장을 깨면 로비로 돌아가고(returnToLobby), 방 만들기 → 들어오기 → 하드 → 시작으로
--   다시 1장이 열리는지, 탈출하면 2장으로 가는지 본다.
--   장마다 서버 인스턴스 수·Lua 힙·클라이언트 게임 트리 수를 남겨 쌓이는지(누수) 본다. 스크립트 오류 0.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local Config = require(ReplicatedStorage.Shared.Config)
local Round = require(script.Parent.Round)
local Lobby = require(script.Parent.Lobby)

return function(ctx)
	local log, check, ask, waitFor = ctx.log, ctx.check, ctx.ask, ctx.waitFor
	local args = ctx.args
	local n = tonumber(args.Players) or 4
	local laps = math.max(1, tonumber(args.Rounds) or 2)
	local saved = { lives = Config.Lives.PerStage, delay = Config.Lives.RespawnDelay, first = Config.Round.FirstStartDelay }
	Config.Lives.PerStage = 3
	Config.Lives.RespawnDelay = 1
	Config.Round.FirstStartDelay = 1
	local function restore()
		Config.Lives.PerStage = saved.lives
		Config.Lives.RespawnDelay = saved.delay
		Config.Round.FirstStartDelay = saved.first
		Round.returnToLobby = false
		ReplicatedStorage:SetAttribute("Difficulty", Config.Objective.DefaultDifficulty)
	end

	local ps0 = ctx.readyPlayers(n)
	check(string.format("%d player(s) ready", n), ps0 ~= nil)
	if not ps0 then
		restore()
		return
	end
	local errAt = #ctx.R.errors

	local function status(p: Player): string
		return (p:GetAttribute("Status") :: string?) or "?"
	end
	local function parts(): { Player }
		return Round.participants()
	end
	local function allAlive(): boolean
		for _, p in parts() do
			if status(p) ~= "Alive" or p.Character == nil then
				return false
			end
		end
		return #parts() > 0
	end
	local function srvInst(): number
		return #workspace:GetDescendants()
	end

	-- 진행 중인 게임 흐름이 그 장을 열고 모두 살아날 때까지
	local function waitStage(si: number, secs: number): boolean
		return waitFor(function()
			return Round.state == "Playing" and Round.stageIndex == si and allAlive()
		end, secs) == true
	end

	-- p 를 목숨이 0 이 될 때까지 잡는다(죽은 상태로 남는다)
	local function killOut(p: Player)
		for _ = 1, Config.Lives.PerStage + 1 do
			if status(p) == "Dead" then
				break
			end
			waitFor(function()
				return status(p) == "Alive" and p.Character ~= nil
			end, 6)
			Round.kill(p, "marathon")
		end
	end

	local base: { inst: number, heap: number, cli: number? } = nil :: any
	local total = laps * #Config.Stages
	local k = 0
	Round.stageIndex = 1
	Round.startStage(1) -- (하네스 게임 흐름이 지금 장을 기다리는 중: 1장부터 다시)
	for lap = 1, laps do
		local hard = lap % 2 == 0
		ReplicatedStorage:SetAttribute("Difficulty", if hard then "Hard" else "Normal")
		for si = 1, #Config.Stages do
			k += 1
			local tag = string.format("L%d st%d %s", lap, si, if hard then "hard" else "normal")
			local ok = waitStage(si, 60)
			check(tag .. ": stage opened by the game loop, everyone alive", ok, string.format("state %s idx %s", Round.state, tostring(Round.stageIndex)))
			if not ok then
				break
			end
			if lap == laps and si == 1 then
				-- (마지막 바퀴를 다 깨면 로비로. 바퀴가 시작된 뒤에 켠다: 앞 바퀴 10장을 깬 직후 켜면 게임 흐름이 그 결과로 로비로 갔다)
				Round.returnToLobby = true
			end
			local fresh = true
			for _, p in parts() do
				if p:GetAttribute("Lives") ~= Config.Lives.PerStage or ((p:GetAttribute("Carry") :: number?) or 0) ~= 0 then
					fresh = false
				end
			end
			check(tag .. ": full lives, carrying nothing, socket empty", fresh and (ReplicatedStorage:GetAttribute("Keys") or 0) == 0)

			-- 모두 아웃(3·6·9장): Failed → 같은 장을 다시
			if si % 3 == 0 then
				for _, p in parts() do
					task.spawn(killOut, p)
				end
				local failed = waitFor(function()
					return Round.lastOutcome == "Failed" and Round.state ~= "Playing"
				end, 40)
				check(tag .. ": everyone out -> Failed", failed == true, string.format("%s %s", tostring(Round.lastOutcome), Round.state))
				local again = waitStage(si, 40)
				local full = again
				for _, p in parts() do
					if p:GetAttribute("Lives") ~= Config.Lives.PerStage then
						full = false
					end
				end
				check(tag .. ": same stage restarts with full lives", full, Round.stageIndex)
				if not again then
					break
				end
			end

			-- 계속 잡혔다 살아나기: 둘째부터 한 번씩(4인이면 셋이 동시에 잡힘)
			local ps = parts()
			for i = 2, #ps do
				Round.kill(ps[i], "marathon")
			end
			local back = waitFor(function()
				return allAlive()
			end, 15)
			check(tag .. ": caught players respawn (lives -1)", back == true and (#ps < 2 or ps[2]:GetAttribute("Lives") == Config.Lives.PerStage - 1))

			-- 여럿이면 마지막 사람은 목숨을 다 잃고 관전
			local spectator: Player? = nil
			if #ps >= 2 then
				spectator = ps[#ps]
				killOut(spectator :: Player)
				local dead = waitFor(function()
					return status(spectator :: Player) == "Dead"
				end, 15)
				local sp = waitFor(function()
					local st = ask(spectator :: Player, "stats")
					return st and st.ui and st.ui.spectate or nil
				end, 6)
				check(tag .. ": out of lives -> Dead, spectating, round goes on", dead == true and sp ~= nil and Round.state == "Playing", tostring(sp))
			end

			-- 남은 사람 탈출 → Clear → 다음 장(마지막 바퀴 10장이면 로비)
			local cleared0 = Round.lastOutcome
			for _, p in ps do
				if p ~= spectator then
					Round.escape(p)
				end
			end
			local cl = waitFor(function()
				return Round.state ~= "Playing" and Round.lastOutcome == "Clear"
			end, 20)
			check(tag .. ": escape -> Clear", cl == true, tostring(cleared0) .. ">" .. tostring(Round.lastOutcome))

			-- 쌓이는가: 서버 인스턴스·힙, 클라이언트 게임 트리(장마다, 같은 장 사이 비교는 아래 끝에서)
			local inst, heap = srvInst(), gcinfo()
			local ic = ask(ps[1], "instcount")
			-- (게임 트리 밖: GUI·플레이어·RS·소리·조명. workspace 는 장마다 맵이 달라 따로 적는다)
			local cli = ic and ((ic.gui or 0) + (ic.player or 0) + (ic.rs or 0) + (ic.sound or 0) + (ic.lighting or 0)) or nil
			log(string.format("[MARA] %d/%d L%d st%d srvInst=%d heapKB=%d cliTree=%s cliWs=%s", k, total, lap, si, inst, heap, tostring(cli), tostring(ic and ic.workspace)))
			if lap == 1 and si == 1 then
				base = { inst = inst, heap = heap, cli = cli }
			elseif lap == laps and si == 1 and base then
				check("lap " .. lap .. " st1: server instances same as lap 1 st1 (no leak)", math.abs(inst - base.inst) <= 300, string.format("%d -> %d", base.inst, inst))
				if cli and base.cli then
					check("lap " .. lap .. " st1: client game tree same as lap 1 st1 (no leak)", math.abs(cli - base.cli) <= 500, string.format("%d -> %d", base.cli, cli))
				end
			end
		end
	end

	-- 로비로 돌아왔는가 → 방 만들기·들어오기·하드·시작 → 1장 → 탈출 → 2장
	local inLobby = waitFor(function()
		return Round.state == "Lobby" and ReplicatedStorage:GetAttribute("Mode") == "Lobby"
	end, 30)
	check("after the last lap: back in the lobby", inLobby == true, Round.state)
	if inLobby then
		local ps = ctx.readyPlayers(n) or Players:GetPlayers()
		task.wait(1)
		local host = ps[1]
		Lobby.act(host, "create")
		task.wait(0.6)
		local rid = host:GetAttribute("RoomId")
		for i = 2, #ps do
			Lobby.act(ps[i], "join", rid)
			task.wait(0.3)
		end
		Lobby.act(host, "hard", true)
		task.wait(0.6)
		local members = 0
		for _, p in ps do
			if p:GetAttribute("RoomId") == rid then
				members += 1
			end
		end
		check("lobby: room made, everyone joined", rid ~= nil and members == #ps, string.format("room %s members %d", tostring(rid), members))
		Lobby.act(host, "start")
		local st1 = waitStage(1, 40)
		check("lobby start: stage 1 opens for the room (hard)", st1 and ReplicatedStorage:GetAttribute("Difficulty") == "Hard", ReplicatedStorage:GetAttribute("Difficulty"))
		if st1 then
			for _, p in parts() do
				Round.escape(p)
			end
			check("after restart: escape -> stage 2", waitStage(2, 30), Round.stageIndex)
		end
	end

	local errs = {}
	for i = errAt + 1, #ctx.R.errors do
		table.insert(errs, ctx.R.errors[i])
	end
	check("no script errors during the marathon", #errs == 0, table.concat(errs, " | "):sub(1, 400))
	restore()
end
