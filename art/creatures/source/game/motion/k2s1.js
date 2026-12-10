// 다섯 손가락(k2s1, set2/d2n) 특징 동작: 거대한 손. 손가락(사람 상반신) 다섯이 피아노 치듯 차례로 마디를 들썩이고,
//  손톱 자리 얼굴들이 저마다 다른 박자로 고개를 홱 돌려 멈칫하며 냄새를 맡는다. 잘린 손목에 엉킨 다리 여섯이 허공에서 버둥거리며 늦게 타원을 그린다.
//  추격: 손등이 앞으로 쏠리고 얼굴들이 앞으로 들이밀며 불규칙하게 물어뜯고, 손목 다리가 미친 듯 찬다.
//  덮침: 손가락들이 움츠렸다가 일제히 얼굴을 들이민다. 손등이 숨으로 부푼다.
// 그룹(node motion-groups.js k2s1): 0 손등, 1-48 손목 다리 6개(각 8: 허벅지·정강이·발), 손가락 i(0-4)의 시작 b = 49·73·97·123·147:
//  b 첫 마디 살, b+1 상반신, b+2 마디 혹, 팔·손(바닥 짚음), 그 뒤 목·머리. 170 꼬리표
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const pre = a < 0 ? -a / .15 : 0, hit = a > 0 ? U.smooth(a / .45) : 0, ch = m === 'chase';
  const F = [[49, 68, 72, -38], [73, 92, 96, -14], [97, 116, 122, 2], [123, 142, 146, 18], [147, 166, 169, 66]]; // [시작, 목, 머리 끝, 방향°]
  const rad = Math.PI / 180;
  // 1) 손톱 얼굴: 저마다 두리번·멈칫·물어뜯기
  F.forEach(([b, nk, he, yw], i) => {
    const head = R(nk, he), hp = U.root(nk), side = [Math.cos(yw * rad), 0, -Math.sin(yw * rad)], ph = i * .23;
    if (m === 'attack') { U.rot(head, hp, side, 14 * pre - 30 * hit + 8 * U.smooth((a - .7) / .3)); return; }
    U.rot(head, hp, [0, 1, 0], ch ? 14 * U.irr(ph, i) : (m === 'idle' ? 28 : 24) * U.hold(ph + .1, 2, i % 2 ? 1 : 2));
    U.rot(head, hp, side, (ch ? -16 + 14 * U.irr(ph + .3, i + 2) : 10 * U.wave(ph, 2)) + 5 * U.twitch(i * 1.3));
    U.rot(head, hp, [Math.sin(yw * rad), 0, Math.cos(yw * rad)], 10 * U.wave(ph + .4));
  });
  // 2) 손가락 마디: 피아노 치듯 차례로 들썩(바닥 짚은 팔·손은 그대로)
  F.forEach(([b, nk, he, yw], i) => {
    const sel = [b, b + 1, b + 2, ...R(nk, he)], side = [Math.cos(yw * rad), 0, -Math.sin(yw * rad)], pv = U.root(b);
    const d = m === 'attack' ? 6 * pre - 9 * hit : ch ? 7 * U.irr(i * .2, i + 7) : (m === 'idle' ? 4 : 6) * U.wave(i * .2, m === 'idle' ? 1 : 2);
    U.rot(sel, pv, side, d);
  });
  // 3) 손목 다리 여섯: 허공에서 버둥(뿌리→끝 늦게, 두 축 타원) + 발목 경련
  for (let k = 0; k < 6; k++) {
    const b = 1 + k * 8, leg = R(b, b + 7), ang = k / 6 * 2 * Math.PI + .3, rd = [Math.cos(ang), Math.sin(ang), 0];
    if (m === 'attack') { U.rot(leg, U.root(b), [-rd[1], rd[0], 0], -12 * pre + 18 * hit); continue; }
    U.orbit(leg, U.root(b), [-rd[1], rd[0], 0], [1, 0, 0], ch ? 16 : m === 'walk' ? 15 : 12, { lag: .2, reach: 2, off: k * .17, ratio: .7 });
    U.orbit(R(b + 1, b + 7), U.root(b + 1), [1, 0, 0], [0, 1, 0], ch ? 10 : 9, { lag: .2, reach: 1.2, off: k * .17 + .3 });
    U.rot(R(b + 2, b + 7), U.root(b + 2), [1, 0, 0], 8 * U.twitch(k + 2));
  }
  // 4) 손등 숨
  U.breathe([0], U.center(0), .07);
  // 5) 손등 전체: 무게 실려 내려앉고 기울고(팔·손, 머리는 제외 — 손가락 상반신은 아래로 갈수록 덜)
  const skip = [];
  F.forEach(([b, nk, he]) => { for (let j = b + 3; j < nk; j++) skip.push(j); for (let j = nk; j <= he; j++) skip.push(j); });
  const pitch = ch ? 7 + 3 * U.irr(0, 11) : m === 'walk' ? 4 * U.wave(0, 2) : m === 'idle' ? 3 * U.b : -8 * pre + 10 * hit;
  U.spine({ pivot: [0, 4.3, -1.0], lo: 3.4, hi: 4.8, skip, yaw: m === 'attack' ? 0 : 6 * Math.min(1.1, Math.max(g, U.idle * .5)) * U.wave(0), roll: m === 'attack' ? 0 : 6 * Math.min(1.1, Math.max(g, U.idle * .5)) * U.wave(.25), pitch, bob: m === 'attack' ? -.25 * pre + .1 * hit : .14 * Math.max(g, .3) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .26, popA: .35, why: '기준선부터 추격 18.4%(손가락 걸음). 잘린 손목의 다리 여섯이 일부러 허공에서 버둥거려 발끝이 크게 움직임 — 장면에서 찢어짐·뒤집힘 없음' };
