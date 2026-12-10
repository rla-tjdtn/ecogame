// 바퀴(k4s1, set2/d4n) 특징 동작: 휠체어에 거꾸로 접혀 끼인 환자. 바퀴(갈비 바큇살)는 디자인대로 구르고,
// 하늘로 솟은 두 다리가 허공에서 버둥거리며(좌우 엇박, 발끝이 타원) 추격 땐 미친 듯 차댄다. 바닥에 닿을 듯 매달린 얼굴은
// 시계추처럼 흔들리며 두리번 멈칫, 머리카락이 바닥을 쓸며 늦게 따라온다. 덮칠 땐 얼굴을 쳐들어 앞으로 내밀고 다리를 활짝 벌린다.
// 그룹(node motion-groups.js k4s1): 0-15 왼 바퀴, 16-31 오른 바퀴, 32 의자 틀, 33 등받이 살, 34 골반(위), 35 허리, 36 가슴, 37-44 왼 다리·발(위로), 45-52 오른 다리·발,
//   53 링거 줄, 54-61 왼 팔·손(바퀴 밂), 62-69 오른 팔·손, 70 목, 71-76 머리, 77 머리카락
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, ch = m === 'chase', id = m === 'idle', at = m === 'attack', R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // (바닥에 닿은 머리카락 끝은 바닥 그대로: 처음 위치를 기억해 두었다가 끝에서 높이에 따라 되돌림)
  const fw = p => U.clamp((p[1] - .2) / 1.1, 0, 1), floor = U.G(77).map(p => [p, p.a.slice(), p.t === 0 && p.b !== p.a ? p.b.slice() : null]);
  // 1) 하늘로 솟은 다리: 발가락 꼼지락 → 다리 버둥(두 축, 발끝 타원, 좌우 엇박)
  for (const s of [-1, 1]) {
    const leg = s < 0 ? R(37, 44) : R(45, 52), hip = [s * .4, 5.0, -1.0], knee = s < 0 ? U.root(38) : U.root(46), foot = s < 0 ? R(39, 44) : R(47, 52);
    U.rot(foot, U.root(foot[0]), [1, 0, 0], at ? 30 * U.smooth(a / .5) : (ch ? 30 : 16) * U.wave(s * .25 + .1, 2) + 10 * U.twitch(s + 2));
    U.rot([...R(foot[0] - 1, foot[0] - 1), ...foot], knee, [1, 0, 0], at ? -25 * U.smooth(a / .5) : (ch ? 30 : id ? 10 : 20) * U.wave(s * .5 + .2, ch ? 2 : 1));
    if (at) { U.rot(leg, hip, [0, 0, 1], s * (a < 0 ? -8 : 28 * U.smooth(a / .5))); continue; }
    U.orbit(leg, hip, [1, 0, 0], [0, 0, 1], ch ? 24 : id ? 9 : 17, { lag: .2, reach: 2.2, off: s < 0 ? 0 : .5, ratio: .7 });
    if (ch) U.rot(leg, hip, [0, 0, 1], s * 14 * U.irr(s * .2, 3));
  }
  // 2) 링거 줄: 늦게 흔들림
  U.orbit([53], [1.05, 4.65, 1.5], [1, 0, 0], [0, 0, 1], at ? 0 : ch ? 20 : 12, { lag: .3, reach: 2.5, off: .6 });
  // 3) 머리카락: 바닥을 쓸며 늦게 따라옴
  const neck = [0, 2.3, 1.3];
  U.sway([77], { pivot: [0, 1.0, 2.0], axis: [0, 1, 0], amp: at ? 0 : ch ? 18 : 12, lag: .35, reach: 1, off: .4 });
  // 4) 머리: 매달린 시계추 — 좌우 흔들림·두리번 멈칫, 추격은 들어 앞으로, 덮칠 땐 쳐들어 내밂
  const head = R(70, 77);
  if (at) { U.rot(head, neck, [1, 0, 0], a < 0 ? 8 * (-a / .15) : -30 * U.smooth(a / .5)); U.move(head, [0, 0, a < 0 ? -.15 : .35 * U.smooth(a / .5)]); }
  else {
    U.rot(head, neck, [0, 0, 1], (ch ? 14 : id ? 12 : 16) * U.wave(.3) + 2 * U.twitch(6));
    U.rot(head, neck, [0, 1, 0], (id ? 18 : ch ? 10 : 14) * (ch ? U.irr(.6, 2) : U.hold(.6, 2)));
    U.rot(head, neck, [1, 0, 0], (ch ? -14 : -4) - 6 * Math.abs(U.wave(.15)));
  }
  // 5) 숨: 접힌 가슴·배
  U.breathe([36], [0, 2.96, .95], .07); U.breathe([34, 35], [0, 4.6, -.5], .04);
  // 6) 몸(의자 위 접힌 몸통·다리·머리): 의자에서 들썩이며 흔들림(바퀴·의자 틀·팔은 그대로)
  const body = [...R(34, 53), 70, ...R(71, 77)], pv = [0, 2.4, 0];
  if (!at) { U.rot(body, pv, [0, 0, 1], (ch ? 4 : 2.5) * U.wave(.2)); U.move(body, [0, (ch ? .07 : .04) * Math.abs(U.wave(.1, 1)) + (id ? .04 * U.b : 0), 0]); }
  else U.rot(body, pv, [1, 0, 0], a < 0 ? -6 : 10 * U.smooth(a / .5));
  for (const [p, a0, b0] of floor) { const L = (x0, x) => { const w = fw(x0); return x0.map((v, i) => v + (x[i] - v) * w); }; const same = p.b === p.a; p.a = L(a0, p.a); if (p.t === 0) p.b = same || !b0 ? p.a : L(b0, p.b); }
};
