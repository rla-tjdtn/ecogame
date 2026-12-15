--!strict
-- 건축 디테일 선(걸레받이·벽 띠·패널 이음·바닥 줄눈·천장 격자·기둥 받침·문짝 판): 크기가 제각각인 기본 도형(벽 덩어리·바닥 판·
-- 문설주 …)에 메시를 입히는 대신, 파트 속성 SonarTrim 으로 장소에 맞는 선을 크기에 맞춰 계산해 더한다(업로드 없음, 파트 수 그대로).
--   SonarTrim = "<종류>:<장 번호>[:<값>]"  (StageBuilder·MapKit·Doors 가 붙인다)
--     run:<장>:<바닥 y>   천장 모서리 쐐기(Haunch) — 그 쐐기가 붙은 벽면 한 줄에 걸레받이·벽 띠·세로 패널 이음
--     floor:<장>          판 윗면 바닥 줄눈(월드 격자에 맞춤)
--     ceil:<장>           판 아랫면 천장 격자
--     slab:<장>           겹쳐 쌓은 층 사이 판: 윗면 바닥 + 아랫면 천장
--     pilaster:<장>       벽기둥 받침·머리 띠(네 면을 도는 고리, 벽 속 면은 묻혀서 지워진다)
--     column:<장>         독립 기둥(주차장 등): 받침 선 + 아래 도장 띠와 사선 줄무늬(주차장)
--     jamb:<장>           문설주 아래 받침 띠
--     doorwall:<장>       문 옆 벽 조각: 복도 쪽 두 면 걸레받이·벽 띠
--     door:<장>           문짝(움직이는 파트): 장마다 다른 판 무늬·발판
--     panel:              판재(사물함 옆판·서랍장 판·문 위 벽·문틀 머리): 넓은 면마다 안쪽 테두리 한 바퀴(눌러 찍은 철판·몰딩 판)
-- 선은 면에서 0.03 바깥에 두고 두 법선을 모두 그 면 법선으로 준다 → SonarWorld 의 묻힌 선 판정이 그대로 통한다
-- (다른 벽·바닥 속에 들어간 부분, 소품 아래 바닥 줄눈은 지워지고 보이는 면 위 선만 남는다).

local Trim = {}

type Push = (a: Vector3, b: Vector3, n1: Vector3?, n2: Vector3?) -> ()

type Theme = {
	base: number?, -- 걸레받이 윗선 높이(바닥에서)
	rails: { number }, -- 벽 띠(바닥에서 높이)
	seam: number?, -- 세로 패널 이음 간격(월드 격자, 스터드)
	floor: number?, -- 바닥 줄눈 간격
	ceil: number?, -- 천장 격자 간격
	plinth: number, -- 기둥 받침 띠 높이
	door: string, -- 문짝 무늬
}

-- 장 번호(Round 의 ExitStyle = 챕터 번호)별 장소 마감
-- (바닥·천장 격자 줄눈과 벽 패널 이음은 끈다: 사용자 요청 "바닥에 이건 없애 줘. 너무 머리 아프다." — 같은 평면 위 이음선은 그리지 않는다)
local THEMES: { [number]: Theme } = {
	-- 1 지하 시설: 콘크리트 벽 걸레받이 + 허리 높이 도장 띠, 바닥 슬래브 줄눈, 철문(관찰창·발판)
	[1] = { base = 0.5, rails = { 4.2 }, seam = nil, floor = nil, ceil = nil, plinth = 0.8, door = "steel" },
	-- 2 물류 창고: 아래 콘크리트 턱 + 샌드위치 패널 세로 이음, 바닥 줄눈
	[2] = { base = 1.2, rails = {}, seam = nil, floor = nil, ceil = nil, plinth = 1.2, door = "steel" },
	-- 3 하수도: 바닥 턱 + 물때 선
	[3] = { base = 0.6, rails = { 1.7 }, seam = nil, floor = nil, ceil = nil, plinth = 0.6, door = "steel" },
	-- 4 병원: 걸레받이 + 벽 보호대(위·아래), 비닐 타일 바닥, 텍스 천장
	[4] = { base = 0.4, rails = { 2.8, 3.3 }, seam = nil, floor = nil, ceil = nil, plinth = 0.5, door = "slot" },
	-- 5 심층 미로(갱도): 굴착 단 선 둘
	[5] = { base = nil, rails = { 3.4, 8.2 }, seam = nil, floor = nil, ceil = nil, plinth = 0.9, door = "plank" },
	-- 6 호텔: 걸레받이 + 의자 높이 몰딩
	[6] = { base = 0.55, rails = { 3.2 }, seam = nil, floor = nil, ceil = nil, plinth = 0.7, door = "panel" },
	-- 7 학교: 걸레받이 + 아래 벽 도장 경계, 바닥 타일, 텍스 천장
	[7] = { base = 0.4, rails = { 3.6 }, seam = nil, floor = nil, ceil = nil, plinth = 0.5, door = "slot" },
	-- 8 유치원: 걸레받이 + 낮은 벽 띠, 매트 바닥, 텍스 천장
	[8] = { base = 0.4, rails = { 2.6 }, seam = nil, floor = nil, ceil = nil, plinth = 0.5, door = "slot" },
	-- 9 지하 주차장: 바퀴 턱 + 도장 띠, 슬래브 줄눈, 천장 슬래브 줄눈
	[9] = { base = 0.9, rails = { 3.2 }, seam = nil, floor = nil, ceil = nil, plinth = 1.0, door = "steel" },
	-- 10 영화관: 걸레받이 + 흡음 패널 이음
	[10] = { base = 0.5, rails = { 3.4 }, seam = nil, floor = nil, ceil = nil, plinth = 0.6, door = "panel" },
}
local DEFAULT: Theme = { base = 0.5, rails = {}, seam = nil, floor = nil, ceil = nil, plinth = 0.6, door = "steel" }
Trim.Themes = THEMES

local OFF = 0.03 -- 면에서 띄우는 거리
local EDGE = 0.2 -- 면 가장자리 모서리와 이 거리 안이면 긋지 않는다(겹선 방지)

local function theme(id: number?): Theme
	return (id and THEMES[id]) or DEFAULT
end

-- 축 정렬된 면 위에 격자 줄눈: 면 가운데 c, 두 축 u·v(단위), 반폭 hu·hv, 간격 step(월드 좌표 배수), 법선 n
local function grid(push: Push, c: Vector3, u: Vector3, v: Vector3, hu: number, hv: number, step: number, n: Vector3, noN: boolean)
	local o = c + n * OFF
	for _, ax in { { u, hu, v, hv }, { v, hv, u, hu } } do
		local a: Vector3, ha: number, b: Vector3, hb: number = ax[1], ax[2], ax[3], ax[4]
		-- a 방향 좌표가 step 배수인 곳마다 b 방향 선
		local c0 = c:Dot(a)
		local k0 = math.ceil((c0 - ha + EDGE) / step)
		local k1 = math.floor((c0 + ha - EDGE) / step)
		if k1 - k0 > 200 then
			continue
		end
		for k = k0, k1 do
			local p = o + a * (k * step - c0)
			if noN then
				push(p - b * hb, p + b * hb)
			else
				push(p - b * hb, p + b * hb, n, n)
			end
		end
	end
end

-- 상자 둘레 고리(수평, 높이 y = 로컬): 네 면 각각 한 줄
local function ring(push: Push, cf: CFrame, size: Vector3, y: number, noN: boolean)
	local hx, hz = size.X / 2, size.Z / 2
	local X, Z = cf.XVector, cf.ZVector
	local c = cf * Vector3.new(0, y, 0)
	for _, s in { -1, 1 } do
		local nz = Z * s
		local pz = c + nz * (hz + OFF)
		if noN then
			push(pz - X * hx, pz + X * hx)
		else
			push(pz - X * hx, pz + X * hx, nz, nz)
		end
		local nx = X * s
		local px = c + nx * (hx + OFF)
		if noN then
			push(px - Z * hz, px + Z * hz)
		else
			push(px - Z * hz, px + Z * hz, nx, nx)
		end
	end
end

-- 사각 윤곽(문짝 판 무늬): 면 위 로컬 (x0,y0)-(x1,y1), 면 법선 = ±Z
local function rect(push: Push, cf: CFrame, z: number, x0: number, y0: number, x1: number, y1: number, n: Vector3, noN: boolean)
	local p = {
		cf * Vector3.new(x0, y0, z),
		cf * Vector3.new(x1, y0, z),
		cf * Vector3.new(x1, y1, z),
		cf * Vector3.new(x0, y1, z),
	}
	for i = 1, 4 do
		local a, b = p[i], p[i % 4 + 1]
		if noN then
			push(a, b)
		else
			push(a, b, n, n)
		end
	end
end

-- 벽면 한 줄(천장 모서리 쐐기 기준): 걸레받이·벽 띠·세로 이음
local function wallRun(push: Push, cf: CFrame, size: Vector3, th: Theme, floorY: number, noN: boolean)
	local X = cf.XVector
	local n = -cf.ZVector -- 방 쪽
	local hx = size.X / 2
	local p0 = cf.Position + cf.ZVector * (size.Z / 2) + n * OFF -- 벽면(쐐기 뒷면) 가운데 + 띄움
	local ceilY = cf.Position.Y + size.Y / 2
	local top = ceilY - size.Y -- 쐐기 아래 끝(벽 띠·이음은 여기까지)
	local function hline(y: number)
		if y > floorY + 0.1 and y < top - 0.3 then
			local p = p0 + Vector3.new(0, y - p0.Y, 0)
			if noN then
				push(p - X * hx, p + X * hx)
			else
				push(p - X * hx, p + X * hx, n, n)
			end
		end
	end
	if th.base then
		hline(floorY + th.base)
	end
	for _, r in th.rails do
		hline(floorY + r)
	end
	local seam = th.seam
	if seam then
		local y0 = floorY + (th.base or 0)
		local c0 = p0:Dot(X)
		local k0 = math.ceil((c0 - hx + 0.4) / seam)
		local k1 = math.floor((c0 + hx - 0.4) / seam)
		for k = k0, k1 do
			local p = p0 + X * (k * seam - c0)
			local a = Vector3.new(p.X, y0, p.Z)
			local b = Vector3.new(p.X, top, p.Z)
			if noN then
				push(a, b)
			else
				push(a, b, n, n)
			end
		end
	end
end

local function door(push: Push, cf: CFrame, size: Vector3, th: Theme, noN: boolean)
	local hx, hy, hz = size.X / 2, size.Y / 2, size.Z / 2
	local st = th.door
	for _, s in { -1, 1 } do
		local z = s * (hz + OFF)
		local n = cf.ZVector * s
		-- 발판(아래 금속판 윗선)
		if st == "steel" or st == "slot" then
			local y = -hy + 1.0
			local a, b = cf * Vector3.new(-hx + 0.25, y, z), cf * Vector3.new(hx - 0.25, y, z)
			if noN then
				push(a, b)
			else
				push(a, b, n, n)
			end
		end
		if st == "slot" then
			-- 세로 좁은 관찰창(손잡이 반대쪽 위)
			rect(push, cf, z, hx * 0.15, hy * 0.05, hx * 0.55, hy * 0.62, n, noN)
		elseif st == "steel" then
			-- 아래쪽 보강 판(사각) — 위쪽은 기존 판 무늬(inset)
			rect(push, cf, z, -hx + 0.55, -hy + 1.5, hx - 0.55, -hy * 0.25, n, noN)
		elseif st == "panel" then
			-- 나무문 아래 판 둘(위는 기존 판 무늬)
			rect(push, cf, z, -hx + 0.5, -hy + 0.7, -0.25, -hy * 0.18, n, noN)
			rect(push, cf, z, 0.25, -hy + 0.7, hx - 0.5, -hy * 0.18, n, noN)
		elseif st == "plank" then
			-- 판자문: 세로 판자 이음 + 가로 띠
			for _, x in { -hx / 2, 0, hx / 2 } do
				local a, b = cf * Vector3.new(x, -hy + 0.2, z), cf * Vector3.new(x, hy - 0.2, z)
				if noN then
					push(a, b)
				else
					push(a, b, n, n)
				end
			end
			for _, y in { -hy * 0.6 } do
				local a, b = cf * Vector3.new(-hx + 0.2, y, z), cf * Vector3.new(hx - 0.2, y, z)
				if noN then
					push(a, b)
				else
					push(a, b, n, n)
				end
			end
		end
	end
end

-- 파트 하나의 디테일 선을 push 로 내보낸다(spec = SonarTrim 속성 값)
function Trim.edges(cf: CFrame, size: Vector3, spec: string, push: Push, noNormals: boolean?)
	local kind, idS, val = spec:match("^(%w+):(%d*):?(.*)$")
	if not kind then
		return
	end
	local th = theme(tonumber(idS))
	local noN = noNormals == true
	local X, Y, Z = cf.XVector, cf.YVector, cf.ZVector
	if kind == "rail" then
		-- 난간 한 줄: 이 파트(선 파트, 긴 축 Z)가 손잡이. 값 "높이/칸 수" — 기둥(세로) n+1개, 중간대(높이 절반), 발판 윗선(바닥 위 0.35)을
		-- 이 파트 하나에서 낸다(기둥·대를 따로 파트로 만들지 않아 파트 수가 줄어든다). 법선 없음: 묻힘 판정 없이 늘 긋는다
		local hS, nS = val:match("^([%d%.]+)/(%d+)$")
		local h, n = tonumber(hS) or 3.3, math.max(1, tonumber(nS) or 1)
		local A, B = cf.Position + Z * (size.Z / 2), cf.Position - Z * (size.Z / 2)
		local W = Vector3.yAxis
		for i = 0, n do
			local p = A + (B - A) * (i / n)
			push(p, p - W * h)
		end
		push(A - W * (h / 2), B - W * (h / 2))
		push(A - W * (h - 0.35), B - W * (h - 0.35))
		return
	end
	if kind == "run" then
		wallRun(push, cf, size, th, tonumber(val) or 0, noN)
	elseif kind == "floor" or kind == "ceil" or kind == "slab" then
		-- (판은 축 정렬 상자: Y 가 위)
		local hx, hy, hz = size.X / 2, size.Y / 2, size.Z / 2
		if (kind == "floor" or kind == "slab") and th.floor then
			grid(push, cf.Position + Y * hy, X, Z, hx, hz, th.floor, Y, noN)
		end
		if (kind == "ceil" or kind == "slab") and th.ceil then
			grid(push, cf.Position - Y * hy, X, Z, hx, hz, th.ceil, -Y, noN)
		end
		if kind == "slab" and size.Y > 0.8 then
			-- 층 사이 판 가장자리(계단 구멍·두 층 높이 공간 둘레): 철골 테두리 보(채널) 아래 끝 선. 벽·다른 판에 붙은 변은 묻혀서 지워진다
			ring(push, cf, size, -hy + 0.35, noN)
		end
	elseif kind == "pilaster" then
		local hy = size.Y / 2
		ring(push, cf, size, -hy + th.plinth, noN)
		ring(push, cf, size, hy - 1.6, noN)
	elseif kind == "column" then
		local hx, hy, hz = size.X / 2, size.Y / 2, size.Z / 2
		ring(push, cf, size, -hy + th.plinth, noN)
		if idS == "9" then
			-- 주차장 기둥 아래 모서리 보호 도장: 띠 윗선 1.6 + 면마다 사선 줄무늬 4개(45도)
			local band = 1.6
			ring(push, cf, size, -hy + band, noN)
			for _, f in { { X, hx, Z, hz }, { -X, hx, -Z, hz }, { Z, hz, -X, hx }, { -Z, hz, X, hx } } do
				local n: Vector3, d: number, u: Vector3, hw: number = f[1], f[2], f[3], f[4]
				local o = cf.Position + n * (d + OFF) - Y * hy
				local k = 0
				local step = 0.9
				local x = -hw + 0.3
				while x < hw - 0.2 and k < 8 do
					-- 사선: (x, plinth) → (x + rise, band) 를 면 안으로 자른다
					local x0, y0 = x, th.plinth
					local x1, y1 = x + (band - th.plinth), band
					if x1 > hw then
						y1 = y0 + (hw - x0)
						x1 = hw
					end
					local a, b = o + u * x0 + Y * y0, o + u * x1 + Y * y1
					if noN then
						push(a, b)
					else
						push(a, b, n, n)
					end
					x += step
					k += 1
				end
			end
		end
	elseif kind == "jamb" then
		ring(push, cf, size, -size.Y / 2 + 0.6, noN)
	elseif kind == "doorwall" then
		local hx, hy, hz = size.X / 2, size.Y / 2, size.Z / 2
		local hs = {}
		if th.base then
			table.insert(hs, th.base)
		end
		for _, r in th.rails do
			table.insert(hs, r)
		end
		for _, h in hs do
			if h < size.Y - 0.3 then
				for _, s in { -1, 1 } do
					local n = Z * s
					local a = cf * Vector3.new(-hx, -hy + h, s * (hz + OFF))
					local b = cf * Vector3.new(hx, -hy + h, s * (hz + OFF))
					if noN then
						push(a, b)
					else
						push(a, b, n, n)
					end
				end
			end
		end
	elseif kind == "door" then
		door(push, cf, size, th, noN)
	elseif kind == "slats" then
		-- 나무 팔레트 윗판: 긴 축(Z)을 따라 판자 이음(0.6 간격)
		local hx, hy, hz = size.X / 2, size.Y / 2, size.Z / 2
		local o = cf.Position + Y * (hy + OFF)
		local x = -hx + 0.6
		while x < hx - 0.3 do
			local a, b = o + X * x - Z * hz, o + X * x + Z * hz
			if noN then
				push(a, b)
			else
				push(a, b, Y, Y)
			end
			x += 0.6
		end
	elseif kind == "panel" then
		local h = { size.X / 2, size.Y / 2, size.Z / 2 }
		local ax = { X, Y, Z }
		for k = 1, 3 do
			-- 면 법선 = 축 k, 면의 두 축 = u, v
			local u = if k == 1 then 2 else 1
			local v = if k == 3 then 2 else 3
			local wu, wv = h[u] * 2, h[v] * 2
			if wu >= 1.5 and wv >= 1.5 then
				local inset = tonumber(val) or math.clamp(math.min(wu, wv) * 0.1, 0.2, 0.4) -- (값을 주면 그만큼 안쪽: 옆 부품 모서리와 겹치지 않게)
				if wu >= inset * 2 + 0.6 and wv >= inset * 2 + 0.6 then
					local a, b = h[u] - inset, h[v] - inset
					for _, sgn in { -1, 1 } do
						local n = ax[k] * sgn
						local c = cf.Position + n * (h[k] + OFF)
						local U, V = ax[u], ax[v]
						local p = { c + U * -a + V * -b, c + U * a + V * -b, c + U * a + V * b, c + U * -a + V * b }
						for q = 1, 4 do
							if noN then
								push(p[q], p[q % 4 + 1])
							else
								push(p[q], p[q % 4 + 1], n, n)
							end
						end
					end
				end
			end
		end
	end
end

return Trim
