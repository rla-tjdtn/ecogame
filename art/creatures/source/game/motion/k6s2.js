// 반쪽(k6s2, set2/d6h) 특징 동작: 세로로 갈라진 두 반쪽이 서로 엇박으로 바깥으로 벌어졌다 다시 붙으려 기울고(사이 실이 양끝에 붙은 채 늘었다 줄어듦),
// 두 반쪽 얼굴은 따로따로 다른 쪽을 보며 갸웃·멈칫한다 — 한 사람이 아닌 둘처럼. (팔은 손끝이 허벅지에 붙은 메시라 조금만.)
// 추격: 두 반쪽이 앞으로 숙여 머리를 내밀고 엇갈린 불규칙 박자로 비틀대며, 사이 실이 크게 늘었다 줄어든다.
// 덮침: 두 반쪽이 활짝 벌어졌다가 너를 사이에 끼우듯 안쪽·앞으로 덮친다.
// 그룹(node motion-groups.js k6s2): 0-7 왼(-x) 다리·발, 8 왼 골반, 9 허리, 10 몸통, 11 목, 12-17 머리, 18-25 팔·손, 26-30 단면,
//   31-38 오른 다리·발, 39 골반, 40 허리, 41 몸통, 42 목, 43-48 머리, 49-56 팔·손, 57-61 단면, 62-75 사이의 실
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const half = s => (s < 0 ? { body: R(9, 30), head: R(11, 17), arm: R(18, 25), hip: U.root(8), np: U.root(11), sp: U.root(18), kn: [21, 24] } : { body: R(40, 61), head: R(42, 48), arm: R(49, 56), hip: U.root(39), np: U.root(42), sp: U.root(49), kn: [52, 55] });
  const strands = R(62, 75);
  for (const s of [-1, 1]) {
    const H = half(s), off = s < 0 ? 0 : .37;
    // 1) 손가락: 디자인 메시에서 손끝이 허벅지와 붙어 있어(올린 메시가 한 덩어리) 손가락·팔을 크게 움직이면 손과 다리 사이가 막처럼 찢김 → 팔은 작게만
    // 2) 팔: 각자 박자로 흔들(두 축), 추격 땐 앞으로 뻗음
    if (m === 'attack') U.rot(H.arm, H.sp, [1, 0, 0], a < 0 ? 3 * (-a / .15) : 3 - 8 * U.smooth(a / .7));
    else if (m === 'chase') U.rot(H.arm, H.sp, [1, 0, 0], -5 + 2 * U.irr(off, 1));
    U.orbit(H.arm, H.sp, [1, 0, 0], [0, 0, 1], m === 'attack' ? 0 : m === 'idle' ? 2 : 4, { lag: .15, reach: 3.5, off: off + .5, ratio: .5 });
    // 3) 반쪽 머리: 서로 다른 쪽을 보며 갸웃·멈칫
    if (m === 'attack') U.rot(H.head, H.np, [1, 0, 0], a < 0 ? -12 : 18 * U.smooth(a / .5));
    else {
      U.rot(H.head, H.np, [0, 1, 0], m === 'chase' ? 8 * U.irr(off + .6, 1) : (m === 'idle' ? 18 : 14) * U.hold(off * 1.9 + .6, 2.2));
      U.rot(H.head, H.np, [0, 0, 1], (m === 'idle' ? 10 : 8) * U.hold(off + .2, 2) + 2.5 * U.twitch(s + 5));
      U.rot(H.head, H.np, [1, 0, 0], m === 'chase' ? 14 : 6 * U.wave(off + .1, 2));
    }
    // 4) 반쪽 몸: 엉덩이에서 바깥으로 벌어졌다 안으로 기울고(엇박), 숙이고, 비틀
    const apart = m === 'attack' ? (a < 0 ? 10 * (-a / .15) : 10 - 16 * U.smooth(a / .7)) : m === 'chase' ? 5 + 7 * U.irr(off, s + 1) : m === 'idle' ? 4 * U.hold(off + .1, 1.5) : 4 + 7 * U.wave(off + .1);
    const pitch = m === 'chase' ? 11 + 3 * U.irr(off + .2, 2) : m === 'walk' ? 4 + 4 * U.wave(off, 2) : U.idle ? 4 * U.b : a < 0 ? -8 * (-a / .15) : -8 + 26 * U.smooth(a / .7);
    const yaw = m === 'attack' ? -s * 12 * U.smooth(a / .5) : (m === 'chase' ? 10 * U.irr(off + .05, 4) : 10 * Math.max(g, .5) * U.wave(off));
    U.breathe([s < 0 ? 10 : 41], U.center(s < 0 ? 10 : 41), m === 'chase' ? .05 : .035);
    U.spine({ only: H.body, pivot: H.hip, lo: H.hip[1], hi: H.hip[1] + 3.6, roll: -s * apart, pitch, yaw, bob: -.14 * g * (.5 + .5 * U.wave(off + .25, 2)) });
    // 5) 사이 실: 이 반쪽 쪽 끝일수록 같이 움직임(양 끝이 붙은 채 늘었다 줄어듦)
    const hx = Math.abs(H.hip[0]), hw = p => U.smooth((s * p[0] + hx) / (2 * hx)), lo = H.hip[1], hi = H.hip[1] + 3.6, sw = p => U.smooth((p[1] - lo) / (hi - lo)) * hw(p);
    U.bend(strands, H.hip, [1, 0, 0], p => pitch * sw(p));
    U.bend(strands, H.hip, [0, 0, 1], p => -s * apart * sw(p));
    U.bend(strands, H.hip, [0, 1, 0], p => yaw * sw(p));
  }
};
