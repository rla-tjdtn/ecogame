// 몸에 붙은 물건이 휘는지: 물건 정점이 장면마다 강체에서 얼마나 벗어나는지(최대, 단위 스터드)  node qa-objects.js <anim.json> <id>
const fs = require('fs'), { bestRot } = require('./qa-slime.js');
const HR = require('./head-rigid.js');
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
const [file, id] = process.argv.slice(2), D = JSON.parse(fs.readFileSync(file)), S = HR.prep(id, D);
const P = i => [D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]];
const skin = (F, v) => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (!j) { o = o.map((a, i) => a + x[i] * w); continue; } const fr = F[j - 1], c = D.bones[j - 1].c; const r = qrot(fr, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (c[i] + r[i] + fr[4 + i]) * w); } return o; };
const out = [];
for (const G of S.regions) { const V = G.core.filter(v => G.fv[v] > .99); let worst = 0;
  for (const F of [...D.walk, ...D.chase, ...D.idle, ...D.attackSeq]) { const Q = V.map(v => skin(F, v)), c0 = [0, 1, 2].map(i => V.reduce((s, v) => s + P(v)[i], 0) / V.length), c1 = [0, 1, 2].map(i => Q.reduce((s, q) => s + q[i], 0) / V.length);
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; V.forEach((v, k) => { const a = P(v).map((x, i) => x - c0[i]), b = Q[k].map((x, i) => x - c1[i]); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += b[i] * a[j]; }); const R = bestRot(A);
    V.forEach((v, k) => { const a = P(v).map((x, i) => x - c0[i]), ra = [0, 1, 2].map(i => R[i][0] * a[0] + R[i][1] * a[1] + R[i][2] * a[2] + c1[i]); worst = Math.max(worst, Math.hypot(...ra.map((x, i) => x - Q[k][i]))); }); }
  out.push(G.name + ' ' + worst.toFixed(2)); }
console.log(id.padEnd(6), out.join(' | '));
