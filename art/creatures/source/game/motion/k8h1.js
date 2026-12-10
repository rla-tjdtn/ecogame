// 토끼(k8h1, set2/d8h) 특징 동작: 머리에서 자란 두 팔(토끼 귀)이 어깨·팔꿈치·손목 사슬로 쫑긋쫑긋 — 소리 나는 쪽으로 홱 돌아 멈칫하고,
//  손가락이 따로따로 꼼지락거리며 듣는다(두 귀 위상이 다름, 끝이 타원). 안아 달라는 짧은 팔은 쥐었다 폈다 칭얼거린다.
//  추격: 머리를 앞으로 내밀고 귀-팔을 뒤로 젖혔다 앞으로 휘두르며(불규칙), 짧은 팔을 앞으로 뻗어 안으려 든다. 덮침: 웅크렸다가 귀-팔까지 앞으로 덮어 끌어안는다.
// 그룹(node motion-groups.js k8h1): 0-15 다리·발, 16 멜빵바지, 17-19 멜빵·단추, 20-28 오른 짧은 팔·손(−x), 29-37 왼 짧은 팔·손,
//  38 목, 39-46 머리·얼굴·앞니, 47-54 귀가 된 오른팔(위·아래팔·손바닥·손가락 50-53·엄지), 55·56 꿰맨 자리, 57-64 귀가 된 왼팔, 65·66 꿰맨 자리
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  const ears = [{ sel: R(47, 54), up: 47, fo: 48, palm: 49, f: R(50, 54), s: -1 }, { sel: R(57, 64), up: 57, fo: 58, palm: 59, f: R(60, 64), s: 1 }];
  // 1) 귀 손가락: 따로 꼼지락(듣기), 추격은 쫙 폈다 오므림
  for (const E of ears) E.f.forEach((fi, j) => { const r = U.root(fi), d = U.sub(U.center(fi), r), ax = U.norm([d[2] || .01, 0, -d[0]]);
    const deg = m === 'attack' ? -14 * pre + 26 * U.smooth(a / .6) : m === 'chase' ? 24 * U.irr(j * .17, j) : 14 * U.wave(j * .15 + (E.s > 0 ? .3 : 0), 2) + 6 * U.twitch(fi);
    U.bend([fi], r, ax, p => deg * U.smooth(U.dist(p, r) / .7)); });
  // 2) 귀-팔 사슬: 어깨(정수리) → 팔꿈치 → 손목 → 손 끝. 좌우·앞뒤 두 축 물결(뿌리→끝 지연), 소리 쪽으로 멈칫 돌기
  for (const E of ears) {
    const J = [U.root(E.up), U.root(E.fo), U.root(E.palm), U.center(E.f[1])], n = J.length - 1, ph = E.s > 0 ? .37 : 0;
    const side = j => { const s = j / (n - 1); if (m === 'attack') return E.s * (-5 * pre + 10 * U.smooth(a / .6)) * (.5 + s);
      const A = m === 'chase' ? 9 * U.irr(ph - s * .15, E.s + 2) : m === 'walk' ? 7 * U.wave(ph - s * .15) : 9 * U.hold(ph - s * .15, 4); return A * (.5 + s); };
    const fwd = j => { const s = j / (n - 1);
      if (m === 'attack') return (-8 * pre + 15 * U.smooth(a / .55)) * (.5 + s);
      if (m === 'chase') return (-7 + 9 * U.irr(ph + .3 - s * .15, E.s + 5)) * (.5 + s); // 뒤로 젖혔다 앞으로 휘두름
      return (m === 'idle' ? 7 * U.hold(ph + .25 - s * .15, 3) : 6 * U.wave(ph + .25 - s * .15)) * (.5 + s); };
    U.chain(E.sel, J, [0, 0, 1], side);
    U.chain(E.sel, J, [1, 0, 0], fwd);
    if (m !== 'attack') U.rot(E.sel, J[0], [0, 1, 0], (m === 'idle' ? 18 * U.hold(ph + .6, 3) : 7 * U.wave(ph + .6))); // 소리 쪽으로 귀를 돌림
  }
  // 3) 짧은 팔: 안아 달라고 손가락 쥐었다 폈다 + 팔이 위아래로 칭얼, 추격·덮침은 앞으로 뻗음
  for (const [arm, f, sh, s] of [[R(20, 28), R(23, 27), [-.62, 3.85, .05], -1], [R(29, 37), R(32, 36), [.62, 3.85, .05], 1]]) {
    f.forEach((fi, j) => { const r = U.root(fi), d = U.sub(U.center(fi), r);
      U.bend([fi], r, U.norm([-d[2] * s, .01, d[0] * s]), p => (m === 'attack' ? 30 * U.smooth((a - .6) / .4) : (m === 'chase' ? 30 : 18) * Math.max(0, U.wave(j * .08 + (s > 0 ? .5 : 0), 2))) * U.smooth(U.dist(p, r) / .5)); });
    if (m === 'attack') U.rot(arm, sh, [0, 1, 0], -s * 30 * U.smooth(a / .7));
    else { if (m === 'chase') U.rot(arm, sh, [1, 0, 0], -(18 + 10 * U.irr(s > 0 ? .5 : 0, 3))); U.orbit(arm, sh, [1, 0, 0], [0, 0, 1], m === 'chase' ? 14 : 10, { lag: .15, reach: 2.3, off: s > 0 ? .5 : 0, cyc: 2 }); }
  }
  // 4) 머리(귀-팔 포함): 냄새 맡듯 고개 돌려 멈칫, 추격은 앞으로 내밀음 — 귀가 늦게 따라옴(위에서 이미 물결)
  const head = [...R(38, 66)], np = [0, 4.0, 0];
  if (m === 'attack') U.rot(head, np, [1, 0, 0], -8 * pre + 14 * U.smooth(a / .5));
  else {
    U.rot(head, np, [0, 1, 0], m === 'idle' ? 18 * U.hold(.55, 2) : (m === 'chase' ? 6 : 9) * U.wave(.55));
    U.rot(head, np, [0, 0, 1], (m === 'idle' ? 8 : 5) * U.wave(.2) + 1.5 * U.twitch(1));
    U.rot(head, np, [1, 0, 0], (m === 'chase' ? 14 : 0) + 4 * U.wave(.1, 2));
  }
  // 5) 볼록한 배 숨
  U.breathe([16], [0, 2.9, .1], .06);
  // 6) 몸통: 아이처럼 뒤뚱(좌우 기울기 크게), 추격은 앞으로 숙여 뛰어옴
  const pitch = m === 'chase' ? 16 + 6 * U.irr(0, 2) : m === 'walk' ? 3 + 2.5 * U.wave(0, 2) : m === 'idle' ? 4 * U.b : -14 * pre + 18 * U.smooth(a / .5);
  U.spine({ pivot: [0, 2.4, 0], lo: 2.4, hi: 4.4, skip: R(0, 15), yaw: 10 * Math.max(g, U.idle * .5) * U.wave(0), roll: 11 * Math.max(g, U.idle * .4) * U.wave(.25), pitch, bob: m === 'attack' ? -.2 * pre + .12 * U.smooth(a) : .13 * Math.max(g, .3) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .26, popA: .42, why: '머리 위로 몸만큼 긴 귀-팔 끝(손)이 소리 쪽으로 홱 돌아 멈칫하는 동작(대기 24.4%)과 덮침에서 귀-팔까지 앞으로 덮는 동작(39.1%). 장면 확인: 찢어짐·뒤집힘 없음, 늘어남 6.26x 는 기준 3.90x 의 1.6배(귀 손가락 끝)' };
