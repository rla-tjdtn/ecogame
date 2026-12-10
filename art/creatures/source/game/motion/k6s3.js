// 욕조(k6s3, set3/e6n) 특징 동작: 물에서 뻗어 나온 손 넷이 물풀처럼 제각각 휘청이며(끝이 타원) 허공을 움켜쥐었다 폈다 하고,
// 욕조는 걸음마다 물이 출렁이듯 앞뒤·좌우로 기우뚱, 안의 녹은 투숙객은 고개를 갸웃·멈칫하며 노려보고, 녹아내린 턱살·머리카락·수도꼭지 물줄기가 늦게 흔들린다.
// 테두리를 쥔 손가락은 톡톡 두드린다. 추격: 욕조를 앞으로 숙이고 물속 손들이 앞으로 뻗어 불규칙하게 허우적, 머리를 내밀고 노려본다.
// 덮침: 물속 손들이 뒤로 움츠렸다가 앞으로 확 뻗어 움켜쥐고, 욕조가 앞으로 쏟아지듯 기운다. (걷는 손 넷은 그대로)
// 그룹(node motion-groups.js k6s3): 0-3 욕조 통·테두리·배·수면, 4-5 누운 몸·무릎, 6 목, 7-22 얼굴, 23 녹은 턱살, 24 머리카락, 25-40 테두리 쥔 팔·손,
//   41-72 물에서 나온 팔·손 4개(팔 줄기·물 고리·손 6), 73-104 걷는 손 넷, 105-108 수도꼭지(목뼈·입·물줄기)
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 물속 손 넷: 손가락 쥐었다 폈다 → 팔 줄기가 물면에서 두 축으로 휘청
  [41, 49, 57, 65].forEach((b, i) => {
    const sel = [b, ...R(b + 2, b + 7)], pv = U.root(b), off = i * .29, kn = U.norm(U.sub(U.root(b + 6), U.root(b + 3)));
    for (let f = b + 3; f <= b + 6; f++) U.rot([f], U.root(f), kn, m === 'attack' ? (a < 0 ? -15 * (-a / .15) : -15 + 55 * U.smooth(a / .8)) : (m === 'chase' ? 24 : 20) * (.5 + .5 * U.hold(off + f * .05, 1.8)) + 4 * U.twitch(f));
    if (m === 'attack') { U.rot(sel, pv, [1, 0, 0], a < 0 ? -10 * (-a / .15) : -10 + 30 * U.smooth(a / .7)); return; }
    U.orbit(sel, pv, [1, 0, 0], [0, 0, 1], m === 'chase' ? 9 : m === 'idle' ? 10 : 10, { lag: .18, reach: 2.2, off, ratio: .9 });
    if (m === 'chase') U.rot(sel, pv, [1, 0, 0], 12 + 4 * U.irr(off, 1)); // (크게 꺾으면 팔 뿌리가 물면·테두리를 뚫고 찢어진다)
  });
  // 2) 테두리 쥔 손가락: 톡톡
  for (const f of [...R(28, 31), ...R(36, 39)]) U.rot([f], U.root(f), [1, 0, 0], m === 'attack' ? 0 : (m === 'chase' ? 24 : 16) * U.twitch(f * .7));
  // 3) 녹은 턱살·물줄기: 늦게 흔들
  if (m !== 'attack') { U.orbit([23], U.root(23), [1, 0, 0], [0, 0, 1], m === 'idle' ? 12 : 20, { lag: .2, reach: 1.4, off: .3 }); U.orbit([108], U.root(108), [1, 0, 0], [0, 0, 1], m === 'idle' ? 10 : 18, { lag: .2, reach: 1, off: .6 }); }
  // 4) 머리카락: 머리에서 테두리 넘어 늦게 출렁(바닥 쪽 끝은 적게 — 넘친 채)
  if (m !== 'attack') U.bend([24], [0, 6.3, -1.3], [0, 0, 1], p => (m === 'idle' ? 6 : 9) * U.smooth((6.3 - p[1]) / 2) * U.clamp((p[1] - .3) / 2.5, 0, 1) * U.wave(.5 - (6.3 - p[1]) * .05));
  // 5) 투숙객 머리: 갸웃·멈칫하며 노려봄, 추격·덮침 땐 앞으로 내밈
  const head = [6, ...R(7, 23)], np = U.root(6), hw = p => U.smooth((p[1] - 4.9) / 1.0) * U.smooth((p[2] + .2) / -.6); // (머리카락 중 머리에 붙은 쪽은 같이)
  const turn = (ax, d) => { U.rot(head, np, ax, d); U.bend([24], np, ax, p => d * hw(p)); };
  if (m === 'attack') turn([1, 0, 0], a < 0 ? -15 * (-a / .15) : 30 * U.smooth(a / .5));
  else {
    turn([0, 1, 0], m === 'chase' ? 12 * U.irr(.6, 2) : (m === 'idle' ? 18 : 15) * U.hold(.6, 2.2));
    turn([0, 0, 1], (m === 'idle' ? 12 : 10) * U.hold(.2, 2) + 2.5 * U.twitch(3));
    turn([1, 0, 0], m === 'chase' ? 22 + 5 * U.irr(.1, 3) : 8 * U.wave(.1, 2));
  }
  // 6) 숨: 누운 몸·욕조 배(갈비)
  U.breathe([4], U.center(4), m === 'chase' ? .06 : .045);
  U.breathe([2], [0, 2.3, 0], m === 'chase' ? .03 : .02);
  // 7) 욕조 통째: 걷는 손 위에서 물 출렁이듯 기우뚱(걷는 손 73-104 는 그대로)
  const tub = [...R(0, 72), ...R(105, 108)], pv = [0, 2.2, 0];
  const pitch = m === 'attack' ? (a < 0 ? -7 * (-a / .15) : -7 + 19 * U.smooth(a / .5)) : m === 'chase' ? 9 + 3 * U.irr(.25, 2) : m === 'idle' ? 3 * U.hold(.3, 2) : 5 * U.wave(.25, 2);
  //   걷는 손 넷의 윗부분(팔 뿌리)은 욕조 밑에 박혀 있다 → 욕조 기울기를 높이에 따라 나눠 받는다(뿌리 높이 2.2 = 욕조와 같이, 바닥 0.6 아래 = 그대로).
  //   (안 그러면 욕조만 기울 때 팔 뿌리와 욕조 밑이 접혀 흰 면이 보인다)
  const walkers = R(73, 104), ww = p => U.smooth((p[1] - .6) / 1.6);
  const roll = m === 'attack' ? 0 : (m === 'chase' ? 7 * U.irr(0, 4) : (m === 'idle' ? 3 : 6) * U.wave(0)), yawT = m === 'attack' ? 0 : (m === 'chase' ? 6 * U.irr(.5, 1) : 5 * U.wave(.5)), dy = m === 'attack' ? 0 : -.12 * g * (.5 + .5 * U.wave(.25, 2));
  U.rot(tub, pv, [1, 0, 0], pitch); U.bend(walkers, pv, [1, 0, 0], p => pitch * ww(p));
  U.rot(tub, pv, [0, 0, 1], roll); U.bend(walkers, pv, [0, 0, 1], p => roll * ww(p));
  U.rot(tub, pv, [0, 1, 0], yawT); U.bend(walkers, pv, [0, 1, 0], p => yawT * ww(p));
  U.move(tub, [0, dy, 0]);
  if (dy) for (const gi of walkers) for (const p of (B.groups[gi] ? B.groups[gi].prims : [])) { const same = p.b === p.a, na = U.add(p.a, [0, dy * ww(p.a), 0]); if (p.t === 0) p.b = same ? na : U.add(p.b, [0, dy * ww(p.b), 0]); p.a = na; }
};
