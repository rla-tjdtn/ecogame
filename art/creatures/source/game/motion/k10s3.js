// 영사기사(k10s3, set2/d10h) 특징 동작: 목 위의 영사기 머리가 감시 카메라처럼 끊어지듯 돌아가 멈추며(멈칫) 렌즈로 훑고,
// 등의 릴 두 개가 필름을 감듯 덜컥덜컥 돌았다 멈추며, 한 손은 머리의 손잡이를 빙빙 돌리고 다른 손은 앞을 더듬어 손가락을 꼼지락거린다.
// 추격 땐 렌즈를 앞으로 겨눠 떨며 몸을 숙여 돌진하고 더듬던 팔을 앞으로 쭉 뻗으며 릴이 거칠게 덜컥이고, 덮칠 땐 뒤로 젖혔다가 렌즈를 들이민다.
// 그룹(node motion-groups.js k10s3): 0-15 다리·발, 16 골반, 17 허리, 18 몸통, 19-23 왼 릴(위), 24-28 오른 릴(아래), 29 필름(몸을 감아 바닥으로),
//   30 목, 31-42 영사기 머리(렌즈·속 얼굴·살·작동등·손잡이 42), 43-50 손잡이 돌리는 팔·손, 51-58 더듬는 팔·손
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 릴: 원판 축(테두리 세 점의 법선)으로 필름을 감듯 덜컥덜컥 앞뒤로 돌아감(고리가 이어지게 왕복)
  for (const [g0, dir] of [[19, 1], [24, -1]]) {
    const ps = U.G(g0).filter(p => !p.op), c = U.center(g0 + 3), n = ps.length;
    if (n < 3) continue;
    const p0 = ps[0].a, p1 = ps[Math.floor(n / 3)].a, ax = U.norm((() => { const u = U.sub(p0, c), v = U.sub(p1, c); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; })());
    const spin = m === 'attack' ? 40 * U.smooth(a) : (m === 'chase' ? 34 * U.irr(.1, 3) : 26 * U.hold(0, 3)) + 6 * U.twitch(g0);
    U.rot(R(g0, g0 + 3), c, ax, dir * spin);
  }
  // 2) 손잡이 돌리기: 손잡이·손이 원을 그림(두 축 물결), 아래팔은 팔꿈치에서 손목으로 갈수록 따라감
  const crank = U.root(42), elb = U.root(44), wr = U.root(45), cy = m === 'chase' ? 2 : 1, CA = m === 'attack' ? 0 : m === 'idle' ? 10 : 22;
  const wc = p => U.smooth(U.along(p, elb, wr) * 1.3);
  U.bend([42, ...R(44, 50)], crank, [0, 1, 0], p => CA * U.wave(0, cy) * wc(p));
  U.bend([42, ...R(44, 50)], crank, [0, 0, 1], p => CA * U.wave(.25, cy) * wc(p));
  // 3) 더듬는 팔: 앞을 향해 휘젓기(타원), 손가락 꼼지락, 추격 땐 앞으로 뻗음
  const sL = U.root(51), feel = R(51, 58);
  if (m === 'attack') U.rot(feel, sL, [1, 0, 0], a < 0 ? 15 * (-a / .15) : -40 * U.smooth(a / .5));
  else {
    U.orbit(feel, sL, [0, 1, 0], [1, 0, 0], m === 'chase' ? 16 : m === 'walk' ? 18 : 12, { lag: .2, reach: 3, off: .3, ratio: .6 });
    if (m === 'chase') U.rot(feel, sL, [1, 0, 0], -(20 + 8 * U.irr(.2, 1)));
  }
  for (let f = 54; f <= 57; f++) U.rot([f], U.root(f), [1, 0, 0], m === 'attack' ? (a > .3 ? 25 : -10) : 22 * U.twitch(f) + 14 * U.wave(f * .17, 2));
  // 4) 영사기 머리: 목에서 위로 갈수록, 끊어지듯 돌아가 멈춤(멈칫 k 큼) + 기울임. 손잡이 손도 함께
  const headSet = [30, ...R(31, 42), ...R(44, 50)], nb = U.root(30), wH = p => U.smooth((p[1] - nb[1]) / .6);
  const yaw = m === 'attack' ? 0 : m === 'chase' ? 8 * U.irr(.1, 2) + 4 * U.twitch(1) : (m === 'idle' ? 28 : 22) * U.hold(.2, 3);
  const tilt = m === 'chase' ? 12 + 4 * U.twitch(2) : m === 'walk' ? 8 * U.hold(.55, 3, 2) : U.idle ? 10 * U.hold(.7, 3) : a < 0 ? -18 * (-a / .15) : 30 * U.smooth(a / .5);
  U.bend(headSet, nb, [0, 1, 0], p => yaw * wH(p));
  U.bend(headSet, nb, [1, 0, 0], p => tilt * wH(p));
  U.bend(headSet, nb, [0, 0, 1], p => (m === 'attack' ? 0 : 8 * U.hold(.35, 4) + 2 * U.twitch(3)) * wH(p));
  // 5) 숨
  U.breathe([18], U.center(18), m === 'chase' ? .07 : .05);
  // 6) 몸통 (필름은 높이에 따라 따라옴, 바닥 쪽 끝은 그대로)
  const pitch = m === 'chase' ? 13 + 4 * U.irr(0, 3) : m === 'walk' ? 3 + 3 * U.wave(0, 2) : U.idle ? 3 * U.b : a < 0 ? -12 * (-a / .15) : 18 * U.smooth(a / .6);
  U.spine({ pivot: [0, 4.15, 0], lo: 4.2, hi: 7.0, skip: R(0, 15), yaw: m === 'attack' ? 0 : 11 * Math.max(g, .5) * U.wave(0), roll: m === 'attack' ? 0 : 6 * Math.max(g, .5) * U.wave(.25) + 1.5 * U.twitch(6), pitch, bob: m === 'attack' ? 0 : -.15 * Math.max(g, .4) * Math.abs(U.wave(.1)) });
};
module.exports.qa = { pop: 0.25, popA: 0.28, why: '2026-12-10 장면 확인(대기·덮침·추격 앞/옆): 찢어짐·흰 판 없음, 흰 면 점수 낮음 — 큰 특징 동작이라 장면 사이 이동이 큼' };
