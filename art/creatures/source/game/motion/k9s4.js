// 보닛(k9s4, set2/d9h) 특징 동작: 젖혀 열린 가슴뼈 보닛이 엔진 박자에 맞춰 덜컹덜컹 여닫히고, 등에서 솟은 배기관 넷이 시동 걸린 듯 부르르 떨며,
// 박힌 심장이 쿵쿵 뛴다. 보닛 밑의 머리는 멈칫거리며 고개를 돌려 엿본다. 추격 땐 보닛이 불규칙하게 덜컥이고 몸이 앞으로 숙여 돌진,
// 덮칠 땐 보닛을 닫아 웅크렸다가 활짝 젖히며 몸째 들이받는다.
// 그룹(node motion-groups.js k9s4): 0-15 다리·발, 16 골반, 17 허리, 18 등판·갈비, 19-30 엔진, 31 심장, 32-37 호스, 38-41 보닛(가슴뼈 판)·이음줄,
//   42 목, 43-48 머리, 49-56 배기관 넷, 57-64 왼팔(쇠사슬 쥔 손), 65-72 오른팔, 73 끌리는 쇠사슬
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 보닛: 경첩에서 여닫힘(+ 닫힘 쪽). 걷기 = 엔진 박자 두 번, 추격 = 불규칙하게 덜컥, 대기 = 숨처럼 천천히
  const hinge = [0, 6.95, .46];
  const hood = m === 'attack' ? (a < 0 ? 18 * (-a / .15) : -12 * U.smooth(a / .5))
    : m === 'chase' ? 10 + 14 * U.irr(.1, 2) : m === 'walk' ? 8 + 10 * U.wave(.1, 2) + 3 * U.twitch(1) : 6 + 12 * U.b + 2 * U.twitch(1);
  U.rot([38, 39], hinge, [1, 0, 0], hood);
  // 이음줄: 가슴(아래 끝) 고정, 보닛 쪽 끝으로 갈수록 따라감
  U.bend([40, 41], hinge, [1, 0, 0], p => hood * U.clamp((p[1] - 5.9) / 1.4, 0, 1));
  // 2) 머리: 보닛 밑에서 고개 돌려 엿봄(멈칫) + 갸웃, 추격 땐 앞으로 내밈
  const nb = U.root(42), headSel = R(42, 48), wN = p => U.smooth(U.dist(p, nb) / .8);
  if (m === 'attack') U.bend(headSel, nb, [1, 0, 0], p => (a < 0 ? -8 * (-a / .15) : 8 * U.smooth(a / .5)) * wN(p));
  else {
    U.bend(headSel, nb, [0, 1, 0], p => ((m === 'chase' ? 10 * U.irr(.4, 1) : (m === 'idle' ? 36 : 28) * U.hold(.3, 4)) + 3 * U.twitch(4)) * wN(p));
    U.bend(headSel, nb, [0, 0, 1], p => (m === 'chase' ? 5 : 10) * U.hold(.6, 3) * wN(p));
    U.bend(headSel, nb, [1, 0, 0], p => ((m === 'chase' ? 14 : 0) + 6 * U.wave(.2, 2)) * wN(p));
  }
  // 3) 배기관: 뿌리에서 끝으로 부르르(빠른 경련 두 축), 관마다 위상 다름
  [49, 51, 53, 55].forEach((i, k) => {
    const pv = U.root(i), w = p => U.smooth((p[1] - pv[1]) / 3.5), A = m === 'chase' ? 9 : m === 'attack' ? 0 : 6;
    U.bend([i], pv, [1, 0, 0], p => (A * U.twitch(i) + 4 * U.wave(k * .27, 3) * (m === 'attack' ? 0 : 1)) * w(p));
    U.bend([i], pv, [0, 0, 1], p => (A * U.twitch(i + 7) + 3 * U.wave(k * .27 + .25, 4) * (m === 'attack' ? 0 : 1)) * w(p));
  });
  // 4) 심장: 쿵쿵(크게 부풂) · 가슴: 숨
  U.breathe([31], U.center(31), m === 'chase' ? .35 : .25);
  U.breathe([18], U.center(18), m === 'chase' ? .06 : .04);
  // 5) 팔: 오른팔은 늦게 따라 흔들고(타원) 손가락 꼼지락, 왼팔은 쇠사슬째 앞뒤로(바닥 쪽 사슬은 그대로)
  const sR = U.root(65), sL = U.root(57);
  if (m === 'attack') { U.rot(R(65, 72), sR, [1, 0, 0], a < 0 ? 8 * (-a / .15) : -24 * U.smooth(a / .5)); const aL = a < 0 ? 10 * (-a / .15) : -20 * U.smooth(a / .5); U.rot(R(57, 64), sL, [1, 0, 0], aL); U.bend([73], sL, [1, 0, 0], p => aL * U.clamp((p[1] - .3) / 2.65, 0, 1)); } // (쥔 사슬: 손 높이(2.95)에선 손과 같이, 바닥 쪽은 그대로 — 안 그러면 손과 사슬 윗고리 사이가 늘어남)
  else {
    U.orbit(R(65, 72), sR, [1, 0, 0], [0, 0, 1], m === 'chase' ? 18 : m === 'walk' ? 14 : 6, { lag: .18, reach: 3.5, off: .5, ratio: .5 });
    if (m === 'chase') U.rot(R(65, 72), sR, [1, 0, 0], -12);
    U.bend([...R(57, 64), 73], sL, [1, 0, 0], p => (m === 'chase' ? -8 + 8 * U.irr(0, 1) : (m === 'walk' ? 10 : 4) * U.wave(0)) * U.clamp((p[1] - .3) / 3, 0, 1));
  }
  for (let i = 68; i <= 71; i++) U.rot([i], U.root(i), [1, 0, 0], m === 'attack' ? (a > .3 ? -20 : 15) : 18 * U.twitch(i));
  // 6) 몸통: 허리에서 비틀고·기울고·숙임 + 엔진 떨림, 걸음마다 내려앉음
  const pitch = m === 'chase' ? 12 + 5 * U.irr(0, 3) : m === 'walk' ? 3 + 3 * U.wave(0, 2) : U.idle ? 4 * U.b : a < 0 ? -12 * (-a / .15) : 20 * U.smooth(a / .6);
  U.spine({ pivot: [0, 4.1, 0], lo: 4.15, hi: 7.0, skip: [...R(0, 15), 73], yaw: m === 'attack' ? 0 : 11 * Math.max(g, .5) * U.wave(0), roll: m === 'attack' ? 0 : 6 * Math.max(g, .5) * U.wave(.25) + 2 * U.twitch(6), pitch, bob: m === 'attack' ? 0 : -.15 * Math.max(g, .4) * Math.abs(U.wave(.1)) });
};
