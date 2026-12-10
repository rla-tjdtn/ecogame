// 덮개(k9s2, set2/d9n) 특징 동작: 천장 배관에 발로 매달린 몸이 박쥐처럼 거꾸로 늘어져, 골반에서 머리까지 채찍처럼 물결치며 진자로 흔들린다.
// 살막 날개는 어깨에서 손끝으로 지연된 물결로 타원을 그리며 너울대고, 거꾸로 달린 머리는 멈칫거리며 아래를 훑어 사냥감을 찾는다.
// 추격 땐 몸이 앞으로 크게 휘청이며 날개가 거칠게 펄럭이고, 덮칠 땐 뒤로 크게 감았다가 앞으로 내리덮는다.
// 그룹(node motion-groups.js k9s2): 0 배관, 1-14 다리·배관 감은 발가락, 15 골반, 16 허리, 17 몸통, 18-29 왼 날개(팔·손가락·막), 30-41 오른 날개,
//   42 목, 43-48 머리, 49 늘어진 붉은 끈
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 머리: 목 뿌리에서 거꾸로 매달린 채 고개를 돌려 훑음(세로축, 멈칫) + 끄덕
  const nk = U.root(42), head = R(43, 48);
  if (m === 'attack') U.rot([42, ...head], nk, [1, 0, 0], a < 0 ? 14 * (-a / .15) : -30 * U.smooth(a / .5));
  else {
    U.bend([42, ...head], nk, [0, 1, 0], p => ((m === 'chase' ? 14 * U.irr(.3, 1) : (m === 'idle' ? 40 : 32) * U.hold(.2, 4)) + 4 * U.twitch(3)) * U.smooth(U.dist(p, nk) / .7));
    U.rot([42, ...head], nk, [1, 0, 0], (m === 'chase' ? -10 : 0) + 8 * U.wave(.5, 2));
  }
  // 2) 날개: 어깨에서 끝으로 늦게 따라오는 물결(위아래 + 앞뒤 → 끝이 타원)
  for (const s of [-1, 1]) {
    const sel = s < 0 ? R(18, 29) : R(30, 41), pv = [s * .92, 5.5, 0];
    if (m === 'attack') { U.rot(sel, pv, [1, 0, 0], a < 0 ? 10 * (-a / .15) : -26 * U.smooth(a / .55)); continue; }
    const A = m === 'chase' ? 9 : m === 'walk' ? 8 : 6;
    U.sway(sel, { pivot: pv, axis: [0, 0, 1], amp: s * A, lag: .2, reach: 5, off: s < 0 ? 0 : .08, cyc: 1 });
    U.sway(sel, { pivot: pv, axis: [1, 0, 0], amp: A * .7, lag: .2, reach: 5, off: .25 });
  }
  // 3) 붉은 끈: 늦게 출렁
  if (m !== 'attack') U.orbit([49], U.root(49), [1, 0, 0], [0, 0, 1], 14, { lag: .3, reach: 3.5, off: .4 });
  // 4) 숨
  U.breathe([17], U.center(17), m === 'chase' ? .07 : .05);
  // 5) 거꾸로 매달린 몸: 골반 → 머리 사슬(채찍 진자, 앞뒤 + 좌우). 발·배관은 그대로
  const hang = R(15, 49), J = [[0, 8.35, 0], [0, 7.2, .03], [0, 6.0, 0], [0, 5.0, .1], [0, 4.2, .3]];
  const fb = j => (m === 'attack' ? (a < 0 ? 7 * (-a / .15) : -11 * U.smooth(a / .6)) : (m === 'chase' ? -3 + 5 * U.irr(.05 - j * .15, 2) : (m === 'idle' ? 2.5 : 4) * U.wave(.05 - j * .15))) * (.7 + .3 * j);
  const lr = j => (m === 'attack' ? 0 : (m === 'idle' ? 1.2 : 1.6 * Math.max(g, .6)) * U.wave(.3 - j * .15) * (.7 + .3 * j));
  U.chain(hang, J, [1, 0, 0], fb);
  U.chain(hang, J, [0, 0, 1], lr);
  // 몸 비틀기(세로축) — 골반 아래로 갈수록
  U.bend(hang, [0, 8.3, 0], [0, 1, 0], p => (m === 'attack' ? 0 : 7 * Math.max(g, .5) * U.wave(.15)) * U.smooth((8.3 - p[1]) / 3));
};
module.exports.qa = { pop: 0.28, popA: 0.37, why: '2026-12-10 장면 확인(대기·덮침·추격 앞/옆): 찢어짐·흰 판 없음, 흰 면 점수 낮음 — 큰 특징 동작이라 장면 사이 이동이 큼' };
