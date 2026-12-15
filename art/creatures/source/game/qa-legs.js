// 다리·발 움직임 검사: 바닥 가까운 정점(쉬는 자세 y<0.35)이 걷기·뛰기 장면에서 얼마나 움직이는지
// 보폭(앞뒤·옆 이동 폭)·발 들림(위아래 폭) 중앙값·상위 10%, 거의 안 움직이는 발 비율, 바닥 뚫음(가장 낮은 y)
// node qa-legs.js <anim.json> → "보폭 중앙 상위 | 들림 | 멈춘비율 | 최저y"
const fs = require('fs');
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
function measure(D, kinds = ['walk', 'chase']) {
  const n = D.P.length / 3, P = i => [D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]];
  const skin = (F, v) => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (!j) { o = o.map((a, i) => a + x[i] * w); continue; } const fr = F[j - 1], c = D.bones[j - 1].c; const r = qrot(fr, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (c[i] + r[i] + fr[4 + i]) * w); } return o; };
  let V = []; for (let v = 0; v < n; v++) if (D.P[v * 3 + 1] < .35) V.push(v); if (V.length > 600) V = V.filter((_, k) => k % Math.ceil(V.length / 600) === 0);
  const out = {};
  for (const k of kinds) { const F = D[k]; const st = [], lf = []; let miny = 1e9;
    for (const v of V) { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const f of F) { const p = skin(f, v); p.forEach((x, i) => { lo[i] = Math.min(lo[i], x); hi[i] = Math.max(hi[i], x); }); }
      st.push(Math.hypot(hi[0] - lo[0], hi[2] - lo[2])); lf.push(hi[1] - lo[1]); miny = Math.min(miny, lo[1]); }
    const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)] || 0; };
    out[k] = { stride: q(st, .5), strideHi: q(st, .9), lift: q(lf, .9), still: st.filter(x => x < .05).length / Math.max(1, st.length), miny, nv: V.length }; }
  return out;
}
module.exports = { measure };
if (require.main === module) { const D = JSON.parse(fs.readFileSync(process.argv[2])); const r = measure(D);
  console.log(Object.entries(r).map(([k, x]) => `${k} 보폭 ${x.stride.toFixed(2)}/${x.strideHi.toFixed(2)} 들림 ${x.lift.toFixed(2)} 멈춤 ${(x.still * 100).toFixed(0)}% 최저 ${x.miny.toFixed(2)}`).join(' | ')); }
