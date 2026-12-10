// 흉문(k1h1, set1/c1h) 특징 동작: 갈비 날개가 숨 쉬듯 크게 벌어졌다 닫히고, 추격 땐 흥분해 불규칙하게 파닥이며 위에서 아래로 물결친다.
// 몸은 걸음마다 내려앉으며 비틀리고, 추격 땐 앞으로 푹 숙여 비틀대다 튀어 나간다. 등에 거꾸로 매달린 머리가 늦게 타원을 그리며 흔들리고
// 대기 땐 멈칫하며 소리를 찾는다. 덮칠 땐 갈비를 접고 웅크렸다가 활짝 펼치며 덮쳐 움켜쥔다. 묶인 팔이 늦게 출렁이고 손가락이 꼼지락인다.
// 그룹(node motion-groups.js k1h1): 0-15 다리·발, 16 골반, 17-21 척추·등가죽·속, 22-29 왼 갈비(위→아래), 30-37 오른 갈비, 38·39 갈비 사이 막, 40-55 팔·손, 56 목, 57-59 머리
module.exports = (B, U) => {
  const g = U.gait, R = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), m = U.mode, a = U.atk;
  const pre = a < 0 ? -a / .15 : 0;
  // 1) 갈비 날개: 좌우 따로, 갈비마다 위→아래로 엇박(물결). 뿌리(척추 쪽)는 고정, 끝으로 갈수록 크게
  for (const s of [-1, 1]) {
    const sel = [...(s < 0 ? R(22, 29) : R(30, 37)), s < 0 ? 38 : 39], pv = [s * .5, 6.2, -.2];
    const ti = p => U.clamp((7.05 - p[1]) / 1.75, 0, 1), w = p => U.smooth((Math.abs(p[0]) - .5) / .9);
    const side = s < 0 ? .5 : 0;
    const open = p => {
      const k = ti(p);
      if (m === 'walk') return 9 + 16 * U.wave(side - k * .18) + 3 * U.twitch(s + 2);
      if (m === 'chase') return 14 + 20 * U.irr(-k * .2, s > 0 ? 1 : 2); // 흥분한 파닥임(불규칙)
      if (m === 'idle') return -8 + 30 * U.b + 6 * U.hold(-k * .2 + side, 3); // 숨: 들이쉬면 쫙 벌어짐
      return -12 * pre + 26 * U.smooth(a / .5) - 14 * U.smooth((a - .6) / .4); // 덮침: 접었다가 활짝 → 끝에 움켜쥠
    };
    U.bend(sel, pv, [0, 1, 0], p => s * open(p) * w(p));
    const flap = p => (m === 'attack' ? 0 : (m === 'chase' ? 10 * U.irr(.25 - ti(p) * .2, 3) : m === 'walk' ? 7 * U.wave(.25 - ti(p) * .18) : 5 * U.wave(.25 - ti(p) * .18)));
    U.bend(sel, pv, [0, 0, 1], p => -s * flap(p) * w(p));
  }
  // 2) 등에 매달린 머리: 목 뿌리에서 늦게 따라오는 타원 + 멈칫해 소리 찾기
  const head = [56, 57, 58, 59], neck = [0, 7.3, -.75];
  if (m === 'attack') U.rot(head, neck, [1, 0, 0], 14 * pre - 34 * U.smooth(a)); // 덮칠 때 머리가 뒤에서 튕겨 오름
  else {
    U.orbit(head, neck, [1, 0, 0], [0, 0, 1], m === 'idle' ? 8 : 18 * g, { lag: .2, reach: 1.2, off: .1, ratio: .8, cyc: m === 'walk' ? 2 : 1 });
    U.rot(head, neck, [0, 1, 0], m === 'chase' ? 12 * U.irr(.4, 5) : 26 * U.hold(.6, 3));
    U.rot(head, neck, [0, 0, 1], 5 * U.twitch(1));
  }
  // 3) 뒤로 묶인 팔: 늘어진 채 늦게 출렁(두 축), 손가락 꼼지락
  for (const s of [-1, 1]) {
    const sel = s < 0 ? R(40, 47) : R(48, 55), pv = [s * .72, 6.95, -.62];
    if (m === 'attack') U.rot(sel, pv, [1, 0, 0], 10 * pre - 18 * U.smooth(a));
    else U.orbit(sel, pv, [1, 0, 0], [0, 0, 1], m === 'idle' ? 6 : 16 * g, { lag: .2, reach: 3, off: s < 0 ? .5 : 0, ratio: .5 });
    const hand = s < 0 ? R(42, 47) : R(50, 55);
    hand.forEach((h, i) => U.rot([h], U.root(h), [1, 0, 0], 14 * U.twitch(i + s * 3)));
  }
  // 4) 숨: 등가죽·속이 부풂
  U.breathe(R(17, 21), [0, 6.2, -.2], .05);
  // 5) 몸통: 허리에서 비틀고·기울고·앞으로 쏠림(다리·발 0-15 는 그대로)
  const pitch = m === 'chase' ? 17 + 6 * U.irr(0, 7) : m === 'walk' ? 5 + 4 * U.wave(0, 2) : U.idle ? 6 * U.b - 1 : -12 * pre + 24 * U.smooth(a / .6);
  U.spine({ pivot: [0, 4.35, 0], lo: 4.3, hi: 7.4, skip: R(0, 15), yaw: m === 'attack' ? 0 : 13 * Math.max(g, U.idle * .4) * U.wave(0) + (U.idle ? 6 * U.hold(.3, 3) : 0), roll: m === 'attack' ? 0 : 8 * Math.max(g, U.idle * .3) * U.wave(.25) + (m === 'chase' ? 4 * U.irr(.5, 8) : 0), pitch, bob: m === 'attack' ? -.25 * pre + .12 * U.smooth(a) : .14 * Math.max(g, .3) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .22, popA: .35, why: '추격 때 갈비 날개가 일부러 불규칙하게 크게 파닥이고 몸을 푹 숙임(기준선 13.3%→19% 남짓) — 장면에서 찢어짐·뒤집힘 없음' };
