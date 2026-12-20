--!strict
-- 화면 검사(3차 검수): uiqa
--   화면 크기(휴대폰 가로 800×360 · 1024×576 · 1366×768 · 1920×1080 · 4K)마다, 장면(게임 중 PC / 게임 중 휴대폰 버튼 /
--   관전 / 로비 메뉴 열림 PC·휴대폰)마다 보이는 글·버튼·패널의 자리를 계산해(클라이언트 UILayoutQA)
--   · 글이 칸이나 화면 밖으로 넘치지 않는가 · 서로 다른 UI 끼리 겹치지 않는가 를 본다.
--   메뉴 열기·닫기를 빠르게 되풀이해도 상태가 맞는가, 지도를 연 채 장이 끝나면 닫히는가도 본다.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Round = require(script.Parent.Round)

local SIZES = { Vector2.new(800, 360), Vector2.new(1024, 576), Vector2.new(1366, 768), Vector2.new(1920, 1080), Vector2.new(3840, 2160) }

return function(ctx)
	local log, check, ask, place, waitFor = ctx.log, ctx.check, ctx.ask, ctx.place, ctx.waitFor
	local ps = ctx.readyPlayers(2)
	check("2 players ready", ps ~= nil)
	if not ps then
		return
	end
	local p, q = ps[1], ps[2]
	local savedSafe = Config.SafeZone.Enabled
	Config.SafeZone.Enabled = true

	local function overlap(a: any, b: any): number
		local w = math.min(a.x + a.w, b.x + b.w) - math.max(a.x, b.x)
		local h = math.min(a.y + a.h, b.y + b.h) - math.max(a.y, b.y)
		return if w > 2 and h > 2 then w * h else 0
	end
	local function scene(name: string)
		for _, vp in SIZES do
			local list = ask(p, "uiLayout", vp) or {}
			local bad = {}
			for i, a in list do
				if a.over then
					table.insert(bad, "over " .. a.name .. "(" .. tostring(a.text) .. ")")
				end
				for j = i + 1, #list do
					local b = list[j]
					if a.group ~= b.group and overlap(a, b) > 0 then
						table.insert(bad, a.name .. "x" .. b.name)
					end
				end
			end
			local names = {}
			for _, a in list do
				table.insert(names, a.name)
			end
			log(string.format("[UI] %s %dx%d: %d items (%s) bad=%s", name, vp.X, vp.Y, #list, table.concat(names, ","), table.concat(bad, "; ")))
			check(string.format("%s %dx%d: no overflow, no overlap", name, vp.X, vp.Y), #list > 0 and #bad == 0, table.concat(bad, "; "):sub(1, 300))
		end
	end

	-- 게임 중: 시작 방(안전 구역 글), 목표 글이 가장 길 때(들고 있음), 힌트 안내가 떠 있을 때
	Round.startStage(1)
	ctx.readyPlayers(2)
	task.wait(1.5)
	local sp = (Round.info :: any).spawns[1].Position
	place(p, sp + Vector3.new(0, 3, 0), sp + Vector3.new(6, 2, 0))
	ReplicatedStorage:SetAttribute("KeysNeeded", 3)
	ReplicatedStorage:SetAttribute("ObjFound", 2)
	ReplicatedStorage:SetAttribute("Keys", 1)
	p:SetAttribute("Carry", 1)
	ReplicatedStorage:SetAttribute("KeyHintReady", true)
	task.wait(1.2)
	local kh = ask(p, "keyHud")
	check("scene ready: safe label + hint text shown", kh and kh.safe and kh.hint ~= nil, kh and tostring(kh.hint))
	scene("game PC")
	ask(p, "mobile", true)
	task.wait(0.6)
	scene("game phone")

	-- 관전(휴대폰): q 가 살아 있고 p 는 목숨을 다 잃음
	p:SetAttribute("Lives", 1)
	Round.kill(p, "uiqa")
	waitFor(function()
		local st = ask(p, "stats")
		return st and st.ui and st.ui.spectate
	end, 6)
	task.wait(0.5)
	scene("spectate phone")
	ask(p, "mobile", false)

	-- 지도를 연 채 장이 끝나면 닫힌다
	Round.startStage(2)
	ctx.readyPlayers(2)
	task.wait(1.5)
	ask(p, "toggleMap")
	local opened = ask(p, "map")
	Round.autoLoop = false -- (게임 흐름이 다음 장을 열지 않게: 아래에서 로비로 간다)
	Round.escape(p)
	Round.escape(q)
	local closed = waitFor(function()
		local m = ask(p, "map")
		return m and m.open == false
	end, 10)
	check("map open when the stage ends -> closes by itself", opened and opened.open == true and closed ~= nil, tostring(opened and opened.open))

	-- 로비: 메뉴 열림(PC·휴대폰), 열기·닫기 20번 빠르게
	Round.enterLobby()
	ctx.readyPlayers(2)
	task.wait(1.5)
	ask(p, "lobbyMenu", true)
	task.wait(0.4)
	scene("lobby menu PC")
	ask(p, "mobile", true)
	task.wait(0.6)
	scene("lobby menu phone")
	local last
	for i = 1, 20 do
		last = ask(p, "lobbyMenu", i % 2 == 1)
	end
	task.wait(0.3)
	local st = ask(p, "lobby")
	check("menu toggled 20 times fast: ends closed, mouse locked again", st and st.menuOpen == false and st.mouseFree == false, st and tostring(st.menuOpen))
	ask(p, "mobile", false)
	Config.SafeZone.Enabled = savedSafe
	Round.autoLoop = true
end
