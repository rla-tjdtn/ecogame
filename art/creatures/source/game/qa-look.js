// 시선 추적 검사: 머리 뼈를 플레이어 쪽으로 돌렸을 때(좌우 55°·위아래 22°, 걷기 장면 위에) 머리 둘레 삼각형이 얼마나 늘어나는지
// node qa-look.js [ids]  → id  최대 늘어남  0.12 넘는 삼각형 수  (걷기만 / 걷기+시선)
const fs = require('fs'), path = require('path');
const RIGD = path.join(__dirname, '../../../../src/shared/CreatureRigs');
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qax = (ax, an) => { const s = Math.sin(an / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(an / 2)]; };
const L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function lookOf(id) {
  const f = path.join(RIGD, id + '.luau'); if (!fs.existsSync(f)) return null;
  const s = fs.readFileSync(f, 'utf8'), m = s.match(/look = \{(.*)\}, --/); if (!m) return [];
  return [...m[1].matchAll(/bones = \{([^}]*)\}, pivot = \{([^}]*)\}/g)].map(x => ({ bones: x[1].split(',').map(Number), pivot: x[2].split(',').map(Number) }));
}
function check(id, file) {
  const D = JSON.parse(fs.readFileSync(file || `out/mesh/${id}_anim.json`)), looks = lookOf(id);
  if (!looks || !looks.length) return console.log(id, 'no look');
  const P = i => [D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]];
  // 뼈 자세 F[j] = [qx,qy,qz,qw,tx,ty,tz]: p' = c + q(p - c) + t
  const skin = (F, v) => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (j === 0) { o = o.map((a, i) => a + x[i] * w); continue; } const f = F[j - 1], c = D.bones[j - 1].c; const r = qrot(f, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (c[i] + r[i] + f[4 + i]) * w); } return o; };
  const lookSet = new Set(looks.flatMap(h => h.bones));
  // 이웃 뼈 몫: 머리 뼈와 정점을 나눠 가진 뼈는 그 정점들의 머리 몫 평균만큼 함께 돈다(목에서 부드럽게 이어짐)
  const share = new Map(); if (!process.env.NOSHARE) { const num = new Map(), den = new Map();
    for (let v = 0; v < D.P.length / 3; v++) { let hs = 0; for (let k = 0; k < 4; k++) if (D.W[v * 4 + k] > 0 && lookSet.has(D.J[v * 4 + k])) hs += D.W[v * 4 + k];
      for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w || !j || lookSet.has(j)) continue; num.set(j, (num.get(j) || 0) + w * hs); den.set(j, (den.get(j) || 0) + w); } }
    for (const [j, n] of num) { const f = n / den.get(j); if (f > .02) share.set(j, f); } }
  if (process.env.FALL) { share.clear(); const pv = looks[0].pivot, ds = looks[0].bones.map(k => L(D.bones[k - 1].c, pv)).sort((a, b) => a - b);
    const r0 = Math.max(.25, ds[Math.floor(ds.length * .5)]), r1 = r0 * +process.env.FALL;
    D.bones.forEach((b, i) => { const d = L(b.c, pv), t = Math.min(1, Math.max(0, (r1 - d) / (r1 - r0))), f = t * t * (3 - 2 * t); if (f > .01) share.set(i + 1, f); });
    lookSet.clear(); }
  module.exports.share = share;
  // 머리 뼈 자세에 회전 R(피벗 = 지금 자세로 옮긴 머리 중심)을 덧씌움
  const withLook = (F, yaw, pitch) => { const G = F.map(f => f.slice()); const R = qmul(qax([1, 0, 0], pitch), qax([0, 1, 0], yaw));
    const turn = (k, Rq, pA) => { const f = F[k - 1], c = D.bones[k - 1].c; const q2 = qmul(Rq, f); const cur = c.map((x, i) => x + f[4 + i] - pA[i]), rc = qrot(Rq, cur); G[k - 1] = [q2[0], q2[1], q2[2], q2[3], pA[0] + rc[0] - c[0], pA[1] + rc[1] - c[1], pA[2] + rc[2] - c[2]]; };
    { const h = looks[0], b0 = h.bones[0] - 1, f0 = F[b0], c0 = D.bones[b0].c, pA = qrot(f0, h.pivot.map((x, i) => x - c0[i])).map((x, i) => x + c0[i] + f0[4 + i]);
      for (const [j, f] of share) turn(j, qmul(qax([1, 0, 0], pitch * f), qax([0, 1, 0], yaw * f)), pA); }
    if (!process.env.FALL) for (const h of looks) { const b0 = h.bones[0] - 1, f0 = F[b0], c0 = D.bones[b0].c; const pv = h.pivot.map((x, i) => x); const pA = qrot(f0, pv.map((x, i) => x - c0[i])).map((x, i) => x + c0[i] + f0[4 + i]);
      for (const k of h.bones) { const f = F[k - 1], c = D.bones[k - 1].c; const q2 = qmul(R, f); // 새 자리: pA + R(c + f.t - pA) - c
        const cur = c.map((x, i) => x + f[4 + i] - pA[i]), rc = qrot(R, cur); G[k - 1] = [q2[0], q2[1], q2[2], q2[3], pA[0] + rc[0] - c[0], pA[1] + rc[1] - c[1], pA[2] + rc[2] - c[2]]; } }
    return G; };
  // 머리 쪽 삼각형만(머리 뼈를 조금이라도 따르는 정점이 있는 것)
  const T = D.BT || D.T, tris = []; const inLook = v => { for (let k = 0; k < 4; k++) if (D.W[v * 4 + k] > 0 && (lookSet.has(D.J[v * 4 + k]) || share.has(D.J[v * 4 + k]))) return true; return false; };
  for (let t = 0; t < T.length; t += 3) if (inLook(T[t]) || inLook(T[t + 1]) || inLook(T[t + 2])) tris.push(t);
  let worst = null; const stat = F => { const S = new Map(), sk = v => { if (!S.has(v)) S.set(v, skin(F, v)); return S.get(v); }; let mx = 0, n = 0;
    for (const t of tris) { const a = T[t], b = T[t + 1], c = T[t + 2]; for (const [x, y] of [[a, b], [b, c], [c, a]]) { const r = L(P(x), P(y)), g = L(sk(x), sk(y)), d = g - r; if (d > mx) mx = d; if (!worst || d > worst.d) worst = { d, x, y }; if (d > .12) { n++; break; } } } return [mx, n]; };
  let base = [0, 0], lk = [0, 0];
  for (const F of [...D.walk, ...D.chase]) { const s0 = stat(F); base = [Math.max(base[0], s0[0]), Math.max(base[1], s0[1])];
    const YA = +(process.env.YAW || 55) * Math.PI / 180, PA = +(process.env.PITCH || 22) * Math.PI / 180; for (const [y, p] of [[YA, PA], [-YA, PA], [YA, -PA], [-YA, -PA]]) { const s1 = stat(withLook(F, y, p)); lk = [Math.max(lk[0], s1[0]), Math.max(lk[1], s1[1])]; } }
  if (process.env.WHERE && worst) { const ws = v => { const o = []; for (let k = 0; k < 4; k++) if (D.W[v * 4 + k] > 0) o.push(D.J[v * 4 + k] + (lookSet.has(D.J[v * 4 + k]) ? '*' : '') + ':' + D.W[v * 4 + k].toFixed(2)); return o.join(' '); }; console.log('  worst', worst.d.toFixed(2), 'at', P(worst.x).map(x => x.toFixed(2)).join(','), '[', ws(worst.x), '] - [', ws(worst.y), '] pivot', looks[0].pivot.join(',')); }
  console.log(id.padEnd(6), 'headTris', String(tris.length).padStart(6), '| walk max', base[0].toFixed(2), 'n', String(base[1]).padStart(5), '| +look max', lk[0].toFixed(2), 'n', String(lk[1]).padStart(5));
}
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(RIGD).filter(f => f.endsWith('.luau')).map(f => f.slice(0, -5)).filter(id => fs.existsSync(`out/mesh/${id}_anim.json`));
for (const id of ids) try { check(id); } catch (e) { console.log(id, 'err', e.message); }
