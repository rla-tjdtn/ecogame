// 여행가방(k6s1, set1/c6n) 특징 동작: 뚜껑이 경첩에서 입처럼 덜컥덜컥 여닫히고(안에서 쥔 손가락째), 가장자리를 쥔 손가락들이 제각각 톡톡 두드리며 꼼지락댄다.
// 거꾸로 접힌 얼굴은 틈으로 내다보며 갸웃·멈칫, 거꾸로 늘어진 머리카락이 크게 출렁, 짐표가 대롱대롱. 가방 몸은 뛸 때마다 좌우로 기우뚱.
// 추격: 뚜껑이 불규칙하게 미친 듯 덜컥이고 얼굴을 앞으로 내밀며 손가락이 경련한다. 덮침: 뚜껑을 활짝 젖혔다가 앞으로 콱 닫으며 얼굴이 튀어 나온다.
// (뜀은 디자인 걸음이 한다 — 바닥 짚은 손과 다리·발은 그대로)
// 그룹(node motion-groups.js k6s1): 0-1 가방 몸, 2-3 뚜껑, 4 손잡이, 5-6 잠금쇠, 7 속 어둠, 8 접힌 몸, 9 등뼈, 10 목, 11-16 거꾸로 얼굴, 17 머리카락, 18-19 무릎,
//   20-27 몸 가장자리 쥔 손가락, 28-31 뚜껑 쥔 손가락, 32-47 다리·발, 48-55 바닥 짚은 팔·손, 56 짐표
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 경첩: 지금 자세의 가방 몸 모서리 공(그룹 1: 왼아래·왼위·오른아래·오른위)에서 직접 잰다(뜀·기울기에 따라 달라짐)
  const C = U.G(1).map(q => q.a), ay = U.norm(U.sub(C[1], C[0])), ax = U.norm(U.sub(C[2], C[0]));
  const hinge = U.add(U.add(U.mul(U.add(C[0], C[1]), .5), U.mul(ax, -.06)), [0, 0, .49]);
  // 1) 가장자리 쥔 손가락: 톡톡 두드림(제각각)
  for (let i = 20; i <= 31; i++) { const ax = i < 28 ? [0, 0, 1] : [0, 1, 0]; U.rot([i], U.root(i), ax, m === 'attack' ? 0 : (m === 'chase' ? 14 : 10) * U.twitch(i * .9) + (m === 'idle' ? 8 * U.hold(i * .13, 2) : 0)); }
  // 2) 짐표: 대롱대롱
  U.orbit([56], U.root(56), [1, 0, 0], [0, 0, 1], m === 'attack' ? 0 : m === 'chase' ? 40 : 28, { lag: .2, reach: .8, off: .3 });
  // 3) 얼굴: 틈으로 내다보며 갸웃·멈칫, 머리카락은 거꾸로 늘어져 크게 출렁
  const head = R(10, 17), np = U.root(10);
  if (m !== 'attack') U.orbit([17], U.root(17), [1, 0, 0], [0, 0, 1], m === 'idle' ? 9 : 13 * Math.min(g, 1.2), { lag: .2, reach: 1.8, off: .55 });
  if (m === 'attack') U.rot(head, np, [1, 0, 0], a < 0 ? -15 * (-a / .15) : 35 * U.smooth(a / .5));
  else {
    U.rot(head, np, [0, 0, 1], (m === 'chase' ? 10 * U.irr(.2, 1) : (m === 'idle' ? 16 : 14) * U.hold(.2, 2.2)) + 3 * U.twitch(4));
    U.rot(head, np, [0, 1, 0], m === 'chase' ? 7 * U.irr(.6, 1) : 14 * U.hold(.65, 2));
    U.rot(head, np, [1, 0, 0], m === 'chase' ? 22 + 8 * U.irr(.1, 1) : 10 * U.wave(.1, 2));
  }
  // 4) 뚜껑: 경첩에서 입처럼 여닫힘(뚜껑 쥔 손가락째). +는 닫힘 쪽
  //   (뚜껑 판 일부 정점이 리깅에서 가방 몸 뼈에 묶여 있어 크게 여닫으면 판이 찢김 → 각도를 줄여 둠)
  const lid = [...U.G(2), ...U.G(3), ...[28, 29, 30, 31].flatMap(i => U.G(i)), ...[5, 6].flatMap(i => U.G(i)).filter(q => U.dist(q.a, U.center(3)) < U.dist(q.a, U.center(1)))]; // (잠금쇠 그룹은 몸 쪽·뚜껑 쪽 조각이 섞여 있음 → 뚜껑 쪽 조각만)
  const shut = m === 'attack' ? (a < 0 ? -14 * (-a / .15) : -14 + 26 * U.smooth(a / .7) - 5 * U.smooth((a - .75) / .25)) : m === 'chase' ? 7 + 7 * U.irr(.1, 1) : m === 'idle' ? 7 * U.hold(.4, 2) + 3 * U.b : 5 + 6 * U.wave(.1, 2);
  U.rot(lid, hinge, ay, shut);
  // 5) 숨: 접힌 몸이 부풀었다 꺼짐
  U.breathe([8, 18, 19], U.center(8), m === 'chase' ? .07 : .05);
  // 6) 가방 몸: 바닥 쪽에서 좌우로 기우뚱·비틀(다리·짚은 팔은 그대로)
  const body = [...R(0, 31), 56], bp = [0, .9, -.1];
  //   다리·짚은 팔의 뿌리(가방 몸에 박힌 곳)는 몸 기울기를 같이 받고, 뿌리에서 멀어질수록(무릎·팔꿈치 쪽) 덜 받는다
  //   (안 그러면 몸만 기울 때 허벅지 뿌리와 가방 밑이 찢어져 흰 조각이 보인다)
  const limbs = R(32, 55), roots = [32, 40, 48].map(i => U.root(i)), lw = p => 1 - U.smooth(Math.min(...roots.map(r => U.dist(p, r))) / .9);
  const bodyRot = (ax, d) => { U.rot(body, bp, ax, d); if (d) U.bend(limbs, bp, ax, p => d * lw(p)); };
  bodyRot([0, 0, 1], m === 'attack' ? 0 : (m === 'chase' ? 6 * U.irr(.25, 2) : (m === 'idle' ? 4 : 8) * U.wave(.25)));
  bodyRot([0, 1, 0], m === 'attack' ? 0 : (m === 'chase' ? 6 * U.irr(0, 4) : 7 * U.wave(0)));
  bodyRot([1, 0, 0], m === 'attack' ? (a < 0 ? -8 * (-a / .15) : -8 + 22 * U.smooth(a / .5)) : m === 'chase' ? 7 + 3 * U.irr(.4, 1) : 4 * U.wave(.2, 2));
};
