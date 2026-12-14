// 머리 출렁임 검사: 얼굴 둘레(CreatureFx 얼굴 가운데·반지름, 서 있는 자세) 정점들이 한 덩어리처럼(강체) 움직이는지
// 장면마다 가장 잘 맞는 강체 변환(Kabsch)과의 어긋남 → 최대/평균(얼굴 반지름 대비 %)  node qa-slime.js [ids]
const fs = require('fs'), path = require('path');
const FX = fs.readFileSync(path.join(__dirname, '../../../../src/shared/CreatureFx.luau'), 'utf8');
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
function faceOf(id) { const m = FX.match(new RegExp('\\t' + id + ' = \\{ face = \\{ c = \\{ ([^}]*) \\}, r = ([0-9.]+), n = \\{ ([^}]*) \\}')); return m && { c: m[1].split(',').map(Number), r: +m[2], n: m[3].split(',').map(Number) }; }
// 머리 전체(뒤통수까지): 얼굴 가운데에서 얼굴 반대쪽으로 0.55r 들어간 점, 반지름 1.6r
function headOf(id) { const f = faceOf(id); if (!f) return null; return { c: f.c.map((x, i) => x - f.n[i] * f.r * .55), r: f.r * 1.6, n: f.n, fr: f.r }; }
// 3x3 행렬 극분해로 회전(Kabsch 대신 반복 극분해)
function bestRot(A) { let R = A.map(r => r.slice()); for (let it = 0; it < 30; it++) { const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const d = det(R); if (Math.abs(d) < 1e-12) break; const inv = [[(R[1][1] * R[2][2] - R[1][2] * R[2][1]) / d, (R[0][2] * R[2][1] - R[0][1] * R[2][2]) / d, (R[0][1] * R[1][2] - R[0][2] * R[1][1]) / d], [(R[1][2] * R[2][0] - R[1][0] * R[2][2]) / d, (R[0][0] * R[2][2] - R[0][2] * R[2][0]) / d, (R[0][2] * R[1][0] - R[0][0] * R[1][2]) / d], [(R[1][0] * R[2][1] - R[1][1] * R[2][0]) / d, (R[0][1] * R[2][0] - R[0][0] * R[2][1]) / d, (R[0][0] * R[1][1] - R[0][1] * R[1][0]) / d]];
  R = R.map((r, i) => r.map((x, j) => (x + inv[j][i]) / 2)); } return R; }
module.exports = { bestRot, faceOf, headOf };
function check(id) {
  const f0 = faceOf(id), h0 = headOf(id), f = process.env.FACEONLY ? f0 : h0 && { c: h0.c, r: h0.r }, D0 = JSON.parse(fs.readFileSync(`out/mesh/${id}_anim.json`)); if (!f) return;
  // MESH=F(고해상 얼굴)·L(흰 선) 이면 그 메시 정점으로 잰다(뼈·장면은 몸과 같음)
  const MK = process.env.MESH, D = MK ? (D0[MK] && D0[MK].J ? { ...D0, P: D0[MK].P, J: D0[MK].J, W: D0[MK].W } : null) : D0; if (!D) return console.log(id, 'no', MK);
  const P = i => [D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]], n = D.P.length / 3, rad = f.r * (process.env.FACEONLY ? 1.1 : .8); // (머리 구 바깥 20%는 목 이음매)
  const skin = (F, v) => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (j === 0) { o = o.map((a, i) => a + x[i] * w); continue; } const fr = F[j - 1], c = D.bones[j - 1].c; const r = qrot(fr, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (c[i] + r[i] + fr[4 + i]) * w); } return o; };
  const V = []; for (let v = 0; v < n; v++) { const p = P(v), j0 = D.J[v * 4]; if (j0 && D.bones[j0 - 1].part) continue; if (Math.hypot(p[0] - f.c[0], p[1] - f.c[1], p[2] - f.c[2]) < rad) V.push(v); }
  if (V.length < 20) return console.log(id.padEnd(6), 'few', V.length);
  const c0 = [0, 1, 2].map(i => V.reduce((s, v) => s + D.P[v * 3 + i], 0) / V.length);
  let worst = 0, sum = 0, cnt = 0, wf = '';
  const frames = [...D.walk.map((F, i) => ['walk' + i, F]), ...D.chase.map((F, i) => ['chase' + i, F]), ...(D.idle || []).map((F, i) => ['idle' + i, F])];
  for (const [nm, F] of frames) {
    const Q = V.map(v => skin(F, v)), c1 = [0, 1, 2].map(i => Q.reduce((s, q) => s + q[i], 0) / Q.length);
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; V.forEach((v, k) => { const a = P(v).map((x, i) => x - c0[i]), b = Q[k].map((x, i) => x - c1[i]); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += b[i] * a[j]; });
    const R = bestRot(A); let mx = 0, s2 = 0;
    V.forEach((v, k) => { const a = P(v).map((x, i) => x - c0[i]), ra = [0, 1, 2].map(i => R[i][0] * a[0] + R[i][1] * a[1] + R[i][2] * a[2] + c1[i]); const e = Math.hypot(ra[0] - Q[k][0], ra[1] - Q[k][1], ra[2] - Q[k][2]); mx = Math.max(mx, e); s2 += e; });
    if (mx > worst) { worst = mx; wf = nm; } sum += s2 / V.length; cnt++;
  }
  console.log(id.padEnd(6), 'verts', String(V.length).padStart(5), 'r', f.r.toFixed(2), '| worst', (worst / f.r * 100).toFixed(0).padStart(4) + '%', wf.padEnd(8), 'mean', (sum / cnt / f.r * 100).toFixed(1) + '%');
}
if (require.main === module) { const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(require('./meshids.json')); for (const id of ids) try { check(id); } catch (e) { console.log(id, 'err', e.message); } }
