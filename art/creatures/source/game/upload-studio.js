// 뼈 메시(out/mesh/<id>.glb)를 열린 Studio(SonarMaze, 로그인한 계정)를 거쳐 모델 에셋으로 올린다 — API 키 파일이 없는 PC 용(upload.js 대신).
//   node upload-studio.js k1h1 ...   (Studio Assistant Settings → MCP Permissions 에 out/mesh 폴더가 허용돼 있어야 한다)
// 결과 에셋 번호는 meshids.json 과 src/shared/CreatureRigs/<id>.luau 의 meshId 에 적는다(upload.js 와 같다).
// 올리기 전에 미리보기(<id>_anim.png)로 규정 문제(성적 표현·잔혹 표현) 없는지 사람이 확인한다. 텍스처 이미지는 올리지 않는다.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { CFG } = require('./bake.js');
const ROOT = path.join(__dirname, '..', '..', '..', '..');
const MCP = path.join(ROOT, 'tools', 'studio-mcp.js');
const IDS_FILE = path.join(__dirname, 'meshids.json');
const LUAD = path.join(ROOT, 'src', 'shared', 'CreatureRigs');
const USER_ID = '11895954688'; // platypus4795 (게임 에셋 계정)
const TMP = path.join(process.env.TEMP || '.', 'upload-studio.json');
const sleep = s => execFileSync('node', ['-e', `setTimeout(()=>{},${s * 1000})`]);

function studio() {
  for (let i = 0; i < 60; i++) {
    try {
      const st = JSON.parse(execFileSync('node', [MCP, 'call', 'list_roblox_studios', '{}'], { env: { ...process.env, MCP_TIMEOUT: '40000' } }).toString()).studios.find(s => (s.file || '').includes('SonarMaze') && s.mode !== 'Unavailable');
      if (st) return st.id;
    } catch (e) {}
    sleep(5);
  }
  return null;
}
let sid = studio();
if (!sid) { console.log('NO STUDIO (SonarMaze 창이 MCP 에 안 잡힘)'); process.exit(1); }
const call1 = (tool, args) => { fs.writeFileSync(TMP, JSON.stringify({ studio_id: sid, ...args })); try { return execFileSync('node', [MCP, 'callfile', tool, TMP], { env: { ...process.env, MCP_TIMEOUT: '300000' }, maxBuffer: 1 << 26 }).toString().trim(); } catch (e) { return 'ERR ' + String(e.stdout || e.message).slice(0, 600); } };
// 여러 Studio 창이 MCP 에 번갈아 붙어서 연결이 잠깐씩 끊긴다 → 다시 찾아 붙어서 되풀이
const call = (tool, args) => { let r; for (let k = 0; k < 12; k++) { r = call1(tool, args); if (!/not connected|NO STUDIO/.test(r)) return r; sleep(5); sid = studio() || sid; } return r; };
// 올리는 계정 확인(다른 계정이면 멈춘다: 게시한 게임에서 불러와지지 않는다)
const who = call('execute_luau', { datamodel_type: 'Edit', code: 'return tostring(game:GetService("StudioService"):GetUserId())' });
if (!who.includes(USER_ID)) { console.log('Studio 계정이 platypus4795 가 아님:', who.slice(0, 100)); process.exit(1); }

const ids = JSON.parse(fs.readFileSync(IDS_FILE, 'utf8'));
for (const id of process.argv.slice(2)) {
  const file = path.join(__dirname, 'out', 'mesh', id + '.glb');
  if (!fs.existsSync(file)) { console.log(id, 'no glb'); continue; }
  const r = call('open_cloud_invoke', { method: 'POST', endpoint: '/assets/v1/assets', scopes: ['asset:read', 'asset:write'],
    body: JSON.stringify({ request: { assetType: 'Model', displayName: `Echophobia ${id} ${CFG[id] ? CFG[id].name : ''}`.slice(0, 50), description: 'Echophobia chapter creature (skinned line mesh, no textures)', creationContext: { creator: { userId: USER_ID } } } }),
    files: [{ name: 'fileContent', path: file }] });
  // 제재·거부 신호가 보이면 그 자리에서 모든 업로드를 멈춘다(다시 시도하지 않는다)
  const STOP = /\b403\b|is moderated|banned|suspended|"Rejected"|Forbidden/i;
  if (STOP.test(r)) { console.log('STOP', id, r.slice(0, 400)); process.exit(2); }
  const m = r.match(/operations\/([\w-]+)/) || r.match(/"operationId"\s*:\s*"([\w-]+)"/);
  if (!m) { console.log('FAIL', id, r.slice(0, 400)); continue; }
  let asset = null;
  for (let k = 0; k < 60 && !asset; k++) {
    sleep(4);
    const g = call('open_cloud_invoke', { method: 'GET', endpoint: '/assets/v1/operations/' + m[1], scopes: ['asset:read'] });
    const a = g.match(/"assetId"\s*:\s*"?(\d+)/);
    if (STOP.test(g) && !a) { console.log('STOP', id, g.slice(0, 400)); process.exit(2); }
    if (a) asset = a[1];
    else if (/"done"\s*:\s*true/.test(g)) { console.log('FAIL', id, 'done without asset', g.slice(0, 400)); break; }
  }
  if (!asset) { console.log('FAIL', id, 'no asset id'); continue; }
  ids[id] = Number(asset);
  fs.writeFileSync(IDS_FILE, JSON.stringify(ids, null, 1) + '\n');
  // 새로 만든 리그(out/rigs/<id>.luau, rig.js)가 있으면 그것을 이 메시 번호와 함께 게임 쪽(CreatureRigs)으로 옮긴다
  const lf = path.join(LUAD, id + '.luau'), staged = path.join(__dirname, 'out', 'rigs', id + '.luau');
  const src = fs.existsSync(staged) ? staged : lf;
  if (fs.existsSync(src)) { fs.writeFileSync(lf, fs.readFileSync(src, 'utf8').replace(/meshId = \d+,/, `meshId = ${asset},`)); if (src === staged) fs.renameSync(staged, staged + '.uploaded'); }
  console.log(id, 'asset', asset);
}
