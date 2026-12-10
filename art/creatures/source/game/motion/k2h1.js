// 갈고리(k2h1, set1/c2n) 특징 동작: 꿰매진 다리 꼬리가 전갈처럼 뿌리→끝 물결로 크게 휘며 끝의 화물 갈고리가 타원을 그리고 까딱인다.
//  걷기·대기: 꼬리를 감았다 풀며 갈고리로 겨누다 멈칫, 매달린 머리는 고개를 홱 돌려 냄새를 맡듯 멈춘다.
//  추격: 몸을 앞으로 숙이고 머리를 내밀며 꼬리가 불규칙하게 요동(찌를 듯 튀어 나감). 덮침: 꼬리를 뒤로 크게 젖혔다가 머리 위로 내리꽂는다.
//  찢긴 비닐 끈이 늦게 출렁이고, 몸통이 숨으로 부푼다.
// 그룹(node motion-groups.js k2h1): 0-15 팔·손(걷는 다리), 16 몸통, 17 등 살·주름, 18 골반, 19 등뼈, 20-35 꿰맨 다리·발(꼬리), 36 실밥, 37 갈고리, 38 갈고리 끝, 39 비닐 끈, 40 목, 41-44 머리
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const pre = a < 0 ? -a / .15 : 0;
  // 1) 꼬리 사슬: 골반 → 무릎(꼭대기) → 발목 → 갈고리 → 갈고리 끝
  const mid = (p, q) => U.mul(U.add(p, q), .5), J = [[0, 6.1, -1.0], mid(U.root(21), U.root(29)), mid(U.root(22), U.root(30)), U.center(37), U.root(38)], n = J.length - 1;
  const tail = R(20, 38);
  const side = j => { const t = U.norm(U.sub(J[j + 1], J[j])); return [0, t[2], -t[1]]; };
  const sideDeg = j => { const s = j / (n - 1);
    if (m === 'attack') return 4 * (1 - U.smooth(a)) * (.5 + s);
    const A = m === 'chase' ? 11 * U.irr(.1 - s * .18, 1) : m === 'walk' ? 12 * U.wave(.1 - s * .16) : 9 * U.hold(.1 - s * .16, 2.5);
    return A * (.5 + s); };
  const pitchDeg = j => { const s = j / (n - 1);
    if (m === 'attack') return (-10 * pre + 13 * U.smooth(a / .45) - 3 * U.smooth((a - .65) / .35)) * (.6 + .6 * s); // 젖혔다가 내리꽂음
    if (m === 'idle') return (-9 + 18 * U.b) * (.4 + s) + 5 * U.wave(.2 - s * .18, 2) * s + 3 * U.twitch(2) * s; // 감았다 풀며 겨눔
    if (m === 'chase') return (6 * U.irr(.25 - s * .18, 2) + 3) * (.5 + s) + 4 * U.twitch(3) * s;
    return 7 * (.4 + s) * U.wave(.25 - s * .16, 2); };
  U.chain(tail, J, side, sideDeg);
  U.chain(tail, J, [1, 0, 0], pitchDeg);
  // 갈고리 끝만 한 번 더 까딱(타원)
  if (m !== 'attack') U.orbit([37, 38], J[3], [1, 0, 0], [0, 0, 1], m === 'chase' ? 10 : 10, { lag: .15, reach: 1.2, off: .4 });
  // 2) 매달린 머리: 홱 돌려 멈칫 + 끄덕, 추격 땐 앞으로 내밀어 노려봄
  const head = R(40, 44), hp = U.root(40);
  if (m === 'attack') U.rot(head, hp, [1, 0, 0], 10 * pre - 24 * U.smooth(a / .5));
  else {
    U.rot(head, hp, [0, 1, 0], m === 'idle' ? 34 * U.hold(.55, 3) : m === 'chase' ? 12 * U.irr(.55, 4) : 26 * U.hold(.55, 2.5));
    U.rot(head, hp, [1, 0, 0], (m === 'chase' ? -14 : 0) + 10 * U.wave(.1, 2) + 4 * U.twitch(1));
    U.rot(head, hp, [0, 0, 1], 10 * U.wave(.3));
    if (m === 'chase') U.move(head, [0, -.05, .25]);
  }
  // 3) 비닐 끈: 두 축으로 늦게 출렁
  if (m !== 'attack') U.orbit([39], [0, 5.7, -.95], [0, 0, 1], [1, 0, 0], 22 * Math.max(g, .6), { lag: .2, reach: 1.8, off: .2 });
  // 4) 몸통 숨
  U.breathe([16, 17], U.center(16), .07);
  // 5) 몸통(어깨에서 위로 거꾸로 선 몸): 비틀고 기울고 출렁(팔·손 0-15 는 그대로)
  const pitch = m === 'chase' ? 10 + 4 * U.irr(0, 5) : m === 'walk' ? 2 + 4 * U.wave(0, 2) : U.idle ? 5 * U.b - 2 : -10 * pre + 14 * U.smooth(a / .5);
  U.spine({ pivot: [0, 3.0, -.1], lo: 3.0, hi: 6.2, skip: R(0, 15), yaw: (m === 'chase' ? 12 : 10) * Math.max(g, U.idle * .5) * U.wave(0), roll: 8 * Math.max(g, U.idle * .4) * U.wave(.25), pitch, bob: m === 'attack' ? -.15 * pre + .1 * U.smooth(a) : .12 * Math.max(g, .4) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .2, popA: .38, why: '추격 때 전갈 꼬리·갈고리가 일부러 불규칙하게 요동(기준선 7.8%→18% 남짓), 덮칠 때 꼬리를 젖혔다 내리꽂음 — 장면에서 찢어짐·뒤집힘 없음' };
