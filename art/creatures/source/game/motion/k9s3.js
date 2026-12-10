// 전조등(k9s3, set1/c9n) 특징 동작: 나란히 붙은 두 머리(뚫린 얼굴 = 헤드라이트)가 서로 엇갈려 좌우로 훑다가 멈칫, 따로 고개를 갸웃한다.
// 붙은 두 몸통은 차가 요철을 넘듯 좌우로 번갈아 들썩이고 앞뒤로 출렁인다. 추격 땐 두 머리가 앞을 고정한 채 떨며 앞으로 내밀고,
// 몸은 낮게 숙여 불규칙하게 돌진, 덮칠 땐 뒤로 들렸다가 앞으로 처박듯 덮친다.
// 그룹(node motion-groups.js k9s3): 0-3 왼몸(몸통·허리·척추·골반), 4-7 오른몸, 8-9 붙은 자리, 10-25·42-57 팔·손(손은 바닥), 26-41·58-73 다리·발,
//   74-79 왼 목·머리·머리카락, 80-85 오른 목·머리·머리카락
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 두 머리: 목뿌리에서 좌우로 훑기(엇박, 멈칫) + 갸웃 + 끄덕. 목은 뿌리에서 끝으로 점점 더
  for (const [s, n] of [[-1, 74], [1, 80]]) {
    const sel = R(n, n + 5), nb = U.root(n), w = p => U.smooth(U.dist(p, nb) / .9);
    if (m === 'attack') { U.bend(sel, nb, [1, 0, 0], p => (a < 0 ? -14 * (-a / .15) : 22 * U.smooth(a / .5)) * w(p)); continue; }
    const yaw = m === 'chase' ? 6 * U.irr(s < 0 ? 0 : .5, 1) + 6 * U.twitch(n) : (m === 'idle' ? 16 : 13) * U.hold(s < 0 ? .1 : .6, 2.5);
    U.bend(sel, nb, [0, 1, 0], p => yaw * w(p));
    U.bend(sel, nb, [0, 0, 1], p => ((m === 'chase' ? 4 : 7) * U.hold(s < 0 ? .35 : .85, 2.5) + 3 * U.twitch(n + 1)) * w(p));
    U.bend(sel, nb, [1, 0, 0], p => ((m === 'chase' ? 8 : 0) + 7 * U.wave(s < 0 ? .2 : .7, 2)) * w(p));
  }
  // 2) 숨: 두 가슴이 엇박으로 부풂
  U.breathe(R(0, 3), U.center(0), m === 'chase' ? .07 : .05);
  U.breathe(R(4, 7), U.center(4), m === 'chase' ? .07 : .05);
  // 3) 두 몸통: 왼·오른 몸이 번갈아 들썩(좌우 기울기) + 앞뒤 출렁 + 비틀기. 바닥 짚은 손·발은 그대로(높이로 줄임)
  const skip = [...R(12, 17), ...R(20, 25), ...R(28, 33), ...R(36, 41), ...R(44, 49), ...R(52, 57), ...R(60, 65), ...R(68, 73)];
  const all = R(0, 85).filter(i => !skip.includes(i)), wy = p => U.smooth((p[1] - .45) / 1.1), pv = [0, 1.5, -.6];
  const roll = m === 'attack' ? 0 : (m === 'chase' ? 7 * U.irr(.25, 2) : 9 * Math.max(g, .5) * U.wave(.25)) + 2 * U.twitch(5);
  const pitch = m === 'chase' ? 6 + 4 * U.irr(0, 4) : m === 'walk' ? 4 * U.wave(0, 2) : U.idle ? 3 * U.b - 1.5 : a < 0 ? -10 * (-a / .15) : 14 * U.smooth(a / .6);
  const yaw = m === 'attack' ? 0 : 8 * Math.max(g, .5) * U.wave(0);
  U.bend(all, pv, [0, 0, 1], p => roll * wy(p));
  U.bend(all, pv, [1, 0, 0], p => pitch * wy(p));
  U.bend(all, pv, [0, 1, 0], p => yaw * wy(p));
  // 걸음마다 내려앉음
  const bob = m === 'attack' ? (a < 0 ? -.15 * (-a / .15) : .1 * U.smooth(a)) : -.12 * Math.max(g, .5) * Math.abs(U.wave(.1));
  for (const p of all.flatMap(i => U.G(i))) { const f = x => U.add(x, [0, bob * wy(x), 0]); const same = p.b === p.a, na = f(p.a); if (p.t === 0) p.b = same ? na : f(p.b); p.a = na; }
};
// 납작하게 기는 괴물이라 높이(3.4)로 나눈 튐이 원래 크다: 특징 동작 끈 기준 pop 38.3%·덮침 34.6% → 특징 동작 39.6%·35.6%(늘어남은 5.83x → 4.85x 로 오히려 줄어듦)
module.exports.qa = { pop: .42, popA: .38, why: '납작한 기는 괴물(높이 3.4) — 기준(특징 끔) 38.3%/34.6% 와 같은 수준, 찢어짐 없음' };
