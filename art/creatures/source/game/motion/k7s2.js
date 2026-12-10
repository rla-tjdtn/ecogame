// 판서(k7s2, set2/d7h) 특징 동작: 바닥까지 자란 열 손가락이 마디마다 뿌리→끝 물결로 휘며 분필 끝으로 바닥을 좌우로 긁고(줄 긋기),
//  손가락마다 위상이 달라 거미발처럼 꿈틀댄다. 지워진 얼굴은 갸웃하며 멈칫 — 교실을 둘러보다 홱 돌아본다. 긴 치마 단이 늦게 흔들린다.
//  추격: 몸을 앞으로 숙이고 머리를 내밀며, 열 손가락이 앞으로 채찍처럼 휘몰아치고(불규칙) 팔이 앞으로 뻗는다.
//  덮침: 움츠렸다가 손가락을 앞으로 휘둘러 내려친다(든 손은 디자인이 위로 휘둘러 올림).
// 그룹(node motion-groups.js k7s2): 1-7 다리·신발, 8 치마, 9 카디건 몸통, 10 등뼈, 11-13 오른팔(−x)·손, 14-23 오른손 손가락(짝수)·분필(홀수),
//  24-26 왼팔·손, 27-36 왼손 손가락·분필, 37 목, 38-40 머리, 41·42 쪽머리
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  const hands = [{ arm: [11, 12, 13], f: [14, 16, 18, 20, 22], sh: [-.9, 6.95, 0], s: -1 }, { arm: [24, 25, 26], f: [27, 29, 31, 33, 35], sh: [.9, 6.95, 0], s: 1 }];
  // 1) 손가락 사슬: 뿌리 → 마디 둘 → 분필, 옆으로 긁기 + 앞뒤로 들썩(두 축 → 끝이 타원), 손가락마다 위상 다름
  for (const H of hands) H.f.forEach((fi, j) => {
    const G = U.G(fi).filter(p => !p.op), balls = G.slice(-3).map(p => p.a.slice()), J = [...balls, U.root(fi + 1)], n = J.length - 1, ph = j * .13 + (H.s > 0 ? .5 : 0);
    const raised = m === 'attack' && H.s > 0;
    const side = jj => { const s = jj / (n - 1); if (m === 'attack') return 0;
      const A = m === 'chase' ? 10 * U.irr(ph - s * .15, j) : m === 'walk' ? 9 * U.wave(ph - s * .15) : 6 * U.hold(ph - s * .15, 2); return A * (.5 + s) + 2 * U.twitch(fi) * s; };
    const lift = jj => { const s = jj / (n - 1);
      if (m === 'attack') return raised ? 0 : (10 * pre - 16 * U.smooth(a / .5)) * (.4 + s);
      if (m === 'chase') return (-8 - 7 * U.irr(ph + .25 - s * .15, j + 3)) * (.4 + s); // 앞으로 휘몰아침
      return -5 * Math.max(0, U.wave(ph + .25 - s * .15, m === 'idle' ? 1 : 2)) * (.4 + s); };
    U.chain([fi, fi + 1], J, [0, 1, 0], side);
    U.chain([fi, fi + 1], J, [1, 0, 0], lift);
  });
  // 2) 팔: 늘어진 채 두 축으로 흔들, 추격은 앞으로 뻗음
  for (const H of hands) {
    const sel = [...H.arm, ...H.f.flatMap(f => [f, f + 1])];
    if (m === 'attack') { if (H.s < 0) U.rot(sel, H.sh, [1, 0, 0], 10 * pre - 30 * U.smooth(a / .5)); }
    else {
      if (m === 'chase') U.rot(sel, H.sh, [1, 0, 0], -(22 + 8 * U.irr(H.s > 0 ? 0 : .5, 1)));
      U.orbit(sel, H.sh, [1, 0, 0], [0, 0, 1], m === 'chase' ? 7 : 5, { lag: .15, reach: 6, off: H.s > 0 ? 0 : .5 });
    }
  }
  // 3) 쪽머리·머리: 갸웃 멈칫 + 홱 돌아봄, 추격은 내밀음
  const head = R(37, 42), np = [0, 7.2, -.05];
  if (m === 'attack') U.rot(head, np, [1, 0, 0], -14 * pre + 26 * U.smooth(a / .5));
  else {
    U.rot(head, np, [0, 1, 0], (m === 'idle' ? 38 : m === 'chase' ? 10 : 26) * U.hold(.6, 4));
    U.rot(head, np, [0, 0, 1], -(m === 'idle' ? 14 : 10) * U.hold(.1, 3) + 3 * U.twitch(1));
    U.rot(head, np, [1, 0, 0], (m === 'chase' ? 20 : 0) + 5 * U.wave(.2, 2));
  }
  // 4) 긴 치마 단: 허리에서 아래로 갈수록 늦게 흔들(두 축)
  if (m !== 'attack') U.orbit([8], [0, 4.9, 0], [1, 0, 0], [0, 0, 1], m === 'chase' ? 9 : 6, { lag: .2, reach: 3.4, off: .3 });
  // 5) 숨
  U.breathe([9], [0, 6.4, .1], .05);
  // 6) 몸통: 비틀고 기울고 출렁, 추격은 앞으로 숙임
  const pitch = m === 'chase' ? 16 + 6 * U.irr(0, 2) : m === 'walk' ? 4 + 4 * U.wave(0, 2) : m === 'idle' ? 4 * U.b : -12 * pre + 20 * U.smooth(a / .5);
  spineRigid(U, { pivot: [0, 4.6, 0], lo: 4.6, hi: 7.4, skip: R(1, 8), yaw: 12 * Math.max(g, U.idle * .5) * U.wave(0), roll: 7 * Math.max(g, U.idle * .5) * U.wave(.25), pitch, bob: m === 'attack' ? -.2 * pre + .12 * U.smooth(a) : .12 * Math.max(g, .3) * U.wave(.25, 2) }, hands.map(H => [[...H.arm, ...H.f.flatMap(f => [f, f + 1])], H.sh]));
};
// 몸통 휘기 + 늘어진 팔(손가락까지)은 어깨 높이의 휨 각도로 통째로 따라 돌림(팔이 비틀려 늘어나지 않게)
function spineRigid(U, o, rig) {
  U.spine({ ...o, skip: [...(o.skip || []), ...rig.flatMap(r => r[0])] });
  for (const [sel, anc] of rig) { const w = U.smooth((anc[1] - o.lo) / (o.hi - o.lo));
    if (o.pitch) U.rot(sel, o.pivot, [1, 0, 0], o.pitch * w); if (o.roll) U.rot(sel, o.pivot, [0, 0, 1], o.roll * w); if (o.yaw) U.rot(sel, o.pivot, [0, 1, 0], o.yaw * w); if (o.bob) U.move(sel, [0, o.bob * w, 0]); }
}
module.exports.qa = { pop: .22, popA: .5, why: '추격에서 바닥까지 자란 열 손가락이 앞으로 채찍처럼 휘몰아쳐 끝(분필)이 한 장면에 크게 움직임(기준 5.4% → 20.6%, 장면 확인: 찢어짐·뒤집힘 없음). 덮침 46.5% 는 기준(46.8%, 디자인의 손가락 휘둘러 올림)과 같음' };
