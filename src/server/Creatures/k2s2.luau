--!strict
-- 2장 서브 괴물: 가위 (자동 생성: art/creatures/source/game/gen-game.js)
local Baked = require(script.Parent.Baked)
return Baked.creature({
	id = "k2s2",
	hip = 2,
	voice = "k2s2",
	gimmick = "plain", -- 특별한 기믹 없음(자기 영역에서 쫓고, 잡히면 목숨 하나)
	cfg = { WanderSpeed = 5, InvestigateSpeed = 9, ChaseSpeed = 12, AgentRadius = 1.6, AgentHeight = 6 },
})
