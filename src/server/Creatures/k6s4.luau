--!strict
-- 6장 서브 괴물: 젖은 투숙객 (자동 생성: art/creatures/source/game/gen-game.js)
local Baked = require(script.Parent.Baked)
return Baked.creature({
	id = "k6s4",
	hip = 1,
	voice = "k6s4",
	gimmick = "plain", -- 특별한 기믹 없음(자기 영역에서 쫓고, 잡히면 목숨 하나)
	cfg = { WanderSpeed = 6, InvestigateSpeed = 10, ChaseSpeed = 12, AgentRadius = 1.6, AgentHeight = 6 },
})
