--!strict
-- 챕터마다 다른 "꽂는 장치"와 "출구": 장소 컨셉에 맞는 모양을 기본 도형(MapKit)으로 짓는다.
-- 이 게임에서 보이는 것은 음파 선뿐이므로, 실루엣 + 알아볼 만한 디테일(손잡이·나사·눈금·틈) 위주로.
--
-- Landmarks.device(id, parent, cf, n, shape) → (model, body, slotCFs)
--   cf: 장치 바닥 가운데(벽에서 0.8 떨어진 곳), LookVector = 방 쪽(-z). 벽은 local z = +0.8.
--   slotCFs: 꽂힌 물건이 설 자리(물건 모델 원점, disc 는 원판 축 = local Y).
-- Landmarks.exit(id, ctx) → 지었으면 true
--   ctx: { props, origin(출구 칸 안쪽 벽면 바닥 가운데), back(벽 쪽 단위벡터), H(천장 높이), T }
--   출구 장식은 모두 부딪히지 않는다(출구 판정 상자 exitCFrame 은 StageBuilder 가 그대로 정한다).
local Kit = require(script.Parent.MapKit)

local Landmarks = {}

local NC = { blocks = false, collide = false }
local LINE = { blocks = false, collide = false, shape = "Line" }
local DISC = { blocks = false, collide = false, shape = "Disc" }
local BODY = { blocks = false } -- 부딪히는 몸통(소리는 막지 않음)

type B = {
	m: Instance,
	cf: CFrame,
}

-- local 좌표 도우미(장치·출구 둘 다 같은 식)
local function mk(m: Instance, cf: CFrame)
	local function box(x: number, y: number, z: number, sx: number, sy: number, sz: number, opts: any?, rot: CFrame?): Part
		local c = cf * CFrame.new(x, y, z)
		if rot then
			c = c * rot
		end
		local p = Kit.box(m, c, Vector3.new(sx, sy, sz), opts or NC)
		local d = { sx, sy, sz }
		table.sort(d)
		if d[2] >= 1.5 and (opts == nil or (opts.shape == nil and not opts.invisible)) then
			p:SetAttribute("SonarTrim", "panel:") -- (넓은 판: 면마다 안쪽 테두리 — 장치 몸통·출구 문판이 맨 상자로 안 보이게)
		end
		return p
	end
	local function cyl(a: Vector3, b: Vector3, r: number, opts: any?): Part
		return Kit.cylinder(m, (cf * CFrame.new(a)).Position, (cf * CFrame.new(b)).Position, r, opts or NC)
	end
	-- 원(고리 하나): 가운데 c, 축 방향 ax(local), 반지름 r
	local function ring(c: Vector3, ax: Vector3, r: number, th: number?): Part
		local h = ax.Unit * (th or 0.06) / 2
		return Kit.cylinder(m, (cf * CFrame.new(c - h)).Position, (cf * CFrame.new(c + h)).Position, r, DISC)
	end
	local function ball(c: Vector3, r: number): Part
		return Kit.ball(m, (cf * CFrame.new(c)).Position, r, NC)
	end
	local function wedge(x: number, y: number, z: number, sx: number, sy: number, sz: number, rot: CFrame?): WedgePart
		local c = cf * CFrame.new(x, y, z)
		if rot then
			c = c * rot
		end
		return Kit.wedge(m, c, Vector3.new(sx, sy, sz), NC)
	end
	-- 막대(얇은 선): a → b
	local function rod(a: Vector3, b: Vector3, r: number?): Part
		return Kit.cylinder(m, (cf * CFrame.new(a)).Position, (cf * CFrame.new(b)).Position, r or 0.06, LINE)
	end
	return box, cyl, ring, ball, wedge, rod
end

-- 속이 빈 고리(막대 마디로 그린 원): 뒤를 가리지 않는다(큰 나팔 입·테두리용)
local function hoop(m: Instance, cf: CFrame, c: Vector3, ax: Vector3, r: number, segs: number?, th: number?)
	local a = ax.Unit
	local u = (if math.abs(a.Y) > 0.9 then Vector3.xAxis else Vector3.yAxis):Cross(a).Unit
	local v = a:Cross(u)
	local n = segs or 12
	local prev = c + u * r
	for k = 1, n do
		local t = k / n * math.pi * 2
		local p = c + (u * math.cos(t) + v * math.sin(t)) * r
		Kit.cylinder(m, (cf * CFrame.new(prev)).Position, (cf * CFrame.new(p)).Position, th or 0.04, LINE)
		prev = p
	end
end

local function V(x: number, y: number, z: number): Vector3
	return Vector3.new(x, y, z)
end

-- 꽂을 자리 x 좌표(가운데 정렬)
local function slotXs(n: number, gap: number): { number }
	local xs = {}
	for k = 1, n do
		table.insert(xs, (k - (n + 1) / 2) * gap)
	end
	return xs
end

local STAND = CFrame.Angles(math.rad(90), 0, 0) -- 원판을 세워 방 쪽을 보게(축 Y → Z)

-- ═══════════════════════ 꽂는 장치 ═══════════════════════
local DEV: { [number]: (m: Model, cf: CFrame, n: number) -> (BasePart, { CFrame }) } = {}

-- 1 지하 시설: 배전반 — 높은 철제 함(양문·경첩·환기 루버), 위로 전선관 둘, 옆 회전 스위치, 앞 퓨즈 홀더 줄, 계기 둘
DEV[1] = function(m, cf, n)
	local box, cyl, ring, _ball, _wedge, rod = mk(m, cf)
	local w, h, d = math.max(3.6, n * 1.1 + 1.4), 4.6, 1.2
	box(0, 0.15, 0, w + 0.2, 0.3, d + 0.2, BODY) -- 받침
	local body = box(0, 0.3 + h / 2, 0, w, h, d, BODY)
	box(0, 0.3 + h + 0.08, 0, w + 0.25, 0.16, d + 0.25) -- 윗 테
	-- 문 두 짝 틈 + 테두리(문판은 앞면에 얇게)
	rod(V(0, 0.45, -d / 2 - 0.03), V(0, 0.15 + h, -d / 2 - 0.03), 0.03)
	box(-w / 4, 0.3 + h / 2, -d / 2 - 0.02, w / 2 - 0.2, h - 0.3, 0.04)
	box(w / 4, 0.3 + h / 2, -d / 2 - 0.02, w / 2 - 0.2, h - 0.3, 0.04)
	-- 경첩(양 바깥 끝 위·아래)
	for _, sx in { -1, 1 } do
		for _, y in { 0.9, 0.3 + h - 0.6 } do
			cyl(V(sx * (w / 2 + 0.02), y - 0.25, -d / 2), V(sx * (w / 2 + 0.02), y + 0.25, -d / 2), 0.07)
		end
		-- 문 손잡이(세로 막대)
		cyl(V(sx * 0.35, 0.3 + h * 0.62 - 0.4, -d / 2 - 0.12), V(sx * 0.35, 0.3 + h * 0.62 + 0.4, -d / 2 - 0.12), 0.05)
	end
	-- 위쪽 환기 루버(문마다 줄 셋)
	for _, sx in { -1, 1 } do
		for k = 0, 2 do
			rod(V(sx * w / 4 - 0.6, 0.3 + h - 0.55 - k * 0.22, -d / 2 - 0.05), V(sx * w / 4 + 0.6, 0.3 + h - 0.55 - k * 0.22, -d / 2 - 0.05), 0.025)
		end
	end
	-- 계기 둘(문 위쪽)
	for _, sx in { -0.55, 0.55 } do
		ring(V(sx * w / 2, 0.3 + h - 1.35, -d / 2 - 0.06), V(0, 0, 1), 0.32)
		rod(V(sx * w / 2, 0.3 + h - 1.35, -d / 2 - 0.08), V(sx * w / 2 + 0.18, 0.3 + h - 1.2, -d / 2 - 0.08), 0.02)
	end
	-- 전선관 둘(천장까지) + 관 고정 띠
	for _, sx in { -0.3, 0.3 } do
		local x = sx * w
		cyl(V(x, 0.3 + h + 0.16, 0.2), V(x, 10.8, 0.2), 0.16)
		for _, y in { 0.3 + h + 0.8, 8.6 } do
			cyl(V(x, y, 0.2), V(x, y + 0.12, 0.2), 0.22)
		end
	end
	-- 옆 회전 스위치(큰 손잡이)
	box(w / 2 + 0.25, 0.3 + h * 0.5, 0, 0.3, 1.0, 0.8)
	ring(V(w / 2 + 0.42, 0.3 + h * 0.5, 0), V(1, 0, 0), 0.32)
	box(w / 2 + 0.48, 0.3 + h * 0.5, 0, 0.12, 0.8, 0.16, nil, CFrame.Angles(math.rad(35), 0, 0))
	-- 퓨즈 홀더: 집게 한 쌍 + 받침 판, 물건은 집게 사이
	local slots = {}
	local y = 0.3 + h * 0.4
	for _, x in slotXs(n, 1.1) do
		box(x, y, -d / 2 - 0.08, 0.95, 1.1, 0.1) -- 받침 판
		for _, s in { -1, 1 } do
			box(x + s * 0.42, y, -d / 2 - 0.3, 0.1, 0.55, 0.35) -- 집게
		end
		table.insert(slots, cf * CFrame.new(x, y, -d / 2 - 0.42) * CFrame.Angles(0, 0, math.rad(90)))
	end
	return body, slots
end

-- 2 물류 창고: 출고 제어반 — 받침 기둥 콘솔(비스듬한 조작판·버튼·비상 정지), 위 모니터, 앞 배터리 칸 셋, 바닥으로 들어가는 배선관
DEV[2] = function(m, cf, n)
	local box, cyl, ring, _ball, wedge, rod = mk(m, cf)
	local w = math.max(3.4, n * 1.15 + 1.2)
	local body = box(0, 1.6, 0.05, w, 3.2, 1.2, BODY) -- 받침 함
	box(0, 0.08, -0.05, w + 0.3, 0.16, 1.5) -- 바닥 판
	-- 비스듬한 조작판(쐐기) + 판 테두리
	wedge(0, 3.55, -0.05, w, 0.7, 1.2, CFrame.Angles(0, math.rad(180), 0))
	-- 버튼 줄(둥근 버튼) + 토글
	for k = 0, 4 do
		local x = -w / 2 + 0.5 + k * ((w - 1) / 4)
		cyl(V(x, 3.6, -0.15), V(x, 3.72, -0.2), 0.11)
	end
	-- 비상 정지(버섯 단추)
	cyl(V(w / 2 - 0.45, 3.85, 0.25), V(w / 2 - 0.45, 4.05, 0.25), 0.12)
	cyl(V(w / 2 - 0.45, 4.05, 0.25), V(w / 2 - 0.45, 4.15, 0.25), 0.26)
	-- 모니터(기둥 위)
	cyl(V(0, 3.9, 0.35), V(0, 4.7, 0.35), 0.09)
	box(0, 5.25, 0.3, 2.0, 1.2, 0.25)
	box(0, 5.25, 0.16, 1.75, 0.95, 0.04)
	-- 경광등(옆 기둥 위)
	cyl(V(-w / 2 + 0.3, 3.2, 0.45), V(-w / 2 + 0.3, 5.6, 0.45), 0.06)
	cyl(V(-w / 2 + 0.3, 5.6, 0.45), V(-w / 2 + 0.3, 6.0, 0.45), 0.2)
	ring(V(-w / 2 + 0.3, 5.8, 0.45), V(0, 1, 0), 0.24)
	-- 배선관(함 뒤에서 바닥으로)
	cyl(V(w / 2 - 0.3, 0.2, 0.55), V(w / 2 - 0.3, 2.6, 0.55), 0.14)
	rod(V(-w / 2 + 0.15, 1.6, -0.56), V(w / 2 - 0.15, 1.6, -0.56), 0.02) -- 앞판 이음선
	-- 배터리 칸: 움푹한 칸 테두리 + 단자 둘
	local slots = {}
	local y = 2.3
	for _, x in slotXs(n, 1.15) do
		box(x, y + 0.42, -0.58, 1.0, 0.08, 0.12)
		box(x, y - 0.42, -0.58, 1.0, 0.08, 0.12)
		box(x - 0.48, y, -0.58, 0.08, 0.92, 0.12)
		box(x + 0.48, y, -0.58, 0.08, 0.92, 0.12)
		for _, s in { -0.2, 0.2 } do
			cyl(V(x + s, y + 0.3, -0.58), V(x + s, y + 0.3, -0.7), 0.05)
		end
		table.insert(slots, cf * CFrame.new(x, y - 0.1, -0.85))
	end
	return body, slots
end

-- 3 하수도: 배수 밸브 — 벽을 따라 지나가는 굵은 관(플랜지·볼트), 관 위로 솟은 밸브 줄기 셋(핸들은 원판으로 끼운다), 압력계
DEV[3] = function(m, cf, n)
	local box, cyl, ring, _ball, _wedge, rod = mk(m, cf)
	local w = math.max(4.4, n * 1.6 + 1.4)
	local py = 1.1
	local body = cyl(V(-w / 2 - 0.6, py, 0.15), V(w / 2 + 0.6, py, 0.15), 0.55, BODY)
	-- 관 끝은 벽으로 꺾여 들어간다
	cyl(V(-w / 2 - 0.6, py, 0.15), V(-w / 2 - 0.6, py, 0.8), 0.55)
	cyl(V(w / 2 + 0.6, py, 0.15), V(w / 2 + 0.6, py, 0.8), 0.55)
	-- 받침대(관 아래 안장)
	for _, x in { -w / 2 + 0.2, w / 2 - 0.2 } do
		box(x, 0.3, 0.15, 0.5, 0.6, 1.0)
	end
	local slots = {}
	for _, x in slotXs(n, 1.6) do
		-- 플랜지 + 볼트 고리
		cyl(V(x, py - 0.75, 0.15), V(x, py - 0.6, 0.15), 0.62)
		-- 밸브 몸통(관 위 혹) + 보닛 + 줄기
		cyl(V(x - 0.45, py, 0.15), V(x + 0.45, py, 0.15), 0.68)
		cyl(V(x, py + 0.5, 0.15), V(x, py + 1.05, 0.15), 0.32)
		box(x, py + 1.15, 0.15, 0.75, 0.15, 0.75)
		cyl(V(x, py + 1.2, 0.15), V(x, py + 2.05, 0.15), 0.07)
		ring(V(x, py + 1.95, 0.15), V(0, 1, 0), 0.2, 0.08) -- 줄기 위 너트
		table.insert(slots, cf * CFrame.new(x, py + 2.05, 0.15))
	end
	-- 압력계(관 위 작은 원판) + 연결관
	cyl(V(w / 2 + 0.1, py + 0.5, 0.15), V(w / 2 + 0.1, py + 1.3, 0.15), 0.05)
	cyl(V(w / 2 + 0.1, py + 1.6, 0.0), V(w / 2 + 0.1, py + 1.6, 0.25), 0.32)
	ring(V(w / 2 + 0.1, py + 1.6, -0.02), V(0, 0, 1), 0.26)
	rod(V(w / 2 + 0.1, py + 1.6, -0.04), V(w / 2 + 0.25, py + 1.75, -0.04), 0.02)
	-- 벽 위 경고판 + 녹물 자국 같은 세로 선
	box(-w / 2 + 0.6, 4.1, 0.72, 1.4, 0.9, 0.06)
	rod(V(-w / 2 + 0.6, 3.65, 0.68), V(-w / 2 + 0.6, 2.1, 0.68), 0.02)
	return body, slots
end

-- 4 폐병원: 차트함 — 벽에 단 칸칸이 차트 걸이(비스듬한 주머니 셋 줄), 이름표, 아래 작은 선반, 옆 클립보드
DEV[4] = function(m, cf, n)
	local box, cyl, _ring, _ball, _wedge, rod = mk(m, cf)
	local w = math.max(3.6, n * 1.2 + 1.2)
	local body = box(0, 2.9, 0.62, w, 3.8, 0.2, BODY) -- 뒤판(벽에 붙음)
	box(0, 4.88, 0.5, w + 0.2, 0.16, 0.45) -- 위 테
	box(0, 0.95, 0.35, w + 0.2, 0.12, 0.9) -- 아래 선반
	for _, s in { -1, 1 } do
		box(s * (w / 2 - 0.15), 0.5, 0.45, 0.12, 0.9, 0.12) -- 선반 다리
	end
	-- 장식 줄: 위 두 줄은 빈 주머니(옆으로 기운 차트 몇 개), 아래 줄이 꽂는 자리
	local tilt = CFrame.Angles(math.rad(-12), 0, 0)
	for row = 0, 1 do
		local y = 4.15 - row * 0.85
		for _, x in slotXs(n, 1.2) do
			box(x, y, 0.38, 1.0, 0.5, 0.06, nil, tilt) -- 주머니 앞판
			box(x, y - 0.27, 0.45, 1.0, 0.06, 0.25)
			if (row + math.floor(x * 10)) % 2 == 0 then
				box(x + 0.05, y + 0.25, 0.47, 0.8, 0.7, 0.04, nil, CFrame.Angles(math.rad(-6), 0, math.rad(8))) -- 남은 차트
			end
		end
	end
	local slots = {}
	local y = 2.45
	for _, x in slotXs(n, 1.2) do
		box(x, y, 0.32, 1.05, 0.6, 0.06, nil, tilt)
		box(x, y - 0.33, 0.42, 1.05, 0.06, 0.32)
		box(x, y + 0.42, 0.3, 0.5, 0.14, 0.04) -- 이름표
		table.insert(slots, cf * CFrame.new(x, y + 0.05, 0.12) * CFrame.Angles(math.rad(78), 0, 0))
	end
	-- 옆 클립보드(벽 걸이) + 집게
	box(w / 2 + 0.75, 3.2, 0.68, 0.9, 1.2, 0.05)
	box(w / 2 + 0.75, 3.75, 0.64, 0.45, 0.14, 0.08)
	for k = 0, 3 do
		rod(V(w / 2 + 0.45, 3.4 - k * 0.22, 0.64), V(w / 2 + 1.05, 3.4 - k * 0.22, 0.64), 0.015)
	end
	-- 벽 시계 같은 둥근 표시(위)
	cyl(V(0, 5.6, 0.7), V(0, 5.6, 0.6), 0.45)
	rod(V(0, 5.6, 0.58), V(0, 5.9, 0.58), 0.02)
	rod(V(0, 5.6, 0.58), V(0.2, 5.6, 0.58), 0.02)
	return body, slots
end

-- 5 심층 미로(채석장): 권양기 — 양옆 A자 받침, 밧줄 감긴 드럼, 손잡이 크랭크, 앞 톱니 축 셋(톱니 원판을 세워 끼운다)
DEV[5] = function(m, cf, n)
	local box, cyl, ring, _ball, _wedge, rod = mk(m, cf)
	local w = math.max(4.0, n * 1.5 + 1.2)
	local ay = 2.2
	-- A자 받침(기울어진 다리 둘씩) + 아래 침목
	for _, s in { -1, 1 } do
		local x = s * (w / 2)
		box(x, 0.15, 0, 0.4, 0.3, 1.6)
		cyl(V(x, 0.3, -0.65), V(x, ay + 0.2, 0), 0.12)
		cyl(V(x, 0.3, 0.65), V(x, ay + 0.2, 0), 0.12)
		cyl(V(x, ay - 0.15, 0), V(x, ay + 0.15, 0), 0.25) -- 베어링
	end
	-- 드럼 + 밧줄 감김(고리) + 양 끝 테
	local body = cyl(V(-w / 2 + 0.2, ay, 0), V(w / 2 - 0.2, ay, 0), 0.6, BODY)
	for _, x in { -w / 2 + 0.35, w / 2 - 0.35 } do
		ring(V(x, ay, 0), V(1, 0, 0), 0.85, 0.1)
	end
	for k = 1, 6 do
		ring(V(-w / 2 + 0.35 + k * (w - 0.7) / 7, ay, 0), V(1, 0, 0), 0.66, 0.05)
	end
	-- 밧줄이 위로(천장 도르래)
	cyl(V(0, ay + 0.6, 0.1), V(0, 11, 0.4), 0.06)
	ring(V(0, 11.2, 0.4), V(1, 0, 0), 0.5, 0.1)
	-- 크랭크 손잡이(한쪽)
	cyl(V(w / 2, ay, 0), V(w / 2 + 0.45, ay, 0), 0.08)
	box(w / 2 + 0.45, ay - 0.45, 0, 0.12, 0.9, 0.12)
	cyl(V(w / 2 + 0.45, ay - 0.9, 0), V(w / 2 + 0.9, ay - 0.9, 0), 0.07)
	-- 톱니 축 받침 막대(드럼 앞) + 축 셋
	box(0, ay - 1.15, -0.55, w - 0.4, 0.2, 0.25)
	local slots = {}
	for _, x in slotXs(n, 1.5) do
		box(x, ay - 0.75, -0.55, 0.22, 0.65, 0.22)
		cyl(V(x, ay - 0.45, -0.55), V(x, ay - 0.45, -0.95), 0.08)
		table.insert(slots, cf * CFrame.new(x, ay - 0.45, -0.85) * STAND)
	end
	-- 침목 사이 돌무더기(작은 상자 셋)
	box(-0.6, 0.15, -0.9, 0.5, 0.3, 0.4, nil, CFrame.Angles(0, 0.4, 0))
	box(0.3, 0.12, -1.0, 0.4, 0.24, 0.35, nil, CFrame.Angles(0, -0.3, 0.2))
	rod(V(-w / 2, 0.05, -1.1), V(w / 2, 0.05, -1.1), 0.03)
	return body, slots
end

-- 6 호텔: 축음기 — 다리 넷 달린 장식 장(앞 레코드 꽂이 셋), 위 턴테이블과 큰 나팔, 옆 태엽 손잡이
DEV[6] = function(m, cf, n)
	local box, cyl, ring, ball, _wedge, rod = mk(m, cf)
	local w = math.max(3.4, n * 1.15 + 1.2)
	local body = box(0, 1.7, 0.05, w, 1.8, 1.2, BODY)
	box(0, 2.65, 0.05, w + 0.2, 0.1, 1.35) -- 윗판(살짝 넓게)
	box(0, 0.78, 0.05, w + 0.1, 0.08, 1.3) -- 아랫판
	-- 다리 넷(가늘어지는 다리 = 원통 둘)
	for _, sx in { -1, 1 } do
		for _, sz in { -1, 1 } do
			cyl(V(sx * (w / 2 - 0.15), 0.75, sz * 0.45), V(sx * (w / 2 - 0.15), 0.35, sz * 0.45), 0.09)
			cyl(V(sx * (w / 2 - 0.15), 0.35, sz * 0.45), V(sx * (w / 2 - 0.12), 0.0, sz * 0.45), 0.06)
		end
	end
	-- 앞면 장식 판(두 줄 몰딩)
	rod(V(-w / 2 + 0.1, 2.45, -0.57), V(w / 2 - 0.1, 2.45, -0.57), 0.02)
	rod(V(-w / 2 + 0.1, 0.95, -0.57), V(w / 2 - 0.1, 0.95, -0.57), 0.02)
	-- 턴테이블(윗판 위 원판 + 톤암)
	cyl(V(-0.3, 2.7, 0.1), V(-0.3, 2.78, 0.1), 0.75)
	ring(V(-0.3, 2.79, 0.1), V(0, 1, 0), 0.4)
	cyl(V(0.65, 2.7, 0.45), V(0.65, 3.0, 0.45), 0.07)
	rod(V(0.65, 3.0, 0.45), V(-0.05, 2.85, -0.1), 0.03)
	-- 큰 나팔: 받침 관 → 목 → 벌어지는 나팔(고리 넷 + 고리를 잇는 세로 줄)
	cyl(V(-0.3, 2.78, 0.45), V(-0.3, 3.4, 0.5), 0.1)
	local a0 = V(-0.3, 3.4, 0.5)
	local dir = V(0, 0.55, -1).Unit
	cyl(a0, a0 + dir * 0.5, 0.12)
	local u = Vector3.xAxis
	local v = dir:Cross(u)
	local prevR, prevC = 0.14, a0 + dir * 0.5
	for k = 1, 4 do
		local cc = a0 + dir * (0.5 + k * 0.38)
		local r = 0.14 * (1.75 ^ k)
		hoop(m, cf, cc, dir, r, 12, 0.03)
		for q = 0, 5 do
			local t = q / 6 * math.pi * 2
			local o = u * math.cos(t) + v * math.sin(t)
			rod(prevC + o * prevR, cc + o * r, 0.02)
		end
		prevR, prevC = r, cc
	end
	-- 태엽 손잡이(옆)
	cyl(V(w / 2, 1.9, 0), V(w / 2 + 0.35, 1.9, 0), 0.06)
	box(w / 2 + 0.35, 1.75, 0, 0.08, 0.35, 0.08)
	ball(V(w / 2 + 0.42, 1.55, 0), 0.1)
	-- 레코드 꽂이: 세로 칸막이 + 칸마다 홈, 판은 세워 꽂힌다
	local slots = {}
	for _, x in slotXs(n, 1.15) do
		box(x - 0.55, 1.75, -0.62, 0.06, 1.5, 0.12)
		box(x + 0.55, 1.75, -0.62, 0.06, 1.5, 0.12)
		box(x, 1.02, -0.62, 1.1, 0.08, 0.14) -- 홈 받침
		table.insert(slots, cf * CFrame.new(x, 1.78, -0.7) * STAND)
	end
	return body, slots
end

-- 7 학교: 방송 단말 — 책상 위 경사 조작반(페이더·손잡이), 카세트 데크 셋(테이프는 데크 입에), 구즈넥 마이크, 위 ON AIR 등과 스피커
DEV[7] = function(m, cf, n)
	local box, cyl, ring, ball, wedge, rod = mk(m, cf)
	local w = math.max(3.8, n * 1.25 + 1.4)
	-- 책상(상판 + 옆판 + 서랍)
	local body = box(0, 2.45, 0.05, w, 0.12, 1.4, BODY)
	for _, s in { -1, 1 } do
		box(s * (w / 2 - 0.08), 1.2, 0.05, 0.12, 2.4, 1.3)
	end
	box(w / 2 - 0.65, 1.95, -0.55, 1.1, 0.8, 0.1)
	cyl(V(w / 2 - 0.65, 1.95, -0.6), V(w / 2 - 0.65, 1.95, -0.7), 0.06)
	-- 조작반(쐐기) + 페이더 줄
	wedge(0, 2.8, 0.25, w - 0.6, 0.6, 0.8, CFrame.Angles(0, math.rad(180), 0))
	for k = 0, 5 do
		local x = -w / 2 + 0.7 + k * ((w - 1.4) / 5)
		rod(V(x, 2.65, -0.05), V(x, 3.0, 0.5), 0.02)
		box(x, 2.85, 0.25, 0.12, 0.08, 0.16, nil, CFrame.Angles(math.rad(-37), 0, 0))
	end
	-- 카세트 데크(조작반 앞 상판 위): 몸 + 입 + 창(릴 둘)
	local slots = {}
	for _, x in slotXs(n, 1.25) do
		box(x, 2.68, -0.38, 1.1, 0.34, 0.55)
		box(x, 2.68, -0.66, 0.95, 0.2, 0.04)
		ring(V(x - 0.22, 2.68, -0.67), V(0, 0, 1), 0.07)
		ring(V(x + 0.22, 2.68, -0.67), V(0, 0, 1), 0.07)
		table.insert(slots, cf * CFrame.new(x, 3.07, -0.4))
	end
	-- 구즈넥 마이크
	box(-w / 2 + 0.45, 2.55, 0.35, 0.4, 0.08, 0.4)
	local p0 = V(-w / 2 + 0.45, 2.59, 0.35)
	local pts = { p0, p0 + V(0, 0.5, 0), p0 + V(0.15, 0.95, -0.2), p0 + V(0.35, 1.15, -0.5) }
	for k = 1, #pts - 1 do
		cyl(pts[k], pts[k + 1], 0.03)
	end
	cyl(pts[4], pts[4] + V(0.12, -0.05, -0.2), 0.08)
	ball(pts[4] + V(0.15, -0.06, -0.26), 0.11)
	-- 위: ON AIR 등 + 벽 스피커(망 줄)
	box(0, 5.2, 0.6, 1.6, 0.55, 0.3)
	box(0, 5.2, 0.44, 1.4, 0.38, 0.04)
	for _, s in { -1, 1 } do
		box(s * (w / 2 + 0.2), 4.6, 0.45, 0.9, 1.2, 0.6)
		for k = 0, 3 do
			rod(V(s * (w / 2 + 0.2) - 0.3, 4.3 + k * 0.2, 0.14), V(s * (w / 2 + 0.2) + 0.3, 4.3 + k * 0.2, 0.14), 0.015)
		end
	end
	return body, slots
end

-- 8 폐유치원: 오르골 — 작은 탁자 위 큰 상자(뚜껑이 뒤로 열림·안쪽 거울판), 핀 실린더와 빗살, 옆 태엽, 뚜껑 위 춤추는 인형, 앞 부품 자리 셋
DEV[8] = function(m, cf, n)
	local box, cyl, ring, ball, _wedge, rod = mk(m, cf)
	local w = math.max(3.4, n * 1.15 + 1.2)
	-- 탁자(상판 + 둥근 다리 넷)
	box(0, 1.45, 0, w + 0.4, 0.12, 1.5, BODY)
	for _, sx in { -1, 1 } do
		for _, sz in { -1, 1 } do
			cyl(V(sx * (w / 2), 0, sz * 0.55), V(sx * (w / 2), 1.4, sz * 0.55), 0.08)
		end
	end
	-- 상자 몸 + 아래 몰딩
	local body = box(0, 2.1, 0.1, w, 1.2, 1.2, BODY)
	box(0, 1.58, 0.1, w + 0.14, 0.14, 1.32)
	-- 뚜껑(뒤로 열려 비스듬히) + 안쪽 판
	local hinge = V(0, 2.7, 0.7)
	box(0, 2.7 + 0.55, 0.7 + 0.1, w, 1.15, 0.08, nil, CFrame.Angles(math.rad(-10), 0, 0))
	box(0, 2.7 + 0.55, 0.7 + 0.03, w - 0.3, 0.9, 0.03, nil, CFrame.Angles(math.rad(-10), 0, 0))
	cyl(hinge - V(w / 2 - 0.1, 0, 0), hinge + V(w / 2 - 0.1, 0, 0), 0.04)
	-- 안: 핀 실린더(고리 줄) + 빗살
	cyl(V(-w / 2 + 0.35, 2.75, 0.25), V(w / 2 - 0.35, 2.75, 0.25), 0.22)
	for k = 1, 5 do
		ring(V(-w / 2 + 0.35 + k * (w - 0.7) / 6, 2.75, 0.25), V(1, 0, 0), 0.24, 0.03)
	end
	for k = 0, 9 do
		local x = -w / 2 + 0.5 + k * ((w - 1.0) / 9)
		box(x, 2.72, -0.12, 0.06, 0.04, 0.5 + (k % 3) * 0.06)
	end
	-- 춤추는 인형(받침 + 몸 + 머리 + 팔)
	cyl(V(0, 2.71, -0.4), V(0, 2.8, -0.4), 0.2)
	cyl(V(0, 2.8, -0.4), V(0, 3.35, -0.4), 0.06)
	box(0, 3.0, -0.4, 0.42, 0.28, 0.42, nil, CFrame.Angles(0, math.rad(45), 0)) -- 치마
	ball(V(0, 3.48, -0.4), 0.11)
	rod(V(-0.25, 3.45, -0.4), V(0.25, 3.45, -0.4), 0.02)
	-- 태엽 열쇠(옆)
	cyl(V(w / 2, 2.1, 0.1), V(w / 2 + 0.3, 2.1, 0.1), 0.05)
	ring(V(w / 2 + 0.35, 2.25, 0.1), V(1, 0, 0), 0.16)
	ring(V(w / 2 + 0.35, 1.95, 0.1), V(1, 0, 0), 0.16)
	-- 앞면: 부품 자리 셋(둥근 테두리 + 받침)
	local slots = {}
	for _, x in slotXs(n, 1.15) do
		ring(V(x, 2.1, -0.52), V(0, 0, 1), 0.45)
		box(x, 1.75, -0.6, 0.9, 0.08, 0.25)
		table.insert(slots, cf * CFrame.new(x, 2.06, -0.72))
	end
	-- 앞 음표 장식(작은 공 + 막대)
	ball(V(-w / 2 + 0.3, 2.45, -0.56), 0.07)
	rod(V(-w / 2 + 0.36, 2.45, -0.56), V(-w / 2 + 0.36, 2.65, -0.56), 0.015)
	return body, slots
end

-- 9 지하 주차장: 차단기반 — 벽 회색 함(경고 테두리 사선), 큰 레버 소켓 셋(손잡이를 꽂는다), 경고등, 계량기, 배관
DEV[9] = function(m, cf, n)
	local box, cyl, ring, ball, _wedge, rod = mk(m, cf)
	local w = math.max(3.8, n * 1.25 + 1.4)
	local h = 3.6
	local y0 = 1.0
	local body = box(0, y0 + h / 2, 0.15, w, h, 0.9, BODY)
	box(0, y0 - 0.5, 0.4, 0.5, 1.0, 0.3) -- 아래 배관 상자
	-- 경고 테두리: 사선 줄무늬(앞면 위·아래 띠)
	for _, yy in { y0 + h - 0.25, y0 + 0.25 } do
		box(0, yy, -0.31, w - 0.1, 0.4, 0.03)
		for k = 0, math.floor(w / 0.5) - 1 do
			local x = -w / 2 + 0.25 + k * 0.5
			rod(V(x - 0.12, yy - 0.18, -0.34), V(x + 0.12, yy + 0.18, -0.34), 0.02)
		end
	end
	-- 레버 소켓: 세로 홈 판 + 홈 + 위·아래 표시(ON/OFF 대신 짧은 줄)
	local slots = {}
	local y = y0 + h * 0.5
	for _, x in slotXs(n, 1.25) do
		box(x, y, -0.34, 0.9, 1.7, 0.06)
		box(x, y, -0.38, 0.22, 1.3, 0.04)
		rod(V(x - 0.35, y + 0.75, -0.39), V(x + 0.35, y + 0.75, -0.39), 0.02)
		rod(V(x - 0.15, y - 0.75, -0.39), V(x + 0.15, y - 0.75, -0.39), 0.02)
		cyl(V(x, y + 0.3, -0.38), V(x, y + 0.3, -0.62), 0.09) -- 축
		table.insert(slots, cf * CFrame.new(x, y + 0.3, -0.75) * CFrame.Angles(math.rad(90), 0, math.rad(90)))
	end
	-- 경고등(위 원통 + 덮개) + 계량기(옆 작은 함, 원 창)
	cyl(V(0, y0 + h, 0.2), V(0, y0 + h + 0.35, 0.2), 0.25)
	ball(V(0, y0 + h + 0.4, 0.2), 0.22)
	box(-w / 2 - 0.55, y0 + h * 0.65, 0.4, 0.8, 1.1, 0.5)
	ring(V(-w / 2 - 0.55, y0 + h * 0.7, 0.13), V(0, 0, 1), 0.22)
	-- 배관(위로)
	for _, x in { w / 2 - 0.4, w / 2 - 0.8 } do
		cyl(V(x, y0 + h, 0.45), V(x, 10.5, 0.45), 0.1)
	end
	return body, slots
end

-- 10 폐영화관: 영사기 — 받침 기둥 + 몸체, 위 램프집(굴뚝), 앞 렌즈 통, 릴 팔 셋(필름 릴을 세워 끼운다), 필름이 지나가는 롤러
DEV[10] = function(m, cf, n)
	local box, cyl, ring, _ball, _wedge, rod = mk(m, cf)
	local w = math.max(3.4, n * 1.3 + 0.8)
	-- 받침(넓은 발 + 기둥)
	box(0, 0.1, 0.05, 2.2, 0.2, 1.4)
	cyl(V(0, 0.2, 0.05), V(0, 1.6, 0.05), 0.35)
	-- 몸체 + 옆판
	local body = box(0, 2.4, 0.1, w, 1.6, 1.1, BODY)
	box(0, 3.24, 0.1, w + 0.15, 0.1, 1.2)
	rod(V(-w / 2 + 0.2, 2.4, -0.47), V(w / 2 - 0.2, 2.4, -0.47), 0.02)
	-- 램프집 + 굴뚝(천장으로 배기관)
	box(w / 2 - 0.7, 3.8, 0.2, 1.1, 1.0, 0.9)
	for k = 0, 3 do
		rod(V(w / 2 - 1.15, 3.55 + k * 0.17, -0.27), V(w / 2 - 0.25, 3.55 + k * 0.17, -0.27), 0.015) -- 환기 틈
	end
	cyl(V(w / 2 - 0.7, 4.3, 0.2), V(w / 2 - 0.7, 10.8, 0.35), 0.2)
	-- 렌즈 통(방 쪽, 비스듬히) + 렌즈 고리
	cyl(V(-w / 2 + 0.6, 2.6, -0.45), V(-w / 2 + 0.6, 2.6, -1.25), 0.24)
	ring(V(-w / 2 + 0.6, 2.6, -1.27), V(0, 0, 1), 0.28)
	-- 필름 롤러 둘
	cyl(V(-0.2, 3.3, -0.4), V(-0.2, 3.3, -0.6), 0.1)
	cyl(V(0.4, 1.55, -0.4), V(0.4, 1.55, -0.6), 0.1)
	-- 릴 팔: 몸체 위쪽 팔(위로 뻗음) + 축, 릴은 방 쪽을 보게 세운다
	local slots = {}
	local xs = slotXs(n, 1.3)
	for k, x in xs do
		local top = if k % 2 == 1 then 4.4 else 3.95
		box(x, (3.29 + top) / 2, -0.45, 0.14, top - 3.29, 0.14)
		cyl(V(x, top, -0.45), V(x, top, -0.8), 0.06)
		ring(V(x, top, -0.52), V(0, 0, 1), 0.16)
		table.insert(slots, cf * CFrame.new(x, top, -0.75) * STAND)
	end
	-- 필름 줄(릴 → 롤러 → 렌즈 쪽, 가는 선)
	rod(V(xs[1], 4.4 - 0.7, -0.62), V(-0.2, 3.3, -0.62), 0.015)
	rod(V(-0.2, 3.3, -0.62), V(0.4, 1.55, -0.62), 0.015)
	return body, slots
end

function Landmarks.device(id: number?, parent: Instance, cf: CFrame, n: number): (Model?, BasePart?, { CFrame }?)
	local fn = id and DEV[id]
	if not fn then
		return nil, nil, nil
	end
	local m = Instance.new("Model")
	m.Name = "Socket"
	m.Parent = parent
	local body, slots = fn(m, cf, n)
	return m, body, slots
end

-- ═══════════════════════ 출구 ═══════════════════════
-- local 좌표: 원점 = 출구 칸 안쪽 벽면의 바닥 가운데, x = 옆, y = 위, z = 방 쪽(벽에서 멀어짐)
type ExitCtx = { props: Instance, origin: Vector3, back: Vector3, H: number, T: number }
local EXT: { [number]: (m: Model, cf: CFrame, H: number, T: number) -> () } = {}

local function exitSign(m: Model, cf: CFrame, y: number, z: number?)
	-- EXIT 글자(벽에 붙인 판 + 글자). Kit.word(center, right, out, h)
	local box = mk(m, cf)
	box(0, y, 0.08 + (z or 0), 2.6, 1.0, 0.12)
	local c = cf * CFrame.new(0, y, 0.16 + (z or 0))
	Kit.word(m, "EXIT", c.Position, cf.RightVector, cf.LookVector * -1, 0.6)
end

-- 1 지하 시설: 화물 엘리베이터 — 두꺼운 문틀, 가운데서 갈라지는 문 두 짝(가로 보강), 문턱, 호출 버튼 함, 위 층 표시판
EXT[1] = function(m, cf, H, _T)
	local box, cyl, ring, _ball, _wedge, rod = mk(m, cf)
	local w, h = 5.6, 7.2
	for _, s in { -1, 1 } do
		box(s * (w / 2 + 0.3), h / 2, 0.25, 0.6, h, 0.5) -- 문설주
		-- 문짝(가로 보강 셋)
		box(s * w / 4, h / 2, 0.06, w / 2 - 0.05, h - 0.1, 0.1)
		for k = 1, 3 do
			rod(V(s * 0.15, k * h / 4, 0.13), V(s * (w / 2 - 0.15), k * h / 4, 0.13), 0.03)
		end
		-- 손잡이 홈
		box(s * 0.35, h * 0.5, 0.13, 0.12, 0.9, 0.04)
	end
	box(0, h + 0.45, 0.3, w + 1.2, 0.9, 0.6) -- 상인방
	box(0, 0.03, 0.55, w + 0.6, 0.06, 1.1) -- 문턱 판
	for k = 0, 6 do
		rod(V(-w / 2 + k * w / 6, 0.07, 0.1), V(-w / 2 + k * w / 6 + 0.4, 0.07, 1.0), 0.02) -- 미끄럼 방지 줄
	end
	-- 호출 버튼 함(옆)
	box(w / 2 + 1.1, 3.6, 0.1, 0.5, 1.1, 0.16)
	cyl(V(w / 2 + 1.1, 3.85, 0.18), V(w / 2 + 1.1, 3.85, 0.26), 0.11)
	cyl(V(w / 2 + 1.1, 3.35, 0.18), V(w / 2 + 1.1, 3.35, 0.26), 0.11)
	-- 층 표시판(상인방 위, 화살표 둘)
	box(0, h + 1.3, 0.12, 1.6, 0.5, 0.12)
	rod(V(-0.4, h + 1.15, 0.2), V(-0.25, h + 1.45, 0.2), 0.02)
	rod(V(-0.1, h + 1.15, 0.2), V(-0.25, h + 1.45, 0.2), 0.02)
	-- 케이블 관(천장까지)
	cyl(V(-w / 2 - 0.3, h + 0.9, 0.3), V(-w / 2 - 0.3, H, 0.3), 0.12)
	ring(V(-w / 2 - 1.1, 1.0, 0.04), V(0, 0, 1), 0.25) -- 소화 표시 같은 원판
	exitSign(m, cf, math.min(H - 0.8, h + 2.2))
end

-- 2 물류 창고: 정문 셔터 — 가로 슬랫 셔터, 양옆 안내 레일, 위 감김 상자, 옆 모터 함과 체인, 아래 손잡이
EXT[2] = function(m, cf, H, _T)
	local box, cyl, _ring, _ball, _wedge, rod = mk(m, cf)
	local w, h = 6.2, 7.4
	box(0, h / 2, 0.05, w, h, 0.08) -- 셔터 면
	for y = 0.45, h - 0.2, 0.45 do
		rod(V(-w / 2 + 0.05, y, 0.11), V(w / 2 - 0.05, y, 0.11), 0.025)
	end
	box(0, 0.12, 0.14, w - 0.1, 0.24, 0.14) -- 아래 바(두꺼운)
	box(0, 0.95, 0.2, 0.8, 0.12, 0.12) -- 손잡이
	for _, s in { -1, 1 } do
		box(s * (w / 2 + 0.18), h / 2 + 0.3, 0.2, 0.36, h + 0.6, 0.4) -- 레일
		box(s * (w / 2 + 0.18), h / 2 + 0.3, 0.42, 0.12, h + 0.6, 0.04)
	end
	box(0, h + 0.75, 0.45, w + 1.0, 1.1, 0.9) -- 감김 상자
	rod(V(-w / 2 - 0.4, h + 0.75, 0.92), V(w / 2 + 0.4, h + 0.75, 0.92), 0.02)
	-- 모터 함 + 체인 고리
	box(w / 2 + 0.9, h + 0.55, 0.45, 0.8, 0.8, 0.8)
	cyl(V(w / 2 + 0.9, h + 0.15, 0.6), V(w / 2 + 0.9, 1.6, 0.6), 0.03)
	cyl(V(w / 2 + 1.1, h + 0.15, 0.6), V(w / 2 + 1.1, 1.6, 0.6), 0.03)
	-- 바닥 경고 줄(셔터 앞 띠)
	box(0, 0.02, 0.9, w, 0.04, 0.4)
	for k = 0, 11 do
		rod(V(-w / 2 + k * w / 12, 0.05, 0.7), V(-w / 2 + k * w / 12 + 0.3, 0.05, 1.1), 0.02)
	end
	exitSign(m, cf, math.min(H - 0.8, h + 1.9), 0.0)
end

-- 3 하수도: 수직갱 사다리 — 철 사다리(등받이 고리), 천장 맨홀 테, 사다리 아래 배수 격자, 옆 물 떨어지는 관
EXT[3] = function(m, cf, H, _T)
	local box, cyl, ring, _ball, _wedge, rod = mk(m, cf)
	local x0 = 0
	for _, s in { -0.7, 0.7 } do
		cyl(V(x0 + s, 0, 0.45), V(x0 + s, H, 0.45), 0.08)
		box(x0 + s, 1.0, 0.22, 0.12, 0.12, 0.45) -- 벽 고정 브래킷
		box(x0 + s, H - 2.0, 0.22, 0.12, 0.12, 0.45)
	end
	for y = 0.6, H - 0.4, 0.55 do
		rod(V(x0 - 0.7, y, 0.45), V(x0 + 0.7, y, 0.45), 0.05)
	end
	-- 등받이 고리: 사다리 앞 반원(막대 마디) + 세로 띠 셋
	local function hoopPt(a: number, y: number): Vector3
		return V(x0 + math.cos(a) * 0.95, y, 0.45 + math.sin(a) * 0.95)
	end
	for y = 3.0, H - 0.5, 1.2 do
		for k = 0, 5 do
			rod(hoopPt(math.rad(k * 30), y), hoopPt(math.rad((k + 1) * 30), y), 0.04)
		end
	end
	for _, a in { 30, 90, 150 } do
		rod(hoopPt(math.rad(a), 3.0), hoopPt(math.rad(a), H - 0.5), 0.03)
	end
	-- 천장 맨홀 테(두 겹 고리 + 짧은 통)
	cyl(V(x0, H - 0.4, 0.9), V(x0, H, 0.9), 1.1)
	ring(V(x0, H - 0.42, 0.9), V(0, 1, 0), 1.25, 0.08)
	-- 바닥 배수 격자
	box(x0, 0.02, 1.5, 1.8, 0.04, 1.2)
	for k = 0, 5 do
		rod(V(x0 - 0.9 + k * 0.36, 0.05, 0.9), V(x0 - 0.9 + k * 0.36, 0.05, 2.1), 0.02)
	end
	-- 옆 배관(벽을 타고 내려옴) + 플랜지
	cyl(V(2.4, 0.4, 0.35), V(2.4, H, 0.35), 0.25)
	cyl(V(2.4, 3.0, 0.35), V(2.4, 3.15, 0.35), 0.35)
	cyl(V(2.4, 0.4, 0.35), V(2.4, 0.4, 0.95), 0.25)
	-- EXIT 판은 사다리 옆 벽에(고리에 가리지 않게)
	local sc = cf * CFrame.new(-2.4, 0, 0)
	exitSign(m, sc, math.min(H - 1.6, 7.5))
	box(-2.4, 5.4, 0.05, 1.2, 1.6, 0.06) -- 벽 안내판
end

-- 4 폐병원: 회전문 — 원통 칸(세로 기둥 반원 둘), 위 지붕 원판과 아래 바닥 원판, 가운데 축과 날개 넷(밀대)
local function revolving(m: Model, cf: CFrame, H: number, wings: number, r: number, hDoor: number)
	local box, cyl, ring, _ball, _wedge, rod = mk(m, cf)
	local c = V(0, 0, r + 0.15)
	-- 위·아래 원판
	cyl(c + V(0, hDoor, 0), c + V(0, hDoor + 0.5, 0), r + 0.15)
	ring(c + V(0, hDoor + 0.52, 0), V(0, 1, 0), r + 0.15)
	cyl(c, c + V(0, 0.06, 0), r + 0.1)
	-- 원통 벽: 앞·뒤 입구를 남기고 옆쪽 호에 세로 기둥
	for _, a0 in { 30, 210 } do
		for k = 0, 4 do
			local a = math.rad(a0 + k * 30)
			local p = c + V(math.cos(a) * r, 0, math.sin(a) * r)
			rod(p, p + V(0, hDoor, 0), 0.05)
		end
	end
	-- 축 + 날개(밀대 달린 판)
	cyl(c, c + V(0, hDoor, 0), 0.12)
	for k = 0, wings - 1 do
		local a = math.rad(45 + k * 360 / wings)
		local dir = V(math.cos(a), 0, math.sin(a))
		local mid = c + dir * (r / 2)
		box(mid.X, hDoor / 2, mid.Z, r - 0.2, hDoor - 0.3, 0.06, nil, CFrame.Angles(0, -a, 0))
		local bar = c + dir * (r * 0.6)
		rod(bar + V(0, hDoor * 0.45, 0) - V(-dir.Z, 0, dir.X) * 0.12, bar + V(0, hDoor * 0.45, 0) - V(-dir.Z, 0, dir.X) * 0.12 + dir * 0.6, 0.04)
	end
	-- 벽 쪽 문틀(회전문 뒤 출구)
	box(0, hDoor / 2, 0.08, 2 * r, hDoor, 0.1)
	for _, s in { -1, 1 } do
		box(s * (r + 0.35), hDoor / 2 + 0.3, 0.3, 0.5, hDoor + 0.6, 0.6)
	end
	return c
end

EXT[4] = function(m, cf, H, _T)
	local box, _cyl, _ring, _ball, _wedge, rod = mk(m, cf)
	local hDoor = math.min(7.2, H - 2.6)
	revolving(m, cf, H, 4, 2.6, hDoor)
	-- 옆 소독제 받침 + 안내 표지(십자)
	box(3.4, 1.4, 0.4, 0.45, 2.8, 0.45)
	box(3.4, 3.0, 0.4, 0.55, 0.4, 0.55)
	box(-3.4, 5.0, 0.06, 0.9, 0.9, 0.06)
	rod(V(-3.4, 4.7, 0.11), V(-3.4, 5.3, 0.11), 0.05)
	rod(V(-3.7, 5.0, 0.11), V(-3.1, 5.0, 0.11), 0.05)
	exitSign(m, cf, math.min(H - 0.8, hDoor + 1.4))
end

-- 5 채석장: 수직갱 케이지 — 쇠 격자 상자(기둥·가로대·X 보강), 앞 접이 철문(세로 살), 위 케이블과 천장 도르래, 옆 신호 종
EXT[5] = function(m, cf, H, _T)
	local box, cyl, ring, ball, _wedge, rod = mk(m, cf)
	local w, d, h = 4.6, 3.4, math.min(7.0, H - 2.5)
	local z0 = 0.2
	local function P(x: number, y: number, z: number): Vector3
		return V(x, y, z0 + z)
	end
	for _, sx in { -1, 1 } do
		for _, sz in { 0, 1 } do
			cyl(P(sx * w / 2, 0, sz * d), P(sx * w / 2, h, sz * d), 0.1)
		end
	end
	for _, y in { 0.1, h / 2, h } do
		rod(P(-w / 2, y, 0), P(w / 2, y, 0), 0.06)
		rod(P(-w / 2, y, d), P(w / 2, y, d), 0.06)
		rod(P(-w / 2, y, 0), P(-w / 2, y, d), 0.06)
		rod(P(w / 2, y, 0), P(w / 2, y, d), 0.06)
	end
	-- 옆면 X 보강
	for _, sx in { -1, 1 } do
		rod(P(sx * w / 2, 0.1, 0), P(sx * w / 2, h / 2, d), 0.04)
		rod(P(sx * w / 2, h / 2, 0), P(sx * w / 2, 0.1, d), 0.04)
		rod(P(sx * w / 2, h / 2, 0), P(sx * w / 2, h, d), 0.04)
		rod(P(sx * w / 2, h, 0), P(sx * w / 2, h / 2, d), 0.04)
	end
	box(0, 0.08, z0 + d / 2, w, 0.16, d) -- 바닥판
	box(0, h + 0.06, z0 + d / 2, w + 0.2, 0.12, d + 0.2) -- 지붕판
	-- 앞 접이 철문(반쯤 열림: 세로 살이 한쪽으로 모임)
	for k = 0, 7 do
		local x = -w / 2 + 0.2 + k * 0.3
		rod(P(x, 0.2, d + 0.05), P(x, h - 0.3, d + 0.05), 0.03)
	end
	rod(P(-w / 2 + 0.2, h - 0.3, d + 0.05), P(-w / 2 + 2.3, h - 0.3, d + 0.05), 0.03)
	-- 케이블 셋(지붕 → 천장 도르래)
	for _, sx in { -0.5, 0, 0.5 } do
		rod(P(sx, h + 0.1, d / 2), P(sx * 0.3, H - 0.6, d / 2), 0.04)
	end
	ring(P(0, H - 0.7, d / 2), V(1, 0, 0), 0.7, 0.12)
	cyl(P(-0.25, H - 0.7, d / 2), P(0.25, H - 0.7, d / 2), 0.15)
	-- 신호 종(옆 벽)
	box(-w / 2 - 0.9, 4.2, 0.12, 0.5, 0.5, 0.2)
	ball(V(-w / 2 - 0.9, 3.75, 0.35), 0.3)
	cyl(V(-w / 2 - 0.9, 3.5, 0.35), V(-w / 2 - 0.9, 1.4, 0.35), 0.02)
	exitSign(m, cf, math.min(H - 0.8, h + 1.4))
end

-- 6 호텔: 로비 회전문(장식형) — 날개 셋, 위 왕관 몰딩, 양옆 공 장식 기둥, 바닥 카펫과 차단봉 줄
EXT[6] = function(m, cf, H, _T)
	local box, cyl, ring, _ball, _wedge, rod = mk(m, cf)
	local hDoor = math.min(7.0, H - 3.0)
	local c = revolving(m, cf, H, 3, 2.5, hDoor)
	-- 왕관 몰딩(지붕 위 두 겹 고리)
	ring(c + V(0, hDoor + 0.8, 0), V(0, 1, 0), 2.4, 0.1)
	cyl(c + V(0, hDoor + 0.5, 0), c + V(0, hDoor + 0.75, 0), 2.2)
	-- 양옆 기둥(밑동 + 기둥 + 공 장식)
	for _, s in { -1, 1 } do
		box(s * 3.5, 0.3, 0.6, 0.8, 0.6, 0.8)
		cyl(V(s * 3.5, 0.6, 0.6), V(s * 3.5, hDoor + 0.6, 0.6), 0.3)
		ring(V(s * 3.5, hDoor * 0.5, 0.6), V(0, 1, 0), 0.34)
		box(s * 3.5, hDoor + 0.75, 0.6, 0.8, 0.3, 0.8)
		box(s * 3.5, hDoor + 0.96, 0.6, 0.95, 0.12, 0.95) -- (평평한 머리판: 공 장식은 장난감처럼 보였다)
	end
	-- 카펫 + 차단봉(기둥 둘씩 + 줄 늘어짐)
	box(0, 0.02, c.Z + 3.4, 2.4, 0.04, 2.2)
	for _, s in { -1, 1 } do
		for _, zz in { c.Z + 2.6, c.Z + 4.2 } do
			cyl(V(s * 1.6, 0, zz), V(s * 1.6, 1.0, zz), 0.06)
			cyl(V(s * 1.6, 1.0, zz), V(s * 1.6, 1.06, zz), 0.13) -- 차단봉 기둥 머리(납작한 원판)
		end
		rod(V(s * 1.6, 0.95, c.Z + 2.6), V(s * 1.6, 0.7, c.Z + 3.4), 0.03)
		rod(V(s * 1.6, 0.7, c.Z + 3.4), V(s * 1.6, 0.95, c.Z + 4.2), 0.03)
	end
	exitSign(m, cf, math.min(H - 0.8, hDoor + 1.8))
end

-- 7 학교: 중앙 현관 — 유리 여닫이문 두 짝(창살·밀대), 위 채광창, 문 앞 발판, 옆 우산꽂이와 신발장 한 칸
EXT[7] = function(m, cf, H, _T)
	local box, cyl, _ring, _ball, _wedge, rod = mk(m, cf)
	local w, h = 5.4, 6.8
	for _, s in { -1, 1 } do
		box(s * (w / 2 + 0.2), (h + 1.6) / 2, 0.15, 0.4, h + 1.6, 0.3) -- 문설주(채광창까지)
		local cx = s * w / 4
		-- 문짝 테(네 변) + 유리 가운데 가로살
		box(cx, 0.15, 0.08, w / 2 - 0.1, 0.3, 0.1)
		box(cx, h - 0.1, 0.08, w / 2 - 0.1, 0.2, 0.1)
		box(s * 0.08, h / 2, 0.08, 0.16, h, 0.1)
		box(s * (w / 2 - 0.08), h / 2, 0.08, 0.16, h, 0.1)
		rod(V(s * 0.16, h * 0.55, 0.1), V(s * (w / 2 - 0.16), h * 0.55, 0.1), 0.03)
		-- 밀대
		rod(V(s * 0.4, h * 0.45, 0.3), V(s * (w / 2 - 0.4), h * 0.45, 0.3), 0.05)
	end
	box(0, h + 0.05, 0.12, w + 0.4, 0.2, 0.24) -- 문 위 가로대
	box(0, h + 0.8, 0.06, w, 1.3, 0.06) -- 채광창
	for k = 1, 3 do
		rod(V(-w / 2 + k * w / 4, h + 0.15, 0.1), V(-w / 2 + k * w / 4, h + 1.45, 0.1), 0.03)
	end
	box(0, h + 1.55, 0.15, w + 0.6, 0.2, 0.3)
	-- 발판(줄무늬)
	box(0, 0.03, 1.2, 3.4, 0.06, 1.5)
	for k = 0, 6 do
		rod(V(-1.6, 0.07, 0.55 + k * 0.22), V(1.6, 0.07, 0.55 + k * 0.22), 0.015)
	end
	-- 옆 우산꽂이 + 신발장 한 칸
	cyl(V(w / 2 + 1.0, 0, 0.6), V(w / 2 + 1.0, 1.4, 0.6), 0.35)
	rod(V(w / 2 + 1.05, 1.4, 0.55), V(w / 2 + 1.25, 2.6, 0.5), 0.03)
	box(-w / 2 - 1.1, 1.6, 0.45, 1.2, 3.2, 0.9)
	for k = 1, 4 do
		rod(V(-w / 2 - 1.7, k * 0.64, 0.0), V(-w / 2 - 0.5, k * 0.64, 0.0), 0.02)
	end
	exitSign(m, cf, math.min(H - 0.6, h + 2.3))
end

-- 8 폐유치원: 후문 — 철제 여닫이 교문(네모 기둥 + 평평한 머리판, 문짝 = 틀(세로틀·가로대 셋) + 고른 세로 살, 가운데 걸쇠·바닥 빗장),
--   기둥 사이 위 가로보와 명판, 옆 네모 우체통(기둥 위)
EXT[8] = function(m, cf, H, _T)
	local box, _cyl, _ring, _ball, _wedge, rod = mk(m, cf)
	local w, h = 5.0, 4.2
	local px = w / 2 + 0.3 -- 기둥 가운데
	local Z = 0.45 -- 문짝 면
	for _, s in { -1, 1 } do
		box(s * px, 3.1, 0.4, 0.5, 6.2, 0.5) -- 네모 철 기둥
		box(s * px, 6.24, 0.4, 0.62, 0.08, 0.62) -- 기둥 머리판(평평)
		-- 경첩 둘
		for _, y in { 0.9, h - 0.6 } do
			box(s * (w / 2 + 0.02), y, Z, 0.12, 0.3, 0.16)
		end
		-- 문짝 틀: 바깥 세로틀(경첩 쪽), 안쪽 세로틀(가운데), 가로대 셋
		local xo, xi = s * (w / 2 - 0.06), s * 0.08
		box(xo, h / 2 + 0.1, Z, 0.12, h - 0.2, 0.12)
		box(xi, h / 2 + 0.1, Z, 0.12, h - 0.2, 0.12)
		for _, y in { 0.3, h * 0.55, h } do
			box((xo + xi) / 2, y, Z, math.abs(xo - xi) + 0.12, 0.12, 0.12)
		end
		-- 세로 살(고른 간격, 끝은 가로대에 닿는다)
		local n = 7
		for k = 1, n do
			local x = xi + (xo - xi) * k / (n + 1)
			rod(V(x, 0.3, Z), V(x, h, Z), 0.03)
		end
		-- 바닥 빗장(문짝 안쪽 세로틀 옆, 바닥까지)
		rod(V(xi + s * 0.18, 0.05, Z + 0.1), V(xi + s * 0.18, 1.3, Z + 0.1), 0.03)
	end
	-- 걸쇠(가운데)
	box(0, h * 0.55 + 0.35, Z + 0.1, 0.5, 0.3, 0.1)
	-- 위 가로보 + 명판
	box(0, 5.9, 0.4, 2 * px + 0.5, 0.3, 0.3)
	box(0, 5.35, 0.52, 1.8, 0.55, 0.06)
	-- 옆 우체통(네모 기둥 위 네모 함, 앞 투입구)
	local mx = px + 1.4
	box(mx, 1.5, 0.9, 0.15, 3.0, 0.15)
	box(mx, 3.3, 0.9, 0.8, 0.6, 1.0)
	box(mx, 3.64, 0.9, 0.9, 0.08, 1.1)
	box(mx, 3.4, 1.41, 0.45, 0.06, 0.02)
	exitSign(m, cf, math.min(H - 0.6, 8.5))
end

-- 9 지하 주차장: 출차 게이트 — 벽의 출구 통로 틀, 앞 차단기 함과 줄무늬 차단봉, 정산기, 위 높이 제한봉, 바닥 화살표
EXT[9] = function(m, cf, H, _T)
	local box, cyl, _ring, _ball, _wedge, rod = mk(m, cf)
	local w, h = 6.4, math.min(7.0, H - 2.4)
	-- 통로 틀(두꺼운 콘크리트 테두리)
	for _, s in { -1, 1 } do
		box(s * (w / 2 + 0.35), h / 2, 0.3, 0.7, h, 0.6)
	end
	box(0, h + 0.35, 0.3, w + 1.4, 0.7, 0.6)
	box(0, h / 2, 0.03, w, h, 0.06) -- 안쪽 어두운 면
	-- 높이 제한봉(사슬 둘로 매단 가로봉, 줄무늬)
	local hy = h - 0.6
	for _, s in { -1, 1 } do
		rod(V(s * (w / 2 - 0.3), h, 1.6), V(s * (w / 2 - 0.3), hy, 1.6), 0.03)
	end
	cyl(V(-w / 2 + 0.1, hy, 1.6), V(w / 2 - 0.1, hy, 1.6), 0.12)
	for k = 0, 5 do
		local x = -w / 2 + 0.6 + k * (w - 1.2) / 5
		cyl(V(x - 0.15, hy, 1.6), V(x + 0.15, hy, 1.6), 0.14)
	end
	-- 차단기 함 + 차단봉(가로, 줄무늬 마디)
	box(w / 2 - 0.4, 0.6, 2.6, 0.7, 1.2, 0.7)
	box(w / 2 - 0.4, 1.3, 2.6, 0.5, 0.2, 0.5)
	cyl(V(w / 2 - 0.4, 1.1, 2.6), V(-w / 2 + 0.3, 1.1, 2.6), 0.09)
	for k = 0, 4 do
		local x = w / 2 - 1.0 - k * 1.1
		cyl(V(x, 1.1, 2.6), V(x - 0.4, 1.1, 2.6), 0.11)
	end
	-- 정산기(옆 기둥 상자 + 화면 + 투입구)
	box(-w / 2 - 1.1, 1.4, 1.6, 0.8, 2.8, 0.7)
	-- (화면·투입구는 방 쪽 앞면에: 예전 z 1.24 는 벽 쪽 뒷면이라 기계 몸에 가려 음파에 안 나왔다)
	box(-w / 2 - 1.1, 2.2, 1.96, 0.55, 0.4, 0.04)
	box(-w / 2 - 1.1, 1.6, 1.99, 0.45, 0.16, 0.1) -- 투입구 판(0.06 높이·0.03 돌출은 위아래 선이 0.12 안이라 겹선으로 합쳐져 선이 0이 됐다)
	-- 바닥 화살표(벽 쪽으로)
	rod(V(0, 0.04, 3.4), V(0, 0.04, 1.2), 0.06)
	rod(V(0, 0.04, 1.2), V(-0.5, 0.04, 1.8), 0.06)
	rod(V(0, 0.04, 1.2), V(0.5, 0.04, 1.8), 0.06)
	exitSign(m, cf, math.min(H - 0.6, h + 1.4), 0.3)
end

-- 10 폐영화관: 하역장 셔터 — 넓은 셔터(슬랫 + 세로 보강), 양옆 고무 범퍼, 바닥 도크 판(경첩 줄), 노란 볼라드, 도크 조명 팔
EXT[10] = function(m, cf, H, _T)
	local box, cyl, ring, _ball, _wedge, rod = mk(m, cf)
	local w, h = 6.8, math.min(7.2, H - 2.4)
	box(0, h / 2, 0.05, w, h, 0.08)
	for y = 0.5, h - 0.2, 0.5 do
		rod(V(-w / 2 + 0.05, y, 0.11), V(w / 2 - 0.05, y, 0.11), 0.025)
	end
	for _, x in { -w / 4, w / 4 } do
		rod(V(x, 0.2, 0.12), V(x, h - 0.2, 0.12), 0.03)
	end
	box(0, h + 0.7, 0.45, w + 0.9, 1.1, 0.9) -- 감김 상자
	for _, s in { -1, 1 } do
		box(s * (w / 2 + 0.2), h / 2 + 0.3, 0.2, 0.4, h + 0.6, 0.4) -- 레일
		box(s * (w / 2 - 0.6), 1.0, 0.3, 0.7, 1.0, 0.5) -- 범퍼
		rod(V(s * (w / 2 - 0.95), 1.0, 0.56), V(s * (w / 2 - 0.25), 1.0, 0.56), 0.02)
		-- 볼라드(노란 기둥 = 원통 + 띠)
		cyl(V(s * (w / 2 + 0.9), 0, 1.6), V(s * (w / 2 + 0.9), 1.6, 1.6), 0.25)
		ring(V(s * (w / 2 + 0.9), 1.2, 1.6), V(0, 1, 0), 0.27)
		ring(V(s * (w / 2 + 0.9), 0.8, 1.6), V(0, 1, 0), 0.27)
	end
	-- 도크 판(바닥 철판 + 경첩 줄 + 미끄럼 방지 마름모 줄)
	box(0, 0.04, 1.4, w - 0.8, 0.08, 2.4)
	cyl(V(-w / 2 + 0.5, 0.1, 0.25), V(w / 2 - 0.5, 0.1, 0.25), 0.06)
	for k = 0, 7 do
		rod(V(-w / 2 + 0.6 + k * 0.8, 0.1, 0.5), V(-w / 2 + 1.0 + k * 0.8, 0.1, 2.5), 0.015)
	end
	-- 도크 조명 팔(벽에서 뻗은 관절 팔 + 등)
	box(w / 2 + 0.6, 4.6, 0.1, 0.4, 0.6, 0.2)
	cyl(V(w / 2 + 0.6, 4.6, 0.2), V(w / 2 + 0.3, 4.9, 1.6), 0.06)
	cyl(V(w / 2 + 0.3, 4.9, 1.6), V(w / 2 - 0.3, 4.5, 2.2), 0.06)
	cyl(V(w / 2 - 0.3, 4.5, 2.2), V(w / 2 - 0.5, 4.2, 2.5), 0.3)
	exitSign(m, cf, math.min(H - 0.6, h + 1.9), 0.0)
end

function Landmarks.exit(id: number?, ctx: ExitCtx): boolean
	local fn = id and EXT[id]
	if not fn then
		return false
	end
	local back = ctx.back.Unit
	local up = Vector3.yAxis
	local into = -back
	local right = up:Cross(into).Unit
	local cf = CFrame.fromMatrix(ctx.origin, right, up, into)
	local m = Instance.new("Model")
	m.Name = "Exit"
	m.Parent = ctx.props
	fn(m, cf, ctx.H, ctx.T)
	return true
end

return Landmarks
