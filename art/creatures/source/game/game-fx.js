// 괴물마다 게임 연출 자료를 만든다 → src/shared/CreatureFx.luau
//   face : 점프스케어(얼굴만 화면 가득) — 덮침 자세에서 얼굴 메시(anim.json F)의 가운데·크기·바라보는 쪽(게임 좌표)
//   walk/chase : 발소리 박자 — 걷기·추격 한 주기에서 발(땅 가까운 정점 묶음)이 땅에 닿는 순간 { 박자 0~1, 세기 0~1 }
//                (떠다니는 괴물처럼 땅에 닿는 곳이 없으면 빈 목록 = 발소리 없음)
// 사용: node game-fx.js [id ...]   (없으면 meshids.json 의 모든 괴물)
const fs = require('fs'), path = require('path');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(require('./meshids.json'));
const OUT = path.join(__dirname, '../../../../src/shared/CreatureFx.luau');

const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return a.map(x => x / l); };
// 정점 하나를 자세 F(뼈마다 qx,qy,qz,qw,tx,ty,tz)로 옮긴다(J 는 1부터, 0 = 뿌리 그대로)
function skinner(D, P, J, W) {
  return (F, v) => { const x = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; let o = [0, 0, 0], ws = 0;
    for (let k = 0; k < 4; k++) { const j = J[v * 4 + k], w = W[v * 4 + k]; if (!w) continue; ws += w;
      if (j === 0) { o = o.map((a, i) => a + x[i] * w); continue; }
      const f = F[j - 1], c = D.bones[j - 1].c, r = qrot(f, sub(x, c)); o = o.map((a, i) => a + (r[i] + c[i] + f[4 + i]) * w); }
    return ws > 0 ? o.map(a => a / ws) : x; };
}
const r3 = v => v.map(x => +x.toFixed(3));
const { CFG } = require('./bake.js');
const SRC = path.join(__dirname, '..');
const META = Object.assign({}, require(path.join(SRC, 'set1/meta.js')), require(path.join(SRC, 'set2/meta2.js')), require(path.join(SRC, 'set3/meta3.js')), require(path.join(SRC, 'set4/meta4.js')));
const Gp = v => [-v[0], v[1], -v[2]]; // (디자인 좌표 → 게임 좌표: lines3d.js 의 G 와 같다)
// 디자인이 머리·얼굴을 만들 때 쓴 틀(가운데 o, 오른쪽 x, 위 y, 앞 z, 크기 s) — 가장 큰 것 = 주 얼굴
// 머리 틀이 진짜 얼굴이 아닌 괴물(얼굴 대신 입·가슴 눈·탈·영사기 머리, 얼굴이 여럿): 디자인 그룹 번호로 얼굴을 정한다(motion/<id>.js 그룹 설명)
const FACE_GROUPS = {
  k4h2: Array.from({ length: 28 }, (_, i) => 24 + i), // 머리 대신 수술등 일곱(유리·눈꺼풀·눈) — 아래를 비추므로 앞 아래에서 올려다봄
  k3h2: [17, 18, 19, 20, 21, 22, 23, 24, 25, 26], // 얼굴·목·명치 세 입과 혀(머리카락 기둥이 얼굴 입을 가려 세 입을 함께)
  k3s1: [2, 3, 4, 5, 6, 7, 8, 9], // 윗머리·눈·턱·볼·입·이빨
  k3s2: [62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73], // 입 원판·이빨 고리·눈
  k5h1: [19, 20, 21], // 머리 대신 가슴 눈
  k6s2: [12, 13, 14, 15, 16, 17], // 반쪽 머리
  k6s4: [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47], // 머리채 속 얼굴
  k7h2: [45, 46, 47, 48, 49], // 머리카락 덮인 머리
  k7s3: [2, 3, 4, 5], // 앞의 건반 입(이빨 건반) — 등받이 얼굴들은 몸 속에 묻혀 정면에서 안 보임
  k8h2: Array.from({ length: 37 }, (_, i) => 56 + i), // 토끼 탈
  k8s4: Array.from({ length: 12 }, (_, i) => 53 + i), // 인형 머리·눈·입·가발
  k9s3: [74, 75, 76, 77, 78, 79], // 왼 머리(뚫린 얼굴 = 헤드라이트)
  k9s4: [38, 39, 40, 41, 43, 44, 45, 46, 47, 48], // 보닛(가슴뼈 판)과 그 밑에서 엿보는 머리를 함께(보닛이 머리 앞을 가린다)
  k10s3: Array.from({ length: 11 }, (_, i) => 31 + i), // 영사기 머리(렌즈·속 얼굴)
};
// 얼굴 앞을 다른 것이 가리는 괴물: 카메라가 들어올 방향(시안 좌표, 앞 +z 위 +y). 환경변수 FACEDIR_<id>=x,y,z 로 시험
const FACE_DIR = { k4h2: [0, -1, .55] };
for (const k in process.env) if (k.startsWith('FACEDIR_')) FACE_DIR[k.slice(8)] = process.env[k].split(',').map(Number);
function cfgOf(id) {
  const c = { ...CFG[id] }, FIXD = path.join(__dirname, 'fixes'); // (motion-groups.js 처럼 fixes/*.json 고침을 더한다)
  for (const f of fs.readdirSync(FIXD)) if (f.endsWith('.json')) { const F = JSON.parse(fs.readFileSync(path.join(FIXD, f), 'utf8')); if (F[id]) Object.assign(c, F[id]); }
  return c;
}
function buildOf(id) {
  const c = cfgOf(id), setDir = path.join(SRC, path.dirname(c.mod)), C = require(path.join(SRC, c.mod + '.js'));
  const m = META[path.basename(c.mod)] || {}, base = { ...(m.hero || (m.poses && m.poses[0] && m.poses[0][1]) || {}) }, PK = c.phase || 'walk'; delete base[PK];
  return { C, setDir, restP: { ...base, ...c.walk, [PK]: c.phaseAmp ? (c.phaseBase || 0) : 0 } };
}
function groupFace(id) {
  const gs = FACE_GROUPS[id]; if (!gs) return null;
  const { C, restP } = buildOf(id), B = C.build(restP), pts = [];
  for (const gi of gs) for (const p of (B.groups[gi] ? B.groups[gi].prims : [])) { if (p.op || !p.a) continue; pts.push(Gp(p.a)); if (p.t === 0 && p.b) pts.push(Gp(p.b)); }
  if (!pts.length) return null;
  const c = pts.reduce((s, q) => s.map((x, i) => x + q[i] / pts.length), [0, 0, 0]), ds = pts.map(q => len(sub(q, c))).sort((x, y) => x - y);
  const fd = FACE_DIR[id] ? norm(FACE_DIR[id]) : [0, 0, 1], zd = Gp(fd), yd0 = [0, 1, 0], yd = norm(sub(yd0, zd.map(v => v * (zd[1]))));
  return { o: c, z: zd, y: yd, r: Math.min(id === 'k7s3' ? 2 : id === 'k3h2' || id === 'k9s4' ? 1.6 : 1.1, Math.max(.35, ds[Math.floor(ds.length * .6)] * 1.15)) }; // (탈 귀·가발·긴 머리카락 끝은 빼고 얼굴 몫만)
}
function designFace(id) {
  if (!CFG[id]) return null; const c = cfgOf(id);
  const setDir = path.join(SRC, path.dirname(c.mod)), C = require(path.join(SRC, c.mod + '.js')), AN = require(path.join(setDir, 'anat.js'));
  const m = META[path.basename(c.mod)] || {}, base = { ...(m.hero || (m.poses && m.poses[0] && m.poses[0][1]) || {}) }, PK = c.phase || 'walk'; delete base[PK];
  const restP = { ...base, ...c.walk, [PK]: c.phaseAmp ? (c.phaseBase || 0) : 0 };
  const rec = []; const saved = {};
  for (const fn of ['face', 'head']) if (typeof AN[fn] === 'function') { saved[fn] = AN[fn]; const orig = AN[fn].__orig || AN[fn]; AN[fn] = function (B, F, sz, ...rest) { if (F && F.o) rec.push({ o: F.o, x: F.x, y: F.y, z: F.z, s: typeof sz === 'number' ? sz : 1 }); return orig.call(this, B, F, sz, ...rest); }; AN[fn].__orig = orig; }
  try { C.build(restP); } catch (e) { } finally { for (const fn in saved) AN[fn] = saved[fn].__orig || saved[fn]; }
  if (!rec.length) return null;
  const f = rec.reduce((a, b) => (a && a.s >= b.s ? a : b), null), z = norm(f.z), y = norm(f.y);
  return { o: Gp(f.o), z: Gp(z), y: Gp(y), s: f.s * (len(f.z) || 1) };
}
// 점 하나를 그 둘레 정점들이 주로 따르는 뼈의 덮침 자세로 옮긴다(방향은 회전만)
// 점프스케어는 서 있는 자세(뼈 움직임 없음)로 얼굴을 띄운다 → 화면 속 자세와 카메라가 늘 맞는다(덮침 자세는 머리가 숙여져 얼굴이 기울거나 가려졌다)
const REST = true;
const identPose = D => D.bones.map(() => [0, 0, 0, 1, 0, 0, 0]);
function poseByBone(D, p, rad, dirs) {
  if (REST) return { p, dirs };
  const n = D.P.length / 3, tally = new Map();
  for (let v = 0; v < n; v++) { const dx = D.P[v * 3] - p[0], dy = D.P[v * 3 + 1] - p[1], dz = D.P[v * 3 + 2] - p[2]; if (dx * dx + dy * dy + dz * dz > rad * rad) continue; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (w && j) tally.set(j, (tally.get(j) || 0) + w); } }
  let jb = 0, wb = 0; for (const [j, w] of tally) if (w > wb) { jb = j; wb = w; }
  if (!jb) return { p, dirs };
  const f = D.attack[jb - 1], bc = D.bones[jb - 1].c, r = qrot(f, sub(p, bc));
  return { p: [r[0] + bc[0] + f[4], r[1] + bc[1] + f[5], r[2] + bc[2] + f[6]], dirs: dirs.map(d => norm(qrot(f, d))) };
}

// 얼굴 메시가 없는 괴물(탈·인형 머리 등): 쉬는 자세 몸의 맨 위 12% 정점을 머리로 보고 덮침 자세로 옮긴다
function headOf(D) {
  const n = D.P.length / 3, sk = skinner(D, D.P, D.J, D.W); let lo = Infinity, hi = -Infinity;
  for (let v = 0; v < n; v++) { lo = Math.min(lo, D.P[v * 3 + 1]); hi = Math.max(hi, D.P[v * 3 + 1]); }
  const cut = hi - (hi - lo) * .12, Q = []; for (let v = 0; v < n; v++) if (D.P[v * 3 + 1] >= cut) Q.push(sk(REST ? identPose(D) : D.attack, v));
  if (!Q.length) return null; const c = Q.reduce((s, q) => s.map((x, i) => x + q[i] / Q.length), [0, 0, 0]);
  const ds = Q.map(q => len(sub(q, c))).sort((x, y) => x - y), r = Math.max(.3, ds[Math.floor(ds.length * .85)]);
  return { c: r3(c), r: +r.toFixed(3), n: [0, 0, -1] };
}
function faceOf(D, id) {
  const gf = groupFace(id);
  if (gf) { const P = poseByBone(D, gf.o, gf.r, [gf.z, gf.y]); return { c: r3(P.p), r: +gf.r.toFixed(3), n: r3(P.dirs[0]), u: r3(P.dirs[1]), src: 'groups' }; }
  const df = designFace(id);
  if (df) {
    // 눈·코 높이 앞쪽(머리 틀 가운데에서 앞으로 0.25, 아래로 0.05)을 화면 가운데로, 얼굴 위쪽을 화면 위로
    const r = Math.max(.25, df.s * .45), c0 = df.o.map((v, i) => v + (df.z[i] * .25 - df.y[i] * .05) * df.s);
    const P = poseByBone(D, c0, r * 1.2, [df.z, df.y]);
    return { c: r3(P.p), r: +r.toFixed(3), n: r3(P.dirs[0]), u: r3(P.dirs[1]), src: 'design' };
  }
  const Fm = D.F; if (!Fm || !Fm.P || !Fm.P.length) return headOf(D);
  const sk = skinner(D, Fm.P, Fm.J, Fm.W), n = Fm.P.length / 3, pose = REST ? identPose(D) : D.attack;
  const Q = []; for (let v = 0; v < n; v++) Q.push(sk(pose, v));
  // 넓이로 무게를 준 가운데·바깥쪽 방향(삼각형 법선 합)
  let c = [0, 0, 0], A = 0, nn = [0, 0, 0];
  for (let t = 0; t < Fm.T.length; t += 3) { const a = Q[Fm.T[t]], b = Q[Fm.T[t + 1]], d = Q[Fm.T[t + 2]], cr = cross(sub(b, a), sub(d, a)), ar = len(cr) / 2; if (!ar) continue;
    A += ar; for (let i = 0; i < 3; i++) c[i] += (a[i] + b[i] + d[i]) / 3 * ar; nn = nn.map((x, i) => x + cr[i] / 2); }
  if (!A) return null; c = c.map(x => x / A);
  // 반지름: 가운데에서 정점까지 거리의 85% 지점(튀어나온 머리카락 끝은 빼고)
  const ds = Q.map(q => len(sub(q, c))).sort((x, y) => x - y), r = Math.max(.2, ds[Math.floor(ds.length * .85)]);
  // 법선 합이 작으면(공처럼 둘러싼 얼굴) 몸 가운데에서 얼굴 쪽으로
  let dir = len(nn) > A * .15 ? norm(nn) : null;
  if (!dir) { const b = D.bones.reduce((s, x) => s.map((y, i) => y + x.c[i] / D.bones.length), [0, 0, 0]); const d = sub(c, b); d[1] *= .3; dir = len(d) > .05 ? norm(d) : [0, 0, -1]; }
  return { c: r3(c), r: +r.toFixed(3), n: r3(dir) };
}

function stepsOf(D, set) {
  const frames = D[set]; if (!frames || !frames.length) return [];
  const n = D.P.length / 3, sk = skinner(D, D.P, D.J, D.W);
  let y0 = Infinity; for (let v = 0; v < n; v++) y0 = Math.min(y0, D.P[v * 3 + 1]);
  if (y0 > .4) return []; // (떠다니는 괴물: 땅에 닿는 곳이 없다 → 발소리 없이 조용히)
  const fallback = [[0, .5], [.5, .5]]; // (발이 들리지 않고 끌거나 미끄러지는 괴물: 한 주기에 두 번 끄는 소리)
  // 땅 가까운 정점(쉬는 자세 바닥 + 0.25 안)을 주된 뼈로 묶는다 = 발·손·바퀴 하나
  const groups = new Map();
  for (let v = 0; v < n; v++) { if (D.P[v * 3 + 1] > y0 + .25) continue; const j = D.J[v * 4]; if (!groups.has(j)) groups.set(j, []); groups.get(j).push(v); }
  if (!groups.size) return fallback;
  const N = frames.length, ev = [];
  // 모든 장면의 가장 낮은 높이 = 땅
  const lows = [...groups.values()].map(vs => frames.map(F => { let m = Infinity; for (let i = 0; i < vs.length; i += Math.max(1, vs.length >> 5)) m = Math.min(m, sk(F, vs[i])[1]); return m; }));
  const ground = Math.min(...lows.flat()), H = D.bones.reduce((m, b) => Math.max(m, b.c[1]), 0) || 1, thr = Math.max(.05, H * .012);
  for (const L of lows) {
    const up = L.map(y => y - ground > thr), lift = Math.max(...L) - ground;
    if (!up.some(x => x) || up.every(x => x)) continue; // (늘 디딘 발 / 늘 떠 있는 것: 소리 없음)
    for (let f = 0; f < N; f++) { const p = (f - 1 + N) % N; if (!(up[p] && !up[f])) continue;
      const a = L[p] - ground - thr, b = L[f] - ground - thr, t = a / Math.max(1e-6, a - b);
      ev.push({ p: ((p + t) / N) % 1, s: Math.min(1, lift / (H * .12)) }); }
  }
  // 거의 같은 박자는 하나로(세기는 큰 것 + 조금 더해 무게)
  ev.sort((x, y) => x.p - y.p); const out = [];
  for (const e of ev) { const last = out[out.length - 1]; if (last && e.p - last.p < .07) { last.s = Math.min(1.4, Math.max(last.s, e.s) + .1); continue; } out.push({ ...e }); }
  if (out.length > 1 && out[0].p + 1 - out[out.length - 1].p < .07) { out[0].s = Math.min(1.4, Math.max(out[0].s, out[out.length - 1].s) + .1); out.pop(); }
  // 다리가 아주 많으면(지네·치마 다리) 센 것 여섯만 — 그 이상은 한 덩어리 사각사각으로 들린다
  const top = out.sort((x, y) => y.s - x.s).slice(0, 6).sort((x, y) => x.p - y.p);
  return top.length ? top.map(e => [+e.p.toFixed(3), +Math.max(.25, e.s).toFixed(2)]) : fallback;
}

let prev = {}; try { const txt = fs.readFileSync(OUT, 'utf8'); for (const m of txt.matchAll(/^\t(\w+) = (\{.*\}),$/gm)) prev[m[1]] = m[2]; } catch (e) { }
const rows = { ...prev };
module.exports = { buildOf, Gp };
if (require.main === module) {
for (const id of ids) {
  const f = path.join(__dirname, 'out/mesh', id + '_anim.json');
  if (!fs.existsSync(f)) { console.log(id, 'no anim.json'); continue; }
  const D = JSON.parse(fs.readFileSync(f, 'utf8'));
  const face = faceOf(D, id), walk = stepsOf(D, 'walk'), chase = stepsOf(D, 'chase');
  const lua = a => '{ ' + a.map(x => Array.isArray(x) ? lua(x) : x).join(', ') + ' }';
  rows[id] = '{ ' + (face ? `face = { c = ${lua(face.c)}, r = ${face.r}, n = ${lua(face.n)}${face.u ? `, u = ${lua(face.u)}` : ''} }, ` : '') + `walk = ${lua(walk)}, chase = ${lua(chase)} }`;
  console.log(id, 'face', face ? `${face.src || 'mesh'} c ${face.c} r ${face.r} n ${face.n} u ${face.u || '-'}` : 'none', '| walk', JSON.stringify(walk), '| chase', JSON.stringify(chase));
}
const body = Object.keys(rows).sort().map(k => `\t${k} = ${rows[k]},`).join('\n');
fs.writeFileSync(OUT, `--!strict
-- 자동 생성(art/creatures/source/game/game-fx.js): 손으로 고치지 말 것
-- face = 점프스케어 얼굴(덮침 자세, 게임 좌표 = CreatureRigs 의 bounds 와 같은 좌표): c 가운데, r 크기, n 얼굴이 바라보는 쪽, u 얼굴 위쪽(화면 위)
-- walk/chase = 걷기·추격 한 주기에서 발이 땅에 닿는 순간 { 박자 0~1, 세기 }. 빈 목록 = 발소리 없음(떠다님)
return {
${body}
}
`.replace(/\n/g, '\r\n'));
console.log('wrote', OUT, Object.keys(rows).length);
}
