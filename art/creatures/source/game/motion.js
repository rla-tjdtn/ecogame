// 관절 동작 층(리깅 때만 켠다: rig.js) — 시안의 쉬는 자세는 그대로 두고, 자세(걷기·추격·대기·덮침)마다 공통 부품을 살아 있는 몸처럼 움직인다.
//   · 무릎·팔꿈치: 쉬는 자세의 뼈 길이(넓적다리·정강이 / 위팔·아래팔)를 지키는 2관절 IK → 발·손이 몸 쪽으로 오면 저절로 더 굽는다
//   · 발목: 앞에 디딘 발은 발끝이 들리고(뒤꿈치 닿기), 뒤로 민 발은 뒤꿈치가 들리며(발볼로 차기 — 발끝이 땅을 뚫지 않게 발목을 올린다), 뜬 발은 발끝이 처진다
//   · 손목·손가락: 걸음 박자에 맞춰 손목이 흔들리고 손가락이 마디마다 엇박으로 굽는다. 대기 땐 숨 쉬듯 조금. 덮칠 땐 손을 쫙 폈다가 끝에 움켜쥔다
//   · 땅 짚은 손(네발 괴물): 디딘 동안은 그대로, 들리면 오므린다
//   · 팔 흔들기: 걸을 때 어깨에서 팔이 다리와 반대 박자로 앞뒤로 흔들리고, 그 손목의 손도 같이 간다(땅 짚는 팔은 제외)
//   · 골반·몸통: 걸을 때 골반이 내딛는 다리 쪽으로 돌고(요), 디딘 다리 쪽으로 살짝 기운다(롤). 가슴은 반대로 돌아 균형을 잡는다(역회전).
//     대기 땐 가슴이 숨 쉬듯 오르내리고, 덮칠 땐 예비 동작에서 몸을 움츠렸다가 앞으로 쏠린다(무게 이동)
// 쓰는 법: const M = require('./motion.js'); M.install([anat 모듈들]); 조각마다 M.begin(ctx) → C.build(p) → M.end()
//   ctx = { mode: 'rest' | 'walk' | 'chase' | 'idle' | 'attack', t: 걸음 위상 0..1, b: 대기 숨 0..1, a: 덮침 진행 -0.15..1 }
// 부품 호출 순서(몇 번째 손·발인지)로 쉬는 자세의 자리와 짝짓는다. 쉬는 자세(mode 'rest')를 먼저 한 번 만들어야 한다.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return mul(a, 1 / l); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), TAU = Math.PI * 2, rad = Math.PI / 180;
let ctx = null, rest = null, n = null, swings = [];
// 점 p 를 축 u(단위)·중심 c 로 각 t(라디안) 돌림
const rotAbout = (p, c, u, t) => { const v = sub(p, c), cs = Math.cos(t), sn = Math.sin(t), d = dot(u, v), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return add(c, add(add(mul(v, cs), mul(x, sn)), mul(u, d * (1 - cs)))); };
// 팔 창: 팔을 만든 뒤 생긴 도형 중 팔 줄기(어깨-팔꿈치-손목) 가까이 있거나 손목 둘레(손·든 물건)에 있는 것을 어깨 축으로 돌린다
let win = null;
const segD = (p, a, b) => { const ab = sub(b, a), t = clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1), 0, 1); return len(sub(p, add(a, mul(ab, t)))); };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
function closeWin() {
  const W = win; win = null; if (!W) return;
  const near = W.near || (p => segD(p, W.s, W.e) < W.r * 2.5 + .1 || segD(p, W.e, W.w) < W.r * 2.5 + .1 || len(sub(p, W.w)) < Math.max(W.L2 * 1.2, .6)); const T = W.lift || [0, 0, 0];
  const hs = Math.sin(W.t / 2), qr = [W.u[0] * hs, W.u[1] * hs, W.u[2] * hs, Math.cos(W.t / 2)];
  for (const g of W.B.groups) { const from = W.mark.has(g) ? W.mark.get(g) : 0; for (let i = from; i < g.prims.length; i++) { const p = g.prims[i];
    if (!near(p.a) && !(p.t === 0 && near(p.b))) continue;
    if (p.t === 0) { p.a = add(rotAbout(p.a, W.s, W.u, W.t), T); p.b = add(rotAbout(p.b, W.s, W.u, W.t), T); }
    else if (p.t === 3) { p.a = add(rotAbout(p.a, W.s, W.u, W.t), T); p.b = sub(rotAbout(add(W.s, p.b), W.s, W.u, W.t), W.s); }
    else { p.a = add(rotAbout(p.a, W.s, W.u, W.t), T); if (p.q) p.q = qmul(qr, p.q); } } }
}
// ── 특징 동작 도구(U) ── motion/<id>.js 가 쓴다. 좌표는 시안 좌표(앞 +z, 위 +y, 괴물 왼쪽 +x), 각도는 도(°).
//   U.mode 'walk'|'chase'|'idle'|'attack', U.t 걸음 위상 0..1(대기도 고리 위상), U.b 대기 숨 0..1, U.a 덮침 진행 -0.15..1
//   U.gait 걷기 1 · 추격 1.5 · 그 밖 0,  U.idle 대기면 1,  U.atk 덮침 진행(0..1, 예비 동작은 음수)
//   U.wave(off, cyc) = sin(2π(t·cyc + off))  (걷기·추격·대기 고리에서 이어진다. 덮침에서는 0)
//   U.G(i) i번째 그룹의 도형들, U.groups 그룹 수, U.all() 모든 도형, U.root(i) 그룹 첫 도형 시작점, U.center(i)
//   U.rot(sel, pivot, axis, deg)         sel(도형 배열 또는 그룹 번호 배열)을 통째로 돌림
//   U.bend(sel, pivot, axis, degFn)      점마다 각도 degFn(p)(°)로 돌림 → 휘어짐(채찍·물결). 관 마디 양 끝이 같은 각이면 이어진 채로 휜다
//   U.move(sel, d)                       옮김
//   U.smooth(x) 0..1 부드러운 계단,  U.along(p, a, b) 점 p 가 a→b 선분 위 어디쯤인지(0..1)
const fsel = (B, sel) => { if (!sel) return []; if (sel.length && typeof sel[0] === 'number') return sel.flatMap(i => (B.groups[i] ? B.groups[i].prims : [])); return sel; };
function rotPrim(p, c, deg) { // deg: 점 → 각(°) 함수 또는 상수, 축은 c.u
  const f = typeof deg === 'function' ? deg : () => deg, R = (x, t) => rotAbout(x, c.p, c.u, t * rad);
  if (p.t === 0) { const same = p.b === p.a, na = R(p.a, f(p.a)); p.b = same ? na : R(p.b, f(p.b)); p.a = na; return; }
  const t = f(p.a);
  if (p.t === 3) { p.b = norm(sub(R(add(c.p, p.b), t), c.p)); p.a = R(p.a, t); return; }
  p.a = R(p.a, t); if (p.q) { const hs = Math.sin(t * rad / 2), qr = [c.u[0] * hs, c.u[1] * hs, c.u[2] * hs, Math.cos(t * rad / 2)]; p.q = qmul(qr, p.q); }
}
function makeU(B) {
  const m = ctx.mode, t = ctx.t || 0;
  const U = {
    mode: m, t, b: ctx.b || 0, a: ctx.a || 0, H: (rest && rest.H) || 8,
    gait: m === 'walk' ? 1 : m === 'chase' ? 1.5 : 0, idle: m === 'idle' ? 1 : 0, atk: m === 'attack' ? clamp(ctx.a || 0, -.2, 1) : 0,
    wave: (off = 0, cyc = 1) => (m === 'attack' ? 0 : Math.sin(TAU * (t * cyc + off))),
    groups: B.groups.length, G: i => (B.groups[i] ? B.groups[i].prims : []), all: () => B.groups.flatMap(g => g.prims),
    root: i => { const p = (B.groups[i] ? B.groups[i].prims : []).find(q => !q.op) || { a: [0, 0, 0] }; return p.a.slice(); },
    center: i => { const ps = (B.groups[i] ? B.groups[i].prims : []).filter(q => !q.op); const s = [0, 0, 0]; for (const p of ps) { const c = p.t === 0 ? mul(add(p.a, p.b), .5) : p.a; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; } return mul(s, 1 / Math.max(1, ps.length)); },
    rot: (sel, pivot, axis, deg) => { if (!deg) return; const c = { p: pivot, u: norm(axis) }; for (const p of fsel(B, sel)) rotPrim(p, c, deg); },
    bend: (sel, pivot, axis, degFn) => { const c = { p: pivot, u: norm(axis) }; for (const p of fsel(B, sel)) rotPrim(p, c, degFn); },
    move: (sel, d) => { for (const p of fsel(B, sel)) { p.a = add(p.a, d); if (p.t === 0) p.b = add(p.b, d); } },
    smooth: x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); },
    along: (p, a, b) => { const ab = sub(b, a); return clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1), 0, 1); },
    dist: (p, q) => len(sub(p, q)), add, sub, mul, norm, clamp,
  };
  // 몸 전체 출렁임: skip(그룹 번호, 보통 다리·발) 을 뺀 모든 도형을 pivot 둘레로 높이 lo→hi 에 걸쳐 점점 더 돌린다(허리에서 휘는 척추)
  //   o = { pivot, lo, hi, yaw, roll, pitch, bob, skip:[...], only:[...] }  (각 °, bob 은 위로 옮김(스터드)·hi 위에서 전부)
  U.spine = o => {
    const skip = new Set(o.skip || []), sel = (o.only ? o.only : B.groups.map((_, i) => i).filter(i => !skip.has(i))), pv = o.pivot, lo = o.lo ?? pv[1], hi = o.hi ?? lo + 3;
    const w = p => U.smooth((p[1] - lo) / Math.max(.01, hi - lo));
    if (o.pitch) U.bend(sel, pv, [1, 0, 0], p => o.pitch * w(p));
    if (o.roll) U.bend(sel, pv, [0, 0, 1], p => o.roll * w(p));
    if (o.yaw) U.bend(sel, pv, [0, 1, 0], p => o.yaw * w(p));
    if (o.bob) for (const p of fsel(B, sel)) { const same = p.b === p.a, na = add(p.a, [0, o.bob * w(p.a), 0]); if (p.t === 0) p.b = same ? na : add(p.b, [0, o.bob * w(p.b), 0]); p.a = na; }
  };
  // 사슬 휘기(목뼈·꼬리·촉수·긴 손가락): J = 뿌리→끝 관절 점들(지금 자세 좌표), axis(j) = 관절 j 의 회전축(벡터 또는 함수), deg(j) = 관절 j 에서 꺾는 각(°)
  //   도형 점마다 사슬 위 위치 s(관절 번호 + 비율)를 먼저 재 두고, 끝 관절부터 뿌리 쪽으로 차례로 돌린다 → 마디가 이어진 채 채찍처럼 휜다
  U.chain = (sel, J, axis, deg) => {
    if (!J || J.length < 2) return; const ps = fsel(B, sel);
    const sOf = x => { let best = 1e9, s = 0; for (let j = 0; j < J.length - 1; j++) { const ab = sub(J[j + 1], J[j]), t = clamp(dot(sub(x, J[j]), ab) / (dot(ab, ab) || 1), 0, 1), d = len(sub(x, add(J[j], mul(ab, t)))); if (d < best) { best = d; s = j + t; } } return s; };
    const S = ps.map(p => [sOf(p.a), p.t === 0 && p.b !== p.a ? sOf(p.b) : null]);
    for (let j = J.length - 2; j >= 0; j--) {
      const d = deg(j); if (!d) continue; const u = norm(typeof axis === 'function' ? axis(j) : axis), c = { p: J[j], u };
      ps.forEach((p, i) => { const [sa, sb] = S[i], ka = clamp(sa - j, 0, 1), kb = sb == null ? ka : clamp(sb - j, 0, 1); if (!ka && !kb) return; const same = p.b === p.a, R = (x, k) => rotAbout(x, c.p, u, d * k * rad);
        if (p.t === 0) { const na = R(p.a, ka); p.b = same ? na : R(p.b, kb); p.a = na; }
        else if (p.t === 3) { p.b = norm(sub(R(add(c.p, p.b), ka), c.p)); p.a = R(p.a, ka); }
        else { p.a = R(p.a, ka); if (p.q) { const hs = Math.sin(d * ka * rad / 2); p.q = qmul([u[0] * hs, u[1] * hs, u[2] * hs, Math.cos(d * ka * rad / 2)], p.q); } } });
    }
  };
  // ── 살아 있는 느낌(roblox-vfx-animation 의 생물 동작 원칙: 두 축 물결로 끝이 타원을 그림, 뿌리→끝 지연, 끝이 더 크게, 부위마다 위상 다르게) ──
  // U.irr(off, seed): 고르지 않은 박자(1·2·3배 물결을 섞어 비틀대다 튀어 나가는 곡선, -1..1 근처). 기계처럼 일정한 반복 대신
  U.irr = (off = 0, seed = 0) => { if (m === 'attack') return 0; const s = U.wave(off) + .45 * U.wave(off * 2 + .13 + seed * .37, 2) + .22 * U.wave(off * 3 + .41 + seed * .71, 3); return s / 1.3; };
  // U.hold(off, k): 멈칫(끝에서 머물다 빠르게 넘어감) — 고개를 돌려 멈춰 듣는 듯한 곡선
  U.hold = (off = 0, k = 3, cyc = 1) => { const w = U.wave(off, cyc); return Math.tanh(k * w) / Math.tanh(k); };
  // U.twitch(seed): 짧은 경련·씰룩(고리 안 3·4배 빠른 작은 흔들림, -1..1)
  U.twitch = (seed = 0) => (m === 'attack' ? 0 : .6 * U.wave(seed * .53, 3) * U.wave(seed * .29 + .2, 4) + .4 * U.wave(seed * .77 + .6, 4));
  // U.breathe(sel, center, amt): 가슴·배가 부풀었다 꺼짐(가운데에서 바깥으로 밀어냄, amt = 비율). 추격 땐 거칠고 빠르게
  U.breathe = (sel, c0, amt) => { const k = m === 'chase' ? (.6 + .4 * U.wave(0, 2)) * 1.4 : m === 'walk' ? .5 + .5 * U.wave(.1) : m === 'idle' ? U.b : U.atk < 0 ? 1 : 1 - U.atk; if (!amt || !k) return;
    for (const p of fsel(B, sel)) { const f = x => add(x, mul(sub(x, c0), amt * k)); const same = p.b === p.a; const na = f(p.a); if (p.t === 0) { p.b = same ? na : f(p.b); p.ra *= 1 + amt * k * .5; p.rb *= 1 + amt * k * .5; } else if (p.t !== 3) p.b = p.b.map(v => v * (1 + amt * k)); p.a = na; } };
  // U.orbit(sel, pivot, ax1, ax2, amp, {lag, off, cyc, reach}): 두 축 물결 → 끝이 타원을 그리며 흔들림(팔·꼬리·머리카락이 살아 보임)
  U.orbit = (sel, pivot, a1, a2, amp, o = {}) => { U.sway(sel, { pivot, axis: a1, amp, lag: o.lag ?? .15, reach: o.reach, off: o.off || 0, cyc: o.cyc || 1 }); U.sway(sel, { pivot, axis: a2, amp: amp * (o.ratio ?? .7), lag: o.lag ?? .15, reach: o.reach, off: (o.off || 0) + .25, cyc: o.cyc || 1 }); };
  // 매달린 부위 흔들기(머리카락·늘어진 팔·꼬리 등): 뿌리 pivot 에서 멀수록 늦게·크게 따라오는 진자
  //   o = { pivot, axis, amp(°), lag(먼 끝에서 늦는 위상, 0..1), reach(끝까지 거리), off(위상), cyc }
  U.sway = (sel, o) => { const lag = o.lag ?? .15, R = o.reach || 1; U.bend(sel, o.pivot, o.axis, p => { const d = clamp(len(sub(p, o.pivot)) / R, 0, 1); return o.amp * (.35 + .65 * d) * U.wave((o.off || 0) - lag * d, o.cyc || 1); }); };
  return U;
}
const M = {
  // 어느 정도 움직일지(괴물별로 bake.js CFG.motion 으로 줄이거나 끌 수 있다: { off, wrist, finger, ankle, ik, swing, footwin, feature })
  amt: { wrist: 1, finger: 1, ankle: 1, ik: 1, body: 1, swing: 1, footwin: 1, feature: 1 },
  feature: null,
  // 괴물별 특징 동작: game/motion/<id>.js (module.exports = (B, U) => { ... }) — 쉬는 자세는 건드리지 않는다
  setId(id) { const f = require('path').join(__dirname, 'motion', id + '.js'); M.feature = require('fs').existsSync(f) ? require(f) : null; },
  begin(c) { ctx = c; n = { hand: 0, foot: 0, arm: 0, leg: 0 }; swings = []; if (c.mode === 'rest') rest = { hand: [], foot: [], arm: [], leg: [], heads: [], H: c.H || 8 }; },
  // 쉬는 자세에서 anat.head 가 만든 그룹 범위와 머리 중심(게임의 시선 추적용: rig.js 가 머리 뼈를 적는다)
  heads() { return rest ? rest.heads : []; },
  // 디자인을 다 만든 뒤(팔 창까지 닫은 뒤) 특징 동작을 건다
  post(B) { closeWin(); if (!ctx || ctx.mode === 'rest' || !M.feature || !(M.amt.feature > 0)) return; M.feature(B, makeU(B)); },
  end() { closeWin(); ctx = null; },
  install(mods) { for (const A of mods) if (A && !A.__motion) { A.__motion = true; wrap(A); } },
};
// 왼쪽(+x)·오른쪽 팔다리는 반 박자 어긋나게
const sideOff = o => (o[0] >= 0 ? 0 : .5);
// 2관절 IK: 시작 a, 끝 c, 길이 L1·L2, 굽는 쪽 힌트 → 가운데 관절
function ik(a, c, L1, L2, hint) {
  const ac = sub(c, a), d = len(ac); if (d < 1e-5) return null;
  const u = mul(ac, 1 / d), dd = clamp(d, Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-4);
  const x = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  let p = sub(hint, mul(u, dot(hint, u))); if (len(p) < 1e-5) return null; p = norm(p);
  return add(add(a, mul(u, x * d / dd)), mul(p, h));
}
function wrap(A) {
  const { arm, leg, hand, foot, pelvis, torso } = A;
  // 골반·가슴: 틀(F)을 제자리에서 조금 돌린다(다리·팔이 붙는 자리는 괴물 코드가 정하므로 크게 돌리지 않는다)
  const gait = () => (ctx.mode === 'walk' ? 1 : ctx.mode === 'chase' ? 1.4 : 0);
  if (pelvis) A.pelvis = function (B, F, o) {
    if (!ctx || ctx.mode === 'rest' || !(M.amt.body > 0)) return pelvis.apply(this, arguments);
    const g = gait() * M.amt.body, ph = TAU * (ctx.t || 0), a = ctx.mode === 'attack' ? clamp(ctx.a || 0, -.2, 1) : 0;
    return pelvis.call(this, B, F.rot(-3 * a * M.amt.body, 5 * g * Math.sin(ph), 2.5 * g * Math.cos(ph)), o);
  };
  if (torso) A.torso = function (B, F, o) {
    if (!ctx || ctx.mode === 'rest' || !(M.amt.body > 0)) return torso.apply(this, arguments);
    const g = gait() * M.amt.body, ph = TAU * (ctx.t || 0), k = M.amt.body;
    let G = F;
    if (g) G = F.rot(0, -4 * g * Math.sin(ph), -1.5 * g * Math.cos(ph));
    else if (ctx.mode === 'idle') G = F.at([0, .018 * (ctx.b || 0) * k, 0]).rot(-2 * (ctx.b || 0) * k, 0, 0);
    else if (ctx.mode === 'attack') { const a = clamp(ctx.a || 0, -.2, 1); G = F.rot((a < 0 ? -4 * (-a / .15) : 4 * a) * k, 0, 0); } // (가슴 틀을 돌리면 머리·팔까지 멀리 휘므로 작게)
    return torso.call(this, B, G, o);
  };
  // 팔다리: 쉬는 자세 길이 기억 → 자세에서는 길이를 지키게 가운데 관절을 다시 놓는다(만든 사람이 정한 굽는 방향은 그대로)
  const limb = (orig, key) => function (B, s, e, w, r, o) {
    if (!ctx) return orig.apply(this, arguments);
    const i = n[key]++;
    if (ctx.mode === 'rest') { rest[key][i] = { L1: len(sub(e, s)), L2: len(sub(w, e)) }; return orig.apply(this, arguments); }
    const R = rest[key] && rest[key][i]; if (!R || !(M.amt.ik > 0)) return orig.apply(this, arguments);
    const mid = mul(add(s, w), .5), e2 = ik(s, w, R.L1, R.L2, sub(e, mid));
    if (!e2) return orig.apply(this, arguments);
    const k = M.amt.ik, eN = add(e, mul(sub(e2, e), k));
    return orig.call(this, B, s, eN, w, r, o);
  };
  const armL = limb(arm, 'arm');
  // 다른 몸 부위가 시작되면 팔 창을 닫는다(손·손가락 보조 함수는 창 안에 둔다)
  for (const k of Object.keys(A)) if (typeof A[k] === 'function' && !['arm', 'hand'].includes(k)) { const f = A[k]; A[k] = function (B, F) { if (ctx && win) closeWin();
    if (k === 'head' && ctx && ctx.mode === 'rest' && B && B.groups && F && F.o) { const g0 = B.groups.length, r = f.apply(this, arguments); rest.heads.push({ g0, g1: B.groups.length, o: F.o.slice() }); return r; }
    return f.apply(this, arguments); }; }
  if (arm) A.arm = function (B, s, e, w, r, o) {
    if (!ctx || ctx.mode === 'rest' || !(ctx.mode === 'walk' || ctx.mode === 'chase') || !(M.amt.swing > 0)) return armL.apply(this, arguments);
    const H = (rest && rest.H) || 8; if (w[1] < H * .08 + .25 || s[1] < H * .25) return armL.apply(this, arguments); // 땅 짚는 팔·낮은 팔은 그대로(네발 걸음은 디자인이 정함)
    const k = (ctx.mode === 'chase' ? 13 : 9) * M.amt.swing, ph = TAU * ((ctx.t || 0) + (s[0] >= 0 ? .5 : 0)), t = k * Math.sin(ph) * rad; // (다리와 반대 박자: 오른다리 앞 → 오른팔 뒤)
    const u = [s[0] >= 0 ? 1 : -1, 0, 0]; // 옆 방향 축: 앞(+z)으로 흔들림
    closeWin(); const mark = new Map(B.groups.map(g => [g, g.prims.length]));
    const out = armL.apply(this, arguments);
    win = { B, mark, s: s.slice(), e: e.slice(), w: w.slice(), u, t: -t, r: r || .15, L2: len(sub(w, e)) };
    return out;
  };
  if (leg) A.leg = limb(leg, 'leg');
  if (foot) A.foot = function (B, F, s, o) {
    if (!ctx) return foot.apply(this, arguments);
    const i = n.foot++;
    if (ctx.mode === 'rest') { rest.foot[i] = F.o.slice(); return foot.apply(this, arguments); }
    const r0 = rest.foot[i]; if (!r0 || !(M.amt.ankle > 0)) return foot.apply(this, arguments);
    const d = sub(F.o, r0), lift = clamp(d[1] / (.22 * s), 0, 1), fwd = d[2] / s; // (시안 좌표: 앞 +z, 위 +y)
    let rx = clamp(-fwd * 40, -22, 28) * (1 - lift) + 18 * lift; // + = 발끝 내림
    if (ctx.mode === 'attack') rx = clamp((ctx.a || 0) * -10, -12, 4); // 덮칠 땐 발끝으로 버틴다
    rx *= M.amt.ankle;
    const ux = norm(F.x), lift2 = rx > 0 && lift < .5 ? .5 * s * Math.sin(rx * rad) * (1 - lift * 2) : 0; // (디딘 채 발끝을 내리면 뒤꿈치를 든다)
    closeWin(); const mark = new Map(B.groups.map(g => [g, g.prims.length]));
    if (!(M.amt.footwin > 0)) return foot.call(this, B, F.rot(rx, 0, 0), s, o); // (예전 방식: 발 틀만 돌림 — 신발·밑창은 그대로)
    const out = foot.apply(this, arguments);
    win = { B, mark, s: F.o.slice(), u: ux, t: rx * rad, lift: mul(norm(F.y), lift2), near: p => len(sub(p, F.o)) < s * 1.15 };
    return out;
  };
  if (hand) A.hand = function (B, F, s, o = {}) {
    if (!ctx) return hand.apply(this, arguments);
    const i = n.hand++;
    if (ctx.mode === 'rest') { rest.hand[i] = F.o.slice(); return hand.apply(this, arguments); }
    const r0 = rest.hand[i]; if (!r0) return hand.apply(this, arguments);
    const nf = o.fingers ?? 4, c0 = o.curl ?? 25, sp0 = o.spread ?? 7, cv = j => (Array.isArray(c0) ? c0[j % c0.length] : c0);
    const ground = r0[1] < (rest.H || 8) * .08 + .25; // 땅을 짚는 손
    const ph = TAU * ((ctx.t || 0) + sideOff(r0) + i * .13), wa = M.amt.wrist, fa = M.amt.finger;
    let wr = 0, dc = j => 0, dsp = 0;
    if (ctx.mode === 'walk' || ctx.mode === 'chase') {
      const k = ctx.mode === 'chase' ? 1.35 : 1;
      if (ground) { const l0 = clamp((F.o[1] - r0[1]) / (.45 * s), 0, 1), lift = l0 * l0 * (3 - 2 * l0); wr = -9 * lift * k; dc = j => (12 + j * 1.5) * lift; } // (들린 앞발: 들린 높이만큼 서서히 오므림)
      else { wr = 7 * k * Math.sin(ph - .5); dc = j => 5 * k * Math.sin(ph - 1.1 - j * .45) + 3 * k; } // (손목이 팔보다 늦게, 손가락은 손목보다 늦게 따라온다: 겹치는 동작)
    } else if (ctx.mode === 'idle') {
      const b = ctx.b || 0; wr = -5 * b; dc = j => 7 * b * (1 + .3 * Math.sin(j * 2.1)); dsp = 2 * b;
    } else if (ctx.mode === 'attack') {
      const a = clamp(ctx.a || 0, -.2, 1), ss = x => x * x * (3 - 2 * x), open = Math.sin(Math.PI * clamp(a / .8, 0, 1)) * (1 - ss(clamp((a - .5) / .5, 0, 1))), grab = ss(clamp((a - .4) / .6, 0, 1)); // (가속·감속: 펴기 → 쥐기가 한 장면에 몰리지 않게)
      wr = a < 0 ? -12 * (-a / .15) : 14 * open - 10 * grab; // 젖혔다(예비) → 손목 젖혀 뻗고 → 움켜쥐며 꺾음
      dsp = 12 * open - 4 * grab; dc = j => -Math.min(Math.max(cv(j), 0) * .5, 22) * open + Math.max(0, Math.min(40 - j * 3, 92 - cv(j))) * grab; // (펴기는 손가락당 22° 까지 — 쥔 손 디자인을 뒤집지 않게. 쥐기는 원래 굽힘에서 남은 만큼만)
      if (ground) { wr *= .4; dsp *= .5; }
    }
    const curl = [...Array(nf)].map((_, j) => clamp(cv(j) + dc(j) * fa, -15, 95));
    const G = F.rot(wr * wa, 0, 0);
    return hand.call(this, B, G, s, { ...o, curl, spread: sp0 + dsp * fa });
  };
  for (const k of ['leg', 'foot']) if (A[k]) { const f = A[k]; A[k] = function () { if (ctx && win) closeWin(); return f.apply(this, arguments); }; } // (다리가 나오면 팔 창 닫기)
}
module.exports = M;
