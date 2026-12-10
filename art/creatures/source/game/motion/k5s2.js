// 끼인 것(k5s2, set2/d5n) 특징 동작: 배 전체를 가른 세로 입이 숨 쉬듯 좌우로 쩍 벌어졌다 오므라들고, 혀가 입 밖으로 휘휘 더듬는다.
// 벽을 짚은 팔다리는 손발바닥을 벽에 붙인 채 팔꿈치·무릎이 밀고 당기듯 크게 펌프질(어깨→손목 선을 축으로 돌려 양 끝은 그대로).
// 등 뒤로 젖혀진 머리는 이쪽을 넘겨다보며 갸웃·멈칫, 머리카락은 늦게 출렁. 추격 땐 입이 불규칙하게 경련하듯 벌름.
// 덮침: 몸을 뒤로 젖혔다가 입을 앞으로 들이밀고, 혀가 앞으로 튀어 나간다. (옆구르기는 디자인 걸음이 한다)
// 그룹(node motion-groups.js k5s2): 0 몸통, 1 배 살, 2 골반, 3 입 가장자리, 4 목구멍, 5 이빨, 6 혀, 7-14 왼(-x) 팔·손, 15-22 왼 다리·발, 23-30 오른 팔·손, 31-38 오른 다리·발, 39 목, 40-45 머리, 46 머리카락
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 혀: 입 안 뿌리에서 두 축으로 휘휘(끝이 타원), 덮칠 땐 앞으로 튀어 나감
  const tr = U.root(6);
  if (m === 'attack') U.rot([6], tr, [1, 0, 0], a < 0 ? -20 * (-a / .15) : 45 * U.smooth(a / .5));
  else U.orbit([6], tr, [1, 0, 0], [0, 0, 1], m === 'chase' ? 40 : m === 'idle' ? 26 : 32, { lag: .2, reach: 1.1, off: .3, cyc: m === 'chase' ? 2 : 1 });
  // 2) 세로 입: 가장자리·이빨이 좌우로 벌어짐(숨, 추격 땐 경련하듯)
  const mc = U.center(4), ex = U.norm(U.sub(U.root(23), U.root(7))), ez = U.norm([-ex[1] * 0, 0, 1]), open = m === 'attack' ? (a < 0 ? -.15 : .45 * U.smooth(a / .5)) : m === 'chase' ? .22 + .2 * U.irr(.1, 2) + .08 * U.twitch(2) : m === 'idle' ? .3 * U.b - .05 : .12 + .14 * U.wave(.1, 2);
  for (const p of [...U.G(3), ...U.G(5), ...U.G(4)]) { const d = U.sub(p.a, mc), u = d[0] * ex[0] + d[1] * ex[1] + d[2] * ex[2], v = Math.hypot(...U.sub(d, U.mul(ex, u))), k = v > 1.2 ? .3 : 1; U.move([p], U.add(U.mul(ex, u * open * k), U.mul(ez, Math.abs(u) * open * .4 * k))); } // (몸이 옆으로 돌아도 입의 좌우 방향으로)
  // 3) 머리: 등 뒤에서 넘겨다보며 갸웃·멈칫(목 뿌리에서), 머리카락은 늦게
  const np = U.root(39), head = R(39, 46);
  if (m !== 'attack') {
    U.orbit([46], U.root(46), [0, 0, 1], [1, 0, 0], m === 'idle' ? 12 : 18 * g, { lag: .2, reach: 1.8, off: .5 });
    U.rot(head, np, [0, 1, 0], m === 'chase' ? 22 * U.irr(.6, 1) : 34 * U.hold(.6, 3));
    U.rot(head, np, [0, 0, 1], (m === 'idle' ? 20 : 14) * U.wave(.3) + 6 * U.twitch(4));
    U.rot(head, np, [1, 0, 0], m === 'chase' ? 18 + 8 * U.wave(.1, 2) : 10 * U.wave(.1, 2));
  } else U.rot(head, np, [1, 0, 0], a < 0 ? -20 * (-a / .15) : 35 * U.smooth(a / .5));
  // 4) 팔다리 펌프질: 어깨(엉덩이)→손목(발목) 선을 축으로 팔꿈치·무릎이 크게 돈다(벽 짚은 손발과 몸 쪽 뿌리는 그대로)
  const limbs = [[7, 8, 9], [15, 16, 17], [23, 24, 25], [31, 32, 33]];
  limbs.forEach(([u, l, e], i) => {
    const s = U.root(u), w = U.root(e), ax = U.norm(U.sub(w, s));
    const d = m === 'attack' ? (a < 0 ? 20 * (-a / .15) : -30 * U.smooth(a / .5)) : (m === 'chase' ? 30 * U.irr(i * .25, i) : (m === 'idle' ? 14 : 26) * U.wave(i * .25 + (i % 2) * .5));
    U.rot([u, l], s, ax, (i < 2 ? 1 : -1) * d);
  });
  // 5) 숨: 몸통·배가 부풀었다 꺼짐
  U.breathe([0, 1], [0, 6.2, 0], m === 'chase' ? .07 : .05);
  // 6) 몸통: 가운데에서 살짝 비틀고 숙임(팔다리 뿌리가 크게 안 끌리게), 덮칠 땐 뒤로 젖혔다가 앞으로
  const body = [0, 1, 2, 3, 4, 5, 6, ...head], c0 = [0, 5.9, 0];
  U.rot(body, c0, [1, 0, 0], m === 'attack' ? (a < 0 ? -10 * (-a / .15) : -10 + 26 * U.smooth(a / .5)) : m === 'chase' ? 8 + 3 * U.irr(.3, 3) : 4 * U.wave(.2, 2));
  U.rot(body, c0, [0, 1, 0], m === 'attack' ? 0 : (m === 'chase' ? 7 * U.irr(.05, 5) : 6 * U.wave(0)));
};
