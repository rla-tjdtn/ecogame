--!strict
-- 출구 자리를 판마다 무작위로: 맵에 그려 둔 출구(E) 칸을 지우고, 같은 층에서 새 자리를 골라 E 를 놓은 레이아웃 사본을 돌려준다.
--   · 후보: 바닥(.) 칸 중 한쪽이 벽(#)이고 그 맞은편이 바닥(.)인 칸(벽에 붙은 칸: 사다리·EXIT 글자를 그 벽에 단다)
--   · 둘레 8칸에 문(D·A)·시작(S)·계단(1·2)·숨는 곳(L)·뒤지는 곳(Z)이 없는 칸(출구가 다른 장치와 겹치지 않게)
--   · 원래 출구와 같은 층, 원래 출구에서 걸어서 닿는 칸(같은 이어진 구역)
--   · 시작점에서 먼 쪽(걸음 거리 상위 FarFraction 안)에서 무작위
-- 맵 파일(Stages/*.luau)은 그대로 두고, 판마다 사본만 바꾼다.
local ExitPick = {}

ExitPick.FarFraction = 0.6 -- 시작점에서 가장 먼 후보 거리의 이 비율 이상인 후보 중에서 고른다

local PASS: { [string]: boolean } = { ["."] = true, S = true, E = true, D = true, A = true, f = true, s = true, ["1"] = true, ["2"] = true, c = true, v = true }
local AVOID: { [string]: boolean } = { D = true, A = true, S = true, ["1"] = true, ["2"] = true, L = true, Z = true }
local DIRS = { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }

local function find(rows: { string }, ch: string): (number?, number?)
	for j, r in rows do
		local i = string.find(r, ch, 1, true)
		if i then
			return i, j
		end
	end
	return nil, nil
end

local function setChar(rows: { string }, i: number, j: number, ch: string)
	local r = rows[j]
	rows[j] = string.sub(r, 1, i - 1) .. ch .. string.sub(r, i + 1)
end

-- 걸음 거리(칸): from 에서 지나갈 수 있는 칸으로 퍼진 거리표 [j][i]
local function bfs(rows: { string }, pass: { [string]: boolean }, fi: number, fj: number): { [number]: { [number]: number } }
	local H, W = #rows, #rows[1]
	local dist: { [number]: { [number]: number } } = {}
	local q = { { fi, fj } }
	dist[fj] = { [fi] = 0 }
	local head = 1
	while head <= #q do
		local c = q[head]
		head += 1
		local d = dist[c[2]][c[1]]
		for _, dv in DIRS do
			local i, j = c[1] + dv[1], c[2] + dv[2]
			if i >= 1 and i <= W and j >= 1 and j <= H then
				local ch = string.sub(rows[j], i, i)
				if pass[ch] and not (dist[j] and dist[j][i]) then
					dist[j] = dist[j] or {}
					dist[j][i] = d + 1
					table.insert(q, { i, j })
				end
			end
		end
	end
	return dist
end

-- 레이아웃 사본(출구만 옮김)과 고른 칸(1부터 열, 행, 층)을 돌려준다. 고를 곳이 없으면 원래 레이아웃 그대로
function ExitPick.pick(layout: any, rng: Random?): (any, { number }?)
	local rnd = rng or Random.new()
	local floors = { layout.Rows :: { string } }
	if layout.Rows2 then
		table.insert(floors, layout.Rows2 :: { string })
	end
	local fl, ei, ej = nil, nil, nil
	for f, rows in floors do
		local i, j = find(rows, "E")
		if i and j then
			fl, ei, ej = f, i, j
			break
		end
	end
	if not (fl and ei and ej) then
		return layout, nil
	end
	local rows = floors[fl]
	local H, W = #rows, #rows[1]
	local pass = table.clone(PASS)
	for k, v in layout.Walkable or {} do
		pass[k] = v
	end
	local function at(i: number, j: number): string
		if i < 1 or i > W or j < 1 or j > H then
			return "#"
		end
		return string.sub(rows[j], i, i)
	end
	-- 이어진 구역: 원래 출구에서 닿는 칸만
	local reach = bfs(rows, pass, ei, ej)
	-- 시작점 거리: 시작(S)이 같은 층에 있으면 걸음 거리, 아니면 1층 시작에서의 직선 거리
	local si, sj = find(rows, "S")
	local fromS = if si and sj then bfs(rows, pass, si, sj) else nil
	local s1i, s1j = find(floors[1], "S")
	local function score(i: number, j: number): number
		if fromS then
			return (fromS[j] and fromS[j][i]) or -1
		elseif s1i and s1j then
			return math.sqrt((i - s1i) ^ 2 + (j - s1j) ^ 2)
		end
		return 0
	end
	local cands: { { i: number, j: number, d: number } } = {}
	for j = 1, H do
		for i = 1, W do
			local ch = at(i, j)
			if (ch == "." or ch == "E") and reach[j] and reach[j][i] then
				local wallBack = false
				for _, dv in DIRS do
					if at(i - dv[1], j - dv[2]) == "#" and at(i + dv[1], j + dv[2]) == "." then
						wallBack = true
						break
					end
				end
				local clear = true
				for dj = -1, 1 do
					for di = -1, 1 do
						if (di ~= 0 or dj ~= 0) and AVOID[at(i + di, j + dj)] then
							clear = false
						end
					end
				end
				local d = score(i, j)
				if wallBack and clear and d >= 0 then
					table.insert(cands, { i = i, j = j, d = d })
				end
			end
		end
	end
	if #cands == 0 then
		return layout, nil
	end
	local maxD = 0
	for _, c in cands do
		maxD = math.max(maxD, c.d)
	end
	local far = {}
	for _, c in cands do
		if c.d >= maxD * ExitPick.FarFraction then
			table.insert(far, c)
		end
	end
	local c = far[rnd:NextInteger(1, #far)]
	-- 사본: 원래 E 는 바닥(.)으로, 고른 칸에 E
	local copy = table.clone(layout)
	local newRows = table.clone(rows)
	setChar(newRows, ei, ej, ".")
	setChar(newRows, c.i, c.j, "E")
	if fl == 1 then
		copy.Rows = newRows
	else
		copy.Rows2 = newRows
	end
	return copy, { c.i, c.j, fl }
end

return ExitPick
