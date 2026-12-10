// 나선(k5h2, set1/c5h) 특징 동작: 걸레처럼 짜인 몸이 걸음마다 크게 조였다 풀렸다(허리 위로 갈수록 더 비틀림) — 다가올수록 더 감긴다.
// 짜인 목 위 머리는 몸과 반대로 비틀려 갸웃·멈칫하고, 짜인 긴 팔은 어깨→팔꿈치→손목 사슬로 늦게 휘감기며 끝이 타원을 그린다.
// 추격: 앞으로 숙여 머리를 내밀고, 몸이 불규칙하게 홱홱 감기며 두 팔이 앞으로 휘감아 붙잡으려 한다.
// 덮침: 한 바퀴 더 감아 웅크렸다가 확 풀리며 팔과 얼굴이 앞으로 튀어 나간다.
// 그룹(node motion-groups.js k5h2): 0-15 다리·발, 16 골반, 17 짜인 허리, 18 가슴, 19 짜인 목, 20-28 오른쪽(-x) 팔·손, 29-37 왼쪽(+x) 팔·손, 38-41 머리
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), a = U.atk;
  // 1) 머리: 몸과 반대로 비틀려 갸웃, 소리 듣듯 멈칫
  const head = R(38, 41), hp = [.03, 9.1, .2];
  if (m === 'attack') { U.rot(head, hp, [0, 1, 0], a < 0 ? 20 * (-a / .15) : 20 - 40 * U.smooth(a / .7)); U.rot(head, hp, [1, 0, 0], a < 0 ? -10 : 20 * U.smooth(a / .5)); }
  else {
    U.rot(head, hp, [0, 1, 0], m === 'chase' ? 10 * U.irr(.55, 2) : 28 * U.hold(.55, 2.5));
    U.rot(head, hp, [0, 0, 1], (m === 'idle' ? 20 : 15) * U.wave(.3) + 5 * U.twitch(2));
    U.rot(head, hp, [1, 0, 0], m === 'chase' ? 14 + 6 * U.wave(.1, 2) : 8 * U.wave(.1, 2));
  }
  // 2) 짜인 목: 머리째 꼬임(위로 갈수록)
  U.bend([19, ...head], [0, 8.1, .02], [0, 1, 0], p => U.clamp((p[1] - 8.1) / 1.0, 0, 1) * (m === 'attack' ? 0 : (m === 'chase' ? -12 : -22) * U.wave(.4)));
  // 3) 짜인 팔: 손가락 꼼지락 → 어깨→팔꿈치→손목→손끝 사슬이 늦게 휘감김(두 축 → 끝이 타원)
  for (const s of [-1, 1]) {
    const base = s < 0 ? 20 : 29, sel = R(base, base + 8), off = s < 0 ? .5 : 0;
    const kn = U.norm(U.sub(U.root(base + 7), U.root(base + 4)));
    for (let f = 4; f <= 7; f++) U.rot([base + f], U.root(base + f), kn, m === 'attack' ? (a < 0 ? -20 : 35 * U.smooth(a / .5)) : (m === 'chase' ? 12 : 8) * U.twitch(f + s));
    const J = [U.root(base + 1), U.root(base + 2), U.root(base + 3), U.center(base + 5)];
    const fwd = j => { if (m === 'attack') return (a < 0 ? 15 * (-a / .15) : 15 - 55 * U.smooth(a / .7)) * (j === 0 ? 1 : .35);
      if (m === 'chase') return (j === 0 ? -40 : -10) + 10 * U.irr(off - j * .15, s + 2);
      const A = m === 'idle' ? 8 : 14; return A * (j === 0 ? 1 : .8) * U.wave(off - j * .16); };
    U.chain(sel, J, [1, 0, 0], fwd);
    const wr = j => (m === 'attack' ? 0 : (m === 'idle' ? 7 : 10) * (.5 + j * .5) * U.wave(off + .25 - j * .16));
    U.chain(sel, J, [0, 0, 1], wr);
    U.chain(sel, J, U.norm(U.sub(J[2], J[1])), j => (j === 1 ? (m === 'attack' ? 0 : s * 14 * U.wave(off + .1)) : 0)); // 짜인 아래팔이 비틀림
  }
  // 4) 숨: 가슴
  U.breathe([18], [0, 7.45, 0], m === 'chase' ? .06 : .04);
  // 5) 몸 짜기: 허리 위로 갈수록 크게 비틀림 — 걸음마다 조였다 풀림, 추격 땐 홱홱(불규칙), 덮칠 땐 더 감았다가 확 풀림
  const tw = m === 'attack' ? (a < 0 ? -30 * (-a / .15) : -30 + 55 * U.smooth(a / .7) - 10 * U.smooth((a - .75) / .25)) : m === 'idle' ? 18 * U.wave(0) + 8 * U.hold(.2) : m === 'chase' ? 20 * U.irr(0, 2) : 28 * U.wave(0);
  const pitch = m === 'chase' ? 20 + 3 * U.irr(.3, 1) : m === 'walk' ? 5 + 4 * U.wave(0, 2) : U.idle ? 5 * U.b : a < 0 ? -10 * (-a / .15) : -10 + 30 * U.smooth(a / .7);
  U.spine({ pivot: [0, 4.55, 0], lo: 4.6, hi: 8.2, skip: R(0, 15), yaw: tw, roll: 9 * g * U.wave(.25) + (U.idle ? 5 * U.wave(.25) : 0), pitch, bob: -.18 * g * (.5 + .5 * U.wave(.25, 2)) });
};
module.exports.qa = { pop: .21, popA: .35, why: '추격 때 짜인 목 위 머리가 일부러 불규칙하게 홱 돌고(기준선 8.8%→19% 남짓) 몸이 홱홱 감김 — 장면에서 찢어짐·뒤집힘 없음' };
