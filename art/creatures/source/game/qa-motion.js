// 움직임 검사(관절 튐·뒤집힘·찢어짐): node qa-motion.js [id ...]  (없으면 out/mesh 의 _anim.json 전부)
//   뼈마다 그 뼈를 주로 따르는(웨이트 0.5 이상) 정점들을 이웃 장면 사이에 옮겨 보고, 가장 많이 움직인 거리를 잰다.
//   · 튐(pop): 한 장면 사이 이동이 몸 높이의 POP(기본 18%)를 넘으면 — 회전각이 아니라 실제로 보이는 거리로(작은 손톱이 크게 돌아도 티 안 남)
//   · 늘어남(stretch): 같은 삼각형의 세 정점 사이 거리가 쉬는 자세보다 STR(기본 2.2)배 넘게 늘어나면 찢어짐으로 본다
//   걷기·추격·대기는 마지막 → 첫 장까지 고리로, 덮침 연속은 차례로 검사한다.
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, 'out', 'mesh');
const POP = +(process.env.POP || .18), POPA = +(process.env.POPA || .35), STR = +(process.env.STR || 2.2);
// 일부러 통째로 도는 괴물(옆구르기 등)은 걷기 튐 검사에서 뺀다
const SPIN = new Set(['k5s2', 'k4s1', 'k6s1']); // 디자인 걸음이 통째로 움직임(끼인 것: 옆구르기, 바퀴: 구름, 여행가방: 뜀 — 움직임 끈 기준도 25%)
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(OUT).filter(f => /^k\d+[hs]\d+b?_anim\.json$/.test(f)).map(f => f.replace('_anim.json', ''));
// 괴물별 기준(특징 부위가 크게 움직이는 괴물): motion/<id>.js 의 module.exports.qa = { pop, popA, why } — 기준(특징 동작 끔, motion-run.js BASE=1)과 비교해 정한다
const QA = new Proxy({}, { get: (_, id) => { try { return require(path.join(__dirname, 'motion', id + '.js')).qa; } catch (e) { return undefined; } } });
let bad = 0;
for (const id of ids) {
  const D = JSON.parse(fs.readFileSync(path.join(OUT, id + '_anim.json'), 'utf8'));
  const nV = D.P.length / 3, P = i => [D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]];
  let y0 = 1e9, y1 = -1e9; for (let i = 0; i < nV; i++) { y0 = Math.min(y0, D.P[i * 3 + 1]); y1 = Math.max(y1, D.P[i * 3 + 1]); } const H = y1 - y0;
  // 정점 → 스킨 위치(프레임 F)
  const skin = (F, v) => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (j === 0) { o = o.map((a, i) => a + x[i] * w); continue; } const f = F[j - 1], c = D.bones[j - 1].c; const r = qrot(f, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (r[i] + c[i] + f[4 + i]) * w); } return o; };
  const sets = [['walk', D.walk, 1], ['chase', D.chase, 1], ['idle', D.idle || [], 1], ['attackSeq', D.attackSeq || [], 0]];
  // 검사할 정점(3개마다 하나)
  const vs = []; for (let v = 0; v < nV; v += 3) vs.push(v);
  let pop = 0, popAt = '', popA = 0, popAAt = '';
  const cache = new Map(); const pos = (nm, i, F) => { const k = nm + i; if (!cache.has(k)) cache.set(k, vs.map(v => skin(F, v))); return cache.get(k); };
  for (const [nm, L, loop] of sets) for (let i = 0; i < L.length - (loop ? 0 : 1); i++) {
    const A = pos(nm, i, L[i]), B = pos(nm, (i + 1) % L.length, L[(i + 1) % L.length]);
    if (nm !== 'attackSeq' && SPIN.has(id)) continue;
    for (let n = 0; n < vs.length; n++) { const d = Math.hypot(A[n][0] - B[n][0], A[n][1] - B[n][1], A[n][2] - B[n][2]) / H, at = nm + ' ' + i + '→' + ((i + 1) % L.length) + ' v' + vs[n]; if (nm === 'attackSeq') { if (d > popA) { popA = d; popAAt = at; } } else if (d > pop) { pop = d; popAt = at; } }
  }
  // 늘어남: 삼각형 변 길이 비(모든 장면)
  let str = 0, strAt = '', strV = -1; const T = D.T;
  const all = [...D.walk.map((F, i) => ['walk', i, F]), ...D.chase.map((F, i) => ['chase', i, F]), ['attack', 0, D.attack], ...(D.attackSeq || []).map((F, i) => ['attackSeq', i, F]), ...(D.idle || []).map((F, i) => ['idle', i, F])];
  const tri = []; for (let t = 0; t < T.length; t += 3 * 7) tri.push([T[t], T[t + 1], T[t + 2]]);
  const rest = tri.map(([a, b, c]) => { const pa = P(a), pb = P(b), pc = P(c), L = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); return [L(pa, pb), L(pb, pc), L(pc, pa)]; });
  for (const [nm, i, F] of all) for (let n = 0; n < tri.length; n++) { const [a, b, c] = tri[n], pa = skin(F, a), pb = skin(F, b), pc = skin(F, c), L = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); const e = [L(pa, pb), L(pb, pc), L(pc, pa)]; for (let k = 0; k < 3; k++) { if (rest[n][k] < H * .004) continue; const r = e[k] / rest[n][k]; if (r > str) { str = r; strAt = nm + ' ' + i; strV = [a, b, c][k]; } } }
  if (process.env.STRDBG) console.log(id, 'stretch at vertex', strV, P(strV).map(x => x.toFixed(2)).join(','), 'bones', D.J.slice(strV * 4, strV * 4 + 4).join('/'));
  const q = QA[id.replace(/base$/, '')] || {}, ok = pop <= (q.pop ?? POP) && popA <= (q.popA ?? POPA); if (!ok) bad++; // (늘어남은 참고용: 디자인 덮침 자세의 막·살 늘어남이 원래 크다 — 움직임을 끈 기준과 비교해서 본다)
  console.log(id.padEnd(6), 'pop', (pop * 100).toFixed(1).padStart(5) + '%H', popAt.padEnd(22), 'atk', (popA * 100).toFixed(1).padStart(5) + '%H', 'stretch', str.toFixed(2).padStart(5) + 'x', strAt.padEnd(12), ok ? 'ok' : 'WARN');
}
console.log(bad ? `WARN ${bad}` : 'ALL OK');
