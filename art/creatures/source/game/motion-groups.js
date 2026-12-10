// 특징 동작 만들 때 쓰는 부위 목록: node motion-groups.js <id>
//   디자인 그룹마다 번호 · 어느 부품 함수가 만들었는지(anat.arm / leg / head … 또는 디자인 본문) · 도형 수 · 가운데 · 첫 도형 시작점(뿌리) · 범위
//   (쉬는 자세 기준, 시안 좌표: 앞 +z, 위 +y, 괴물 왼쪽 +x) → motion/<id>.js 에서 U.G(번호) 로 고른다
const path = require('path');
const { CFG } = require('./bake.js');
const SRC = path.join(__dirname, '..');
const META = Object.assign({}, require(path.join(SRC, 'set1/meta.js')), require(path.join(SRC, 'set2/meta2.js')), require(path.join(SRC, 'set3/meta3.js')), require(path.join(SRC, 'set4/meta4.js')));
const id = process.argv[2], c = CFG[id]; if (!c) throw new Error('no cfg ' + id);
const fs = require('fs'), FIXD = path.join(__dirname, 'fixes'); for (const f of fs.readdirSync(FIXD)) if (f.endsWith('.json')) { const F = JSON.parse(fs.readFileSync(path.join(FIXD, f), 'utf8')); if (F[id]) Object.assign(c, F[id]); }
const setDir = path.join(SRC, path.dirname(c.mod)), S = require(path.join(setDir, 'sculpt.js')), A = require(path.join(setDir, 'anat.js'));
let tag = [];
for (const k of Object.keys(A)) if (typeof A[k] === 'function') { const f = A[k]; A[k] = function () { tag.push(k); try { return f.apply(this, arguments); } finally { tag.pop(); } }; }
const og = S.Body.prototype.group; S.Body.prototype.group = function (o) { const r = og.call(this, o); this.g.__tag = tag.length ? tag.join('>') : 'design'; return r; };
const C = require(path.join(SRC, c.mod + '.js'));
const m = META[path.basename(c.mod)] || {}, base = { ...(m.hero || (m.poses && m.poses[0] && m.poses[0][1]) || {}) }; const PK = c.phase || 'walk'; delete base[PK];
const restP = { ...base, ...c.walk, [PK]: c.phaseAmp ? (c.phaseBase || 0) : 0 };
const B = C.build(restP);
const f2 = v => v.map(x => x.toFixed(2)).join(',');
console.log(`${id} ${c.name} H=${C.H} groups=${B.groups.length}  (번호 부품 도형수 가운데 뿌리 범위min..max)`);
B.groups.forEach((g, i) => {
  const ps = g.prims.filter(p => !p.op); if (!ps.length) return console.log(i, g.__tag, 'ops only');
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], s = [0, 0, 0];
  for (const p of ps) { const pts = p.t === 0 ? [p.a, p.b] : [p.a]; for (const x of pts) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], x[a]); mx[a] = Math.max(mx[a], x[a]); s[a] += x[a] / pts.length / ps.length; } }
  console.log(String(i).padStart(3), (g.__tag || '?').padEnd(14), String(g.prims.length).padStart(3), 'c', f2(s), 'root', f2(ps[0].a), 'box', f2(mn), '..', f2(mx));
});
