--!strict
-- 안전 구역 검사(safeqa): 1~10장마다 시작 방 안전 칸 수가 적당한지(맵 전체로 번지지 않는지),
--   시작 칸 1층은 안전이고, 두 층 건물이면 시작 칸 바로 위 2층은 안전이 아닌지 본다.
local Config = require(game:GetService("ReplicatedStorage").Shared.Config)
local Round = require(script.Parent.Round)

return function(ctx)
	local log, check = ctx.log, ctx.check
	check("player ready", ctx.readyPlayers(1) ~= nil)
	local was = Config.SafeZone.Enabled
	Config.SafeZone.Enabled = true -- (시험 하네스는 평소 꺼 둔다)
	for si = 1, #Config.Stages do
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
	Config.SafeZone.Enabled = was
end
