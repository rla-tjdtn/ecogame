// 잔상(k10s1, set1/c10h) 특징 동작: 고개 젓는 순간들이 겹쳐 굳은 관객 — 부채처럼 펼친 얼굴 셋이 '아니'라고 젓듯 좌우로 휙휙 흔들리는데,
// 얼굴마다 조금씩 늦게 따라와 잔상이 끌리는 것처럼 보이고, 겹친 팔 셋도 앞의 것을 뒤의 것이 늦게 쫓아 흔들린다. 긴 코트 자락이 늦게 출렁인다.
// 추격 땐 고개 젓기가 미친 듯이 빨라지고 몸을 숙여 팔 셋을 차례로 앞으로 뻗으며, 덮칠 땐 얼굴들을 뒤로 젖혔다가 한꺼번에 들이민다.
// 그룹(node motion-groups.js k10s1): 0-3 다리·신발, 4 골반, 5 허리, 6 몸통, 7-8 코트 자락, 9-32 왼팔 셋(팔마다 8그룹), 33-56 오른팔 셋,
//   57 갈라진 목, 58-61 왼 얼굴, 62-65 오른 얼굴, 66-71 가운데 얼굴, 72 혀끝(붉은)
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const nt = [0, 7.7, .04];
  // 1) 얼굴 셋: 목 위 갈래에서 고개 젓기(세로축). 가운데 → 바깥으로 갈수록 늦게(잔상). 갈라진 목은 위로 갈수록 그 얼굴을 따라감
  const faces = [[R(66, 72), 0, 0], [R(58, 61), -1, 1], [R(62, 65), 1, 1]];
  const shake = k => {
    if (m === 'attack') return 0;
    if (m === 'chase') return 26 * U.wave(-.12 * k, 2) + 5 * U.twitch(k);
    return (m === 'idle' ? 22 : 20) * U.hold(.1 - .1 * k, 2.5) + 3 * U.twitch(k);
  };
  const ang = [shake(0), shake(1), shake(1.6)];
  faces.forEach(([sel, s], k) => U.rot(sel, nt, [0, 1, 0], ang[k]));
  U.bend([57], nt, [0, 1, 0], p => (p[0] < -.25 ? ang[1] : p[0] > .25 ? ang[2] : ang[0]) * U.smooth((p[1] - 7.65) / .5));
  // 얼굴 끄덕·갸웃(머리 통째, 목 갈래 아래에서)
  const fall = [57, ...R(58, 72)], nb = [0, 7.2, 0];
  const nod = m === 'chase' ? 14 + 5 * U.irr(.2, 1) : m === 'walk' ? 5 * U.wave(.3, 2) : U.idle ? 5 * U.b - 2 : a < 0 ? -18 * (-a / .15) : 28 * U.smooth(a / .5);
  U.bend(fall, nb, [1, 0, 0], p => nod * U.smooth((p[1] - 7.2) / .6));
  U.bend(fall, nb, [0, 0, 1], p => (m === 'attack' ? 0 : 9 * U.hold(.55, 3)) * U.smooth((p[1] - 7.2) / .6));
  // 2) 겹친 팔 셋: 어깨에서 늦게 따라오는 타원, 셋이 차례로 늦음(잔상). 추격 땐 앞으로 뻗고, 덮칠 땐 셋 다 앞으로
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
    const g0 = (s < 0 ? 9 : 33) + j * 8, sel = R(g0, g0 + 7), pv = U.root(g0), off = (s < 0 ? .5 : 0) - j * .1;
    if (m === 'attack') { U.rot(sel, pv, [1, 0, 0], a < 0 ? 15 * (-a / .15) : -(50 + j * 8) * U.smooth((a - j * .08) / .5)); continue; }
    U.orbit(sel, pv, [1, 0, 0], [0, 0, 1], m === 'chase' ? 20 : m === 'walk' ? 16 : 7, { lag: .18, reach: 3.2, off, ratio: .45 });
    if (m === 'chase') U.rot(sel, pv, [1, 0, 0], -(22 + 12 * U.wave(off, 1)));
    for (let f = g0 + 3; f <= g0 + 6; f++) U.rot([f], U.root(f), [1, 0, 0], 16 * U.twitch(f));
  }
  // 3) 코트 자락: 어깨에서 늦게 출렁
  for (const [i, s] of [[7, -1], [8, 1]]) if (m !== 'attack') U.sway([i], { pivot: [s * .6, 7.15, 0], axis: [1, 0, 0], amp: m === 'chase' ? 7 : 5, lag: .25, reach: 4.5, off: s < 0 ? .6 : .1 });
  // 4) 숨
  U.breathe([6], U.center(6), m === 'chase' ? .07 : .05);
  // 5) 몸통
  const pitch = m === 'chase' ? 13 + 4 * U.irr(0, 3) : m === 'walk' ? 3 + 3 * U.wave(0, 2) : U.idle ? 3 * U.b : a < 0 ? -12 * (-a / .15) : 18 * U.smooth(a / .6);
  U.spine({ pivot: [0, 4.35, 0], lo: 4.4, hi: 7.2, skip: R(0, 3), yaw: m === 'attack' ? 0 : 11 * Math.max(g, .5) * U.wave(0), roll: m === 'attack' ? 0 : 6 * Math.max(g, .5) * U.wave(.25) + 1.5 * U.twitch(6), pitch, bob: m === 'attack' ? 0 : -.15 * Math.max(g, .4) * Math.abs(U.wave(.1)) });
};
module.exports.qa = { pop: 0.21, popA: 0.25, why: '2026-12-10 장면 확인(대기·덮침·추격 앞/옆): 찢어짐·흰 판 없음, 흰 면 점수 낮음 — 큰 특징 동작이라 장면 사이 이동이 큼' };
