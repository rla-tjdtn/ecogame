// 나무(k1s2, set3/e1n) 특징 동작: 거꾸로 심긴 사람. 다리가 갈라져 자란 가지 두 그루가 바람 없이 제멋대로 휘청인다 —
//  가지 밑동 → 갈래 → 발(잎) 끝으로 갈수록 늦고 크게 타원을 그리며, 끝의 발가락이 허공을 긁듯 경련한다.
//  줄기(몸통)는 뿌리(팔) 위에서 크게 비틀리고 기울며 숨으로 부푼다. 걷기·대기: 줄기가 멈칫하며 한쪽으로 기울어 듣는 듯.
//  추격: 줄기가 앞으로 쏠려 불규칙하게 휘청이고 가지가 미친 듯 요동. 덮침: 뒤로 휘었다가 가지째 앞으로 내리친다.
//  잘린 목 밑 늘어진 식도가 출렁이고, 줄기에 박힌 작은 얼굴들이 씰룩인다.
// 그룹(node motion-groups.js k1s2): 0 줄기, 1-72 팔·손(뿌리, 걷는 다리), 73 식도, 74-89 배 얼굴, 90-95·96-101 작은 얼굴, 102-137 왼 가지, 138-173 오른 가지, 174 가지 밑동 혹
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const pre = a < 0 ? -a / .15 : 0, hit = a > 0 ? U.smooth(a / .5) : 0;
  const amp = m === 'chase' ? 1.5 : m === 'walk' ? 1 : m === 'idle' ? .75 : 0;
  // 1) 가지: 끝(발) → 갈래 → 가지 통째. 위상은 끝으로 갈수록 늦게
  for (const [k, b0] of [[0, 102], [1, 138]]) {
    const sg = k ? 1 : -1, sh = k * .37;
    const tips = [[b0 + 3, R(b0 + 3, b0 + 9)], [b0 + 11, R(b0 + 11, b0 + 17)], [b0 + 21, R(b0 + 21, b0 + 27)], [b0 + 29, R(b0 + 29, b0 + 35)]];
    tips.forEach(([r, sel], i) => {
      if (amp) { U.orbit(sel, U.root(r), [1, 0, 0], [0, 0, 1], 18 * amp, { lag: .2, reach: 1.8, off: sh + .3 + i * .21, ratio: .8 }); U.rot(sel, U.root(r), [0, 0, 1], 6 * U.twitch(i + 3 * k)); }
      else U.rot(sel, U.root(r), [1, 0, 0], -10 * pre + 20 * U.smooth((a - .05) / .5));
    });
    const mids = [[b0 + 1, R(b0 + 1, b0 + 17)], [b0 + 19, R(b0 + 19, b0 + 35)]];
    mids.forEach(([r, sel], i) => {
      if (amp) U.orbit(sel, U.root(r), [0, 0, 1], [1, 0, 0], 12 * amp, { lag: .15, reach: 3, off: sh + .15 + i * .3, ratio: .7 });
      else U.rot(sel, U.root(r), [1, 0, 0], -8 * pre + 15 * hit);
    });
    const all = R(b0, b0 + 35), hp = U.root(b0);
    if (amp) {
      U.orbit(all, hp, [0, 0, 1], [1, 0, 0], 9 * amp, { lag: .12, reach: 5, off: sh, ratio: .8 });
      if (m === 'chase') U.rot(all, hp, [0, 0, 1], sg * 6 * U.irr(sh, 6)); // 흥분해 벌렸다 오므림
      if (m === 'idle') U.rot(all, hp, [0, 0, 1], sg * 7 * U.hold(sh + .2, 3));
    } else U.rot(all, hp, [1, 0, 0], -9 * pre + 18 * hit);
  }
  // 2) 늘어진 식도: 두 축으로 출렁
  if (amp) U.orbit([73], U.root(73), [1, 0, 0], [0, 0, 1], 26 * amp, { lag: .2, reach: 1.5, off: .6 });
  // 3) 작은 얼굴들 씰룩
  U.rot(R(90, 95), U.center(90), [0, 0, 1], 10 * U.twitch(7)); U.rot(R(96, 101), U.center(96), [0, 0, 1], 10 * U.twitch(9));
  // 4) 줄기 숨
  U.breathe([0], U.center(0), .06);
  // 5) 줄기: 뿌리 위에서 비틀고·기울고·출렁(뿌리 1-72 는 그대로)
  const pitch = m === 'chase' ? 8 + 4 * U.irr(0, 2) : m === 'walk' ? 3 + 4 * U.wave(0, 2) : m === 'idle' ? 4 * U.b - 1 : -8 * pre + 12 * hit;
  const roll = m === 'chase' ? 7 * U.irr(.25, 3) : m === 'walk' ? 8 * U.wave(.25) : m === 'idle' ? 7 * U.hold(.3, 3) : 0;
  const yaw = m === 'attack' ? 0 : (m === 'idle' ? 12 * U.hold(.7, 2) : 12 * amp * U.wave(0));
  U.spine({ pivot: [0, 2.4, 0], lo: 2.4, hi: 6.8, skip: R(1, 72), yaw, roll, pitch, bob: m === 'attack' ? -.2 * pre + .1 * hit : .16 * Math.max(g, .4) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .3, popA: .4, why: '키 11.5 나무의 가지(갈라진 다리)가 일부러 크게 휘청이고 줄기가 앞으로 쏠림(기준선 6%: 가지가 굳어 있던 것) — 장면에서 찢어짐·뒤집힘 없음' };
