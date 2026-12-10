// 수간호사(k4h1, set4/f4h) 특징 동작: 꼿꼿한 회진 걸음 위로 한쪽으로 꺾인 목이 갑자기 딱딱 꺾이며(경련) 붕대 얼굴이 병실을 하나씩 들여다보듯 멈칫,
// A 라인 치마 단이 걸음마다 무겁게 휘돌고, 주사기 쥔 오른손이 바늘을 세운 채 까딱이다 추격 땐 높이 치켜든다. 늘어뜨린 왼손의 긴 손가락이 꼼지락.
// 덮칠 땐 몸을 뒤로 젖히며 주사기를 머리 위로 들었다가 앞으로 내리꽂고, 왼손은 앞으로 뻗어 붙잡는다.
// 그룹(node motion-groups.js k4h1): 0-7 다리·구두, 8 치마, 9 치마 단, 10 앞치마, 11 허리끈, 12 몸통, 13-18 끈·단추·깃·이름표, 19 목, 20-30 붕대 얼굴·눈, 31 머리, 32 간호모,
//   33-45 오른팔(소매·손·주사기), 46-55 왼팔(소매·긴 손가락)
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, ch = m === 'chase', id = m === 'idle', at = m === 'attack', R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 왼손 긴 손가락: 하나씩 꼼지락(추격 땐 움켜쥐듯)
  [51, 52, 53, 54].forEach((f, i) => U.rot([f], U.root(f), [1, 0, 0], at ? -30 * U.smooth(a / .5) : (ch ? 30 : 18) * U.wave(.15 + i * .17, 2) + 4 * U.twitch(i + 1)));
  // 2) 머리: 꺾인 목에서 고개가 딱딱 꺾임(멈칫 + 경련), 병실을 들여다보듯 좌우로
  const head = R(19, 32), np = [0, 7.4, .05];
  if (at) { U.rot(head, np, [1, 0, 0], a < 0 ? -18 * (-a / .15) : 26 * U.smooth(a / .5)); U.rot(head, np, [0, 0, 1], a < 0 ? 10 : 0); }
  else {
    U.rot(head, np, [0, 1, 0], (id ? 22 : ch ? 10 : 16) * U.hold(.55, 2));
    U.rot(head, np, [0, 0, 1], (id ? 10 : 8) * U.hold(.3, 2, 2) + 3 * U.twitch(4));
    U.rot(head, np, [1, 0, 0], (ch ? 16 : 5 * U.wave(.1, 2)) + 2 * U.twitch(7));
  }
  // 3) 오른팔(주사기): 바늘 세운 채 까딱 → 추격 땐 높이 치켜들고 찌를 듯 흔듦, 덮칠 땐 머리 위로 들었다 내리꽂음
  const rArm = R(33, 45), rsh = [-.82, 7.17, .06];
  if (at) { U.rot(rArm, rsh, [1, 0, 0], a < 0 ? -50 * (-a / .15) : -50 + 120 * U.smooth(a / .55)); U.rot(rArm, rsh, [0, 1, 0], -20 * U.smooth(a / .55)); }
  else {
    U.rot(rArm, rsh, [1, 0, 0], ch ? -38 + 22 * U.irr(.2, 3) : id ? -6 * U.hold(.4, 2) : 12 * U.wave(.5));
    U.orbit(rArm, rsh, [0, 0, 1], [0, 1, 0], ch ? 14 : 8, { lag: .2, reach: 2.5, off: .5 });
  }
  // 4) 왼팔: 치마에 붙어 늘어뜨린 팔 — 크게 들면 치마 살이 같이 끌려 찢어지므로 늦게 조금만 흔들고, 손가락으로 산다
  const lArm = R(46, 55), lsh = [.82, 7.17, .06];
  if (at) U.rot(lArm, lsh, [1, 0, 0], a < 0 ? 4 * (-a / .15) : -8 * U.smooth(a / .5));
  else {
    if (ch) U.rot(lArm, lsh, [1, 0, 0], -6 - 3 * U.irr(.6, 1));
    U.orbit(lArm, lsh, [1, 0, 0], [0, 0, 1], ch ? 5 : id ? 3 : 5, { lag: .25, reach: 3.5, off: 0, ratio: .5 });
  }
  // 5) 치마: 허리에서 단으로 갈수록 늦게·크게 휘돎(두 축)
  const skirt = [8, 9, 10], top = [0, 5.45, -.02];
  if (at) U.rot(skirt, top, [1, 0, 0], a < 0 ? 6 : -12 * U.smooth(a / .5) + 8 * U.smooth((a - .6) / .4));
  else U.orbit(skirt, top, [0, 0, 1], [1, 0, 0], ch ? 10 : id ? 3 : 7, { lag: .25, reach: 3.3, off: .3, ratio: .7 });
  // 6) 숨: 몸통
  U.breathe([12], [0, 6.55, 0], .05);
  // 7) 몸통: 꼿꼿하다가 추격 땐 크게 숙이고 비틀대며, 걸음마다 내려앉음
  const pitch = ch ? 18 + 6 * U.irr(0, 2) : m === 'walk' ? 3 + 3 * U.wave(0, 2) : id ? 3 * U.b : a < 0 ? -14 * (-a / .15) : -14 + 40 * U.smooth(a / .6);
  U.spine({ pivot: [0, 5.4, 0], lo: 5.4, hi: 8.6, skip: [...R(0, 7), 8, 9, 10], yaw: (ch ? 12 : 8) * Math.max(g, id ? .5 : 0) * U.irr(.05, 1), roll: 6 * Math.max(g, id ? .4 : 0) * U.wave(.25), pitch, bob: -.14 * g * Math.abs(U.wave(.25)) - (id ? .05 * U.b : 0) });
};
