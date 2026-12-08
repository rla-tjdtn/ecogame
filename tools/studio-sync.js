// 열린 SonarMaze Studio 창(편집 모드)에 바뀐 스크립트만 바로 써 넣는다 — 창을 다시 열지 않으므로 MCP 권한이 유지된다.
//   node tools/studio-sync.js src/shared/Config.luau src/client/RigAnim.luau ...
// 경로 → 인스턴스: src/shared → ReplicatedStorage.Shared, src/server → ServerScriptService.Server, src/client → StarterPlayer.StarterPlayerScripts
// 파일이 없으면(지운 파일) 그 인스턴스를 지운다. 새 파일이면 ModuleScript/Script/LocalScript 를 만든다.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), MCP = path.join(__dirname, 'studio-mcp.js'), TMP = path.join(process.env.TEMP || '.', 'studio-sync.json');
const sleep = s => execFileSync('node', ['-e', `setTimeout(()=>{},${s * 1000})`]);
function studio() {
  for (let i = 0; i < 60; i++) {
    try { const st = JSON.parse(execFileSync('node', [MCP, 'call', 'list_roblox_studios', '{}'], { env: { ...process.env, MCP_TIMEOUT: '40000' } }).toString()).studios.find(s => (s.file || '').includes('SonarMaze') && s.mode !== 'Unavailable'); if (st) return st.id; } catch (e) {}
    sleep(4);
  }
  return null;
}
let sid = studio();
if (!sid) { console.log('NO STUDIO'); process.exit(1); }
const run = code => { for (let k = 0; k < 12; k++) { fs.writeFileSync(TMP, JSON.stringify({ studio_id: sid, datamodel_type: 'Edit', code })); let r; try { r = execFileSync('node', [MCP, 'callfile', 'execute_luau', TMP], { env: { ...process.env, MCP_TIMEOUT: '120000' }, maxBuffer: 1 << 26 }).toString().trim(); } catch (e) { r = 'ERR ' + String(e.stdout || e.message); } if (!/not connected/.test(r)) return r; sleep(4); sid = studio() || sid; } return 'ERR not connected'; };
const ROOTS = { shared: ['ReplicatedStorage', 'Shared'], server: ['ServerScriptService', 'Server'], client: ['StarterPlayer', 'StarterPlayerScripts'] };
const lstr = s => { let eq = '='; while (s.includes(']' + eq + ']')) eq += '='; return `[${eq}[\n${s}]${eq}]`; };
for (const rel of process.argv.slice(2)) {
  const parts = rel.replace(/\\/g, '/').replace(/^src\//, '').split('/');
  const top = ROOTS[parts[0]]; if (!top) { console.log('skip', rel); continue; }
  let name = parts[parts.length - 1], cls = 'ModuleScript';
  if (name.endsWith('.server.luau')) { cls = 'Script'; name = name.slice(0, -12); } else if (name.endsWith('.client.luau')) { cls = 'LocalScript'; name = name.slice(0, -12); } else name = name.replace(/\.luau$/, '');
  const chain = [...top, ...parts.slice(1, -1)];
  const file = path.join(ROOT, rel), exists = fs.existsSync(file);
  const code = `local p = game:GetService(${JSON.stringify(chain[0])})
for _, n in ${'{' + chain.slice(1).map(s => JSON.stringify(s)).join(',') + '}'} do local c = p:FindFirstChild(n); if not c then c = Instance.new("Folder"); c.Name = n; c.Parent = p end; p = c end
local s = p:FindFirstChild(${JSON.stringify(name)})
${exists ? `if not s then s = Instance.new(${JSON.stringify(cls)}); s.Name = ${JSON.stringify(name)}; s.Parent = p end
local src = ${lstr(fs.readFileSync(file, 'utf8'))}
if #src < 199000 then s.Source = src else game:GetService("ScriptEditorService"):UpdateSourceAsync(s, function() return src end) end -- 20만 글자 넘는 뼈 파일은 Source 로 못 넣는다
return "ok " .. s:GetFullName()` : `if s then s:Destroy() end
return "deleted"`}`;
  console.log(rel, run(code).slice(0, 600));
}
