// 수초(k3h2, set2/d3h) 특징 동작: 머리부터 발끝까지 젖은 머리카락 기둥이 물속 수초처럼 세 겹이 제각각 늦게 휘감기며 출렁이고,
// 안에서 나온 두 손이 커튼을 움켜쥐었다 젖혔다 하며(추격·덮침 땐 활짝), 세로로 늘어선 입 셋이 엇박으로 헐떡인다.
// 고개(정수리)는 소리를 찾듯 돌다 멈칫, 몸은 걸음마다 비틀리고 앞으로 쏠린다. 덮칠 땐 움츠렸다가 커튼을 찢듯 벌리며 앞으로 덮친다.
// 그룹(node motion-groups.js k3h2): 0-15 다리·발, 16 속몸, 17-19 얼굴 입, 20-22 목 입, 23-25 명치 입, 26 혀, 27 정수리, 28-30 머리카락 세 겹, 31-38 왼 팔·손, 39-46 오른 팔·손, 47 바닥에 끌리는 자락
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const ch = m === 'chase', id = m === 'idle', at = m === 'attack';
  // 1) 입 셋: 엇박으로 벌어졌다 닫힘(헐떡임). 덮칠 땐 셋 다 쩍
  const mouths = [[17, 18, 19], [20, 21, 22], [23, 24, 25, 26]];
  mouths.forEach((sel, i) => {
    const c = U.center(sel[0]);
    const k = at ? (a < 0 ? .05 : .55 * U.smooth(a / .5)) : (ch ? .32 : id ? .22 : .18) * (.5 + .5 * U.wave(i * .33 + .1, ch ? 2 : 1));
    // 위쪽 점은 위로, 아래쪽 점은 아래로(입술·이빨): 입 뒤 경첩에서 위·아래로 벌림
    U.bend(sel, U.sub(c, [0, 0, .35]), [1, 0, 0], p => (p[1] > c[1] ? -1 : 1) * 40 * k * U.clamp(Math.abs(p[1] - c[1]) / .3, 0, 1));
  });
  // 2) 손가락: 머리카락을 움켜쥐었다 폈다(꼼지락)
  for (const s of [-1, 1]) {
    const fing = s < 0 ? R(34, 38) : R(42, 46);
    fing.forEach((f, i) => { const r = U.root(f); U.rot([f], r, [0, 1, 0], -s * (at ? (a < 0 ? 25 : -30 * U.smooth(a / .5)) : (ch ? 22 : 14) * U.wave(.2 + i * .12, 2) + 8 * U.twitch(i + s))); });
  }
  // 3) 팔: 커튼을 젖히는 팔 — 걷기엔 천천히 벌렸다 오므림, 추격·덮침엔 활짝 젖히고 앞으로 뻗음(두 축 → 손이 타원)
  for (const s of [-1, 1]) {
    const arm = s < 0 ? R(31, 38) : R(39, 46), sh = [s * .55, 7.1, .1];
    if (at) { U.rot(arm, sh, [0, 0, 1], s * (a < 0 ? -18 * (-a / .15) : 38 * U.smooth(a / .45))); U.rot(arm, sh, [1, 0, 0], a < 0 ? 10 * (-a / .15) : -30 * U.smooth(a / .6)); continue; }
    const open = ch ? 18 + 14 * U.irr(s * .2, 1) : id ? 6 + 10 * U.hold(.3 + s * .1, 2) : 8 + 12 * U.wave(s * .25);
    U.rot(arm, sh, [0, 0, 1], s * open);
    U.orbit(arm, sh, [1, 0, 0], [0, 1, 0], ch ? 16 : id ? 7 : 11, { lag: .2, reach: 2.2, off: s < 0 ? 0 : .45, ratio: .6 });
    if (ch) U.rot(arm, sh, [1, 0, 0], -22); // 붙잡으려 앞으로
  }
  // 4) 머리카락 세 겹: 정수리에서 아래로 갈수록 늦게·크게 휘감기는 물결(겹마다 위상·축 다르게 → 끝이 타원)
  const top = [0, 8.85, .1];
  [28, 29, 30].forEach((h, i) => {
    if (at) { U.sway([h], { pivot: top, axis: [1, 0, 0], amp: 0 }); U.rot([h], top, [1, 0, 0], a < 0 ? 4 * (-a / .15) : -5 * U.smooth(a / .6) * (1 + i * .2)); return; } // (덮침: 아랫단이 정강이 살을 끌지 않게 작게)
    const A = (ch ? 6 : id ? 3.5 : 5) * (1 + i * .2);
    U.orbit([h], top, [1, 0, 0], [0, 0, 1], A, { lag: .2 + i * .06, reach: 8.6, off: i * .21, ratio: .8 });
    U.sway([h], { pivot: top, axis: [0, 1, 0], amp: A * 1.2, lag: .3, reach: 8.6, off: .4 + i * .17 }); // 비틀려 감김
  });
  // 5) 바닥에 끌리는 자락: 물 위에서 좌우로 끌림
  U.sway([47], { pivot: [0, 1.3, -.75], axis: [0, 1, 0], amp: at ? 0 : ch ? 16 : 10, lag: .35, reach: 2.8, off: .3 });
  // 6) 정수리·얼굴 입: 소리를 찾듯 고개 돌려 멈칫, 갸웃
  const head = [17, 18, 19, 27], hp = [0, 7.9, .1];
  if (!at) { U.rot(head, hp, [0, 1, 0], (id ? 24 : ch ? 10 : 16) * U.hold(.55, 2)); U.rot(head, hp, [0, 0, 1], (id ? 12 : 8) * U.wave(.3) + 4 * U.twitch(2)); }
  else U.rot(head, hp, [1, 0, 0], a < 0 ? -12 * (-a / .15) : 20 * U.smooth(a / .5));
  // 7) 속몸 숨: 가슴이 부풀었다 꺼짐
  U.breathe([16], [0, 5.9, 0], .06);
  // 8) 몸통: 허리에서 비틀고·기울고·앞으로 쏠림(추격은 크게 숙이고 비틀대며), 걸음마다 내려앉음
  const pitch = ch ? 16 + 5 * U.irr(0, 2) : m === 'walk' ? 5 + 4 * U.wave(0, 2) : id ? 4 * U.b + 3 * U.hold(.2, 2) : a < 0 ? -10 * (-a / .15) : 24 * U.smooth(a / .7);
  U.spine({ pivot: [0, 3.4, 0], lo: 3.4, hi: 8.8, skip: [...R(0, 15), 47], yaw: (ch ? 14 : 10) * Math.max(g, id ? .5 : 0) * U.irr(.05, 3), roll: 7 * Math.max(g, id ? .4 : 0) * U.wave(.25), pitch, bob: -.14 * g * Math.abs(U.wave(.25)) + (id ? -.05 * U.b : 0) });
};
