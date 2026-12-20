--!strict
-- (테스트·화면 검사) 화면 크기 w×h 라면 화면에 보이는 글·버튼·패널이 어디에 놓이는가를 계산한다(실제 창 크기는 못 바꾸므로
-- UDim2·AnchorPoint·UIScale·UISizeConstraint 와 글자 폭(TextService)으로 직접 계산). 휴대폰 버튼·로비 패널은 그 크기로 다시 배치해 본다.
-- 돌려주는 것: { name, group(ScreenGui/맨 위 부모), x, y, w, h, over(글이 칸·화면을 넘침) }
local Players = game:GetService("Players")
local TextService = game:GetService("TextService")

local QA = {}

local GUIS = { SonarUI = true, KeyHUD = true, MobileUI = true, Lobby = true }

local function uiScale(o: Instance): number
	local s = o:FindFirstChildOfClass("UIScale")
	return if s then s.Scale else 1
end

local function boxOf(o: GuiObject, vp: Vector2): (Vector2, Vector2)
	local parent = o.Parent
	local pPos, pSize = Vector2.zero, vp
	if parent and parent:IsA("GuiObject") then
		pPos, pSize = boxOf(parent, vp)
	end
	local sz = Vector2.new(pSize.X * o.Size.X.Scale + o.Size.X.Offset, pSize.Y * o.Size.Y.Scale + o.Size.Y.Offset)
	local c = o:FindFirstChildOfClass("UISizeConstraint")
	if c then
		sz = Vector2.new(math.clamp(sz.X, c.MinSize.X, c.MaxSize.X), math.clamp(sz.Y, c.MinSize.Y, c.MaxSize.Y))
	end
	sz *= uiScale(o)
	local at = pPos + Vector2.new(pSize.X * o.Position.X.Scale + o.Position.X.Offset, pSize.Y * o.Position.Y.Scale + o.Position.Y.Offset)
	return at - o.AnchorPoint * sz, sz
end

local function shown(o: GuiObject): boolean
	local x: Instance? = o
	while x and x:IsA("GuiObject") do
		if not x.Visible then
			return false
		end
		x = x.Parent
	end
	return x ~= nil and x:IsA("ScreenGui") and x.Enabled
end

function QA.measure(vp: Vector2, mobileUI: any, lobbyUI: any): { any }
	if mobileUI then
		mobileUI.layoutFor(vp)
	end
	if lobbyUI then
		lobbyUI.fitFor(vp)
	end
	local out = {}
	local boxes = {}
	local pg = Players.LocalPlayer:FindFirstChildOfClass("PlayerGui")
	for _, g in (if pg then pg:GetChildren() else {}) do
		if g:IsA("ScreenGui") and GUIS[g.Name] and g.Enabled then
			for _, o in g:GetDescendants() do
				if not o:IsA("GuiObject") or not shown(o) then
					continue
				end
				local top: Instance = o
				while top.Parent and top.Parent ~= g do
					top = top.Parent :: Instance
				end
				local pos, size = boxOf(o, vp)
				table.insert(boxes, { o = o, g = g, top = top, pos = pos, size = size })
			end
		end
	end
	-- (위치는 기다림 없이 한 번에 계산했다: 휴대폰 버튼·패널을 실제 화면으로 되돌린 뒤 글자 폭을 잰다 — 글자 폭 재기는 기다린다)
	if mobileUI then
		mobileUI.layoutFor(nil)
	end
	if lobbyUI then
		lobbyUI.fitFor(nil)
	end
	for _, bx in boxes do
		do
			local o, g, top, pos, size = bx.o, bx.g, bx.top, bx.pos, bx.size
				local rec: any = nil
				if o:IsA("TextLabel") or o:IsA("TextButton") then
					local t = o :: any
					if o:IsA("TextLabel") and (t.Text == "" or t.TextTransparency >= 0.99) then
						continue
					end
					if o:IsA("TextButton") then
						rec = { x = pos.X, y = pos.Y, w = size.X, h = size.Y, over = false }
					else
						local ts = t.TextSize * uiScale(o)
						local bound = if t.TextWrapped then Vector2.new(math.max(1, size.X), 1e4) else Vector2.new(1e5, 1e4)
						local params = Instance.new("GetTextBoundsParams")
						params.Text = t.Text
						params.Font = t.FontFace
						params.Size = ts
						params.Width = bound.X
						local ok, tb = pcall(TextService.GetTextBoundsAsync, TextService, params)
						local tw, th = if ok then tb.X else #t.Text * ts * 0.6, if ok then tb.Y else ts
						local x = if t.TextXAlignment == Enum.TextXAlignment.Left then pos.X elseif t.TextXAlignment == Enum.TextXAlignment.Right then pos.X + size.X - tw else pos.X + (size.X - tw) / 2
						local y = if t.TextYAlignment == Enum.TextYAlignment.Top then pos.Y elseif t.TextYAlignment == Enum.TextYAlignment.Bottom then pos.Y + size.Y - th else pos.Y + (size.Y - th) / 2
						local over = (not t.TextScaled) and ((not t.TextWrapped and tw > size.X + 1) or (t.TextWrapped and th > size.Y + 2) or x < -1 or x + tw > vp.X + 1)
						rec = { x = x, y = y, w = tw, h = th, over = over, text = string.sub(t.Text, 1, 40) }
					end
				elseif o.Name == "Panel" and g.Name == "Lobby" then
					rec = { x = pos.X, y = pos.Y, w = size.X, h = size.Y, over = pos.Y < -1 or pos.Y + size.Y > vp.Y + 1 or pos.X < -1 }
				end
				if rec then
					rec.name = o.Name
					rec.group = g.Name .. "/" .. top.Name
					table.insert(out, rec)
				end
		end
	end
	return out
end

return QA
