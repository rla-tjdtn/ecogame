--!strict
-- 네트워크·멀티(3차 검수): netqa (PLAYERS=3)
--   ① 잘못된 원격 입력(문자·NaN·큰 번호·먼 상자·옛 빌드·먼 출구 칸·게임 중 방 동작·연타)을 실제 클라이언트에서 보내도
--      상태가 바뀌지 않고 오류가 없다
--   ② 동시에: 둘이 같은 서랍, 둘이 동시에 꽂기, 둘이 동시에 힌트, 같은 사람 두 번 잡기
--   ③ 뒤지는 도중(0.8초) 마지막 목숨으로 잡힘 → 물건은 서랍에 남는다 / 뒤지는 도중 장이 바뀜 → 새 장에 물건 없음
--   ④ 로비: 방장 나가기 → 다음 사람이 방장, 인원 변화, 시작 직후(첫 장 전 대기) 다른 사람이 또 시작 못 함
--   ⑤ 방에서 시작한 게임에서 방장이 나감(kick) → 남은 사람으로 계속
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local Config = require(ReplicatedStorage.Shared.Config)
local Round = require(script.Parent.Round)
local Search = require(script.Parent.Search)
local Objective = require(script.Parent.Objective)
local Lobby = require(script.Parent.Lobby)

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

return function(ctx)
	local log, check, ask, place, waitFor = ctx.log, ctx.check, ctx.ask, ctx.place, ctx.waitFor
	local n = math.max(3, tonumber(ctx.args.Players) or 3)
	local saved = { count = Config.Key.Count, req = Config.Key.Required, lives = Config.Lives.PerStage, hint = Config.Key.HintAfter, delay = Config.Lives.RespawnDelay }
	Config.Key.Count = 3
	Config.Key.Required = true
	Config.Lives.PerStage = 3
	Config.Key.HintAfter = 1
	Config.Lives.RespawnDelay = 1
	local function restore()
		Config.Key.Count = saved.count
		Config.Key.Required = saved.req
		Config.Lives.PerStage = saved.lives
		Config.Key.HintAfter = saved.hint
		Config.Lives.RespawnDelay = saved.delay
	end
	local ps = ctx.readyPlayers(n)
	check(n .. " players ready", ps ~= nil)
	if not ps then
		restore()
		return
	end
	local errAt = #ctx.R.errors
	local a, b, c = ps[1], ps[2], ps[3]
	local function carry(p: Player): number
		return (p:GetAttribute("Carry") :: number?) or 0
	end
	local function aliveAll(list: { Player }): boolean
		return waitFor(function()
			for _, p in list do
				if p:GetAttribute("Status") ~= "Alive" or not p.Character then
					return false
				end
			end
			return true
		end, 20) == true
	end
	local function fresh(si: number)
		Round.startStage(si)
		ctx.readyPlayers(n)
		aliveAll(ps)
		task.wait(1)
	end

	-- ① 잘못된 원격 입력
	fresh(1)
	local spots = Search.all()
	local far = spots[#spots]
	local exitP = (Round.info :: any).exitCFrame.Position
	local exitKey = (math.floor(exitP.Z / 8) + 1) * 1024 + math.floor(exitP.X / 8) + 1 + (if exitP.Y > 9 then 100000 else 0)
	place(a, (Round.info :: any).spawns[1].Position + Vector3.new(0, 3, 0))
	task.wait(0.5)
	local farOpen0 = far and far.comps[1] and far.comps[1].open
	local lives0 = a:GetAttribute("Lives")
	local bad: { { any } } = {
		{ "SearchAction", "x", "y" },
		{ "SearchAction", 1e9, 1 },
		{ "SearchAction", 0 / 0, 0 / 0 },
		{ "SearchAction", far and far.id or 1, 1 },
		{ "SearchAction", far and far.id or 1, 1.5 },
		{ "LookShare", "a", "b" },
		{ "LookShare", 0 / 0, 0 / 0 },
		{ "LookShare", math.huge, -math.huge },
		{ "SetMoveMode", 123 },
		{ "SetMoveMode", "Fly" },
		{ "MapShare", { build = -1, tiles = { 1, 2, 3 } } },
		{ "MapShare", { build = Round.roundId, tiles = { exitKey } } },
		{ "MapShare", { build = Round.roundId, tiles = "x" } },
		{ "MapShare", 42 },
		{ "RoomAction", "create" },
		{ "RoomAction", "start" },
		{ "KeyHint" },
	}
	for _, args in bad do
		ask(a, "fireRemote", args)
	end
	for _ = 1, 30 do
		ask(a, "fireRemote", { "SonarFire" })
	end
	task.wait(1.5)
	local yaw = a:GetAttribute("LookYaw")
	local exitFar = (exitP - (Round.info :: any).spawns[1].Position).Magnitude > Config.Sonar.Radius + 40
	check("bad remotes: far drawer not opened", far == nil or far.comps[1] == nil or far.comps[1].open == farOpen0)
	check("bad remotes: look angle never NaN/inf", yaw == nil or (yaw == yaw and math.abs(yaw :: number) < 1e6), tostring(yaw))
	check("bad remotes: far exit tile from a client does not announce the exit", not exitFar or not Round.exitAnnounced, tostring(exitFar))
	check("bad remotes: no room made during a game, lives unchanged", a:GetAttribute("RoomId") == nil and a:GetAttribute("Lives") == lives0 and Round.state == "Playing")
	check("bad remotes: status still Alive", a:GetAttribute("Status") == "Alive")

	-- ② 동시에
	local keys = keySpots()
	check("3 items hidden", #keys == 3, #keys)
	if #keys == 3 then
		-- 둘이 같은 서랍을 같은 순간에
		local k1 = keys[1]
		place(a, k1.spot.front + Vector3.new(0, 3, 0), k1.spot.center)
		place(b, k1.spot.front + Vector3.new(0.5, 3, 0), k1.spot.center)
		task.wait(0.4)
		local ra, rb
		task.spawn(function()
			ra = Search.toggle(a, k1.spot, k1.idx)
		end)
		task.spawn(function()
			rb = Search.toggle(b, k1.spot, k1.idx)
		end)
		waitFor(function()
			return ra ~= nil and rb ~= nil
		end, 5)
		check("same drawer at once: exactly one finds it", (ra == "key") ~= (rb == "key") and carry(a) + carry(b) == 1 and (ReplicatedStorage:GetAttribute("ObjFound") or 0) == 1, tostring(ra) .. "/" .. tostring(rb))

		-- 뒤지는 도중 마지막 목숨으로 잡힘: 물건은 서랍에 남는다
		local k2 = keys[2]
		place(c, k2.spot.front + Vector3.new(0, 3, 0), k2.spot.center)
		task.wait(0.4)
		c:SetAttribute("Lives", 1)
		local rc
		task.spawn(function()
			rc = Search.toggle(c, k2.spot, k2.idx)
		end)
		task.wait(0.2)
		Round.kill(c, "netqa")
		waitFor(function()
			return rc ~= nil
		end, 5)
		check("caught on the last life while searching: no item to the dead, item stays in the drawer", c:GetAttribute("Status") == "Dead" and carry(c) == 0 and k2.spot.comps[k2.idx].hasKey == true and (ReplicatedStorage:GetAttribute("ObjFound") or 0) == 1, string.format("%s carry %d hasKey %s found %s", tostring(rc), carry(c), tostring(k2.spot.comps[k2.idx].hasKey), tostring(ReplicatedStorage:GetAttribute("ObjFound"))))

		-- 둘째 것을 다른 사람이 찾는다(서랍이 열려 있으면 닫고 다시)
		local finder = if carry(a) > 0 then b else a
		place(finder, k2.spot.front + Vector3.new(0, 3, 0), k2.spot.center)
		task.wait(0.4)
		if k2.spot.comps[k2.idx].open then
			Search.toggle(finder, k2.spot, k2.idx)
			task.wait(0.5)
		end
		local r2 = Search.toggle(finder, k2.spot, k2.idx)
		check("item left in the drawer can be found again", r2 == "key" and carry(a) == 1 and carry(b) == 1, tostring(r2))

		-- 둘이 동시에 힌트(마지막 하나 남음): 목숨은 한 번만 준다
		local ready = waitFor(function()
			return ReplicatedStorage:GetAttribute("KeyHintReady") == true
		end, 8)
		local la, lb = a:GetAttribute("Lives") :: number, b:GetAttribute("Lives") :: number
		ask(a, "fireRemote", { "KeyHint" })
		ask(b, "fireRemote", { "KeyHint" })
		task.wait(1)
		local spent = (la - (a:GetAttribute("Lives") :: number)) + (lb - (b:GetAttribute("Lives") :: number))
		check("hint pressed by two at once: one life spent in total", ready == true and spent == 1 and ReplicatedStorage:GetAttribute("KeyHintPos") ~= nil, string.format("ready %s spent %d", tostring(ready), spent))

		-- 둘이 동시에 꽂기
		local front = Objective.socketFront
		if front then
			place(a, front + Vector3.new(0, 3, 0))
			place(b, front + Vector3.new(0.6, 3, 0))
			task.wait(0.5)
			task.spawn(Objective.insert, a)
			task.spawn(Objective.insert, b)
			task.wait(0.5)
			check("two insert at once: both count, nothing lost", ReplicatedStorage:GetAttribute("Keys") == 2 and carry(a) == 0 and carry(b) == 0, tostring(ReplicatedStorage:GetAttribute("Keys")))
		else
			check("socket exists", false)
		end

		-- 같은 사람을 두 괴물이 같은 프레임에 잡음: 목숨 하나만
		local l0 = a:GetAttribute("Lives") :: number
		Round.kill(a, "m1")
		Round.kill(a, "m2")
		check("caught twice in one frame: one life lost", a:GetAttribute("Lives") == l0 - 1, tostring(a:GetAttribute("Lives")))
		aliveAll({ a, b })

		-- ③ 뒤지는 도중 장이 바뀜
		local k3 = keys[3]
		place(b, k3.spot.front + Vector3.new(0, 3, 0), k3.spot.center)
		task.wait(0.4)
		local r3 = "?"
		task.spawn(function()
			r3 = Search.toggle(b, k3.spot, k3.idx)
		end)
		task.wait(0.15)
		Round.startStage(10)
		task.wait(1.2)
		check("stage changed mid-search: nothing carried into the new stage", carry(b) == 0 and (ReplicatedStorage:GetAttribute("ObjFound") or 0) == 0 and (ReplicatedStorage:GetAttribute("Keys") or 0) == 0, string.format("%s carry %d found %s", r3, carry(b), tostring(ReplicatedStorage:GetAttribute("ObjFound"))))
		ctx.readyPlayers(n)
	end

	-- ④ 로비: 방장 나가기·인원 변화·시작 직후 또 시작 못 함
	-- (하네스 게임 흐름을 스스로 끝낸다: 10장에서 모두 탈출 → 다 깸 → 로비로 가며 돌아감. 직접 로비로 보내면
	--  하네스 흐름이 남아 방에서 시작한 흐름과 둘이 돈다)
	if Round.stageIndex ~= 10 then
		Round.startStage(10)
	end
	Round.returnToLobby = true
	aliveAll(Players:GetPlayers())
	for _, p in Players:GetPlayers() do
		Round.escape(p)
	end
	local inLobby = waitFor(function()
		return Round.state == "Lobby"
	end, 30)
	ctx.readyPlayers(n)
	task.wait(1)
	Lobby.act(a, "create")
	task.wait(0.4)
	local rid = a:GetAttribute("RoomId")
	Lobby.act(b, "join", rid)
	task.wait(0.4)
	Lobby.act(c, "join", rid)
	task.wait(0.4)
	local room = rid and Lobby.rooms[rid]
	check("lobby: three in one room", inLobby == true and room ~= nil and #room.members == 3, room and #room.members)
	Lobby.act(a, "leave")
	task.wait(0.4)
	check("host leaves the room: next member becomes host", room ~= nil and room.host == b and #room.members == 2 and a:GetAttribute("RoomId") == nil, room and room.host and room.host.Name)
	Lobby.act(a, "join", rid)
	task.wait(0.4)
	check("re-join: three again, b still host", room ~= nil and #room.members == 3 and room.host == b)
	Lobby.act(b, "start")
	-- 첫 장 전 대기 동안 다른 사람(방 목록에서 지워짐)이 또 방을 만들어 시작해도 안 된다
	task.wait(0.1)
	Lobby.act(c, "create")
	task.wait(0.4)
	Lobby.act(c, "start")
	check("right after start: no second room can start (one game loop)", Round.state ~= "Lobby" and c:GetAttribute("RoomId") == nil, Round.state)
	local st1 = waitFor(function()
		return Round.state == "Playing" and Round.stageIndex == 1 and #Round.participants() == 3
	end, 30)
	check("room game started with 3", st1 == true, #Round.participants())

	-- ⑤ 방장(b)이 게임 중 나감 → 남은 둘로 계속
	if st1 then
		aliveAll(Round.participants())
		b:Kick("netqa: host leaves mid-game")
		local cont = waitFor(function()
			return b.Parent == nil and #Round.participants() == 2 and Round.state == "Playing"
		end, 15)
		check("host leaves mid-game: round goes on with 2", cont == true, string.format("%d %s", #Round.participants(), Round.state))
		for _, p in Round.participants() do
			Round.escape(p)
		end
		local next2 = waitFor(function()
			return Round.state == "Playing" and Round.stageIndex == 2
		end, 30)
		check("the remaining two clear -> stage 2", next2 == true, Round.stageIndex)
	end

	local errs = {}
	for i = errAt + 1, #ctx.R.errors do
		table.insert(errs, ctx.R.errors[i])
	end
	check("no script errors during netqa", #errs == 0, table.concat(errs, " | "):sub(1, 400))
	Round.returnToLobby = false
	restore()
end
