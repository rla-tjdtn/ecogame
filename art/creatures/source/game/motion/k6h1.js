// 무도회(k6h1, set2/d6n) 특징 동작: 사람 다리 스물넷으로 된 치마가 물결처럼 출렁인다 — 다리마다 엉덩이→발목 선을 축으로 무릎이 돌며
// 치마를 한 바퀴 도는 물결이 지나가고(발목·엉덩이는 그대로라 디딘 발은 안 미끄러짐), 들린 발은 치맛자락처럼 바깥으로 휙 차올린다.
// 위로는 귀부인: 부채(갈비뼈 살)가 펼쳐졌다 접히며 팔랑이고, 춤을 청하는 손이 우아하게 원을 그리며, 머리는 갸웃·멈칫, 올린 머리가 늦게 흔들린다.
// 추격: 상체를 숙여 머리를 내밀고, 청하던 손이 앞으로 뻗어 움켜쥐려 하며, 부채가 탁 접혀 불규칙하게 휘둘리고 치마 물결이 거칠어진다.
// 덮침: 뒤로 젖혀 부채를 활짝 폈다가 깊이 인사하듯 숙이며 손과 얼굴이 앞으로(디자인 bow·spin 위에).
// 그룹(node motion-groups.js k6h1): 0-191 다리 24개(다리마다 허벅지·정강이·발·발가락5 = 8그룹), 192-245 허리 두른 손 9개, 246 허리, 247 몸통, 248-253 코르셋 끈,
//   254-261 오른(+x) 팔·손(춤 청함), 262-269 왼 팔·손, 270-278 부채 살, 279 목, 280-282 머리·입 실, 283-284 올린 머리
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 부채: 살이 펼쳐졌다 접힘(사북 점에서 부채 면 안에서 돌림), 끝이 팔랑
  const fp = U.root(270), fn = U.norm([0, .1, 1]);
  const spread = m === 'attack' ? (a < 0 ? .5 : .5 - 1.0 * U.smooth(a / .7)) : m === 'chase' ? -.55 + .2 * U.irr(.2, 1) : .35 * U.wave(.2) + .06 * U.twitch(5);
  for (let i = 0; i < 9; i++) U.rot([270 + i], fp, fn, -(i - 4) * 4.5 * spread);
  for (let i = 0; i < 9; i++) U.sway([270 + i], { pivot: fp, axis: [1, 0, 0], amp: m === 'attack' ? 0 : 6, lag: .15, reach: 1.5, off: i * .05 });
  // 2) 부채 든 왼팔: 팔꿈치에서 부채질(아래팔·손·부채), 어깨에서 원
  const lf = R(263, 278), el = U.root(263), ls = U.root(262);
  if (m === 'attack') U.rot(lf, el, [1, 0, 0], a < 0 ? -20 * (-a / .15) : -20 + 50 * U.smooth(a / .7));
  else { U.rot(lf, el, [0, 0, 1], (m === 'chase' ? 16 * U.irr(.3, 1) : 14 * U.wave(.3, 1))); U.rot(lf, el, [1, 0, 0], m === 'chase' ? 22 + 7 * U.irr(.5, 2) : 9 * U.wave(.55)); }
  U.orbit(R(262, 278), ls, [1, 0, 0], [0, 0, 1], m === 'attack' ? 0 : m === 'idle' ? 8 : 12 * g, { lag: .15, reach: 2, off: .4 });
  // 3) 춤 청하는 오른팔: 손가락 하늘하늘 → 팔이 우아하게 원(두 축), 추격 땐 앞으로 쭉 뻗어 움켜쥐려
  const rs = U.root(254), ra = R(254, 261), kn = U.norm(U.sub(U.root(260), U.root(257)));
  for (let f = 257; f <= 260; f++) U.rot([f], U.root(f), kn, m === 'attack' ? (a < 0 ? -15 : 50 * U.smooth((a - .3) / .5)) : m === 'chase' ? 30 + 10 * U.irr(f * .1, f) : 14 * U.wave(f * .12));
  if (m === 'attack') U.rot(ra, rs, [0, 1, 0], a < 0 ? -20 * (-a / .15) : 45 * U.smooth(a / .45));
  else if (m === 'chase') { U.rot(ra, rs, [0, 1, 0], 40 + 5 * U.irr(.1, 2)); U.rot(ra, rs, [0, 0, 1], -10 + 12 * U.irr(.35, 2)); }
  U.orbit(ra, rs, [1, 0, 0], [0, 1, 0], m === 'attack' ? 0 : m === 'idle' ? 12 : m === 'chase' ? 10 : 16, { lag: .18, reach: 2.6, off: .1 });
  // 4) 머리: 갸웃·두리번(멈칫), 올린 머리는 늦게
  const head = R(279, 284), np = U.root(279);
  U.orbit([283, 284], U.root(283), [0, 0, 1], [1, 0, 0], m === 'attack' ? 0 : 10 * Math.max(g, .7), { lag: .2, reach: 1.3, off: .5 });
  if (m === 'attack') U.rot(head, np, [1, 0, 0], a < 0 ? -15 * (-a / .15) : 20 * U.smooth(a / .5));
  else {
    U.rot(head, np, [0, 1, 0], m === 'chase' ? 14 * U.irr(.6, 1) : (m === 'idle' ? 36 : 26) * U.hold(.6, 3));
    U.rot(head, np, [0, 0, 1], (m === 'idle' ? 20 : 14) * U.hold(.15, 2) + 4 * U.twitch(2));
    U.rot(head, np, [1, 0, 0], m === 'chase' ? 18 : 6 * U.wave(.1, 2));
  }
  // 5) 숨: 코르셋 가슴
  U.breathe([247], U.center(247), m === 'chase' ? .06 : .045);
  // 6) 몸통: 허리에서 비틀고·기울고·숙임(치마 다리·허리 손은 그대로)
  const pitch = m === 'chase' ? 22 + 3 * U.irr(0, 2) : m === 'walk' ? 4 + 3 * U.wave(0, 2) : U.idle ? 4 * U.b : a < 0 ? -18 * (-a / .15) : -18 + 30 * U.smooth(a / .5);
  U.spine({ pivot: [0, 5.0, 0], lo: 5.0, hi: 7.6, skip: R(0, 245), yaw: (m === 'chase' ? 7 * U.irr(.1, 2) : 14 * Math.max(g, .6) * U.wave(0)) + (U.idle ? 8 * U.hold(.4) : 0), roll: 8 * Math.max(g, .5) * U.wave(.25), pitch, bob: -.12 * g * (.5 + .5 * U.wave(.25, 2)) });
  // 7) 치마 다리: (a) 엉덩이→발목 선을 축으로 무릎이 돌아 치마를 도는 물결 (b) 들린 발은 바깥으로 차올림
  for (let i = 0; i < 24; i++) {
    const b = 8 * i, hip = U.root(b), an = U.root(b + 2), ang = Math.atan2(hip[2], hip[0]) / (2 * Math.PI);
    const A = m === 'attack' ? 14 * (a < 0 ? -a / .15 : 1 - U.smooth(a)) : m === 'chase' ? 18 : m === 'idle' ? 10 : 14; // (크면 24개 다리가 서로 파고들어 무릎 살이 접히고 흰 테두리가 비쳤다 — 4절 무릎 흰 조각)
    const ph = m === 'attack' ? Math.sin(2 * Math.PI * (ang * 2 + a)) : m === 'chase' ? U.irr(ang * 2, i % 3) : U.wave(ang * 2, m === 'idle' ? 1 : 2);
    U.rot([b, b + 1], hip, U.norm(U.sub(an, hip)), A * ph);
    const lift = U.clamp((an[1] - .85) / .45, 0, 1);
    if (lift > 0 && m !== 'attack') { const rad = U.norm([hip[0], 0, hip[2]]), tan = [-rad[2], 0, rad[0]]; U.rot(R(b, b + 7), hip, tan, (m === 'chase' ? 8 : 6) * lift); }
  }
};
