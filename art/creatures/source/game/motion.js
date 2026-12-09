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
const M = {
  // 어느 정도 움직일지(괴물별로 bake.js CFG.motion 으로 줄이거나 끌 수 있다: { off, wrist, finger, ankle, ik })
  amt: { wrist: 1, finger: 1, ankle: 1, ik: 1, body: 1, swing: 1 },
  begin(c) { ctx = c; n = { hand: 0, foot: 0, arm: 0, leg: 0 }; swings = []; if (c.mode === 'rest') rest = { hand: [], foot: [], arm: [], leg: [], H: c.H || 8 }; },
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
  for (const k of Object.keys(A)) if (typeof A[k] === 'function' && !['arm', 'hand'].includes(k)) { const f = A[k]; A[k] = function () { if (ctx && win) closeWin(); return f.apply(this, arguments); }; }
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
