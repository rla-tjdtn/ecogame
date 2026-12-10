// 술래(k7h4, set1/c8h) 특징 동작: 아기 머리를 감싼 네 손의 긴 손가락이 차례로 꼼지락거리며 숫자를 세고(손가락마다 위상이 다른 물결),
//  아기 머리는 세는 박자에 맞춰 멈칫멈칫 끄덕이다 고개를 홱 돌린다. 걷기·대기에선 손가락 틈이 열렸다 닫힌다(엿보기).
//  추격(팔을 벌린 자세): 긴 몸을 앞으로 숙여 머리를 내밀고, 벌린 네 팔이 앞으로 휘저으며 손가락이 크게 쥐었다 폈다 요동, 불규칙 박자.
//  덮침: 몸을 움츠렸다가 네 팔을 앞으로 모아 덮친다. 볼록한 배가 숨으로 부푼다.
// 그룹(node motion-groups.js k7h4): 0-15 다리·발, 16 골반, 17 기저귀, 18 몸통 줄기, 19 몸통, 20 목, 21-24 머리,
//  앞 오른팔(−x) 25·26·손바닥 27·손가락 28-31, 뒤 오른팔 32·33·34·35-38, 앞 왼팔 39·40·41·42-45, 뒤 왼팔 46·47·48·49-52
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  const HC = [0, 8.0, .25], spread = m === 'chase' || m === 'attack';
  const arms = [{ arm: [25, 26], palm: 27, f: R(28, 31), sh: [-.62, 6.3, 0], s: -1, k: 0 }, { arm: [32, 33], palm: 34, f: R(35, 38), sh: [-.55, 6.05, -.25], s: -1, k: 1 },
    { arm: [39, 40], palm: 41, f: R(42, 45), sh: [.62, 6.3, 0], s: 1, k: 2 }, { arm: [46, 47], palm: 48, f: R(49, 52), sh: [.55, 6.05, -.25], s: 1, k: 3 }];
  // 1) 손가락: 손가락마다 뿌리에서 끝으로 갈수록 더 굽음(머리 쪽으로 쥠 +, 폄 −), 차례로 물결 = 숫자 세기
  for (const A of arms) A.f.forEach((fi, j) => {
    const r = U.root(fi), c = U.center(fi), d = U.sub(c, r), L = Math.max(.3, U.dist(c, r) * 2), ax = U.norm([d[1] * (HC[2] - r[2]) - d[2] * (HC[1] - r[1]), d[2] * (HC[0] - r[0]) - d[0] * (HC[2] - r[2]), d[0] * (HC[1] - r[1]) - d[1] * (HC[0] - r[0])]);
    const ph = A.k * .25 + j * .12;
    let deg;
    if (m === 'attack') deg = 4 * pre - 6 * U.smooth(a / .5) + 8 * U.smooth((a - .7) / .3); // (새장 손가락이 머리에 붙어 있어 크게 벌리면 머리 살이 찢어진다 — 작게) // 쫙 폈다가 움켜쥠
    else if (m === 'chase') deg = 14 * U.wave(ph, 2) + 4 * U.twitch(fi);
    else if (m === 'idle') deg = 12 * U.wave(ph, 2) - 14 * Math.max(0, U.hold(.3 + A.k * .1, 4)) * (j === 1 || j === 2 ? 1 : .3) + 3 * U.twitch(fi);
    else deg = 10 * U.wave(ph, 2) - 10 * Math.max(0, U.wave(.6)) * (j === 1 || j === 2 ? 1 : .3);
    U.bend([fi], r, ax, p => deg * U.smooth(U.dist(p, r) / L));
  });
  // 2) 팔: 감쌀 땐 손이 머리를 따라 조금 들썩, 벌렸을 땐 앞으로 휘저어 붙잡으려(두 축 타원), 덮침은 앞으로 모음
  for (const A of arms) {
    const sel = [...A.arm, A.palm, ...A.f];
    if (spread) {
      if (m === 'attack') { U.rot(sel, A.sh, [1, 0, 0], 6 * pre - 12 * U.smooth(a / .5)); U.rot(sel, A.sh, [0, 1, 0], -A.s * 8 * U.smooth(a / .6)); }
      else { U.rot(sel, A.sh, [0, 1, 0], -A.s * (18 + 6 * U.wave(A.k * .2))); U.orbit(sel, A.sh, [1, 0, 0], [0, 0, 1], 11, { lag: .15, reach: 3, off: A.k * .27 }); }
    } else U.orbit(sel, A.sh, [1, 0, 0], [0, 0, 1], 3, { lag: .1, reach: 3, off: A.k * .27 });
  }
  // 3) 아기 머리: 세는 박자로 멈칫 끄덕 + 고개를 홱 돌림(감싼 손도 같이), 추격은 앞으로 내밀어 노려봄
  const head = spread ? R(20, 24) : [...R(20, 24), ...arms.flatMap(A => [A.palm, ...A.f])], np = [0, 6.4, -.05];
  if (m === 'attack') U.rot(R(20, 24), np, [1, 0, 0], -5 * pre + 10 * U.smooth(a / .5));
  else {
    const k = spread ? 1 : .55;
    U.rot(head, np, [1, 0, 0], (m === 'chase' ? 16 : 0) + k * (m === 'idle' ? 10 * U.hold(.1, 5, 2) : 7 * U.wave(.1, 2)) + 2 * U.twitch(3));
    U.rot(head, np, [0, 1, 0], k * (m === 'idle' ? 30 : m === 'chase' ? 14 * U.irr(.5, 2) : 22) * (m === 'chase' ? 1 : U.hold(.55, 3)));
    U.rot(head, np, [0, 0, 1], k * 9 * U.wave(.3));
  }
  // 4) 볼록한 배 숨
  U.breathe([18, 19], [0, 4.6, .2], .06);
  // 5) 긴 몸: 허리에서 크게 비틀고 출렁, 추격은 앞으로 숙여 튀어 나감
  const pitch = m === 'chase' ? 18 + 6 * U.irr(0, 7) : m === 'walk' ? 4 + 4 * U.wave(0, 2) : m === 'idle' ? 5 * U.b : -14 * pre + 22 * U.smooth(a / .5);
  U.spine({ pivot: [0, 3.9, 0], lo: 3.9, hi: 7.0, skip: R(0, 15), yaw: (m === 'chase' ? 14 : 11) * Math.max(g, U.idle * .6) * U.wave(0), roll: 8 * Math.max(g, U.idle * .5) * U.wave(.25), pitch, bob: m === 'attack' ? -.25 * pre + .15 * U.smooth(a) : .14 * Math.max(g, .3) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .30, why: '추격은 벌린 네 팔이 어깨에서 두 축으로 크게 휘젓는 큰 동작(28.1%, 장면 확인: 찢어짐·뒤집힘 없음). 늘어남 65.7x 는 기준(특징 끔) 49.8x 의 1.3배 — 벌린 자세 손 근처 가는 삼각형은 기준에도 있는 리깅 가중치 문제' };
