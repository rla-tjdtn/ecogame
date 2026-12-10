// 흰 면 찾기: 덮침(또는 지정 묶음) 장면에서 쉬는 자세와 법선이 뒤집힌 삼각형 — node qa-flips.js out/mesh/<id>_anim.json [attackSeq|chase|walk|idle]
// triangles whose normal flips (dot<0 vs rest) in given frame set: node flips.js anim.json [set]
const fs=require('fs');const D=JSON.parse(fs.readFileSync(process.argv[2]));const SET=process.argv[3]||'attackSeq';
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
const P=i=>[D.P[i*3],D.P[i*3+1],D.P[i*3+2]];
const skin = (F, v) => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (j === 0) { o = o.map((a, i) => a + x[i] * w); continue; } const f = F[j - 1], c = D.bones[j - 1].c; const r = qrot(f, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (r[i] + c[i] + f[4 + i]) * w); } return o; };
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],L=a=>Math.hypot(...a);
const T=D.BT||D.T;const out=new Map();
(D[SET]||[]).forEach((F,fi)=>{const S=new Map();const sk=v=>{if(!S.has(v))S.set(v,skin(F,v));return S.get(v)};for(let t=0;t<T.length;t+=3){const a=T[t],b=T[t+1],c=T[t+2];const n0=cr(sub(P(b),P(a)),sub(P(c),P(a)));const A0=L(n0);if(A0<1e-6)continue;const n1=cr(sub(sk(b),sk(a)),sub(sk(c),sk(a)));const d=dot(n0,n1)/(A0*(L(n1)||1e-9));if(d<0){const k=t/3;const e=out.get(k)||{n:0,frames:[],v:[a,b,c],area:A0/2};e.n++;e.frames.push(fi);out.set(k,e);}}});
const L2=[...out.entries()].sort((x,y)=>y[1].area-x[1].area);let area=0;for(const [,e] of L2)area+=e.area;
console.log(SET,'flipped tris',L2.length,'rest area',area.toFixed(3));
for(const [k,e] of L2.slice(0,12)){const c=[0,1,2].map(i=>(e.v.reduce((s,v)=>s+D.P[v*3+i],0)/3).toFixed(2));console.log('tri',k,'at',c.join(','),'area',e.area.toFixed(4),'frames',e.frames.join(''),e.v.map(v=>D.J[v*4]+(D.bones[D.J[v*4]-1]&&D.bones[D.J[v*4]-1].part||'')+':'+D.W[v*4].toFixed(2)).join(' '));}
