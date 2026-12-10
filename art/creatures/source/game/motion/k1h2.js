// 척수(k1h2, set2/d1h) 특징 동작: 뽑혀 나온 긴 목뼈가 뿌리→끝으로 늦게 퍼지는 큰 물결로 채찍처럼 휘며 끝의 머리가 타원을 그리고,
// 매달린 머리는 고개를 홱 돌려 멈칫하며 소리를 찾는다. 추격 땐 몸을 푹 숙여 목을 앞으로 내던지고 불규칙하게 요동치며 두 팔을 앞으로 뻗어 움켜쥔다.
// 덮칠 땐 목이 뒤로 감겼다가 앞으로 튕겨 나가고 팔이 함께 낚아챈다. 늘어진 줄·신경이 늦게 출렁이고 가슴이 숨으로 부풀며 손가락이 꼼지락인다.
// 그룹(node motion-groups.js k1h2): 0-15 다리·발, 16 골반, 17-18 허리·몸통, 19-20 목 구멍, 21 등뼈 줄기, 22-47 척추뼈(뿌리→머리), 48-52 신경 다발, 53-61 늘어진 줄, 62-67 머리, 68 흘러내린 살, 69-84 팔·손
module.exports = (B, U) => {
  const g = U.gait, R = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), m = U.mode, a = U.atk;
  const pre = a < 0 ? -a / .15 : 0, ch = m === 'chase';
  // 1) 목뼈 사슬: 뿌리 → 척추뼈 몇 개 → 머리 뿌리
  const J = [[0, 6.3, -.15], ...[24, 28, 32, 36, 40, 44, 47].map(i => U.center(i)), U.root(62)], n = J.length - 1;
  const neck = R(21, 68);
  const side = j => { const t = U.norm(U.sub(J[j + 1], J[j])); return [0, t[2], -t[1]]; };
  const sideDeg = j => { const s = j / (n - 1); if (m === 'attack') return 0;
    const A = ch ? 5.5 * U.irr(.15 - s * .15, 1) : m === 'walk' ? 5.5 * U.wave(.15 - s * .15) : 5 * U.hold(.15 - s * .15, 2); return A * (.6 + .8 * s); };
  const pitchDeg = j => { const s = j / (n - 1);
    if (m === 'attack') return (-4.5 * pre + 5.5 * U.smooth(a / .5) - 2 * U.smooth((a - .6) / .4)) * (.5 + s); // 뒤로 감았다가 튕김
    if (ch) return (1.5 + 3 * U.irr(.3 - s * .15, 2)) * (.5 + s);
    return (m === 'walk' ? 2.6 : 3.5) * (.5 + s) * U.wave(.3 - s * .15, m === 'walk' ? 2 : 1); };
  U.chain(neck, J, side, sideDeg);
  U.chain(neck, J, [1, 0, 0], pitchDeg);
  // 2) 머리: 홱 돌려 멈칫 + 끄덕, 추격 땐 노려봄
  const head = R(62, 68), hp = U.root(62);
  if (m !== 'attack') {
    U.rot(head, hp, [0, 1, 0], m === 'idle' ? 36 * U.hold(.6, 3) : ch ? 14 * U.irr(.6, 4) : 24 * U.hold(.6, 2));
    U.rot(head, hp, [1, 0, 0], (ch ? 10 : 0) + 10 * U.wave(.1, m === 'walk' ? 2 : 1) + 4 * U.twitch(2));
    U.rot(head, hp, [0, 0, 1], 12 * U.wave(.35));
  } else U.rot(head, hp, [1, 0, 0], -10 * pre + 24 * U.smooth(a / .7)); // 덮칠 때 얼굴을 들이민다
  // 3) 늘어진 줄·신경: 목이 움직인 뒤 늦게 출렁(두 축)
  for (const i of R(53, 61)) if (m !== 'attack') U.orbit([i], U.root(i), [1, 0, 0], [0, 0, 1], 18 * Math.max(g, .6), { lag: .2, reach: 1.2, off: i * .07 });
  // 4) 팔: 걷기엔 늦게 흔들고, 추격 땐 앞으로 뻗어 움켜쥠, 덮칠 땐 낚아챔. 손가락 꼼지락
  for (const s of [-1, 1]) {
    const arm = s < 0 ? R(69, 76) : R(77, 84), sh = U.root(s < 0 ? 69 : 77);
    if (m === 'attack') U.rot(arm, sh, [1, 0, 0], 8 * pre - 34 * U.smooth(a / .5));
    else if (ch) { U.rot(arm, sh, [1, 0, 0], -28 + 7 * U.irr(s < 0 ? 0 : .5, s + 5)); }
    else U.orbit(arm, sh, [1, 0, 0], [0, 0, 1], m === 'idle' ? 5 : 12, { lag: .15, reach: 3.5, off: s < 0 ? .5 : 0, ratio: .4 });
    const fing = s < 0 ? R(72, 75) : R(80, 83);
    fing.forEach((f, i) => U.rot([f], U.root(f), [1, 0, 0], (m === 'attack' ? 30 * U.smooth((a - .4) / .4) : ch ? 20 * U.wave(i * .12, 2) : 0) + 12 * U.twitch(i + s * 2)));
  }
  // 5) 숨: 몸통이 부풂
  U.breathe([18], U.center(18), .05);
  // 6) 몸통: 허리에서 비틀고·기울고·출렁(다리·발 0-15 는 그대로)
  const pitch = ch ? 15 + 5 * U.irr(0, 9) : m === 'walk' ? 4 + 4 * U.wave(0, 2) : U.idle ? 5 * U.b : -10 * pre + 18 * U.smooth(a);
  U.spine({ pivot: [0, 4.1, 0], lo: 4.2, hi: 7.0, skip: R(0, 15), yaw: m === 'attack' ? 0 : 12 * Math.max(g, U.idle * .4) * U.wave(0), roll: m === 'attack' ? 0 : 7 * Math.max(g, U.idle * .4) * U.wave(.25) + (ch ? 4 * U.irr(.5, 3) : 0), pitch, bob: m === 'attack' ? -.22 * pre + .1 * U.smooth(a) : .13 * Math.max(g, .3) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .24, popA: .35, why: '긴 목뼈 사슬이 일부러 크게 채찍처럼 요동(끝의 머리가 크게 움직임, 기준선 11.6%→22% 남짓) — 장면에서 찢어짐·뒤집힘 없음' };
