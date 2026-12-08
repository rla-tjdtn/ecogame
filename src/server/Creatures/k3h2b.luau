--!strict
-- 3장 메인 괴물: 수초 두 번째 마리 (2026-12-08 사용자 요청, 손으로 추가 — gen-game.js 가 만들지 않는다)
-- 몸·뼈·그림은 수초(k3h2) 그대로, 소리도 수초와 같다. 맵은 두 메인 괴물이 반씩 나눠 돈다.
local Baked = require(script.Parent.Baked)
return Baked.creature({
	id = "k3h2b",
	sprite = "k3h2",
	hip = 2,
	voice = "k3h2",
	cfg = { WanderSpeed = 6, InvestigateSpeed = 10, ChaseSpeed = 12, AgentRadius = 1.6, AgentHeight = 6 },
})
