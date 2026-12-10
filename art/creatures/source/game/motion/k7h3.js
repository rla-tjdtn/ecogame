// 저요(k7h3, set1/c7n) 특징 동작: 손을 들다 하나로 뭉친 아이들의 공. 위로 뻗은 팔들이 저마다 다른 박자로 "저요! 저요!" 손을 흔들고 까딱이며(팔마다 위상 다름, 끝이 타원),
//  손가락이 꼼지락. 공은 바닥을 짚은 팔들 위에서 앞뒤로 구르듯 크게 흔들리고 걸음마다 푹 내려앉는다(바닥 짚은 손은 그대로, 팔만 늘어나며 따라감).
//  대기: 공이 숨 쉬듯 부풀고 큰 입 쪽이 두리번 멈칫. 추격: 공을 앞으로 굴리듯 기울여 불규칙하게 튀어 오고, 든 팔들이 앞으로 뻗어 미친 듯 휘젓는다.
//  덮침: 움츠렸다가 든 팔 전부를 앞으로 내뻗는다.
// 그룹(node motion-groups.js k7h3): 0 살덩이 공, 1-5 큰 얼굴·입, 6-9 작은 얼굴, 팔 17개 = 팔 i 는 10+8i(위팔)·11+8i(아래팔)·12+8i(손바닥)·13-16+8i(손가락)·17+8i(엄지)
//
// [4절 문제 고침] 디자인(c7n.js)은 공 굴림(roll)으로 돌린 방향 n 으로 "바닥 짚는 팔 / 든 팔"을 가른다 → roll 이 ±0.07 바퀴 흔들릴 때
//  경계에 걸친 팔(3·7·8·10·11·12번)이 몇 장면에서만 반대편으로 순간 이동해 뼈 맞추기가 깨지고 팔이 늘어났다(대칭이 아니라 갈래 뒤집힘).
//  여기서 디자인을 roll 0 으로만 만들게 하고(갈래 고정), 굴림은 아래 특징 동작이 직접 돌린다(공·든 팔은 통째로, 짚은 팔은 어깨 쪽만).
//  → 근본 해결은 c7n.js 에서 갈래를 돌리기 전 방향 d 로 정하는 것(공용 담당에게 보고).
const path = require('path'), C = require(path.join(__dirname, '..', '..', 'set1', 'c7n.js'));
if (!C.__rollFixed) { C.__rollFixed = true; const ob = C.build; C.build = function (p = {}) { return ob.call(this, { ...p, roll: 0 }); }; }
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  const c = [0, 3.05, 0], ball = R(0, 9);
  const arms = R(0, 16).map(i => { const b = 10 + 8 * i; return { i, sel: R(b, b + 7), sh: U.root(b), palm: b + 2, f: R(b + 3, b + 6), wr: U.root(b + 2), gnd: i >= 12 }; });
  const up = arms.filter(A => !A.gnd), down = arms.filter(A => A.gnd);
  // 1) 든 팔: 손가락 꼼지락, 손목 까딱(저요!), 팔이 어깨에서 두 축으로 흔들 — 팔마다 위상 다름
  for (const A of up) {
    const ph = (A.i * .382) % 1;
    A.f.forEach((fi, j) => { const r = U.root(fi), d = U.sub(U.center(fi), r), ax = U.norm([-d[2] || .01, 0, d[0]]); U.bend([fi], r, ax, p => (m === 'attack' ? 26 * U.smooth((a - .6) / .4) : (m === 'chase' ? 12 * U.wave(ph + j * .1, 2) : 10 * U.wave(ph + j * .1, 2)) + 3 * U.twitch(fi)) * U.smooth(U.dist(p, r) / .6)); });
    const hand = [A.palm, ...A.f, A.palm + 5], hd = U.norm(U.sub(A.wr, A.sh)), hax = U.norm([-hd[2] || .01, 0, hd[0]]);
    if (m !== 'attack') U.rot(hand, A.wr, hax, (m === 'chase' ? 13 * U.wave(ph + .2, 2) + 4 * U.twitch(A.i) : 11 * U.wave(ph + .2, 2)));
    if (m === 'attack') U.rot(A.sel, A.sh, [1, 0, 0], 12 * pre + 40 * U.smooth(a / .5) * (A.sh[2] < 0 ? .4 : 1) * -1);
    else {
      if (m === 'chase') U.rot(A.sel, A.sh, [1, 0, 0], -(16 + 6 * U.wave(ph)) * (A.sh[2] < -.3 ? .3 : 1));
      U.orbit(A.sel, A.sh, [1, 0, 0], [0, 0, 1], m === 'chase' ? 10 : m === 'walk' ? 9 : 10, { lag: .15, reach: 2.6, off: ph, cyc: 1 });
    }
  }
  // 2) 큰 얼굴: 두리번 멈칫(공 안에서)
  if (m !== 'attack') U.rot(R(1, 5), c, [0, 1, 0], (m === 'idle' ? 22 : 12) * U.hold(.5, 4));
  // 3) 숨: 공이 부풀었다 꺼짐
  U.breathe([0], c, .05);
  // 4) 공 굴림·출렁: 공과 든 팔은 통째로, 바닥 짚은 팔은 어깨 쪽에서 손 쪽으로 갈수록 덜(손은 그대로)
  const fullSel = [...ball, ...up.flatMap(A => A.sel)];
  const w = A => p => 1 - U.along(p, A.sh, A.wr);

  const turnD = (ax, deg) => { if (!deg) return; U.rot(fullSel, c, ax, deg); for (const A of down) U.bend(A.sel, c, ax, p => deg * w(A)(p)); };
  const roll = m === 'attack' ? -16 * pre + 30 * U.smooth(a / .5) : m === 'chase' ? 10 + 10 * U.wave(0) + 3 * U.irr(.1, 3) : m === 'walk' ? 11 * U.wave(0) : 8 * U.wave(0);
  turnD([1, 0, 0], roll);
  turnD([0, 0, 1], m === 'attack' ? 0 : (m === 'chase' ? 10 : 7) * U.wave(.25));
  turnD([0, 1, 0], m === 'attack' ? 0 : (m === 'idle' ? 5 * U.hold(.7, 3) : 7 * U.wave(.6)));
  const bob = m === 'attack' ? -.35 * pre + .25 * U.smooth(a / .5) : (m === 'chase' ? .22 : .16) * U.wave(.25, 2) + (m === 'idle' ? .06 * U.b : 0);
  const fwd = m === 'chase' ? .1 * U.wave(.3) : m === 'attack' ? .4 * U.smooth(a / .5) : 0;
  const dv = [0, bob, fwd];
  for (const p of fullSel.flatMap(i => U.G(i))) { const same = p.b === p.a, na = U.add(p.a, dv); if (p.t === 0) p.b = same ? na : U.add(p.b, dv); p.a = na; }
  for (const A of down) { const wf = w(A); for (const p of A.sel.flatMap(i => U.G(i))) { const same = p.b === p.a, na = U.add(p.a, U.mul(dv, wf(p.a))); if (p.t === 0) p.b = same ? na : U.add(p.b, U.mul(dv, wf(p.b))); p.a = na; } }
};
module.exports.qa = { pop: .25, why: '공이 몸 폭(팔 끝까지 7칸)만큼 넓어서 공을 굴리고 든 팔 열두 개를 앞으로 휘젓는 추격에서 옆으로 뻗은 팔 끝이 23.3% 움직임(예전 46%→ 갈래 고정·진폭 줄임). 장면 확인: 팔 늘어남·찢어짐 없음. 늘어남 6.8x 는 공 아래 짚은 팔이 붙는 살(네 뼈 섞임) 한 점' };
