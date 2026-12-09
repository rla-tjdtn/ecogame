--!nonstrict
-- (자동 테스트 전용) stuckqa: 모든 장(env STAGE=n 이면 그 장만)의 모든 괴물(챕터 메인·서브, 도플갱어, 꽃괴물)을 실제로 움직이며
-- 위치를 기록해 다음을 잡는다.
--   still   : 움직이려는 상태(배회·조사·수색·추격·복귀, 걸음 속도 > 0)인데 STILL 초 동안 2 스터드도 못 움직였다
--   circle  : CIRCLE 초 동안 25 스터드 넘게 걸었는데 반경 4 스터드 안을 맴돌았다
--   ground  : 루트 높이(바닥 위 HipHeight + 루트 반높이)가 1초 넘게 어긋났다 — 박힘: 바닥에 섰는데 0.75 넘게 낮다, 뜸: 공중(밟은 것 없음)인데 떨어지지도 않고 0.75 넘게 높다
--   mesh    : 서 있는 모습(쉬는 자세)의 메시 밑바닥이 바닥보다 0.45 넘게 아래(박힘)거나, 떠다니는 디자인이 아닌데 0.6 넘게 위(뜸)
--   fell    : 바닥 아래로 떨어졌다(바닥을 못 찾거나 맵 아래)
--   owner   : 네트워크 소유권이 서버가 아니다(플레이어 쪽으로 넘어감: 물리가 그쪽에서 돌아 주저앉거나 멈춘다)
--   teleport: 막힘 복구가 괴물을 옮겼다(보이지 않을 때만 허용: 기록만, 많으면 실패)
--   door    : 문 앞 6 스터드 → 문 건너 6 스터드를 길찾기로 걸어 12초 안에 못 건넜다(양쪽 방향, 모든 문 — QUICK 이면 괴물마다 2개)
-- 단계: wander(플레이어는 시작 자리) → chase(봇 플레이어를 4초마다 괴물 앞 10~18 스터드로 옮김) → doors.
-- 잡혀도 아무 일 없게 onCatch 를 바꾼다(플레이어는 계속 살아 있고, 괴물은 붙어 있으면 '멈춤'으로 치지 않는다).
-- TestHarness 가 ctx(ask·check·log·place·readyPlayers·R·args)를 넘겨 부른다. 게임 중에는 아무도 부르지 않는다.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local Config = require(ReplicatedStorage.Shared.Config)
local Round = require(script.Parent.Round)
local Monster = require(script.Parent.Monster)
local Doors = require(script.Parent.Doors)

local STILL = 4
local CIRCLE = 10
local MOVE_STATES = { Wander = true, Investigate = true, Search = true, Chase = true, Return = true, Disguise = true }

local function cell(p: Vector3): string
	return string.format("c%d,r%d,y%.0f", p.X // 8, p.Z // 8, p.Y)
end

local function nameOf(m): string
	local id = m.model:GetAttribute("CreatureId") or m.model:GetAttribute("Creature")
	if typeof(id) == "string" then
		return id
	end
	return m.kind
end

-- 루트 아래 바닥(맵 부품만). 없으면 nil
-- (맵 부품만이 아니라 괴물이 밟을 수 있는 모든 단단한 부품: 소품 위에 올라선 것은 박힘·뜸이 아니다. 괴물·플레이어는 뺀다)
local floorParams = RaycastParams.new()
floorParams.FilterType = Enum.RaycastFilterType.Exclude
floorParams.RespectCanCollide = true
local function floorBelow(m, from: Vector3?): RaycastResult?
	local o = from or m.root.Position
	local ex = {}
	for _, list in { Round.monsters, Round.doppels, Round.flowers } do
		for _, mm in list do
			table.insert(ex, mm.model)
		end
	end
	for _, pl in Players:GetPlayers() do
		if pl.Character then
			table.insert(ex, pl.Character)
		end
	end
	floorParams.FilterDescendantsInstances = ex
	return workspace:Raycast(o, Vector3.new(0, -40, 0), floorParams)
end

-- 메시 쉬는 자세 밑바닥(월드 y). 메시가 없으면 nil
local function meshBottom(m): number?
	local holder = m.model:FindFirstChild("Mesh")
	if not holder then
		return nil
	end
	local low = math.huge
	for _, d in holder:GetChildren() do
		if d:IsA("MeshPart") then
			local cf, s = d.CFrame, d.Size / 2
			for _, sx in { -1, 1 } do
				for _, sy in { -1, 1 } do
					for _, sz in { -1, 1 } do
						low = math.min(low, (cf * Vector3.new(sx * s.X, sy * s.Y, sz * s.Z)).Y)
					end
				end
			end
		end
	end
	return if low < math.huge then low else nil
end

local function designLift(m): number
	-- 디자인 경계 밑(bounds[2]): 0.5 넘으면 떠 있는 디자인(복도 끝 그 애·끼인 것·모빌·덮개)
	local sid = m.model:GetAttribute("Creature")
	local folder = ReplicatedStorage.Shared:FindFirstChild("CreatureRigs")
	local ms = folder and typeof(sid) == "string" and folder:FindFirstChild(sid)
	if ms then
		local ok, R = pcall(require, ms)
		if ok and R and R.bounds then
			return R.bounds[2]
		end
	end
	return 0
end

return function(ctx)
	local ask, check, log, place, R, args = ctx.ask, ctx.check, ctx.log, ctx.place, ctx.R, ctx.args
	local ps = ctx.readyPlayers(1)
	check("player ready", ps ~= nil)
	if not ps then
		return
	end
	local p = ps[1]
	local only = tonumber(args.Stage) or 0
	local quick = args.Quick
	local secsWander = if quick then 25 else 45
	local secsChase = if quick then 35 else 70
	local doorsPer = if quick then 2 else 3
	local rows = {}
	local summary = {}
	for si = 1, #Config.Stages do
		if only > 0 and si ~= only then
			continue
		end
		-- env PICK=a-b: 그 장들만(여러 창에 나눠 돌릴 때)
		local pa, pb = tostring(args.Pick or ""):match("^(%d+)%-(%d+)$")
		if pa and (si < tonumber(pa) or si > tonumber(pb)) then
			continue
		end
		Round.startStage(si)
		task.wait(1)
		ps = ctx.readyPlayers(1)
		if not ps then
			check("stage " .. si .. " ready", false)
			continue
		end
		p = ps[1]
		task.wait(2)
		local all = {}
		for _, list in { Round.monsters, Round.doppels, Round.flowers } do
			for _, m in list do
				if m.alive then
					table.insert(all, m)
				end
			end
		end
		local issues = {}
		local function issue(m, kind: string, where: Vector3, info: string)
			local key = nameOf(m) .. "|" .. kind
			local e = issues[key]
			if not e then
				e = { stage = si, monster = nameOf(m), kind = kind, count = 0, where = {}, info = {} }
				issues[key] = e
			end
			e.count += 1
			if #e.where < 6 then
				table.insert(e.where, cell(where))
				table.insert(e.info, info)
			end
		end
		-- 잡혀도 아무 일 없게, 바로 움직이게. 막힘 복구 순간이동 세기
		local tele = {}
		local teleWhere = {}
		for _, m in all do
			m.startAt = 0
			m.onCatch = function() end
			m.log = {}
			tele[m] = 0
			if m.kind == "doppel" then
				m.nextPause = os.clock() + 5
			end
		end
		-- 메시 쉬는 자세 높이(처음 3초 뒤, 서 있을 때)
		task.wait(3)
		for _, m in all do
			local ml = m.model:GetAttribute("MeshLift")
			if ml then
				log(string.format("[SQ] %s mesh lifted %.2f to design floor", nameOf(m), ml))
			end
		end
		for _, m in all do
			local mb = meshBottom(m)
			local hit = floorBelow(m)
			if mb and hit then
				local lift = designLift(m)
				local off = mb - hit.Position.Y
				if off < -0.45 or (lift < 0.5 and off > 0.6) then
					issue(m, "mesh", m.root.Position, string.format("meshBottom-floor %.2f (design %.2f)", off, lift))
				end
			end
		end
		local function phase(pname: string, secs: number, chase: boolean)
			place(p, Round.info.spawns[1].Position)
			task.wait(0.5)
			local st = {}
			for _, m in all do
				st[m] = { anchor = m.root.Position, anchorT = os.clock(), flagged = false, trail = {}, cflag = false, gT = nil, gflag = false, lastPos = m.root.Position }
			end
			local t0 = os.clock()
			local lastMove, k = 0, 0
			while os.clock() - t0 < secs do
				if chase and os.clock() - lastMove >= 4 and #all > 0 then
					lastMove = os.clock()
					local m = all[(k % #all) + 1]
					k += 1
					if m.alive then
						local mp = m.root.Position
						local cands = {}
						for _, n in Round.info.nodes do
							local d = (n - mp).Magnitude
							if d > 10 and d < 18 and math.abs(n.Y - mp.Y) < 4 and not Round.inSafe(n) then
								table.insert(cands, n)
							end
						end
						if #cands > 0 then
							place(p, cands[math.random(1, #cands)] + Vector3.new(0, 0.5, 0))
						end
					end
				end
				task.wait(0.25)
				local now = os.clock()
				local pr = p.Character and p.Character:FindFirstChild("HumanoidRootPart")
				for _, m in all do
					if not m.alive or not m.model.Parent then
						continue
					end
					local s = st[m]
					local pos = m.root.Position
					-- 순간이동(막힘 복구·서브 vanish): 0.25초에 8 스터드 넘게
					if (pos - s.lastPos).Magnitude > 8 then
						tele[m] += 1
						local tail = {}
						for i = math.max(1, #m.log - 4), #m.log do
							table.insert(tail, m.log[i])
						end
						teleWhere[m] = teleWhere[m] or {}
						if #teleWhere[m] < 4 then
							table.insert(teleWhere[m], cell(s.lastPos) .. "->" .. cell(pos) .. " " .. m.state .. " | " .. table.concat(tail, "; "))
						end
						s.anchor, s.anchorT, s.flagged = pos, now, false
						table.clear(s.trail)
					end
					s.lastPos = pos
					local nearPlayer = pr and Vector3.new(pr.Position.X - pos.X, 0, pr.Position.Z - pos.Z).Magnitude < 7 and math.abs(pr.Position.Y - pos.Y) < 8
					local want = MOVE_STATES[m.state] == true
						and m.hum.WalkSpeed > 0.5
						and not m.model:GetAttribute("Frozen")
						and not nearPlayer
						and not (m.kind == "doppel" and m.form == "Disguise" and (now < m.pauseUntil or m.discoveredBy ~= nil))
						and not (m.kind == "doppel" and m.form == "Bursting")
					if not want then
						s.anchor, s.anchorT, s.flagged = pos, now, false
						table.clear(s.trail)
					else
						if (pos - s.anchor).Magnitude > 2 then
							s.anchor, s.anchorT, s.flagged = pos, now, false
						elseif not s.flagged and now - s.anchorT >= STILL then
							s.flagged = true
							local tail = {}
							for i = math.max(1, #m.log - 4), #m.log do
								table.insert(tail, m.log[i])
							end
							issue(m, "still", pos, string.format("%s goal=%s wp=%d/%d | %s", m.state, if m.goal then cell(m.goal) else "-", m.wp, #m.waypoints, table.concat(tail, "; ")))
						end
						table.insert(s.trail, { t = now, p = pos })
						while #s.trail > 0 and now - s.trail[1].t > CIRCLE do
							table.remove(s.trail, 1)
						end
						if #s.trail >= CIRCLE * 4 - 2 and now - s.trail[1].t >= CIRCLE - 0.5 then
							local len, c = 0, Vector3.zero
							for i, e in s.trail do
								c += e.p
								if i > 1 then
									len += (e.p - s.trail[i - 1].p).Magnitude
								end
							end
							c /= #s.trail
							local rmax = 0
							for _, e in s.trail do
								rmax = math.max(rmax, (e.p - c).Magnitude)
							end
							if len > 25 and rmax < 4 then
								if not s.cflag then
									s.cflag = true
									local tail = {}
									for i = math.max(1, #m.log - 5), #m.log do
										table.insert(tail, m.log[i])
									end
									issue(m, "circle", pos, string.format("%s walked %.0f in r%.1f goal=%s wp=%d/%d | %s", m.state, len, rmax, if m.goal then cell(m.goal) else "-", m.wp, #m.waypoints, table.concat(tail, "; ")))
								end
							else
								s.cflag = false
							end
						end
					end
					-- 네트워크 소유권: 괴물은 늘 서버(nil). 플레이어 쪽으로 넘어가면 HipHeight 가 안 먹어 주저앉는다
					local okOwn, owner = pcall(function()
						return m.root:GetNetworkOwner()
					end)
					if okOwn and owner ~= nil and not s.oflag then
						s.oflag = true
						issue(m, "owner", pos, "network owner " .. tostring(owner) .. " (" .. m.state .. ")")
					end
					-- 바닥 높이
					local hit = floorBelow(m)
					if not hit or pos.Y < -40 then
						if not s.gflag then
							s.gflag = true
							issue(m, "fell", pos, "no floor below root")
						end
					elseif not (pr and Vector3.new(pr.Position.X - pos.X, 0, pr.Position.Z - pos.Z).Magnitude < 4.5) then
						-- (플레이어에게 바짝 붙은 때는 뺀다: 시험에서는 잡아도 아무 일이 없어 괴물이 플레이어 몸을 밀며 올라탄다. 실제 게임은 3.4 안에서 잡는다)
						local want = m.hum.HipHeight + m.root.Size.Y / 2
						local diff = (pos.Y - hit.Position.Y) - want
						local onFloor = m.hum.FloorMaterial ~= Enum.Material.Air
						-- 박힘 = 바닥에 섰는데 루트가 낮다. 뜸 = 바닥을 못 밟고(공중) 떨어지지도 않는다
						-- (계단 경사로는 레이에 안 잡히는 투명 쐐기라, 밟고 서 있으면(onFloor) 높아 보여도 뜬 것이 아니다)
						local bad = (onFloor and diff < -0.75) or (not onFloor and diff > 0.75 and math.abs(m.root.AssemblyLinearVelocity.Y) < 2)
						if bad then
							s.gT = s.gT or now
							if not s.gflag and now - s.gT > 1 then
								s.gflag = true
								local tail = {}
								for i = math.max(1, #m.log - 5), #m.log do
									table.insert(tail, m.log[i])
								end
								issue(m, "ground", pos, string.format("root-floor off %.2f (%s) on %s player %.1f hstate %s vel %.1f hip %.2f | %s", diff, m.state, hit.Instance:GetFullName():sub(-60), if pr then (pr.Position - pos).Magnitude else -1, tostring(m.hum:GetState()), m.root.AssemblyLinearVelocity.Magnitude, m.hum.HipHeight, table.concat(tail, "; ")))
							end
						else
							s.gT = nil
							s.gflag = false
						end
					end
				end
			end
		end
		phase("wander", secsWander, false)
		-- 도플갱어는 들킨 뒤 괴물 모습(Beast)으로도 시험한다: 추격 단계 전에 변신시킨다
		for _, m in all do
			if m.kind == "doppel" and m.form == "Disguise" and m.alive then
				m.discoveredBy = p
				local function probeY(tag)
					local h = floorBelow(m)
					local g = workspace:Raycast(m.root.Position, Vector3.new(0, -40, 0), m.rayParams)
					log(string.format("[SQ] doppel %s avatar=%s rootY %.2f hit %s %.2f geo %s %.2f hip %.2f", tag, tostring(m.model:GetAttribute("AvatarOf")), m.root.Position.Y, if h then h.Instance:GetFullName() else "-", if h then h.Position.Y else 0, if g then g.Instance.Name else "-", if g then g.Position.Y else 0, m.hum.HipHeight))
				end
				probeY("before")
				m:transform()
				probeY("t0")
				task.wait(1.2)
				probeY("t1.2")
				task.delay(3, function()
					probeY("t4")
				end)
				local hit = floorBelow(m)
				if hit then
					local diff = (m.root.Position.Y - hit.Position.Y) - (m.hum.HipHeight + m.root.Size.Y / 2)
					local kids = {}
					for _, c in m.model:GetChildren() do
						table.insert(kids, c.ClassName .. ":" .. c.Name)
					end
					local rk = {}
					for _, c in m.root:GetChildren() do
						table.insert(rk, c.ClassName .. ":" .. c.Name)
					end
					local hums = 0
					for _, c in m.model:GetDescendants() do
						if c:IsA("Humanoid") then
							hums += 1
						end
					end
					log(string.format("[SQ] doppel transformed: root-floor off %.2f hip %.2f state %s rootpart %s asmroot %s size %s hums %d floorMat %s | kids %s | root %s",
						diff, m.hum.HipHeight, tostring(m.hum:GetState()), tostring(m.hum.RootPart), tostring(m.root.AssemblyRootPart), tostring(m.root.Size), hums, tostring(m.hum.FloorMaterial), table.concat(kids, ","), table.concat(rk, ",")))
				end
			end
		end
		phase("chase", secsChase, true)
		-- 문 통과: 괴물마다 가까운 다른 문 doorsPer 개를 양쪽으로
		place(p, Round.info.spawns[1].Position)
		local doorList = {}
		for _, d in Doors.all() do
			if d.panel and d.panel.Parent then
				table.insert(doorList, d)
			end
		end
		local doorTried, doorFail = 0, 0
		local function sideSpot(m, d, sgn: number): Vector3?
			local closed = d.panel:GetAttribute("ClosedCFrame") or d.panel.CFrame
			local n = closed.LookVector
			n = Vector3.new(n.X, 0, n.Z).Unit
			local base = closed.Position - Vector3.new(0, d.panel.Size.Y / 2, 0)
			local at = base + n * 6 * sgn
			local hit = workspace:Raycast(at + Vector3.new(0, 4, 0), Vector3.new(0, -8, 0), m.rayParams)
			if not hit then
				return nil
			end
			-- (문 바닥 높이의 바닥이어야 한다: 문 뒤 소품 위를 목표로 잡으면 길이 없다)
			if math.abs(hit.Position.Y - base.Y) > 0.6 then
				return nil
			end
			local feet = hit.Position
			-- 그 자리가 벽 속이 아닌가(루트 크기 상자)
			local op = OverlapParams.new()
			op.FilterType = Enum.RaycastFilterType.Include
			op.FilterDescendantsInstances = { Round.info.folder }
			op.RespectCanCollide = true
			local c = feet + Vector3.new(0, m.hum.HipHeight + m.root.Size.Y / 2 + 0.2, 0)
			if #workspace:GetPartBoundsInBox(CFrame.new(c), m.root.Size, op) > 0 then
				return nil
			end
			return feet
		end
		local function cross(m, d, a: Vector3, b: Vector3, sgnB: number): (boolean, string)
			local closed = d.panel:GetAttribute("ClosedCFrame") or d.panel.CFrame
			local n = Vector3.new(closed.LookVector.X, 0, closed.LookVector.Z).Unit
			m.model:PivotTo(CFrame.new(a + Vector3.new(0, m.hum.HipHeight + m.root.Size.Y / 2 + 0.1, 0)))
			m.root.AssemblyLinearVelocity = Vector3.zero
			m.waypoints = {}
			m.hum.WalkSpeed = m.cfg.ChaseSpeed or 12
			task.wait(0.3)
			local t1 = os.clock()
			local okPath = m:pathTo(b)
			while os.clock() - t1 < 12 do
				local pos = m.root.Position
				local side = (pos - closed.Position):Dot(n) * sgnB
				local flat = Vector3.new(b.X - pos.X, 0, b.Z - pos.Z).Magnitude
				if side > 1.5 and flat < 4 then
					m.hum:MoveTo(pos)
					return true, string.format("%.1fs", os.clock() - t1)
				end
				if #m.waypoints == 0 or m:follow() then
					okPath = m:pathTo(b) or okPath
				end
				m:checkStuck(true)
				task.wait(0.1)
			end
			m.hum:MoveTo(m.root.Position)
			return false, string.format("path %s at %s side %.1f wp %d/%d", tostring(okPath), cell(m.root.Position), (m.root.Position - closed.Position):Dot(n) * sgnB, m.wp, #m.waypoints)
		end
		-- 문을 괴물들에게 고르게 나눈다(괴물을 문 앞으로 옮겨 시험하므로 층·거리는 상관없다). QUICK 이면 괴물마다 doorsPer 개, 아니면 모든 문
		local jobs = {}
		for _, m in all do
			if not m.alive then
				continue
			end
			m.startAt = os.clock() + 1e6
			if m.kind == "flower" then
				m.form = "Open"
			end
			table.insert(jobs, { m = m, doors = {} })
		end
		local cap = if quick then doorsPer * #jobs else #doorList
		for k, d in doorList do
			if k > cap or #jobs == 0 then
				break
			end
			table.insert(jobs[((k - 1) % #jobs) + 1].doors, d)
		end
		local pending = #jobs
		for _, j in jobs do
			task.spawn(function()
				local m = j.m
				for _, d in j.doors do
					local a, b = sideSpot(m, d, -1), sideSpot(m, d, 1)
					if not (a and b) then
						continue
					end
					for _, dir in { 1, -1 } do
						local from, to = if dir == 1 then a else b, if dir == 1 then b else a
						doorTried += 1
						local ok, info = cross(m, d, from, to, dir)
						if not ok then
							doorFail += 1
							issue(m, "door", d.panel.Position, info)
						end
					end
				end
				pending -= 1
			end)
		end
		local tw = os.clock()
		while pending > 0 and os.clock() - tw < 400 do
			task.wait(0.5)
		end
		for _, m in all do
			if tele[m] > 2 then
				issue(m, "teleport", m.root.Position, tele[m] .. " teleports: " .. table.concat(teleWhere[m] or {}, " || "))
			end
		end
		local n = 0
		for _, e in issues do
			e.where = table.concat(e.where, " ")
			e.info = table.concat(e.info, " || ")
			table.insert(rows, e)
			n += e.count
			log("[SQ] " .. HttpService:JSONEncode(e))
		end
		local names = {}
		for _, m in all do
			table.insert(names, nameOf(m))
		end
		table.insert(summary, { stage = si, monsters = table.concat(names, ","), issues = n, doorsTried = doorTried, doorsFailed = doorFail })
		check(string.format("stage %d: no stuck/door/ground issues (%d monsters, doors %d/%d ok)", si, #all, doorTried - doorFail, doorTried), n == 0, n .. " issues")
	end
	R.info.stuckqa = rows
	R.info.stuckqaSummary = summary
end
