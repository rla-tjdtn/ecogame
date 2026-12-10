// 지배인(k6h3, set1/c6h) 특징 동작: 바닥까지 갈라진 연미복 꼬리 두 장이 바퀴벌레 날개처럼 파르르 떨며 벌어졌다 접히고,
// 등 뒤로 꺾어 올린 손의 긴 손가락이 더듬이처럼 제각각 까딱이며 허공을 더듬는다. 직각으로 굽은 몸은 걸음마다 출렁이고 비틀리지만,
// 꺾인 목 끝 얼굴은 몸과 반대로 돌아 너를 똑바로 본 채 갸웃·멈칫한다.
// 추격: 상체를 낮추고 얼굴을 앞으로 내밀며 꼬리 날개가 활짝 펴져 미친 듯 떨고, 더듬이 손가락이 불규칙하게 경련한다.
// 덮침: 날개를 접고 웅크렸다가 활짝 펼치며 몸과 얼굴이 앞으로 튀어 나간다.
// 그룹(node motion-groups.js k6h3): 0-3 다리·구두, 4 골반, 5 재킷, 6 등뼈, 7-8 연미복 꼬리(왼·오른), 9-17 왼(-x) 팔·손(13-16 손가락), 18-26 오른 팔·손(22-25 손가락), 27-28 깃·넥타이, 29 목, 30-35 머리·미소
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 더듬이 손가락: 깍지 낀 두 손(손가락이 서로 엇갈려 한 덩어리)을 깍지 가운데에서 한 묶음으로 까딱 — 두 축(끝이 타원) + 경련
  const clasp = U.mul(U.add(U.root(12), U.root(21)), .5), fing = [...R(13, 16), ...R(22, 25)], hands = [12, 17, 21, 26, ...fing];
  if (m === 'attack') U.rot(fing, clasp, [1, 0, 0], a < 0 ? -20 : 30 * U.smooth(a / .5));
  else {
    U.orbit(fing, clasp, [1, 0, 0], [0, 0, 1], m === 'chase' ? 14 : m === 'idle' ? 11 : 12, { lag: .15, reach: 1.6, off: .1 });
    U.rot(fing, clasp, [1, 0, 0], (m === 'chase' ? 5 : 4) * U.twitch(3));
    U.rot(hands, clasp, [0, 1, 0], (m === 'idle' ? 16 : 12) * U.hold(.4, 2)); // 더듬이 방향을 홱 돌려 멈칫
  }
  // 2) 꺾어 올린 팔: 두 어깨를 잇는 선을 축으로 같이 꿈틀(깍지가 풀리지 않게), 추격 땐 더 높이 치켜듦
  const sh = U.mul(U.add(U.root(9), U.root(18)), .5), arms = R(9, 26);
  if (m === 'attack') U.rot(arms, sh, [1, 0, 0], a < 0 ? 15 * (-a / .15) : -25 * U.smooth(a / .5));
  else U.rot(arms, sh, [1, 0, 0], (m === 'chase' ? 10 + 8 * U.irr(.2, 2) : (m === 'idle' ? 6 : 10) * U.wave(.15, m === 'walk' ? 2 : 1)));
  // 3) 연미복 꼬리 날개: 허리에서 벌어졌다 접히고(펄럭), 끝이 파르르(빠른 떨림, 두 축)
  for (const s of [-1, 1]) {
    const tail = [s < 0 ? 7 : 8], tp = [s * .28, 5.1, -.75];
    const open = m === 'attack' ? (a < 0 ? -10 * (-a / .15) : -10 + 34 * U.smooth(a / .45)) : m === 'chase' ? 20 + 6 * U.irr(s < 0 ? 0 : .3, 2) : m === 'idle' ? 6 + 6 * U.b : 10 + 8 * U.wave(.2, 2);
    U.rot(tail, tp, [0, 0, 1], s * open); // (바깥으로 벌어짐)
    U.rot(tail, tp, [0, 1, 0], -s * open * .5); // 옆으로 펼침
    if (m !== 'attack') {
      U.sway(tail, { pivot: tp, axis: [0, 0, 1], amp: m === 'chase' ? 5 : 4, lag: .2, reach: 4, off: s < 0 ? 0 : .25, cyc: 3 }); // 파르르
      U.sway(tail, { pivot: tp, axis: [1, 0, 0], amp: m === 'chase' ? 14 : 9, lag: .25, reach: 4, off: s < 0 ? .1 : .6 });
    }
  }
  // 4) 몸: 엉덩이에서 앞으로 갈수록 출렁·비틀(직각 상체), 머리 쪽이 크게
  const body = [5, 6, ...R(9, 35)], pv = [0, 4.7, -.7], w = p => U.smooth((p[2] + .7) / 2.6);
  const yaw = m === 'attack' ? 0 : m === 'chase' ? 12 * U.irr(0, 4) : (m === 'idle' ? 6 : 12) * U.wave(0);
  const roll = m === 'attack' ? 0 : (m === 'idle' ? 6 : 10) * U.wave(.25);
  const dip = m === 'attack' ? (a < 0 ? 10 * (-a / .15) : 10 - 28 * U.smooth(a / .45)) : m === 'idle' ? 5 * U.b : m === 'chase' ? 8 + 6 * U.irr(.25, 3) : 7 * U.wave(.25, 2);
  // 5) 숨: 재킷
  U.breathe([5], [0, 5.2, .5], m === 'chase' ? .06 : .04);
  // 6) 머리: 몸이 비틀리는 만큼 반대로 돌려 너를 계속 봄 + 갸웃·멈칫(목 뿌리에서)
  const head = R(29, 35), np = U.root(29);
  if (m === 'attack') U.rot(head, np, [1, 0, 0], a < 0 ? -18 * (-a / .15) : 20 * U.smooth(a / .5));
  else {
    U.rot(head, np, [0, 0, 1], (m === 'idle' ? 24 : 22) * U.hold(.35, 3) + 7 * U.twitch(2) - roll);
    U.rot(head, np, [0, 1, 0], -yaw + (m === 'chase' ? 0 : 14 * U.hold(.8, 3)));
    U.rot(head, np, [1, 0, 0], -dip * .8 + (m === 'chase' ? -10 : 0));
  }
  U.bend(body, pv, [1, 0, 0], p => dip * w(p));
  U.bend(body, pv, [0, 0, 1], p => roll * w(p));
  U.bend(body, pv, [0, 1, 0], p => yaw * w(p));
  U.spine({ only: body, pivot: [0, 4.6, -.7], lo: 4.6, hi: 5.6, bob: -.15 * g * (.5 + .5 * U.wave(.25, 2)) });
};
