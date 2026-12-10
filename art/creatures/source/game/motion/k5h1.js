// 길잡이(k5h1, set2/d5h) 특징 동작: 목에서 머리 대신 자란 팔 여덟 다발이 제각각 길을 더듬다 멈칫하고 다른 쪽을 홱 가리킨다(물풀처럼 끝이 타원).
// 추격: 다발이 통째로 앞으로 쏠려 팔 여덟이 너를 향해 뻗고, 손가락이 경련하듯 꼼지락, 불규칙하게 비틀대며 덤벼 든다.
// 덮침: 다발이 뒤로 활짝 젖혀졌다가 앞으로 한꺼번에 폭발하듯 내리꽂힌다. 본래 팔 둘도 늦게 휘청이고, 몸은 숨 쉬며 비틀리고 앞으로 쏠린다.
// 그룹(node motion-groups.js k5h1): 0-15 다리·발, 16 골반, 17 허리, 18 몸통, 19-21 가슴 눈, 22 목, 23-86 다발 팔 8개(팔마다 위팔·아래팔·손·손가락4·엄지 8그룹), 87-94 바닥 가리키는 팔, 95-102 뒤 가리키는 팔
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const neck = [0, 7.2, 0];
  const curlAx = b => U.norm(U.sub(U.root(b + 6), U.root(b + 3))); // (손가락 관절 줄 = 주먹 쥐는 축)
  // 1) 다발 팔 하나하나: 손가락 꼼지락 → 팔 줄기가 두 축으로 휘며 더듬다 멈칫(hold) → 덮칠 때 앞으로
  for (let i = 0; i < 8; i++) {
    const b = 23 + 8 * i, sel = R(b, b + 7), pv = U.root(b), wr = U.root(b + 2), off = i * .37;
    // 손가락: 경련하듯 쥐었다 폈다(손목 쪽에서)
    for (let f = 3; f <= 6; f++) U.rot([b + f], U.root(b + f), curlAx(b), m === 'attack' ? (a < 0 ? 15 * (-a / .15) : 15 - 40 * U.smooth(a / .7)) : (m === 'chase' ? 22 : 14) * U.twitch(i + f * .3));
    if (m === 'attack') { U.sway(sel, { pivot: pv, axis: [0, 1, 0], amp: 0 }); continue; }
    const A = m === 'idle' ? 10 : m === 'chase' ? 12 : 14;
    // 두 축 물결 → 끝이 타원
    U.orbit(sel, pv, [1, 0, 0], [0, 0, 1], A, { lag: .18, reach: 3, off, ratio: .8 });
    // 다른 길을 가리키다 멈칫하고 홱 돌림
    U.rot(sel, pv, [0, 1, 0], (m === 'chase' ? 6 : m === 'idle' ? 10 : 12) * U.hold(off * 1.7 + .1, 2));
  }
  // 2) 다발 전체: 걸으며 출렁·두리번(멈칫), 추격 땐 앞으로 쏠려 너를 가리키고 불규칙하게 요동, 덮침은 뒤로 젖혔다가 폭발적으로 앞으로
  const bouquet = R(22, 86);
  if (m === 'attack') { U.rot(bouquet, neck, [1, 0, 0], a < 0 ? -20 * (-a / .15) : -20 + 60 * U.smooth(a / .7) - 10 * U.smooth((a - .75) / .25)); }
  else {
    const lean = m === 'chase' ? 30 + 8 * U.irr(.2, 1) : m === 'walk' ? 6 + 6 * U.wave(.4, 2) : 5 * U.b;
    U.rot(bouquet, neck, [1, 0, 0], lean);
    U.rot(bouquet, neck, [0, 0, 1], (m === 'idle' ? 9 : m === 'chase' ? 8 : 10) * (m === 'chase' ? U.irr(.15, 2) : U.wave(.15)));
    U.rot(bouquet, neck, [0, 1, 0], (m === 'chase' ? 7 * U.irr(.6, 3) : (m === 'idle' ? 12 : 16) * U.hold(.6, 2)));
  }
  // 3) 본래 팔 둘: 어깨에서 늦게 휘청(추격 땐 바닥 팔이 앞으로 훑어 붙잡으려)
  for (const s of [1, -1]) {
    const sel = s > 0 ? R(87, 94) : R(95, 102), sp = [s * .9, 7.15, 0];
    if (m === 'attack') { U.rot(sel, sp, [1, 0, 0], a < 0 ? 12 * (-a / .15) : 12 - 45 * U.smooth(a / .7)); continue; }
    U.orbit(sel, sp, [1, 0, 0], [0, 0, 1], m === 'idle' ? 8 : m === 'chase' ? 12 : 16, { lag: .2, reach: 3, off: s > 0 ? 0 : .5, ratio: .6 });
    if (m === 'chase') U.rot(sel, sp, [1, 0, 0], -15);
  }
  // 4) 숨: 가슴이 부풀었다 꺼짐
  U.breathe([18], [0, 6.6, 0], m === 'chase' ? .06 : .045);
  // 5) 몸통: 허리에서 비틀고·기울고·앞으로 쏠림·걸음마다 내려앉음
  const pitch = m === 'chase' ? 18 + 5 * U.irr(0, 4) : m === 'walk' ? 5 + 4 * U.wave(0, 2) : U.idle ? 5 * U.b + 2 * U.twitch(3) : a < 0 ? -10 * (-a / .15) : -10 + 30 * U.smooth(a / .7);
  U.spine({ pivot: [0, 4.45, 0], lo: 4.5, hi: 7.5, skip: R(0, 15), yaw: (m === 'chase' ? 9 * U.irr(.1, 5) : 13 * g * U.wave(0)) + (U.idle ? 8 * U.hold(.3) : 0), roll: 8 * g * U.wave(.25) + (U.idle ? 4 * U.wave(0) : 0), pitch, bob: -.18 * g * (.5 + .5 * U.wave(.25, 2)) });
};
