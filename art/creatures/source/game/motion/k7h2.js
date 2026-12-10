// 걸상(k7h2, set1/c7h) 특징 동작: 벌로 책걸상을 이고 선 아이. 등과 하나가 된 책상이 걸음마다 무겁게 덜컹 기울고(몸보다 늦게),
//  쇠다리 넷이 덜덜 떨고, 상판 밑 얼굴을 덮은 긴 머리카락이 두 축으로 늘어져 흔들린다. 바닥을 스치는 긴 팔이 늦게 끌려온다.
//  걷기·대기: 짓눌려 몸을 떨며 고개를 들었다 멈칫. 추격: 머리를 숙이고 황소처럼 들이받으러 오며 책상이 요란하게 흔들리고 팔을 앞으로 휘젓는다.
//  덮침: 책상을 뒤로 들어 올렸다가 머리째 앞으로 내리찍는다.
// 그룹(node motion-groups.js k7h2): 0-15 다리·발, 16 반바지, 17 굽은 등, 18 몸통, 19 상판, 20 서랍, 21·22 쇠다리, 23 가로대, 24·25 쇠가 꿰뚫은 등살,
//  26·27 어깨끈, 28-35 오른팔·손(−x), 36-43 왼팔·손, 44 목, 45-48 머리, 49 머리카락, 50 이름표
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  const desk = [19, 20, 21, 22, 23], dp = [0, 4.95, .1];
  // 1) 쇠다리: 끝이 덜덜 떨림(경련) + 늦게 휘청
  for (const [gi, s] of [[21, -1], [22, 1]]) {
    const r = U.root(gi);
    if (m !== 'attack') U.bend([gi], dp, [0, 0, 1], p => (s * 2 + 3 * U.twitch(gi) + (m === 'chase' ? 3 * U.irr(.3, gi) : 2 * U.wave(.4))) * U.smooth((p[1] - 5) / 2.2));
    else U.bend([gi], dp, [1, 0, 0], p => -6 * pre * U.smooth((p[1] - 5) / 2.2));
    void r;
  }
  // 2) 책상 통째: 몸보다 늦게 덜컹(좌우 기울기·앞뒤), 꿰뚫린 등살은 뿌리에서 끝으로 같이 휨
  const dr = m === 'attack' ? 0 : (m === 'chase' ? 9 * U.wave(.35) + 3 * U.irr(.35, 1) : m === 'walk' ? 9 * U.wave(.35) : 5 * U.hold(.3, 2)) + 2 * U.twitch(4);
  const dpch = m === 'attack' ? -14 * pre + 24 * U.smooth(a / .5) : m === 'chase' ? -6 + 7 * U.wave(.45, 2) : m === 'walk' ? 5 * U.wave(.45, 2) : -4 + 6 * U.b;
  const bendFlesh = deg => (ax => U.bend([24, 25], dp, ax, p => deg * U.smooth((p[1] - 4.7) / .5)));
  U.rot(desk, dp, [0, 0, 1], dr); bendFlesh(dr)([0, 0, 1]);
  U.rot(desk, dp, [1, 0, 0], dpch); bendFlesh(dpch)([1, 0, 0]);
  // 3) 머리카락: 얼굴 앞에 늘어진 채 두 축 진자(끝이 타원), 추격 땐 크게 출렁
  const hairTop = [0, 4.95, 1.25];
  if (m !== 'attack') U.orbit([49], hairTop, [1, 0, 0], [0, 0, 1], m === 'chase' ? 24 : m === 'walk' ? 15 : 10, { lag: .2, reach: 2.3, off: .2, ratio: .8 });
  // 4) 머리: 상판 밑에서 고개를 들었다 멈칫·두리번, 떨림
  const head = R(44, 50), np = [0, 4.75, .5];
  if (m === 'attack') U.rot(head, np, [1, 0, 0], -16 * pre + 26 * U.smooth(a / .5));
  else {
    U.rot(head, np, [0, 1, 0], (m === 'idle' ? 28 : m === 'chase' ? 8 : 20) * U.hold(.6, 3));
    U.rot(head, np, [1, 0, 0], (m === 'chase' ? 10 : -6) + 8 * U.wave(.15, 2) + 3 * U.twitch(2));
  }
  // 5) 긴 팔: 바닥을 스치며 늦게 끌려옴(두 축), 추격은 앞으로 휘저음, 덮침은 앞으로 내뻗음
  for (const [sel, sh, s] of [[R(28, 35), [-.72, 4.75, .25], -1], [R(36, 43), [.72, 4.75, .25], 1]]) {
    if (m === 'attack') U.rot(sel, sh, [1, 0, 0], 12 * pre - 55 * U.smooth(a / .55));
    else {
      if (m === 'chase') U.rot(sel, sh, [1, 0, 0], -20 - 6 * U.wave(s > 0 ? 0 : .5));
      U.orbit(sel, sh, [1, 0, 0], [0, 0, 1], m === 'chase' ? 8 : m === 'walk' ? 7 : 5, { lag: .15, reach: 4.5, off: s > 0 ? .1 : .6 });
    }
  }
  // 6) 숨: 짓눌린 등·몸통이 헐떡임
  U.breathe([17, 18], [0, 4.1, 0], .06);
  // 7) 몸통: 무게에 눌려 걸음마다 푹 내려앉고, 비틀고, 추격은 머리부터 들이받듯 숙임 — 떨림
  const pitch = m === 'chase' ? 14 + 6 * U.irr(0, 3) : m === 'walk' ? 4 + 4 * U.wave(0, 2) : m === 'idle' ? 4 * U.b + 1.5 * U.twitch(5) : -14 * pre + 18 * U.smooth(a / .5);
  spineRigid(U, { pivot: [0, 2.9, -.25], lo: 2.9, hi: 5.2, skip: R(0, 15), yaw: 10 * Math.max(g, U.idle * .5) * U.wave(0), roll: (8 * Math.max(g, U.idle * .4)) * U.wave(.25) + 2 * U.twitch(6), pitch, bob: m === 'attack' ? -.2 * pre + .12 * U.smooth(a) : -.16 * Math.max(g, .3) * Math.abs(U.wave(.25)) }, [[R(28, 35), [-.72, 4.75, .25]], [R(36, 43), [.72, 4.75, .25]]]);
};
// 몸통 휘기 + 늘어진 팔은 어깨 높이의 휨 각도로 통째로 따라 돌림(팔이 비틀려 늘어나지 않게)
function spineRigid(U, o, rig) {
  U.spine({ ...o, skip: [...(o.skip || []), ...rig.flatMap(r => r[0])] });
  for (const [sel, anc] of rig) { const w = U.smooth((anc[1] - o.lo) / (o.hi - o.lo));
    if (o.pitch) U.rot(sel, o.pivot, [1, 0, 0], o.pitch * w); if (o.roll) { U.rot(sel, o.pivot, [0, 0, 1], o.roll * w); U.rot(sel, U.root(sel[0]), [0, 0, 1], -o.roll * w * .7); } if (o.yaw) U.rot(sel, o.pivot, [0, 1, 0], o.yaw * w); if (o.bob) U.move(sel, [0, o.bob * w, 0]); }
}

module.exports.qa = { pop: .25, why: '바닥을 스치는 긴 손이 기준(특징 끔)에서도 같은 정점 15.1% — 추격에서 팔을 앞으로 휘젓고 몸을 숙여 들이받는 동작이 더해져 23.3%. 장면 확인: 찢어짐·뒤집힘 없음, 늘어남 6.65x(덮침 책상 방향을 머리와 맞춰 15.7x 에서 줄임)' };
