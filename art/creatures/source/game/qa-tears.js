// 찢어짐 검사: 모든 장면에서 가장 많이 늘어난 몸 삼각형(가운데·뼈·부품) — node qa-tears.js out/mesh/<id>_anim.json
// worst-growing body triangles over all frames: node tears.js <anim.json>
const fs=require('fs');const D=JSON.parse(fs.readFileSync(process.argv[2]));
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
const P=i=>[D.P[i*3],D.P[i*3+1],D.P[i*3+2]];
const skin = (F, v) => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (j === 0) { o = o.map((a, i) => a + x[i] * w); continue; } const f = F[j - 1], c = D.bones[j - 1].c; const r = qrot(f, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (r[i] + c[i] + f[4 + i]) * w); } return o; };
const T=D.BT||D.T;const frames=[...D.walk.map((F,i)=>['walk'+i,F]),...D.chase.map((F,i)=>['chase'+i,F]),...(D.attackSeq||[]).map((F,i)=>['atk'+i,F]),...(D.idle||[]).map((F,i)=>['idle'+i,F])];
const L=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const res=[];for(const [nm,F] of frames){const S=new Map();const sk=v=>{if(!S.has(v))S.set(v,skin(F,v));return S.get(v)};for(let t=0;t<T.length;t+=3){const a=T[t],b=T[t+1],c=T[t+2];const r=Math.max(L(P(a),P(b)),L(P(b),P(c)),L(P(c),P(a)));const g=Math.max(L(sk(a),sk(b)),L(sk(b),sk(c)),L(sk(c),sk(a)));if(g-r>.12)res.push([g-r,nm,t/3,[a,b,c]]);}}
res.sort((x,y)=>y[0]-x[0]);const seen=new Set();let n=0;const all=new Set(res.map(r=>r[2])),big=new Set(res.filter(r=>r[0]>.5).map(r=>r[2]));
for(const [d,nm,t,vs] of res){if(seen.has(t))continue;seen.add(t);const c=[0,1,2].map(k=>(vs.reduce((s,v)=>s+D.P[v*3+k],0)/3).toFixed(2));console.log(d.toFixed(2),nm,'tri',t,'at',c.join(','),vs.map(v=>D.J[v*4]+(D.bones[D.J[v*4]-1]&&D.bones[D.J[v*4]-1].part||'')+':'+D.W[v*4].toFixed(2)).join(' '));if(++n>=(+process.env.TOP||15))break;}
console.log('tris growing >0.12:',all.size,'>0.5:',big.size,'of',T.length/3);
