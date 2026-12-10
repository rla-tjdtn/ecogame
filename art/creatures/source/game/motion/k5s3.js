// 청음귀(k5s3, set4/f5n) 특징 동작: 머리 양옆의 거대한 귓바퀴 두 장이 따로따로 소리 나는 쪽으로 홱 돌아가 멈칫(hold)하고, 끝이 파르르 떨며 타원을 그린다.
// 눈 없는 머리는 소리를 좇아 고개를 기울이고 멈춰 듣는다(갸웃·두리번). 추격: 귀를 뒤로 바짝 젖혀 붙이고 머리를 낮게 앞으로 내밀어 불규칙하게 흔들며 기어 온다.
// 덮침: 귀를 앞으로 활짝 펼치며 머리를 뒤로 젖혔다가 입 틈째 앞으로 내리꽂는다. 등은 숨 쉬며 비틀리고 출렁(바닥 짚은 손·발은 그대로).
// 그룹(node motion-groups.js k5s3): 0 몸통, 1-2 허리·엉덩이, 3 등뼈, 4-12 왼(-x) 앞다리·손, 13-21 오른 앞다리·손, 22-37 뒷다리·발, 38 목, 39-45 얼굴·입, 46-48 왼 귀, 49-51 오른 귀
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 귀: 따로 돌아감(멈칫) + 끝 떨림(두 축), 추격 땐 뒤로 젖혀 붙임, 덮칠 땐 앞으로 활짝
  for (const s of [-1, 1]) {
    const ear = s < 0 ? R(46, 48) : R(49, 51), ep = U.root(s < 0 ? 47 : 50), off = s < 0 ? 0 : .37;
    if (m === 'attack') { U.rot(ear, ep, [0, 1, 0], s * (a < 0 ? -25 * (-a / .15) : 30 * U.smooth(a / .4))); U.rot(ear, ep, [0, 0, 1], s * (a < 0 ? 0 : 18 * U.smooth(a / .4))); continue; }
    // 끝이 파르르(경련) + 두 축 진자
    U.orbit(ear, ep, [1, 0, 0], [0, 0, 1], m === 'chase' ? 5 : 5, { lag: .2, reach: 2.8, off });
    U.rot(ear, ep, [1, 0, 0], 2.5 * U.twitch(s + 3));
    if (m === 'chase') { U.rot(ear, ep, [1, 0, 0], -38 + 3 * U.irr(off, 2)); U.rot(ear, ep, [0, 0, 1], -s * 25); } // 뒤로 젖혀 바짝
    else U.rot(ear, ep, [0, 1, 0], s * (m === 'idle' ? 9 : 10) * U.hold(off + (s < 0 ? .1 : .55), 2.2)); // 소리 쪽으로 홱 → 멈칫
  }
  // 2) 머리: 소리 좇아 갸웃·두리번·멈칫, 추격 땐 낮게 내밀고 불규칙하게
  const head = R(38, 51), np = U.root(38); // (낮게 엎드리면 목 자리가 바뀜 → 지금 자세에서 잼)
  if (m === 'attack') U.rot(head, np, [1, 0, 0], a < 0 ? -28 * (-a / .15) : -28 + 52 * U.smooth(a / .45) - 8 * U.smooth((a - .6) / .4));
  else {
    U.rot(head, np, [0, 1, 0], m === 'chase' ? 6 * U.irr(.4, 1) : (m === 'idle' ? 10 : 12) * U.hold(.3, 2));
    U.rot(head, np, [0, 0, 1], m === 'chase' ? 4 * U.irr(.2, 2) : (m === 'idle' ? 9 : 8) * U.hold(.05, 2) + 1.5 * U.twitch(1));
    U.rot(head, np, [1, 0, 0], m === 'chase' ? 12 + 3 * U.irr(.1, 3) : (m === 'idle' ? 6 : 5) * U.wave(.1, 2));
  }
  // 3) 숨: 갈비통이 부풀었다 꺼짐
  U.breathe([0], [0, 1.35, .3], m === 'chase' ? .07 : .05);
  // 4) 몸: 엉덩이 쪽에서 앞으로 갈수록 비틀리고 출렁(앞발·뒷발은 그대로)
  const body = [0, 1, 2, 3, ...head], pv = U.center(2), w = p => U.smooth((p[2] + 2.0) / 3.4);
  const yaw = m === 'attack' ? 0 : m === 'chase' ? 3 * U.irr(0, 4) : (m === 'idle' ? 2 : 3) * U.wave(0);
  const roll = m === 'attack' ? 0 : (m === 'idle' ? 2 : 3.5) * U.wave(.25);
  const lift = m === 'attack' ? (a < 0 ? -4 * (-a / .15) : -4 + 12 * U.smooth(a / .5)) : m === 'idle' ? -3 * U.b : m === 'chase' ? -3 + 3 * U.irr(.25, 2) : 3 * U.wave(.25, 2);
  U.bend(body, pv, [1, 0, 0], p => -lift * w(p));
  U.bend(body, pv, [0, 0, 1], p => roll * w(p));
  U.bend(body, pv, [0, 1, 0], p => yaw * w(p));
};
module.exports.qa = { pop: .24, popA: .35, why: '키 3.6 작은 몸에 긴 귀(청음귀 특징)가 소리 듣듯 홱 돌아 멈칫 — 귀 끝이 키 대비 크게 움직임(특징 동작만 어림 20% 남짓)' };
