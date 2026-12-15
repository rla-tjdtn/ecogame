// 챕터 장치·출구(src/server/Landmarks.luau) 미리 보기: 시뮬레이터로 실제 빌더를 돌려 음파 선 그림(PNG)을 만든다.
//   node art/props/landmarks-preview.js [장 번호 ...]  → art/props/out/landmarks/ch<n>.png (위 = 장치, 아래 = 출구, 세 각도), 선 수 출력
const fs = require('fs'), path = require('path');
const { run } = require('./sim.js');
const { renderGrid, lineCost } = require('./lib/render.js');
const { fromParts } = require('./lib/prims.js');
const OUTD = path.join(__dirname, 'out', 'landmarks'); fs.mkdirSync(OUTD, { recursive: true });
const ids = process.argv.slice(2).map(Number); if (!ids.length) for (let i = 1; i <= 10; i++) ids.push(i);
const base = fs.readFileSync(path.join(__dirname, 'sim', 'driver.luau'), 'utf8');
const driver = base.slice(0, base.lastIndexOf('for _, n in __STAGES__ do')) + `
local LM = require(pathProxy({ "server", "Landmarks" }))
for _, id in { ${ids.join(',')} } do
	local f1 = Instance.new("Folder")
	local m = LM.device(id, f1, CFrame.new(0, 0, 0), 3)
	local f2 = Instance.new("Folder")
	LM.exit(id, { props = f2, origin = Vector3.new(0, 0, 0), back = Vector3.new(0, 0, 1), H = 14, T = 8 })
	local function dump(folder)
		local parts = {}
		for _, d in folder:GetDescendants() do if d:IsA("BasePart") then table.insert(parts, partJson(d)) end end
		return table.concat(parts, ",")
	end
	print(string.format('@@{"id":%d,"dev":[%s],"exit":[%s]}', id, dump(f1), dump(f2)))
end
`;
const out = run([], driver);
for (const l of out.split('\n')) {
  if (!l.startsWith('@@')) { if (/error|Error/.test(l)) console.log(l); continue; }
  const r = JSON.parse(l.slice(2));
  const dev = fromParts(r.dev).build(), ex = fromParts(r.exit).build();
  // 벽(회색 판 대신 선 없는 몸통)은 그리지 않는다: 장치·출구만
  fs.writeFileSync(path.join(OUTD, `ch${r.id}_dev.png`), renderGrid([{ build: dev }], { angles: [[-25, 15], [20, 25], [0, 5]], cw: 420, ch: 380 }));
  fs.writeFileSync(path.join(OUTD, `ch${r.id}_exit.png`), renderGrid([{ build: ex }], { angles: [[-30, 15], [25, 20], [0, 5]], cw: 420, ch: 420 }));
  const a = lineCost(dev), b = lineCost(ex);
  console.log(`ch${r.id} device parts ${r.dev.length} lines ${a.total} | exit parts ${r.exit.length} lines ${b.total}`);
}
