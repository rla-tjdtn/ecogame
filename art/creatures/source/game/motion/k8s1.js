// 누더기(k8s1, set3/e8h) 특징 동작: 길이가 다른 다리로 절뚝 — 걸음마다 몸이 한쪽으로 크게 기울어 내려앉고, 어긋난 목 위 머리가 늦게 휘청(관성).
//  긴 어른 팔은 무릎 아래까지 늘어진 채 무겁게 진자처럼 흔들리고, 이어 붙인 아이 팔 두 개는 꿰맨 마디마다 따로 꺾이며 허우적(뿌리→끝 물결),
//  세 번째 작은 손은 경련하듯 꼼지락. 배에 꿰매진 잠든 얼굴이 숨으로 부푼다.
//  추격: 비틀대다 튀어 나오며(불규칙) 몸을 숙이고 긴 팔·아이 팔을 앞으로 뻗어 움켜쥐려 한다. 덮침: 웅크렸다가 세 손을 한꺼번에 앞으로.
// 그룹(node motion-groups.js k8s1): 0-24 다리·발·실밥, 25 골반, 26-35 몸통·실밥, 36-40 배의 잠든 얼굴, 42-44 목, 45-83 머리(얼굴 세 조각), 84 머리카락,
//  85-98 긴 어른 팔(+x)·손·실밥, 99-112 이어 붙인 아이 팔 둘(−x, 99·100 / 103·104, 손 107-112), 113-121 세 번째 손, 122·123 끌리는 실과 바늘
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  const fingers = (list, amp, seed) => list.forEach((fi, j) => { const r = U.root(fi), d = U.sub(U.center(fi), r), ax = U.norm([-d[2], .01, d[0]]);
    const deg = m === 'attack' ? -10 * pre + 34 * U.smooth((a - .6) / .4) : m === 'chase' ? amp * 1.5 * U.irr(j * .15, seed + j) : amp * U.wave(j * .14 + seed * .1, 2) + 6 * U.twitch(fi);
    U.bend([fi], r, ax, p => deg * U.smooth(U.dist(p, r) / .6)); });
  // 1) 손가락: 긴 팔 손(88-91), 아이 손(108-111), 세 번째 손(117-120)
  fingers(R(88, 91), 12, 1); fingers(R(108, 111), 16, 3); fingers(R(117, 120), 22, 5);
  // 2) 세 번째 작은 손: 어깨에서 경련하듯 씰룩
  const p3 = U.root(113);
  if (m !== 'attack') { U.rot(R(113, 121), p3, [1, 0, 0], 16 * U.twitch(7) + 10 * U.wave(.6, 2)); U.rot(R(113, 121), p3, [0, 0, 1], 12 * U.twitch(9)); }
  else U.rot(R(113, 121), p3, [1, 0, 0], 10 * pre - 50 * U.smooth(a / .5));
  // 3) 이어 붙인 아이 팔: 어깨 → 꿰맨 팔꿈치 → 이음매 → 손목 → 손 사슬, 마디마다 따로 허우적(두 축)
  const J = [U.root(99), U.root(100), U.root(103), U.root(104), U.root(107), U.center(109)], n = J.length - 1, kid = R(99, 112);
  U.chain(kid, J, [1, 0, 0], j => { const s = j / (n - 1);
    if (m === 'attack') return (12 * pre - 26 * U.smooth(a / .5)) * (j === 0 ? 1 : .3);
    if (m === 'chase') return (j === 0 ? -20 : 0) + 6 * U.irr(.2 - s * .18, 4) * (.5 + s);
    return 5 * U.wave(.2 - s * .18) * (.5 + s); });
  U.chain(kid, J, [0, 1, 0], j => { const s = j / (n - 1); return m === 'attack' ? 0 : (m === 'chase' ? 5 : 4) * U.wave(.45 - s * .18) * (.5 + s); });
  // 4) 긴 어른 팔: 어깨에서 늘어진 무거운 진자(두 축, 끝이 타원), 추격·덮침은 앞으로 뻗음
  const shL = U.root(85), longArm = R(85, 98);
  if (m === 'attack') U.rot(longArm, shL, [1, 0, 0], 16 * pre - 75 * U.smooth(a / .5));
  else { if (m === 'chase') U.rot(longArm, shL, [1, 0, 0], -(45 + 6 * U.irr(.5, 2))); U.orbit(longArm, shL, [1, 0, 0], [0, 0, 1], m === 'chase' ? 7 : m === 'walk' ? 12 : 8, { lag: .2, reach: 5, off: .5 }); }
  // 5) 머리: 어긋난 목 위에서 늦게 휘청(관성), 갸웃 멈칫, 추격은 앞으로 내밀음
  const head = R(42, 84), np = [.2, 6.95, 0];
  if (m === 'attack') U.rot(head, np, [1, 0, 0], -14 * pre + 26 * U.smooth(a / .5));
  else {
    U.rot(head, np, [0, 0, 1], (m === 'chase' ? 14 * U.irr(.35, 6) : 16 * U.wave(.35)) + 3 * U.twitch(2)); // (몸 기울기보다 늦게)
    U.rot(head, np, [0, 1, 0], (m === 'idle' ? 30 : m === 'chase' ? 10 : 20) * U.hold(.6, 3));
    U.rot(head, np, [1, 0, 0], (m === 'chase' ? 18 : 0) + 7 * U.wave(.15, 2));
  }
  // 6) 숨: 부푼 배와 잠든 얼굴
  U.breathe([26, 27, ...R(32, 40)], [0, 5.0, .4], .07);
  // 7) 몸통: 절뚝 — 걸음마다 한쪽으로 크게 기울며 내려앉음(짝 안 맞는 다리), 비틀기, 추격은 숙임. 늘어진 팔들은 어깨 각도로 통째로
  const pitch = m === 'chase' ? 16 + 7 * U.irr(0, 2) : m === 'walk' ? 4 + 4 * U.wave(0, 2) : m === 'idle' ? 4 * U.b : -14 * pre + 20 * U.smooth(a / .5);
  const limp = Math.max(0, U.wave(.25)), o = { pivot: [0, 4.1, 0], lo: 4.1, hi: 7.2, skip: R(0, 24), yaw: 10 * Math.max(g, U.idle * .5) * U.wave(0),
    roll: m === 'attack' ? 0 : (U.idle ? 4 * U.wave(.25) : 14 * g * limp - 4 * g), pitch, bob: m === 'attack' ? -.2 * pre + .12 * U.smooth(a) : -.2 * Math.max(g, .3) * limp };
  const rig = [[longArm, shL], [R(99, 121), U.root(99)]];
  U.spine({ ...o, skip: [...o.skip, ...rig.flatMap(r => r[0])] });
  for (const [sel, anc] of rig) { const w = U.smooth((anc[1] - o.lo) / (o.hi - o.lo));
    if (o.pitch) U.rot(sel, o.pivot, [1, 0, 0], o.pitch * w); if (o.roll) U.rot(sel, o.pivot, [0, 0, 1], o.roll * w); if (o.yaw) U.rot(sel, o.pivot, [0, 1, 0], o.yaw * w); if (o.bob) U.move(sel, [0, o.bob * w, 0]); }
};
module.exports.qa = { pop: .29, popA: .40, why: '무릎 아래까지 늘어진 긴 어른 팔을 추격에서 앞으로 뻗어 휘젓고(27.2%), 덮침에서 세 손을 한꺼번에 앞으로 내지름(38.2%). 장면 확인: 찢어짐·뒤집힘 없음' };
