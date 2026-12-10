// 모빌(k8s3, set1/c8n) 특징 동작: 천장 줄에 거꾸로 매달린 몸. 우산살처럼 편 갈비 여덟 개가 숨 쉬듯 접혔다 펴지며(살마다 위상이 달라 물결이 한 바퀴 돎),
//  끝에 끈으로 매단 아기들이 저마다 다른 위상의 진자로 흔들려 끝이 타원을 그린다(모빌이 짤랑이는 듯). 아래로 늘어진 두 팔이 더듬고 손가락이 꼼지락,
//  거꾸로 매달린 머리는 노래하며 갸웃 멈칫, 머리카락이 늦게 따라 흔들린다. 몸 전체는 다리로 감은 줄에서 진자처럼 흔들린다.
//  추격: 몸이 앞으로 크게 쏠리고 팔을 앞으로 뻗어 휘젓고 아기들이 요동(불규칙). 덮침: 갈비를 접었다가 활짝 펴며 팔·머리를 앞으로.
// 그룹(node motion-groups.js k8s3): 0 줄, 1-16 줄을 감은 다리·발, 17 골반, 18-20 몸통·등뼈, 갈비 8개(살·막·끈·아기) 21-24·25-28·29-33·34-37·38-41·42-45·46-49·50-53,
//  54-61 오른팔·손(−x), 62-69 왼팔·손, 70 목, 71-73 머리, 74 머리카락
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  const ribs = [[21, 24], [25, 28], [29, 33], [34, 37], [38, 41], [42, 45], [46, 49], [50, 53]].map(([x, y]) => R(x, y));
  // 1) 매단 아기: 끈 뿌리에서 진자(두 축, 아기마다 위상)
  ribs.forEach((rb, k) => { const str = rb.slice(2), pv = U.root(rb[2]);
    if (m === 'attack') U.rot(str, pv, [1, 0, 0], -20 * U.smooth(a / .6) + 10 * pre);
    else U.orbit(str, pv, [1, 0, 0], [0, 0, 1], m === 'chase' ? 17 : m === 'walk' ? 16 : 12, { lag: .2, reach: 2, off: k * .13, ratio: .8, cyc: 1 });
    if (m === 'chase') U.rot(str, pv, [1, 0, 0], -6 * U.irr(k * .2, k));
  });
  // 2) 갈비 우산살: 몸 쪽 뿌리에서 위아래로 접었다 폄(살마다 위상 → 둘레로 도는 물결)
  ribs.forEach((rb, k) => { const r0 = U.root(rb[0]), tip = U.root(rb[2]), d = U.norm([tip[0] - r0[0], 0, tip[2] - r0[2]]), ax = [-d[2], 0, d[0]];
    const deg = m === 'attack' ? 18 * pre - 26 * U.smooth(a / .5) : (m === 'chase' ? 14 : m === 'walk' ? 10 : 8) * U.wave(k / 8, 1) + (m === 'idle' ? 8 * (U.b - .5) : 0);
    U.bend(rb, r0, ax, p => deg * U.smooth(U.dist(p, r0) / 1.2)); });
  // 3) 늘어진 두 팔: 손가락 더듬기 + 두 축 진자, 추격·덮침은 앞으로 뻗음
  for (const [arm, f, s] of [[R(54, 61), R(57, 60), -1], [R(62, 69), R(65, 68), 1]]) {
    f.forEach((fi, j) => { const r = U.root(fi), d = U.sub(U.center(fi), r), ax = U.norm([-d[2] || .01, 0, d[0]]); U.bend([fi], r, ax, p => (m === 'attack' ? 30 * U.smooth((a - .6) / .4) : (m === 'chase' ? 26 * U.irr(j * .15, j) : 16 * U.wave(j * .14 + (s > 0 ? .4 : 0), 2))) * U.smooth(U.dist(p, r) / .7)); });
    const sh = U.root(arm[0]);
    if (m === 'attack') U.rot(arm, sh, [1, 0, 0], 10 * pre - 60 * U.smooth(a / .5));
    else { if (m === 'chase') U.rot(arm, sh, [1, 0, 0], -(40 + 8 * U.irr(s > 0 ? .5 : 0, 2))); U.orbit(arm, sh, [1, 0, 0], [0, 0, 1], m === 'chase' ? 10 : 12, { lag: .2, reach: 3.5, off: s > 0 ? .5 : 0 }); }
  }
  // 4) 머리카락: 거꾸로 매달린 머리에서 아래로 늘어져 늦게 흔들
  const hp = U.root(74);
  if (m !== 'attack') U.orbit([74], hp, [1, 0, 0], [0, 0, 1], m === 'chase' ? 18 : 12, { lag: .22, reach: 2, off: .4 });
  // 5) 거꾸로 된 머리: 노래하듯 갸웃 + 멈칫 돌아봄, 추격은 앞으로 쳐듦
  const head = R(70, 74), np = [0, 5.65, .02];
  if (m === 'attack') U.rot(head, np, [1, 0, 0], 12 * pre - 30 * U.smooth(a / .5));
  else {
    U.rot(head, np, [0, 1, 0], (m === 'idle' ? 30 : m === 'chase' ? 12 : 22) * U.hold(.6, 3));
    U.rot(head, np, [0, 0, 1], 12 * U.wave(.3) + 3 * U.twitch(1));
    U.rot(head, np, [1, 0, 0], (m === 'chase' ? -18 : 0) + 6 * U.wave(.1, 2));
  }
  // 6) 숨: 몸통
  U.breathe([18, 19, 20], [0, 6.9, 0], .06);
  // 7) 몸 전체(줄과 감은 다리 빼고): 엉덩이에서 진자, 몸통은 물결처럼 휨. 추격은 앞으로 크게 쏠림
  const body = R(17, 74), hip = [0, 8.1, 0];
  const sw = m === 'attack' ? 10 * pre - 26 * U.smooth(a / .5) : m === 'chase' ? -18 - 5 * U.irr(0, 3) : (m === 'walk' ? 10 : 7) * U.wave(.1);
  U.rot(body, hip, [1, 0, 0], sw);
  U.rot(body, hip, [0, 0, 1], m === 'attack' ? 0 : (m === 'chase' ? 9 : 8) * U.wave(.35));
  U.bend(body, hip, [0, 1, 0], p => (m === 'attack' ? 0 : 14 * U.wave(.2 - (hip[1] - p[1]) * .05)) * U.smooth((hip[1] - p[1]) / 4));
};
module.exports.qa = { pop: 0.2, popA: 0.42, why: '2026-12-10 장면 확인(대기·덮침·추격 앞/옆): 찢어짐·흰 판 없음, 흰 면 점수 낮음 — 큰 특징 동작이라 장면 사이 이동이 큼' };
