--!strict
-- 10장 서브 괴물: 잔상 (자동 생성: art/creatures/source/game/gen-game.js)
local Baked = require(script.Parent.Baked)
return Baked.creature({
	id = "k10s1",
	hip = 2,
	voice = "k10s1",
	gimmick = "plain", -- 특별한 기믹 없음(자기 영역에서 쫓고, 잡히면 목숨 하나)
	cfg = { WanderSpeed = 6, InvestigateSpeed = 10, ChaseSpeed = 13, AgentRadius = 1.6, AgentHeight = 6 },
})
