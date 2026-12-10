// 진열장(k2h2, set3/e2h) 특징 동작: 선반처럼 벌어진 몸통에 진열된 잘린 얼굴들이 걸음마다 칸 안에서 제각각 덜컹이고,
//  오른손에 머리카락째 쥔 새 얼굴이 진자처럼 크게 돌며, 빈 맨 아래 칸에서 나온 작은 손이 자리를 쓸고, 가격표가 팔랑인다.
//  위에 얹힌 작은 머리는 계산원처럼 다정하게 고개를 갸웃하다 멈칫한다. 추격: 몸을 숙이고 머리를 내밀며 왼팔을 앞으로 뻗어 움켜쥐려 하고
//  쥔 얼굴이 크게 휘둘린다. 덮침: 웅크렸다가 두 팔을 앞으로 내뻗어 낚아챈다. 몸통 벽이 숨으로 부푼다.
// 그룹(node motion-groups.js k2h2): 0-15 다리·발, 16 골반, 17 등판·살 벽, 18-19 핏줄, 20-39 선반, 40 칸 어둠, 41-106 진열 얼굴 6개, 107-109 가격표,
//  110-117 빈 칸의 작은 팔·손, 118-125 왼팔·손, 126-133 오른팔·손(머리카락 쥠), 134-150 쥔 얼굴·머리카락, 151 목, 152-167 머리
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const pre = a < 0 ? -a / .15 : 0, hit = a > 0 ? U.smooth(a / .45) : 0, ch = m === 'chase';
  // 1) 쥔 얼굴: 머리카락 끝(주먹)에서 진자 — 두 축으로 타원
  const held = R(134, 150), fist = [1.41, 4.0, 1.25];
  if (m === 'attack') U.rot(held, fist, [1, 0, 0], 12 * pre - 18 * hit); /* (쥔 얼굴이 배 선반을 뚫고 늘어나지 않게 작게) */
  else U.orbit(held, fist, [1, 0, 0], [0, 0, 1], ch ? 40 : m === 'walk' ? 30 : 18, { lag: .2, reach: 1.5, off: .3, ratio: .75 });
  // 2) 손가락 꼼지락(왼손 다섯 마디)
  for (let i = 0; i < 4; i++) { const f = 121 + i; U.rot([f], U.root(f), [0, 0, 1], (m === 'attack' ? -25 * hit : 0) + 12 * U.twitch(i + 1) + (ch ? 14 * U.wave(i * .15, 2) : 0)); }
  // 3) 팔: 왼팔은 걷기에 흔들고 추격 땐 앞으로 뻗어 움켜쥠, 오른팔(얼굴 쥔)은 늦게 흔들며 얼굴을 휘두름
  const shL = [-1.25, 7.9, -.05], shR = [1.25, 7.9, -.05], armL = R(118, 125), armR = R(126, 150);
  if (m === 'attack') { U.rot(armL, shL, [1, 0, 0], 12 * pre - 42 * hit); U.rot(armR, shR, [1, 0, 0], 8 * pre - 30 * hit); U.rot(armL, shL, [0, 0, 1], -4 * hit); U.rot(armR, shR, [0, 0, 1], 4 * hit); /* (겨드랑이가 찢어지지 않게) */ }
  else {
    U.rot(armL, shL, [1, 0, 0], (ch ? -42 + 12 * U.irr(.1, 1) : m === 'walk' ? -16 * U.wave(.5) : -5 + 6 * U.wave(.2)));
    U.rot(armL, shL, [0, 0, 1], ch ? -8 * U.wave(.3, 2) : -5 * U.wave(.75));
    U.orbit(armR, shR, [1, 0, 0], [0, 0, 1], ch ? 22 : m === 'walk' ? 16 : 6, { lag: .15, reach: 4, off: 0, ratio: .5 });
    if (ch) U.rot(armR, shR, [1, 0, 0], -18);
  }
  // 4) 빈 칸의 작은 손: 자리를 좌우로 쓸어냄
  const sw = R(110, 117), sp = [.7, 4.75, -.35];
  U.rot(sw, sp, [0, 1, 0], m === 'attack' ? 20 * hit : (m === 'idle' ? 28 * U.hold(.1, 2) : 30 * U.wave(.1, 2)) + 5 * U.twitch(4));
  U.rot(R(112, 117), U.root(112), [1, 0, 0], 15 * U.wave(.35, 2));
  // 5) 진열 얼굴: 칸 안에서 제각각 덜컹(목 받침 둘레)
  const sets = [[R(41, 57), 57], [R(58, 69), 69], [R(70, 76), 76], [R(77, 93), 93], [R(94, 102), 102], [R(103, 106), 106]];
  sets.forEach(([sel, base], i) => { const c = U.center(base);
    U.rot(sel, c, [0, 0, 1], (m === 'attack' ? 10 * hit * (i % 2 ? 1 : -1) : (ch ? 14 : 10) * U.wave(i * .17, m === 'idle' ? 1 : 2)) + 5 * U.twitch(i * 1.7));
    U.rot(sel, c, [1, 0, 0], (m === 'attack' ? -14 * hit : 7 * U.wave(i * .23 + .25, 2)));
    U.rot(sel, c, [0, 1, 0], m === 'idle' ? 18 * U.hold(i * .19, 3) : 8 * U.wave(i * .31 + .5)); });
  // 6) 가격표 팔랑
  for (const t of [107, 108, 109]) U.orbit([t], U.root(t), [1, 0, 0], [0, 0, 1], m === 'attack' ? 0 : 35 * Math.max(g, .6), { lag: .1, reach: .4, off: t * .13 });
  // 7) 머리: 다정하게 갸웃하다 멈칫, 추격 땐 앞으로 내밀어 노려봄
  const head = R(151, 167), hp = U.root(151);
  if (m === 'attack') U.rot(head, hp, [1, 0, 0], -10 * pre + 25 * hit);
  else {
    U.rot(head, hp, [0, 0, 1], (m === 'idle' ? 24 : ch ? 10 : 18) * U.hold(.15, 3));
    U.rot(head, hp, [0, 1, 0], ch ? 10 * U.irr(.5, 2) : 30 * U.hold(.6, 2.5));
    U.rot(head, hp, [1, 0, 0], (ch ? 22 : 0) + 6 * U.wave(.1, 2) + 3 * U.twitch(8));
    if (ch) U.move(head, [0, -.1, .3]);
  }
  // 8) 몸통 숨(벽·선반·어둠)
  U.breathe([17, 18, 19, ...R(20, 40)], U.center(17), .045);
  // 9) 몸통: 골반에서 위로 비틀고 기울고·숙이고·내려앉음(다리·발 0-15 는 그대로)
  const pitch = ch ? 15 + 4 * U.irr(0, 3) : m === 'walk' ? 4 + 4 * U.wave(0, 2) : m === 'idle' ? 4 * U.b : -10 * pre + 22 * hit;
  U.spine({ pivot: [0, 3.8, -.1], lo: 3.9, hi: 8.5, skip: R(0, 15), yaw: 10 * Math.max(g, U.idle * .4) * U.wave(0), roll: 7 * Math.max(g, U.idle * .5) * U.wave(.25) + (ch ? 4 * U.irr(.4, 5) : 0), pitch, bob: m === 'attack' ? -.25 * pre + .1 * hit : .14 * Math.max(g, .3) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .20, popA: .30, why: '2026-12-10 장면 확인: 덮침 쥔 손·팔 각도 줄임, 팔은 몸통과 따로(partOf)라 겨드랑이 막 없음. 추격 튐 18.9% 는 숙이며 팔 뻗는 큰 동작' };
