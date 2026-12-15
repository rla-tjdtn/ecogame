// 머리 한 덩어리로(출렁임 없앰): 장면마다 머리 정점에 가장 잘 맞는 강체 변환을 구해, 머리를 잡은 뼈들을 그 변환으로 맞춘다
// (목 쪽 뼈는 머리 몫만큼만 → 이음매 부드럽게). 메시·뼈 자리·무게는 그대로, 프레임(뼈 Transform)만 바뀐다 → 메시 다시 올릴 필요 없음.
// node head-rigid.js [ids]  — src/shared/CreatureRigs/<id>.luau(게임에 있는 것)와 out/rigs/<id>.luau(올리기 전)를 함께,
//   뼈가 out/mesh/<id>_anim.json 과 같은 파일만 고친다. anim.json 프레임도 같이 고친다(미리보기·검사용).
const fs = require('fs'), path = require('path');
const { bestRot, headOf } = require('./qa-slime.js');
// 고개 흔들림 줄임: 머리 회전(쉬는 자세 대비)을 장면 종류별로 이만큼만 남긴다(덮침은 그대로)
const HBK = +(process.env.HBK || 1); // 뼈 머리 몫 키움(머리와 목에 걸친 뼈도 머리 쪽으로 — 머리 안 찌그러짐이 목 아래로 밀려난다)
const DAMP = { walk: .5, idle: .5, chase: .65, attackSeq: 1, attack: 1 };
const LIVE = path.join(__dirname, '../../../../src/shared/CreatureRigs'), STAGE = path.join(__dirname, 'out/rigs');
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
const m2q = m => { const tr = m[0][0] + m[1][1] + m[2][2]; let x, y, z, w;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; w = s / 4; x = (m[2][1] - m[1][2]) / s; y = (m[0][2] - m[2][0]) / s; z = (m[1][0] - m[0][1]) / s; }
  else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; w = (m[2][1] - m[1][2]) / s; x = s / 4; y = (m[0][1] + m[1][0]) / s; z = (m[0][2] + m[2][0]) / s; }
  else if (m[1][1] > m[2][2]) { const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; w = (m[0][2] - m[2][0]) / s; x = (m[0][1] + m[1][0]) / s; y = s / 4; z = (m[1][2] + m[2][1]) / s; }
  else { const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; w = (m[1][0] - m[0][1]) / s; x = (m[0][2] + m[2][0]) / s; y = (m[1][2] + m[2][1]) / s; z = s / 4; }
  const n = Math.hypot(x, y, z, w); return [x / n, y / n, z / n, w / n]; };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(x => -x); d = -d; }
  if (d > .9995) { const r = a.map((x, i) => x + (b[i] - x) * t), n = Math.hypot(...r); return r.map(x => x / n); }
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s; return a.map((x, i) => x * wa + b[i] * wb); };
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const R6 = x => +x.toFixed(4);
// 몸에 붙은 물건(책상·의자·가방·욕조·엔진·릴·사다리 …): 절대 움직이지 않는다(디자인 그룹 번호, motion/<id>.js 그룹 설명)
const OBJK = +(process.env.OBJK || 2.5); // 물건 뼈 몫 키움: 무게 절반 가까이가 물건에 실린 뼈는 물건을 그대로 따른다
const R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
const OBJECTS = {
  k10s2: [{ g: [0, 1, 23, 41, 42, 64, 84, 85, 107, 124, 125, 169], rigid: true }], // 관객석 의자 넷·팔걸이: 한 덩어리(안 휨), 앉은 넷이 흔들림
  // 실제 물건처럼: 기계·딱딱한 것은 마디마다 한 덩어리(관절에서만 꺾임), 줄·사슬·실은 매단 곳에서 늦게 따라 흔들림
  k4h2: [{ g: [22, 60, 72], perPrim: true }, { g: [24, 25, 26, 27], rigid: true }, { g: [28, 29, 30, 31], rigid: true }, { g: [32, 33, 34, 35], rigid: true }, { g: [36, 37, 38, 39], rigid: true }, { g: [40, 41, 42, 43], rigid: true }, { g: [44, 45, 46, 47], rigid: true }, { g: [48, 49, 50, 51], rigid: true }, { g: [61], rigid: true }, { g: [62], rigid: true }, { g: [63], rigid: true }, { g: [73], rigid: true }, { g: [74], rigid: true }, { g: [75], rigid: true }], // 수술등: 관절 목·관절 팔(마디마다), 등불 일곱, 집게·메스
  k8s4: [{ g: [7, 8], rigid: true }, { g: [12, 13], rigid: true }, { g: [22, 23], rigid: true }, { g: [25, 26], rigid: true }, { g: [35, 36], rigid: true }, { g: [38, 39], rigid: true }, { g: [41], rigid: true }, { g: [43, 44], rigid: true }, { g: [46, 47], rigid: true }, { g: [49], rigid: true }], // 인형: 위팔·아래팔·넓적다리·정강이·발(공 관절에서만 꺾임)
  k1h2: [{ g: [22], rigid: true }, { g: [23], rigid: true }, { g: [24], rigid: true }, { g: [25], rigid: true }, { g: [26], rigid: true }, { g: [27], rigid: true }, { g: [28], rigid: true }, { g: [29], rigid: true }, { g: [30], rigid: true }, { g: [31], rigid: true }, { g: [32], rigid: true }, { g: [33], rigid: true }, { g: [34], rigid: true }, { g: [35], rigid: true }, { g: [36], rigid: true }, { g: [37], rigid: true }, { g: [38], rigid: true }, { g: [39], rigid: true }, { g: [40], rigid: true }, { g: [41], rigid: true }, { g: [42], rigid: true }, { g: [43], rigid: true }, { g: [44], rigid: true }, { g: [45], rigid: true }, { g: [46], rigid: true }, { g: [47], rigid: true }, { g: [53], rope: true, lag: 0.6, root: 0.5 }, { g: [54], rope: true, lag: 0.6, root: 0.5 }, { g: [55], rope: true, lag: 0.6, root: 0.5 }, { g: [56], rope: true, lag: 0.6, root: 0.5 }, { g: [57], rope: true, lag: 0.6, root: 0.5 }, { g: [58], rope: true, lag: 0.6, root: 0.5 }, { g: [59], rope: true, lag: 0.6, root: 0.5 }, { g: [60], rope: true, lag: 0.6, root: 0.5 }, { g: [61], rope: true, lag: 0.6, root: 0.5 }], // 척추뼈 하나하나, 늘어진 줄
  k2h1: [{ g: [37, 38], rigid: true }, { g: [39], rope: true }], // 갈고리, 비닐 끈
  k10h1: [{ g: [77], rigid: true }, { g: [78], rigid: true }, { g: [80], rigid: true }, { g: [81], rigid: true }], // 갈고리 넷
  k4h1: [{ g: [43, 44, 45], rigid: true }], // 주사기
  k7s2: [{ g: [15], rigid: true }, { g: [17], rigid: true }, { g: [19], rigid: true }, { g: [21], rigid: true }, { g: [23], rigid: true }, { g: [28], rigid: true }, { g: [30], rigid: true }, { g: [32], rigid: true }, { g: [34], rigid: true }, { g: [36], rigid: true }], // 분필
  k6h1: [{ g: [270], rigid: true }, { g: [271], rigid: true }, { g: [272], rigid: true }, { g: [273], rigid: true }, { g: [274], rigid: true }, { g: [275], rigid: true }, { g: [276], rigid: true }, { g: [277], rigid: true }, { g: [278], rigid: true }], // 부채 살
  k2s2: [{ g: [29], rigid: true }, { g: [30], rigid: true }, { g: [31], rigid: true }, { g: [32], rigid: true }, { g: [70], rigid: true }, { g: [71], rigid: true }, { g: [72], rigid: true }, { g: [73], rigid: true }, { g: [74], rigid: true }], // 날·못
  k9h2: [{ g: [46], rigid: true }], // 유리 조각
  k8s1: [{ g: [122, 123], rope: true }], // 끌리는 실과 바늘
  k4s3: [{ g: [45], rope: true }], // 골반 끈
  k2s1: [{ g: [170], rigid: true }], // 꼬리표
  k8h2: [{ g: [47, 48, 49, 50, 51, 52], rigid: true }], // 산책 줄 손잡이
  k4s1: [{ g: [32], rigid: true }, { g: [53], rope: true }], // 휠체어 틀(한 덩어리, 안 휨) — 바퀴 둘은 따로 떨어진 부품(웨이트 분리)이라 디자인대로 굴러감, 링거 줄
  k7h2: [{ g: R(19, 23), rigid: true, part: 'P1' }, { g: [50], rigid: true }], // 등에 진 책상: 따로 떨어진 부품(웨이트 분리) + 한 덩어리(안 휨) — 몸통·팔다리는 원래 동작 그대로
  k6s1: [{ g: [0, 1, 4, 5, 6, 7], rigid: true }, { g: [2, 3], rigid: true }, { g: [56], rigid: true }], // 여행가방 몸·뚜껑(열고 닫힘)·짐표: 각각 한 덩어리 — 다리(따로 떨어진 부품)는 원래 동작 그대로
  k6s3: [{ g: R(0, 3), rigid: true }], // 욕조: 한 덩어리
  k6h2: [{ g: R(60, 65), rigid: true }, { g: R(47, 50), rigid: true }], // 손에 든 가방·열쇠: 한 덩어리로 손 따라
  k7h1: [{ g: R(28, 30), rigid: true, part: 'P3' }], // 책가방: 따로 떨어진 부품 + 한 덩어리
  k8h3: [{ g: R(17, 28), rigid: true }], // 사다리: 한 덩어리
  k8s2: [{ g: R(0, 2), rigid: true, part: 'P1' }, { g: [48], rigid: true }, { g: [50], rope: true }], // 흔들목마 활대·가로대(따로 떨어진 부품 + 한 덩어리로 흔들림), 재갈, 고삐
  k9s4: [{ g: R(19, 30), rigid: true, part: 'P3' }, { g: [38, 39], rigid: true, part: 'P4' }, { g: [49, 50], rigid: true }, { g: [51, 52], rigid: true }, { g: [53, 54], rigid: true }, { g: [55, 56], rigid: true }, { g: [73], rope: true }], // 엔진·보닛 판(따로 떨어진 부품)·배기관 넷: 한 덩어리씩, 쇠사슬
  k10s3: [{ g: R(19, 23), rigid: true }, { g: R(24, 28), rigid: true }, { g: [31, 40], rigid: true }, { g: [32, 33], rigid: true }, { g: [41, 42], rigid: true }], // + 영사기 몸통·렌즈·손잡이 // 필름 릴 둘: 돌며 움직임(휘지만 않게). 필름 띠는 자유롭게 움직임
  k7s3: [{ g: R(0, 5), rigid: true }, { g: [7], rigid: true }, { g: [14], rigid: true }, { g: [23], rigid: true }, { g: [40], rigid: true }, { g: [47], rigid: true }, { g: [64], rigid: true }, { g: [71], rigid: true }, { g: [78], rigid: true }, { g: [87], rigid: true }], // 풍금 몸·건반(멈춤), 파이프 아홉(단단히)
  k2h2: [{ g: R(20, 39), rigid: true }, { g: R(107, 109), rigid: true }], // 선반·가격표: 한 덩어리씩
  k7s1: [{ g: [78], rigid: true }, { g: [28], rigid: true }, { g: [27], rigid: true }], // + 경첩 // 받침대 쇠막대·가슴판: 몸 따라 움직이되 휘지 않게(쇠막대에 괴물을 고정하면 걷는 다리가 바뀌었다)
  k9s2: [{ g: [0], rigid: true }, { g: [49], rope: true }], // 배관(발가락이 감아 들고 다님 — 휘지 않게), 늘어진 붉은 끈
};
// 디자인 도형까지 거리(게임 좌표): 0 캡슐, 2 둥근 상자, 그 밖은 구
function primDist(p, pr, Gp) {
  const a = Gp(pr.a);
  if (pr.t === 0) { const b = Gp(pr.b), ab = [0, 1, 2].map(i => b[i] - a[i]), ap = [0, 1, 2].map(i => p[i] - a[i]), L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    const t = L2 ? Math.min(1, Math.max(0, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2)) : 0, r = (pr.ra || 0) + ((pr.rb ?? pr.ra ?? 0) - (pr.ra || 0)) * t;
    return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) - r; }
  if (pr.t === 2) { // 상자: 가운데 a, 반크기 b, 회전 q(디자인 좌표) → 게임 좌표 점을 디자인으로 되돌려 잰다
    const d = Gp(p).map((x, i) => x - pr.a[i]), q = pr.q || [0, 0, 0, 1], qi = [-q[0], -q[1], -q[2], q[3]], l = qrot(qi, d);
    const e = l.map((x, i) => Math.max(0, Math.abs(x) - pr.b[i])); return Math.hypot(...e) - (pr.ra || 0); }
  return Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) - (pr.ra || (pr.b && Math.max(...[].concat(pr.b))) || .1);
}
// 정점 몫 fv 로 강체 구역을 만든다: 뼈 몫(무게 실린 정점 몫 평균, 따로 떨어진 부품은 한 몫), 강체를 맞추는 정점, 기준점
function region(D, P, fv, hc, opt) {
  const n = D.P.length / 3, num = new Float64Array(D.bones.length + 1), den = new Float64Array(D.bones.length + 1);
  for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w || !j) continue; num[j] += w * fv[v]; den[j] += w; }
  const hb = new Float64Array(D.bones.length + 1), hr = new Float64Array(D.bones.length + 1); for (let j = 1; j <= D.bones.length; j++) { hr[j] = den[j] ? num[j] / den[j] : 0; hb[j] = Math.min(1, hr[j] * (opt.k || 1)); }
  const pn = {}, pd = {}; D.bones.forEach((b, i) => { if (!b.part) return; pn[b.part] = (pn[b.part] || 0) + num[i + 1]; pd[b.part] = (pd[b.part] || 0) + den[i + 1]; });
  D.bones.forEach((b, i) => { if (b.part && pd[b.part]) hb[i + 1] = Math.min(1, pn[b.part] / pd[b.part] * (opt.k || 1)); });
  const core = []; for (let v = 0; v < n; v++) { const j = D.J[v * 4]; if (fv[v] > .5 && !(opt.noParts && j && D.bones[j - 1].part)) core.push(v); }
  if (!hc) { hc = [0, 0, 0]; core.forEach(v => { for (let i = 0; i < 3; i++) hc[i] += P(v)[i] / core.length; }); }
  return { fv, hb, hr, core, hc, head: !!opt.head, name: opt.name };
}

// 팔다리 그룹(디자인 anat.leg/foot/arm/hand… 로 만든 그룹): motion-groups.js 출력에서 읽어 out/tags/<id>.json 에 저장
function limbGroups(id) {
  const f = path.join(__dirname, 'out', 'tags', id + '.json'); if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  const out = require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'motion-groups.js'), id], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const gs = []; for (const l of out.split('\n')) { const m = l.match(/^\s*(\d+) (\S+)/); if (m && /(^|>)(leg|foot|arm|hand|finger|toe|claw)/.test(m[2])) gs.push(+m[1]); }
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(gs)); return gs;
}
function prep(id, D0) {
  const D = D0 || JSON.parse(fs.readFileSync(`out/mesh/${id}_anim.json`)), f = headOf(id);
  const n = D.P.length / 3, P = i => [D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]], regions = [];
  const objs = [];
  // 물건: 도형에서 0.04 안은 1, 0.15 까지 줄어듦(물건과 몸 이음매 — 넓으면 물건에 앉은·기댄 몸까지 물건으로 묶인다)
  if (OBJECTS[id]) { const { buildOf, Gp } = require('./game-fx.js'), { C, restP } = buildOf(id), B = C.build(restP);
    const BAND = +(process.env.BAND || .25);
    const fvOf = (gs, band = .15) => { const prims = gs.flatMap(g => (B.groups[g] ? B.groups[g].prims : []).filter(p => !p.op && p.a)), fv = new Float32Array(n);
      for (let v = 0; v < n; v++) { const p = P(v); let d = 1e9; for (const pr of prims) { const x = primDist(p, pr, Gp); if (x < d) d = x; if (d < .04) break; } fv[v] = smooth((band - d) / (band - .04)); } return fv; };
    // 기계 마디: 그룹 안 도형(캡슐) 하나하나를 단단한 마디로(관절에서만 꺾임)
    const primFv = pr => { const fv = new Float32Array(n); for (let v = 0; v < n; v++) { const d = primDist(P(v), pr, Gp); fv[v] = smooth((.12 - d) / (.12 - .03)); } return fv; };
    for (const e of OBJECTS[id]) if (!Array.isArray(e) && e.perPrim) for (const g of e.g) for (const pr of (B.groups[g] ? B.groups[g].prims : []).filter(p => !p.op && p.a && p.t === 0)) {
      const rg = region(D, P, primFv(pr), null, { k: OBJK, name: 'seg ' + g }); rg.rigid = true; if (rg.core.length >= 8) objs.push(rg); }
    for (const e of OBJECTS[id]) { if (!Array.isArray(e) && e.perPrim) continue; const gs = Array.isArray(e) ? e : e.g, fv = fvOf(gs);
      const rg = region(D, P, fv, null, { k: OBJK, name: 'obj ' + gs[0] + '-' + gs[gs.length - 1] });
      // fit: 움직임을 이 그룹들로만 잰다(나머지는 그대로 따라감)
      if (!Array.isArray(e) && e.pin) rg.pin = true;
      if (!Array.isArray(e) && e.rigid) rg.rigid = true;
      // part: 따로 떨어진 부품(bake partOf)이면 그 부품 뼈만 물건 뼈로(가까운 몸 뼈까지 끌어가 굳히면 이음매가 찢어짐)
      // 다른 따로 떨어진 부품(다리·팔 등 bake partOf)의 뼈는 물건 뼈로 끌어오지 않는다 — 물건 둘레 띠가 닿기만 해도 다리 뼈를 굳혀 다리가 덜 움직였다
      { const cnt = {}; rg.core.forEach(v => { const j = D.J[v * 4]; const p = j && D.bones[j - 1].part; if (p) cnt[p] = (cnt[p] || 0) + 1; });
        const own = p => (cnt[p] || 0) >= rg.core.length * .5; // (물건이 곧 그 부품일 때만 그 부품 뼈를 쓴다)
        D.bones.forEach((b, i) => { if (b.part && !own(b.part)) { rg.hb[i + 1] = 0; rg.hr[i + 1] = 0; } });
        rg.core = rg.core.filter(v => { const j = D.J[v * 4]; const p = j && D.bones[j - 1].part; return !p || own(p); }); }
      if (!Array.isArray(e) && e.part) { D.bones.forEach((b, i) => { if (b.part !== e.part) { rg.hb[i + 1] = 0; rg.hr[i + 1] = 0; } }); rg.core = rg.core.filter(v => { const j = D.J[v * 4]; return j && D.bones[j - 1].part === e.part; }); }
      if (!Array.isArray(e) && e.rope && process.env.NOROPE) continue;
      if (!Array.isArray(e) && e.rope) { // 줄·사슬: 매단 곳(가장 높은 점)에서 끝으로 갈수록 움직임을 늦게 따라감
        rg.rope = true; rg.lag = e.lag ?? LAG; const r0 = e.root ?? ROOT0; let top = rg.core[0]; rg.core.forEach(v => { if (P(v)[1] > P(top)[1]) top = v; }); const a = P(top); let L = 1e-3;
        rg.core.forEach(v => { L = Math.max(L, Math.hypot(...P(v).map((x, i) => x - a[i]))); });
        rg.s = D.bones.map(b => { const u = Math.min(1, Math.hypot(...b.c.map((x, i) => x - a[i])) / L); return Math.max(0, (u - r0) / (1 - r0)) ** 1.5; }); } // 매단 뿌리 쪽은 그대로, 끝으로 갈수록 늦게
      if (!Array.isArray(e) && e.fit) { const ff = fvOf(e.fit); rg.core = []; for (let v = 0; v < n; v++) if (ff[v] > .5) rg.core.push(v); rg.fitFv = ff; }
      // 멈춤 몫: 물건 뼈는 완전히 멈춤, 물건에서 BAND 까지 몸은 점점 덜 움직임(몸과 이음매가 찢어지지 않게)
      { const fb = fvOf(gs, (!Array.isArray(e) && e.band) || BAND), num = new Float64Array(D.bones.length + 1), den = new Float64Array(D.bones.length + 1);
        for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w || !j) continue; num[j] += w * fb[v]; den[j] += w; }
        rg.sb = new Float64Array(D.bones.length + 1); for (let j = 1; j <= D.bones.length; j++) { const own = (!Array.isArray(e) && e.own ? rg.hr[j] >= e.own : rg.hb[j] >= .5) ? 1 : 0, b = den[j] ? num[j] / den[j] : 0; rg.sb[j] = Math.max(own, Math.min(1, b)); } }
      if (rg.core.length >= 12) objs.push(rg); } }
  // 머리: 머리 가운데(뒤통수까지 덮는 구)에서 r0 안은 1, r1 까지 줄어듦(목)
  if (f) { const r0 = f.r * .95, r1 = f.r * 1.6, fv = new Float32Array(n);
    for (let v = 0; v < n; v++) { const p = P(v), d = Math.hypot(p[0] - f.c[0], p[1] - f.c[1], p[2] - f.c[2]); fv[v] = smooth((r1 - d) / (r1 - r0)); }
    // 팔다리는 머리에서 뺀다(머리가 바닥 가까운 기는 괴물은 발까지 머리로 묶여 발이 머리째 굳었다)
    { const lg = limbGroups(id); if (lg.length) { const { buildOf, Gp } = require('./game-fx.js'), { C, restP } = buildOf(id), B = C.build(restP); const prims = lg.flatMap(g => (B.groups[g] ? B.groups[g].prims : []).filter(p => !p.op && p.a));
      for (let v = 0; v < n; v++) { if (fv[v] < .01) continue; const p = P(v); let d = 1e9; for (const pr of prims) { const x = primDist(p, pr, Gp); if (x < d) d = x; if (d < .03) break; } fv[v] *= 1 - smooth((.12 - d) / (.12 - .03)); } } }
    regions.push(region(D, P, fv, f.c, { head: true, noParts: true, k: HBK, name: 'head' })); }
  // 물건끼리 뼈를 나눠 가지면 그 뼈는 몫이 가장 큰 물건 하나만 따른다(굴러 도는 바퀴가 틀을 비틀지 않게)
  for (let j = 1; j <= D.bones.length; j++) { let best = -1, bv = 0; objs.forEach((o, k) => { if (o.hb[j] > bv) { bv = o.hb[j]; best = k; } }); objs.forEach((o, k) => { if (k !== best) { o.hb[j] = 0; if (o.sb) o.sb[j] = 0; } }); }
  for (const o of objs.filter(o => !o.rigid)) for (const r of objs.filter(o => o.rigid)) for (let j = 1; j <= D.bones.length; j++) if (r.hb[j] > o.hb[j]) { o.hb[j] = 0; if (o.sb) o.sb[j] = 0; }
  // 줄은 거의 제 것인 뼈만(머리·몸 뼈를 끌고 가지 않게)
  const headR = regions.find(r => r.head);
  for (const o of objs.filter(o => o.rope)) for (let j = 1; j <= D.bones.length; j++) { const raw = o.hr[j]; o.hb[j] = (raw >= .5 && !(headR && headR.hb[j] > .2)) ? Math.min(1, raw) : 0; }
  regions.push(...objs); // 물건은 머리 다음(뼈를 나눠 가지면 물건이 이긴다: 물건은 절대 휘지 않게)
  if (!regions.length) return null;
  return { id, D, P, regions, core: regions[regions.length - 1].core, hb: regions[regions.length - 1].hb };
}
// 구역 정점들의 장면 F 강체 맞춤: p' = q0 (p - c0) + c1
function fitRegion(S, G, F) {
  const { D, P } = S, { core } = G, fv = G.fitFv || G.fv;
  const skin = v => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (j === 0) { o = o.map((a, i) => a + x[i] * w); continue; } const fr = F[j - 1], c = D.bones[j - 1].c; const r = qrot(fr, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (c[i] + r[i] + fr[4 + i]) * w); } return o; };
  let W = 0; const c0 = [0, 0, 0], c1 = [0, 0, 0], Q = core.map(v => skin(v));
  core.forEach((v, k) => { const w = fv[v]; W += w; for (let i = 0; i < 3; i++) { c0[i] += P(v)[i] * w; c1[i] += Q[k][i] * w; } });
  for (let i = 0; i < 3; i++) { c0[i] /= W; c1[i] /= W; }
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; core.forEach((v, k) => { const w = fv[v], a = P(v).map((x, i) => x - c0[i]), b = Q[k].map((x, i) => x - c1[i]); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += w * b[i] * a[j]; });
  return { q0: m2q(bestRot(A)), c0, c1 };
}
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
// 괴물 전체를 첫 물건이 움직인 만큼 되돌린다(물건은 제자리, 몸은 물건에 대해 원래대로 움직임 → 이음매가 새로 늘어나지 않음)
function pinToObject(S, G, F) {
  const { q0, c0, c1 } = fitRegion(S, G, F), qi = [-q0[0], -q0[1], -q0[2], q0[3]];
  return F.map((fr, bi) => { const c = S.D.bones[bi].c, q2 = qmul(qi, fr.slice(0, 4)), w = qrot(qi, [0, 1, 2].map(i => c[i] + fr[4 + i] - c1[i])), t2 = [0, 1, 2].map(i => w[i] + c0[i] - c[i]); return [...q2, ...t2].map(R6); });
}
function fixRegion(S, G, F, damp) {
  const { D, P } = S, { hb, core, hc } = G, fv = G.fitFv || G.fv;
  const skin = v => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (j === 0) { o = o.map((a, i) => a + x[i] * w); continue; } const fr = F[j - 1], c = D.bones[j - 1].c; const r = qrot(fr, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (c[i] + r[i] + fr[4 + i]) * w); } return o; };
  let W = 0; const c0 = [0, 0, 0], c1 = [0, 0, 0], Q = core.map(v => skin(v));
  core.forEach((v, k) => { const w = fv[v]; W += w; for (let i = 0; i < 3; i++) { c0[i] += P(v)[i] * w; c1[i] += Q[k][i] * w; } });
  for (let i = 0; i < 3; i++) { c0[i] /= W; c1[i] /= W; }
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; core.forEach((v, k) => { const w = fv[v], a = P(v).map((x, i) => x - c0[i]), b = Q[k].map((x, i) => x - c1[i]); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += w * b[i] * a[j]; });
  const Rm = bestRot(A), q0 = m2q(Rm);
  // 기준점이 가는 자리(강체 그대로) + 회전만 줄임: p' = q (p - hc) + hc1
  const hc1 = qrot(q0, hc.map((x, i) => x - c0[i])).map((x, i) => x + c1[i]), q = damp < 1 ? slerp([0, 0, 0, 1], q0, damp) : q0;
  return F.map((fr, bi) => { const h = hb[bi + 1]; if (h < .02) return fr; const c = D.bones[bi].c, rc = qrot(q, c.map((x, i) => x - hc[i])), t = rc.map((x, i) => x + hc1[i] - c[i]);
    const qq = slerp(fr.slice(0, 4), q, h), tt = [0, 1, 2].map(i => fr[4 + i] + (t[i] - fr[4 + i]) * h); return [...qq, ...tt].map(R6); });
}
// 장면 종류(kind)별: 물건은 회전 그대로(휘지만 않게), 머리는 DAMP 만큼
// 물건은 절대 움직이지 않는다(쉬는 자세 그대로): 물건 뼈는 몫만큼 움직임을 지운다 → 움직이는 것은 다리·팔·목·머리 같은 몸뿐
const stillRegion = (G, F) => F.map((fr, bi) => { const h = G.sb ? G.sb[bi + 1] : G.hb[bi + 1]; if (h < .02) return fr; const q = slerp(fr.slice(0, 4), [0, 0, 0, 1], h); return [...q, fr[4] * (1 - h), fr[5] * (1 - h), fr[6] * (1 - h)].map(R6); });
// 물건 멈춤(국소 고정): 물건 뼈는 쉬는 자세 그대로(움직임 0). 나머지 뼈(다리·팔·목…)는 붙은 자리 근처 물건 뼈를 멈추느라 되돌린 만큼 같이 되돌린다
// → 물건은 절대 안 움직이고, 몸은 물건에 대해 원래 동작 그대로(이음매가 새로 늘어나지 않음)
const SIG = +(process.env.SIG || .25);
const LOCAL_PIN = new Set(['k7h2', 'k7s3', 'k10s3']);
function freezeObjects(S, F) {
  const { D } = S, nb = D.bones.length, sb = new Float64Array(nb + 1);
  for (const G of S.regions) if (!G.head && !G.rigid && !G.rope) for (let j = 1; j <= nb; j++) sb[j] = Math.max(sb[j], G.sb ? G.sb[j] : G.hb[j]);
  const still = []; for (let j = 1; j <= nb; j++) if (sb[j] >= .99) still.push(j);
  if (!still.length) return F;
  // 세계 변환 p -> R p + u 로: 뼈 프레임 [q, t] (가운데 c): u = c + t - q c
  const W = (fr, c) => { const q = fr.slice(0, 4), qc = qrot(q, c); return { q, u: [0, 1, 2].map(i => c[i] + fr[4 + i] - qc[i]) }; };
  const inv = T => { const qi = [-T.q[0], -T.q[1], -T.q[2], T.q[3]], u = qrot(qi, T.u); return { q: qi, u: u.map(x => -x) }; };
  const comp = (A, B) => ({ q: qmul(A.q, B.q), u: qrot(A.q, B.u).map((x, i) => x + A.u[i]) }); // A∘B
  const C = new Map(); for (const b of still) C.set(b, inv(W(F[b - 1], D.bones[b - 1].c)));
  const cs = still.map(b => D.bones[b - 1].c);
  return F.map((fr, bi) => {
    const j = bi + 1, c = D.bones[bi].c;
    if (sb[j] >= .99) return [0, 0, 0, 1, 0, 0, 0];
    // 가까운 물건 뼈들의 되돌림을 섞는다(가장 가까운 것 기준 SIG 안쪽이 주로)
    const ds = cs.map(x => Math.hypot(x[0] - c[0], x[1] - c[1], x[2] - c[2])), dmin = Math.min(...ds);
    let qa = [0, 0, 0, 0], ua = [0, 0, 0], ws = 0; const q0 = C.get(still[ds.indexOf(dmin)]).q;
    ds.forEach((d, k) => { const w = Math.exp(-(((d - dmin) / SIG) ** 2)); if (w < 1e-3) return; const T = C.get(still[k]); const sg = (T.q[0] * q0[0] + T.q[1] * q0[1] + T.q[2] * q0[2] + T.q[3] * q0[3]) < 0 ? -1 : 1; for (let i = 0; i < 4; i++) qa[i] += T.q[i] * w * sg; for (let i = 0; i < 3; i++) ua[i] += T.u[i] * w; ws += w; });
    const ql = Math.hypot(...qa); const Cj = { q: qa.map(x => x / ql), u: ua.map(x => x / ws) };
    const N = comp(Cj, W(fr, c)), t = [0, 1, 2].map(i => N.u[i] + qrot(N.q, c)[i] - c[i]);
    let out = [...N.q, ...t];
    if (sb[j] > .01) { const h = sb[j], q = slerp(out.slice(0, 4), [0, 0, 0, 1], h); out = [...q, ...out.slice(4).map(x => x * (1 - h))]; }
    return out.map(R6);
  });
}
function fixFrame(S, F, damp = 1) {
  // 몸통이 물건에 맞춰 휘던 괴물(책상 진 등·풍금 몸·필름 릴)은 국소 고정, 나머지는 괴물 전체를 물건에 맞춰 되돌림(찢어짐 검사로 고름)
  for (const G of S.regions) if (G.head) F = fixRegion(S, G, F, damp);
  for (const G of S.regions) if (G.rigid && !G.rope) F = fixRegion(S, G, F, 1); // 움직이는 물건(필름 릴·뚜껑·가격표·쇠막대): 한 덩어리로만
  if (!S.regions.some(G => !G.head && !G.rigid && !G.rope)) return F;
  if (LOCAL_PIN.has(S.id)) return freezeObjects(S, F);
  const objs = S.regions.filter(G => !G.head && !G.rigid && !G.rope);
  if (objs.length) F = pinToObject(S, objs.find(G => G.pin) || objs[0], F);
  for (const G of objs) F = stillRegion(G, F); // 남은 휨(물건끼리·물건 안)만 지움
  return F;
}
const f7 = fr => '{ ' + fr.map(b => '{' + b.join(',') + '}').join(', ') + ' }';
function fixLuau(file, S, src) {
  let s = fs.readFileSync(file, 'utf8');
  const bm = s.match(/\tbones = \{ (.*) \},\n/); if (!bm) return 'no bones';
  const bc = [...bm[1].matchAll(/\{ ([^}]*) \}/g)].map(m => m[1].split(',').map(Number));
  if (bc.length !== S.D.bones.length || bc.some((c, i) => c.some((x, k) => Math.abs(x - S.D.bones[i].c[k]) > 2e-3))) return 'bones differ — skip';
  const parse = str => [...str.matchAll(/\{([-0-9.e,]+)\}/g)].map(m => m[1].split(',').map(Number));
  // 한 줄짜리 프레임: "\tattack = { ... },"  그리고 목록 안 "\t\t{ ... },"
  let nfr = 0, blk = null; let cnt = {};
  const lines = s.split('\n'), A = { walk: [], chase: [], idle: [], attackSeq: [] };
  for (const line of lines) { const b = line.match(/^\t(idle|attackSeq|walk|chase) = \{$/); if (b) { blk = b[1]; continue; }
    let m = line.match(/^(\tattack = )(\{ \{.*\} \})(,)$/); if (m) { A.attack = parse(m[2]); continue; }
    if (blk) { m = line.match(/^(\t\t)(\{ \{.*\} \})(,)$/); if (m) { A[blk].push(parse(m[2])); continue; } if (/^\t\},?$/.test(line)) blk = null; } }
  const SRC = src || A; if (src && A.attack === undefined) return 'no frames';
  const O = fixAll(S, { walk: SRC.walk, chase: SRC.chase, idle: SRC.idle, attackSeq: SRC.attackSeq, attack: SRC.attack });
  blk = null; cnt = {};
  s = lines.map(line => { const b = line.match(/^\t(idle|attackSeq|walk|chase) = \{$/); if (b) { blk = b[1]; cnt[blk] = 0; return line; }
    let m = line.match(/^(\tattack = )(\{ \{.*\} \})(,)$/), kind = 'attack', idx = 0; if (!m && blk) { m = line.match(/^(\t\t)(\{ \{.*\} \})(,)$/); kind = blk; idx = m ? cnt[blk]++ : 0; }
    if (!m) { if (/^\t\},?$/.test(line)) blk = null; return line; }
    let F = parse(m[2]); if (F.length !== S.D.bones.length) return line;
    nfr++; return m[1] + f7(kind === 'attack' ? O.attack : O[kind][idx]) + m[3]; }).join('\n');
  if (!s.includes('머리 한 덩어리')) s = s.replace(/^(--!strict\n)/, '$1-- (head-rigid.js: 머리 한 덩어리로 프레임 보정됨)\n');
  fs.writeFileSync(file, s); return 'frames ' + nfr;
}
// rig.js 가 프레임을 만든 직후 부른다: D = { bones, P, J, W, walk, chase, idle, attackSeq, attack } (게임 좌표) → 프레임을 고쳐 돌려준다
const LAG = +(process.env.LAG || 1.6);
const ROOT0 = +(process.env.ROOT0 || .25); // 줄 끝이 늦는 정도(장면 수, 걷기 한 바퀴 8장면)
const lerpFr = (a, b, t) => [...slerp(a.slice(0, 4), b.slice(0, 4), t), ...[4, 5, 6].map(i => a[i] + (b[i] - a[i]) * t)];
function fixAll(S, A) {
  const O = {};
  for (const k of ['walk', 'chase', 'idle', 'attackSeq']) if (A[k]) O[k] = A[k].map(F => fixFrame(S, F, DAMP[k]));
  if (A.attack) O.attack = fixFrame(S, A.attack, DAMP.attack);
  const ropes = S.regions.filter(G => G.rope);
  for (const k of ['walk', 'chase', 'idle', 'attackSeq']) { const seq = O[k]; if (!seq || !ropes.length) continue; const n = seq.length, cyc = k !== 'attackSeq';
    const at = (b, x) => { if (cyc) x = ((x % n) + n) % n; else x = Math.max(0, Math.min(n - 1, x)); const i0 = Math.floor(x), i1 = cyc ? (i0 + 1) % n : Math.min(n - 1, i0 + 1); return lerpFr(seq[i0][b], seq[i1][b], x - i0); };
    O[k] = seq.map((F, i) => F.map((fr, b) => { let out = fr; for (const G of ropes) { const h = G.hb[b + 1]; if (h < .02) continue; out = lerpFr(out, at(b, i - G.lag * G.s[b]), h); } return out.map(R6); }));
    if (k === 'attackSeq' && O.attack && A.attack) {} }
  return O;
}
function applyTo(id, D) {
  const S = prep(id, D); if (!S) return false;
  const O = fixAll(S, D); for (const k in O) D[k] = O[k];
  return true;
}
module.exports = { applyTo, prep };
if (require.main === module) {
// 원본(고치기 전) 프레임에서 다시 만든다: 게임 리그는 BAK_LIVE 폴더(있으면)의 원본을, 올리기 전 리그는 anim.json 원본 프레임을 쓴다
const BAK = process.env.BAK_LIVE;
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(require('./meshids.json'));
for (const id of ids) {
  const S = prep(id); if (!S) { console.log(id, 'no face'); continue; }
  const orig = JSON.parse(JSON.stringify({ walk: S.D.walk, chase: S.D.chase, idle: S.D.idle, attackSeq: S.D.attackSeq, attack: S.D.attack }));
  const out = [];
  // 게임 리그: 원본(BAK)의 뼈가 지금 메시와 같으면 원본 프레임에서, 아니면(새로 올린 메시) anim.json 원본 프레임에서
  const lf = path.join(LIVE, id + '.luau'); if (fs.existsSync(lf)) { const bf = BAK && path.join(BAK, id + '.luau'); let useBak = false;
    if (bf && fs.existsSync(bf)) { const m = fs.readFileSync(bf, 'utf8').match(/\tbones = \{ (.*) \},\n/), bc = m ? [...m[1].matchAll(/\{ ([^}]*) \}/g)].map(x => x[1].split(',').map(Number)) : [];
      useBak = bc.length === S.D.bones.length && !bc.some((c, i) => c.some((x, k) => Math.abs(x - S.D.bones[i].c[k]) > 2e-3)); }
    if (useBak) fs.copyFileSync(bf, lf); out.push('live' + (useBak ? '' : '(anim)') + ': ' + fixLuau(lf, S, useBak ? null : orig)); }
  const sf = path.join(STAGE, id + '.luau'); if (fs.existsSync(sf)) out.push('stage: ' + fixLuau(sf, S, orig));
  applyTo(id, S.D); fs.writeFileSync(`out/mesh/${id}_anim.json`, JSON.stringify(S.D));
  console.log(id, 'core', S.core.length, 'bones', [...S.hb].filter(h => h >= .02).length, '|', out.join(' | '));
}
}
