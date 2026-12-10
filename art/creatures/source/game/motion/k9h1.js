// 키다리(k9h1, set3/e9h) 특징 동작: 천장을 따라 접힌 등 끝에서 거꾸로 매달린 얼굴이 긴 목 끝에서 진자처럼 크게 흔들리고,
// 멈칫거리며 고개(거꾸로)를 돌려 사냥감을 찾는다. 바닥까지 늘어진 긴 팔이 늦게 따라 휘청이고 손가락이 꼼지락,
// 천장을 짚은 팔은 더듬듯 기어간다. 추격 땐 접힌 몸이 앞으로 꺾여 얼굴과 긴 팔이 먼저 달려들고, 덮칠 땐 뒤로 젖혔다가 내리꽂는다.
// 그룹(node motion-groups.js k9h1): 0-17 다리·발, 18 골반, 19-21 척추·등·몸통(천장 따라 수평), 22-23 늘어진 목, 24-40 얼굴, 41 머리카락,
//   42-49 천장 짚은 팔·손, 50-57 늘어진 긴 팔·손, 58-73 뺨 받친 짧은 팔 둘
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const legs = R(0, 17), upper = R(18, 73);
  // 1) 매달린 얼굴: 목 사슬(뿌리 → 목 가운데 → 얼굴)로 앞뒤·좌우 진자, 뿌리→끝 지연
  const n0 = U.root(22), fc = U.center(24), J = [n0, U.center(22), U.add(U.mul(U.center(22), .5), U.mul(fc, .5)), fc];
  const headSel = [...R(22, 41), ...R(58, 73)];
  const pend = j => { if (m === 'attack') return a < 0 ? 10 * (-a / .15) : -22 * U.smooth(a / .55) + 6 * U.smooth((a - .6) / .4); // 뒤로 감았다가 앞으로 내리꽂음
    const A = m === 'chase' ? 8 : m === 'walk' ? 7 : 6; return -(m === 'chase' ? 6 : 0) + A * (.6 + .5 * j) * (m === 'chase' ? U.irr(.1 - j * .15, 1) : U.wave(.1 - j * .15)); };
  const side = j => (m === 'attack' ? 0 : (m === 'idle' ? 5 : 6) * (.6 + .5 * j) * U.wave(.35 - j * .15));
  U.chain(headSel, J, [1, 0, 0], pend);
  U.chain(headSel, J, [0, 0, 1], side);
  // 2) 거꾸로 된 고개 돌리기(세로축): 멈칫 곡선 — 목 뿌리 쪽은 적게, 얼굴·뺨 받친 손은 전부
  const fc2 = U.center(24), yaw = m === 'attack' ? 0 : m === 'chase' ? 14 * U.irr(.3, 2) + 5 * U.twitch(1) : (m === 'idle' ? 34 : 26) * U.hold(.2, 2.5);
  U.bend(headSel, [fc2[0], 0, fc2[2]], [0, 1, 0], p => yaw * U.smooth((12.3 - p[1]) / 2.3));
  // 3) 머리카락: 얼굴에서 아래로 늘어져 늦게 타원으로 흔들림
  const hr = U.add(U.center(24), [0, -.9, 0]);
  if (m !== 'attack') U.orbit([41], hr, [1, 0, 0], [0, 0, 1], m === 'chase' ? 4 : 3, { lag: .2, reach: 3.5, off: .3 });
  // 4) 늘어진 긴 팔: 어깨에서 늦게 따라오는 큰 진자(두 축) + 추격·덮침 땐 앞으로 뻗어 움켜쥠, 손가락 꼼지락
  const sR = U.root(50), longArm = R(50, 57);
  if (m === 'attack') U.rot(longArm, sR, [1, 0, 0], a < 0 ? 12 * (-a / .15) : -34 * U.smooth(a / .5));
  else { U.orbit(longArm, sR, [1, 0, 0], [0, 0, 1], m === 'chase' ? 13 : m === 'walk' ? 11 : 6, { lag: .2, reach: 8, off: .55, ratio: .6 });
    if (m === 'chase') U.rot(longArm, sR, [1, 0, 0], -16); }
  for (let i = 53; i <= 56; i++) U.rot([i], U.root(i), [1, 0, 0], m === 'attack' ? (a > .3 ? 30 : -15) : 18 * U.twitch(i) + 10 * U.wave(i * .2, 2));
  // 5) 천장 짚은 팔: 천장을 더듬어 짚어 나가듯 들썩
  const sL = U.root(42);
  U.orbit(R(42, 49), sL, [0, 0, 1], [1, 0, 0], m === 'attack' ? 0 : m === 'chase' ? 12 : 9, { lag: .15, reach: 2.5, off: .8 });
  for (let i = 45; i <= 48; i++) U.rot([i], U.root(i), [1, 0, 0], 14 * U.twitch(i + 3));
  // 6) 숨: 몸통이 부풀었다 꺼짐
  U.breathe([21], U.center(21), m === 'chase' ? .07 : .05);
  // 7) 몸통: 골반에서 앞쪽(접힌 등 끝)으로 갈수록 크게 숙이고·비틀고·기울임 (매달린 것까지 통째로 → 찢어지지 않음)
  const hip = [0, 11.75, -1.1], w = p => U.smooth((p[2] + .9) / 2.2);
  const pitch = m === 'chase' ? 7 + 3 * U.irr(0, 3) : m === 'walk' ? 2 + 2.5 * U.wave(0, 2) : U.idle ? 3 * U.b : a < 0 ? -8 * (-a / .15) : 14 * U.smooth(a / .7);
  U.bend(upper, hip, [1, 0, 0], p => pitch * w(p));
  U.bend(upper, hip, [0, 1, 0], p => (m === 'attack' ? 0 : 7 * Math.max(g, .5) * U.wave(0)) * w(p));
  U.bend(upper, hip, [0, 0, 1], p => (m === 'attack' ? 0 : 4 * Math.max(g, .6) * U.wave(.25)) * w(p));
};
module.exports.qa = { pop: .21, why: '기준(특징 끔) 14.8%: 바닥까지 늘어진 팔·거꾸로 매달린 얼굴의 진자 흔들림이 추격 장면 사이에 커짐. 장면에 찢어짐·뒤집힘 없음' };
