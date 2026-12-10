// 젖은 투숙객(k6s4, set4/f6n) 특징 동작: 반대로 꺾인 팔꿈치가 어깨→손목 선을 축으로 덜컥덜컥 경련하듯 튀고(바닥 짚은 손은 그대로),
// 바닥까지 늘어진 젖은 머리채 속 머리가 낮게 늘어진 채 갸웃·멈칫하며 틈새의 눈 하나로 훑는다(머리카락 끝은 바닥에 고인 채).
// 젖은 가운 자락·소매·뒷자락이 무겁게 늦게 출렁이고, 등은 숨 쉬며 어깨 쪽이 물결친다.
// 추격: 머리를 앞으로 쭉 내밀고 꺾인 팔이 미친 듯 경련하며 불규칙하게 기어 온다. 덮침: 머리를 낮게 웅크렸다가 쳐들며 앞으로 덤빈다.
// 그룹(node motion-groups.js k6s4): 0 몸통, 1-16 다리·발, 17-24 왼(+x) 짚은 팔·손, 25-33 오른 꺾인 팔(27 팔꿈치)·손, 34 목, 35-47 얼굴, 48 머리카락,
//   49 웅덩이, 50-55 가운 등·옆자락·어깨·등뼈, 56 가운 뒷자락, 57-58 소매, 59-60 깃, 61-62 허리끈
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 꺾인 팔꿈치: 어깨→손목 선을 축으로 경련(손·어깨는 그대로)
  { const s = U.root(25), w = U.root(28), ax = U.norm(U.sub(w, s));
    const d = m === 'attack' ? (a < 0 ? 20 * (-a / .15) : 20 - 40 * U.smooth(a / .7)) : m === 'chase' ? 18 * U.irr(.1, 1) + 6 * U.twitch(1) : (m === 'idle' ? 12 : 14) * U.hold(.15, 2.5) + 4 * U.twitch(2);
    U.rot([25, 26, 27, 58], s, ax, d); }
  // 짚은 왼팔도 팔꿈치가 조금 들썩
  { const s = U.root(17), w = U.root(19), ax = U.norm(U.sub(w, s)); U.rot([17, 18, 57], s, ax, m === 'attack' ? 0 : (m === 'chase' ? 12 * U.irr(.5, 1) : 8 * U.wave(.5))); }
  // 2) 짚은 손가락: 바닥을 긁듯 까딱(손바닥은 그대로)
  for (const f of [...R(20, 23), ...R(29, 32)]) U.rot([f], U.root(f), [1, 0, 0], m === 'attack' ? 0 : (m === 'chase' ? 18 : 12) * U.twitch(f * .6));
  // 3) 가운 자락: 무겁게 늦게 출렁(바닥에 끌리는 끝은 적게)
  if (m !== 'attack') {
    for (const [gi, s] of [[51, -1], [52, 1]]) U.sway([gi], { pivot: U.root(gi), axis: [0, 0, 1], amp: (m === 'idle' ? 8 : 14) * s, lag: .25, reach: 2.4, off: s < 0 ? 0 : .5 });
    U.bend([56], [0, 3.2, -1.9], [1, 0, 0], p => (m === 'idle' ? 5 : 9) * U.clamp((p[1] - .15) / 1.5, 0, 1) * U.wave(.3 - (3.2 - p[1]) * .06));
    U.bend([61], [-.85, 2.3, -.7], [0, 0, 1], p => (m === 'chase' ? 14 : 9) * U.clamp((p[1] - .1) / 1.2, 0, 1) * U.wave(.6));
    U.sway([57], { pivot: U.root(57), axis: [1, 0, 0], amp: 12, lag: .3, reach: 1.2, off: .2 });
  }
  // 4) 머리: 낮게 늘어진 채 갸웃·멈칫·홱(머리카락은 바닥에 고인 끝을 빼고 같이)
  const head = R(34, 47), np = U.root(34), hw = p => U.smooth((p[1] - .25) / 1.1);
  const turn = (ax, d) => { U.rot(head, np, ax, d); U.bend([48], np, ax, p => d * hw(p)); };
  if (m === 'attack') turn([1, 0, 0], a < 0 ? 8 * (-a / .15) : 8 - 26 * U.smooth(a / .7));
  else {
    turn([0, 1, 0], m === 'chase' ? 7 * U.irr(.6, 1) : (m === 'idle' ? 13 : 11) * U.hold(.6, 2));
    turn([0, 0, 1], (m === 'idle' ? 10 : 8) * U.hold(.25, 2) + 2.5 * U.twitch(4));
    turn([1, 0, 0], m === 'chase' ? -12 + 3 * U.irr(.1, 1) : 5 * U.wave(.1, 2));
  }
  // 5) 숨: 등·가운
  U.breathe([0, 50], [0, 2.8, -.6], m === 'chase' ? .06 : .045);
  // 6) 등 어깨 쪽: 엉덩이에서 앞으로 갈수록 비틀리고 출렁(바닥 짚은 손발·웅덩이는 그대로, 엉덩이는 거의 그대로)
  const body = [0, 50, 51, 52, 53, 54, 55, 59, 60, ...head, 48], pv = [0, 3.1, -1.75], w = p => U.smooth((p[2] + 1.2) / 1.8);
  const yaw = m === 'attack' ? 0 : m === 'chase' ? 6 * U.irr(0, 4) : (m === 'idle' ? 3 : 5) * U.wave(0);
  const roll = m === 'attack' ? 0 : (m === 'idle' ? 3 : 6) * U.wave(.25);
  const dip = m === 'attack' ? (a < 0 ? 5 * (-a / .15) : 5 - 12 * U.smooth(a / .5)) : m === 'idle' ? 3 * U.b : m === 'chase' ? 4 + 3 * U.irr(.25, 2) : 4 * U.wave(.25, 2);
  const hb = p => U.smooth((p[1] - .25) / 1.1); // (머리카락 바닥 끝은 덜)
  U.bend(body, pv, [1, 0, 0], p => dip * w(p) * (p[1] < 1.4 ? hb(p) : 1));
  U.bend(body, pv, [0, 0, 1], p => roll * w(p) * (p[1] < 1.4 ? hb(p) : 1));
  U.bend(body, pv, [0, 1, 0], p => yaw * w(p) * (p[1] < 1.4 ? hb(p) : 1));
};
