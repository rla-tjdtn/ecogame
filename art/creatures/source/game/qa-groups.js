// 그룹별 휨 검사: 디자인 그룹마다 그 도형 위 정점들(0.04 안)이 장면마다 강체에서 벗어난 최대(스터드), 상자 도형 비율
// node qa-groups.js [id...] → "id g 휨 상자비율 정점수"
const fs = require('fs'), { buildOf, Gp } = require('./game-fx.js'), { bestRot } = require('./qa-slime.js');
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
function dist(p, pr) { const a = Gp(pr.a);
  if (pr.t === 0) { const b = Gp(pr.b), ab = [0, 1, 2].map(i => b[i] - a[i]), ap = [0, 1, 2].map(i => p[i] - a[i]), L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2; const t = L2 ? Math.min(1, Math.max(0, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2)) : 0, r = (pr.ra || 0) + ((pr.rb ?? pr.ra ?? 0) - (pr.ra || 0)) * t; return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) - r; }
  if (pr.t === 2) { const d = Gp(p).map((x, i) => x - pr.a[i]), q = pr.q || [0, 0, 0, 1], l = qrot([-q[0], -q[1], -q[2], q[3]], d); return Math.hypot(...l.map((x, i) => Math.max(0, Math.abs(x) - pr.b[i]))) - (pr.ra || 0); }
  return Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) - (pr.ra || .1); }
function check(id) {
  const D = JSON.parse(fs.readFileSync(`out/mesh/${id}_anim.json`)), { C, restP } = buildOf(id), B = C.build(restP), n = D.P.length / 3, P = i => [D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]];
  const frames = [...D.walk, ...D.chase, ...D.idle, ...D.attackSeq];
  const skin = (F, v) => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (!j) { o = o.map((a, i) => a + x[i] * w); continue; } const fr = F[j - 1], c = D.bones[j - 1].c; const r = qrot(fr, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (c[i] + r[i] + fr[4 + i]) * w); } return o; };
  // 정점마다 가장 가까운 그룹 하나에만(0.04 안)
  const best = new Int32Array(n).fill(-1), bd = new Float32Array(n).fill(.04);
  B.groups.forEach((g, gi) => { const ps = g.prims.filter(p => !p.op && p.a); if (!ps.length) return; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; ps.forEach(p => { const a = Gp(p.a), r = (p.ra || .2) + (p.b && p.t === 2 ? Math.max(...p.b) : 0) + .1; [a, p.b && p.t === 0 ? Gp(p.b) : a].forEach(x => x.forEach((v, i) => { lo[i] = Math.min(lo[i], v - r); hi[i] = Math.max(hi[i], v + r); })); });
    for (let v = 0; v < n; v++) { const p = P(v); if (p.some((x, i) => x < lo[i] || x > hi[i])) continue; for (const pr of ps) { const d = dist(p, pr); if (d < bd[v]) { bd[v] = d; best[v] = gi; } } } });
  const out = [];
  B.groups.forEach((g, gi) => { let V = []; for (let v = 0; v < n; v++) if (best[v] === gi) V.push(v); if (V.length < 12) return; if (V.length > 300) V = V.filter((_, k) => k % Math.ceil(V.length / 300) === 0);
    const c0 = [0, 1, 2].map(i => V.reduce((s, v) => s + P(v)[i], 0) / V.length); let worst = 0;
    for (const F of frames) { const Q = V.map(v => skin(F, v)), c1 = [0, 1, 2].map(i => Q.reduce((s, q) => s + q[i], 0) / V.length), A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      V.forEach((v, k) => { const a = P(v).map((x, i) => x - c0[i]), b = Q[k].map((x, i) => x - c1[i]); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += b[i] * a[j]; }); const R = bestRot(A);
      V.forEach((v, k) => { const a = P(v).map((x, i) => x - c0[i]); worst = Math.max(worst, Math.hypot(...[0, 1, 2].map(i => R[i][0] * a[0] + R[i][1] * a[1] + R[i][2] * a[2] + c1[i] - Q[k][i]))); }); }
    const ps = g.prims.filter(p => !p.op && p.a), box = ps.filter(p => p.t === 2).length / ps.length;
    out.push([gi, worst, box, V.length, g.name || '']); });
  return out;
}
module.exports = { check };
if (require.main === module) { const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(require('./meshids.json'));
  for (const id of ids) try { for (const [g, w, box, nv, nm] of check(id)) console.log(id, g, w.toFixed(2), box.toFixed(2), nv, nm); } catch (e) { console.log(id, 'err', e.message); } }
