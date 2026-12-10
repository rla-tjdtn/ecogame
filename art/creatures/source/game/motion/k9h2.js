// 치인 자(k9h2, set1/c9h) 특징 동작: 차에 받힌 순간에 굳은 몸이 그 충격을 계속 되풀이하듯 경련한다.
// 등 뒤 어깨에 얹힌 머리가 꺾인 목 위에서 툭툭 꺾이며 굴러다니고(멈칫·경련), 하늘로 꺾인 팔이 발작하듯 허우적,
// 바닥까지 늘어진 팔은 힘없이 늦게 끌려 흔들린다. 추격 땐 접힌 몸이 불규칙하게 휘청이다 앞으로 튀어 나가고, 덮칠 땐 몸을 웅크렸다가 통째로 들이받는다.
// 그룹(node motion-groups.js k9h2): 0-17 다리·발(17 부러진 뼈), 18 골반, 19 허리, 20 몸통, 21 갈비, 22 타이어 자국, 23-30 위로 꺾인 팔, 31-38 늘어진 팔,
//   39 꼬인 목, 40-45 머리, 46 유리 조각
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 꼬인 목 + 어깨에 얹힌 머리: 굴러다니듯 두 축으로 꺾임(멈칫 + 경련), 뿌리→끝 지연
  const n0 = U.root(39), hc = U.center(40), J = [n0, U.add(U.mul(n0, .5), U.mul(hc, .5)), hc], head = R(39, 45);
  const lollX = j => (m === 'attack' ? (a < 0 ? -12 * (-a / .15) : 26 * U.smooth(a / .6)) * (.5 + .5 * j)
    : ((m === 'chase' ? 7 : m === 'walk' ? 11 : 9) * U.hold(.1 - j * .15, m === 'chase' ? 2 : 3) + (m === 'idle' ? 3 : m === 'chase' ? 2.5 : 5) * U.twitch(3 + j)) * (.6 + .5 * j));
  const lollZ = j => (m === 'attack' ? 0 : ((m === 'idle' ? 11 : m === 'chase' ? 9 : 12) * U.hold(.4 - j * .15, m === 'chase' ? 1.8 : 2.5) + (m === 'chase' ? 2 : 4) * U.twitch(7 + j)) * (.6 + .5 * j));
  U.chain(head, J, [1, 0, 0], lollX);
  U.chain(head, J, [0, 0, 1], lollZ);
  // 머리만 따로 고개 돌림(눈이 이쪽을 찾음)
  { const hy = m === 'attack' ? 0 : (m === 'chase' ? 8 : 18) * U.hold(.65, 2.5), c = U.center(40), r0 = U.root(39); U.bend(head, c, [0, 1, 0], p => hy * U.smooth(U.dist(p, r0) / U.dist(c, r0))); }
  // 2) 하늘로 꺾인 팔: 어깨가 빠진 채 발작적으로 허우적(두 축 + 경련), 손가락 경련
  const sU = U.root(23), upArm = R(23, 30);
  if (m === 'attack') U.rot(upArm, sU, [1, 0, 0], a < 0 ? -15 * (-a / .15) : 40 * U.smooth(a / .5));
  else { U.orbit(upArm, sU, [1, 0, 0], [0, 0, 1], m === 'chase' ? 15 : m === 'walk' ? 15 : 10, { lag: .18, reach: 2.6, off: .2 });
    U.rot(upArm, sU, [0, 1, 0], (m === 'idle' ? 6 : 8) * U.twitch(11)); }
  for (let i = 26; i <= 29; i++) U.rot([i], U.root(i), [1, 0, 0], m === 'attack' ? (a > .3 ? -35 : 10) : 12 * U.twitch(i));
  // 3) 바닥까지 늘어진 팔: 힘없이 늦게 따라 흔들림(타원), 추격 땐 앞으로 들려 휘둘림
  const sD = U.root(31), dnArm = R(31, 38);
  if (m === 'attack') U.rot(dnArm, sD, [1, 0, 0], a < 0 ? 10 * (-a / .15) : -38 * U.smooth(a / .55));
  else U.orbit(dnArm, sD, [1, 0, 0], [0, 0, 1], m === 'chase' ? 18 : m === 'walk' ? 14 : 6, { lag: .25, reach: 3.5, off: .6, ratio: .5 });
  for (let i = 34; i <= 37; i++) U.rot([i], U.root(i), [1, 0, 0], m === 'attack' ? 0 : 15 * U.twitch(i + 5));
  // 4) 숨: 찌그러진 가슴이 거칠게 들썩
  U.breathe([20, 21], U.center(20), m === 'chase' ? .08 : .05);
  // 5) 몸통: 허리에서 비틀고 접히고(경련), 추격 땐 불규칙하게 휘청이다 앞으로 쏠림
  const pitch = m === 'chase' ? 12 + 4 * U.irr(0, 2) : m === 'walk' ? 3 + 4 * U.wave(0, 2) : U.idle ? 4 * U.b + 2 * U.twitch(5) : a < 0 ? -12 * (-a / .15) : 22 * U.smooth(a / .6);
  const roll = m === 'attack' ? (a < 0 ? 8 * (-a / .15) : -6 * U.smooth(a)) : (m === 'chase' ? 6 * U.irr(.25, 4) : 7 * Math.max(g, .5) * U.wave(.25)) + 2 * U.twitch(9);
  U.spine({ pivot: [0, 3.7, 0], lo: 3.75, hi: 5.6, skip: R(0, 17), yaw: m === 'attack' ? 0 : 12 * Math.max(g, .5) * U.wave(0) + 1.5 * U.twitch(13), roll, pitch, bob: m === 'attack' ? 0 : .12 * Math.max(g, .4) * U.wave(.25, 2) });
};
module.exports.qa = { pop: 0.21, popA: 0.28, why: '2026-12-10 장면 확인(대기·덮침·추격 앞/옆): 찢어짐·흰 판 없음, 흰 면 점수 낮음 — 큰 특징 동작이라 장면 사이 이동이 큼' };
