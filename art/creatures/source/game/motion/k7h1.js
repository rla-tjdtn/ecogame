// 복도 끝 그 애(k7h1, set4/f7h) 특징 동작: 다리 없이 떠다니는 여학생. 너무 가만히 있다가 홱 — 꺾인 목이 멈칫멈칫 더 꺾였다 돌아오고,
//  옆으로 늘어진 긴 생머리가 뿌리→끝 물결로 타원을 그리며 흔들리고, 주름 치마 단이 둘레를 따라 물결친다.
//  추격: 몸을 앞으로 눕혀 미끄러지듯 날아오고(불규칙 박자), 머리를 내밀며 빈 손을 앞으로 뻗고 머리카락이 뒤로 휘날린다, 끊어진 책가방이 크게 요동.
//  덮침: 웅크렸다가 두 팔을 앞으로 뻗으며 머리를 들이민다.
// 그룹(node motion-groups.js k7h1): 0 치마, 1 허리, 2 몸통(셔츠), 3 치마 윗단, 4-9 리본·단추, 10-12 오른팔(−x)·소매, 13-18 오른손,
//  19-21 왼팔(+x)·소매, 22-27 왼손, 28-30 책가방, 31 목, 33 목 살, 34-46 얼굴, 47 머리 가르마, 48 긴 머리카락
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  const all = R(0, 48), head = [31, ...R(33, 48)], hairOnly = [47, 48], armR = R(10, 18), armL = R(19, 30);
  const neck = [0, 7.25, 0], shR = [-.7, 7.1, -.03], shL = [.7, 7.1, -.03];
  // 1) 긴 머리카락: 머리에서 아래로 늘어진 채 두 축 진자(끝이 타원), 추격 땐 뒤로 휘날림
  const hp = [-.35, 8.5, -.1];
  if (m === 'attack') U.rot(hairOnly, hp, [1, 0, 0], 6 * pre - 10 * U.smooth(a / .5));
  else {
    U.orbit(hairOnly, hp, [0, 0, 1], [1, 0, 0], m === 'chase' ? 9 : m === 'walk' ? 7 : 6, { lag: .1, reach: 4, off: .15, ratio: .8 });
    if (m === 'chase') U.rot(hairOnly, hp, [1, 0, 0], -10); // 뒤로 날림
  }
  // 2) 치마 단: 둘레를 따라 도는 물결 + 앞뒤로 늦게 흔들림
  const sk = [0, 1, 3], wc = [0, 5.2, 0], hem = p => U.smooth((5.2 - p[1]) / 2.3);
  if (m !== 'attack') {
    U.bend(sk, wc, [0, 1, 0], p => (m === 'chase' ? 8 : 6) * hem(p) * U.wave(-Math.atan2(p[0], p[2]) * 3 / (2 * Math.PI), 2));
    U.bend(sk, wc, [1, 0, 0], p => -(m === 'chase' ? 10 : 6) * hem(p) * (m === 'chase' ? .7 + .3 * U.irr(.2, 1) : U.wave(.3)));
    U.bend(sk, wc, [0, 0, 1], p => 7 * hem(p) * U.wave(.55));
  } else U.bend(sk, wc, [1, 0, 0], p => (5 * pre - 10 * U.smooth(a / .6)) * hem(p)); // 덮칠 때 치맛단이 뒤로 펄럭
  // 3) 책가방: 손에서 늘어진 진자(두 축), 추격 땐 크게 요동
  const bagP = U.root(28);
  if (m !== 'attack') U.orbit([28, 29, 30], bagP, [1, 0, 0], [0, 0, 1], m === 'chase' ? 24 : m === 'walk' ? 18 : 10, { lag: .2, reach: 1.6, off: .35 });
  else U.rot([28, 29, 30], bagP, [1, 0, 0], 20 * pre + 30 * U.smooth(a / .6));
  // 4) 팔: 걷기·대기는 늘어져 늦게 흔들림, 추격은 앞으로 뻗어 붙잡으려, 덮침은 두 팔을 앞으로 쭉
  const reach = m === 'chase' ? -(26 + 6 * U.wave(.1)) : m === 'attack' ? 8 * pre - 38 * U.smooth(a / .55) : 0;
  for (const [sel, sh, s] of [[armR, shR, -1], [armL, shL, 1]]) {
    const k = s > 0 ? 1 : .4; // (머리카락에 덮인 오른팔은 덜 — 머리카락이 끌려 찢어지지 않게)
    if (reach) { U.rot(sel, sh, [1, 0, 0], reach * k); U.rot(sel, sh, [0, 0, 1], s * (m === 'chase' ? 10 : 6)); }
    if (m !== 'attack') U.orbit(sel, sh, [1, 0, 0], [0, 0, 1], m === 'chase' ? 7 : 5, { lag: .18, reach: 3.5, off: s > 0 ? .5 : 0 });
  }
  // 5) 꺾인 목: 어깨에 얹힌 머리가 멈칫하며 더 꺾였다(뚝) 돌아옴 + 두리번, 추격은 앞으로 내밀어 노려봄
  if (m === 'attack') { U.rot(head, neck, [0, 0, 1], -18 * U.smooth(a / .6)); U.rot(head, neck, [1, 0, 0], -10 * pre + 22 * U.smooth(a / .5)); }
  else {
    U.rot(head, neck, [0, 0, 1], (m === 'chase' ? 10 : 14) * U.hold(.2, 4) + 3 * U.twitch(1));
    U.rot(head, neck, [0, 1, 0], (m === 'idle' ? 30 : m === 'chase' ? 8 : 22) * U.hold(.6, 3));
    U.rot(head, neck, [1, 0, 0], (m === 'chase' ? 18 : 0) + 6 * U.wave(.1, 2));
  }
  // 6) 숨: 셔츠 가슴
  U.breathe([2, 4, 5, 8, 9], [0, 6.4, .1], .05);
  // 7) 몸 전체: 다리가 없으니 통째로 떠서 기울고 출렁(추격은 앞으로 눕혀 날아옴), 위로 갈수록 더 숙임
  const lean = m === 'chase' ? 22 + 6 * U.irr(0, 5) : m === 'walk' ? 8 + 4 * U.wave(0, 2) : m === 'idle' ? 3 * U.wave(0) : -12 * pre + 26 * U.smooth(a / .55);
  U.rot(all, [0, 5.0, 0], [1, 0, 0], lean * .55);
  U.rot(all, [0, 5.0, 0], [0, 0, 1], (m === 'attack' ? 0 : (m === 'idle' ? 4 : 7)) * U.wave(.25));
  spineRigid(U, { pivot: [0, 5.2, 0], lo: 5.2, hi: 7.5, yaw: (m === 'idle' ? 6 : 12) * U.wave(0), pitch: lean * .45, roll: 4 * U.wave(.5) }, [[armR, shR], [armL, shL]]);
  U.move(all, [0, m === 'attack' ? -.4 * pre + .3 * U.smooth(a) : (m === 'chase' ? .25 : .18) * U.wave(.15, m === 'idle' ? 1 : 2), m === 'chase' ? .2 * U.irr(.4, 1) : 0]);
};
// 몸통 휘기 + 늘어진 팔은 어깨 높이의 휨 각도로 통째로 따라 돌림(팔이 비틀려 늘어나지 않게)
function spineRigid(U, o, rig) {
  U.spine({ ...o, skip: [...(o.skip || []), ...rig.flatMap(r => r[0])] });
  for (const [sel, anc] of rig) { const w = U.smooth((anc[1] - o.lo) / (o.hi - o.lo));
    if (o.pitch) U.rot(sel, o.pivot, [1, 0, 0], o.pitch * w); if (o.roll) U.rot(sel, o.pivot, [0, 0, 1], o.roll * w); if (o.yaw) U.rot(sel, o.pivot, [0, 1, 0], o.yaw * w); if (o.bob) U.move(sel, [0, o.bob * w, 0]); }
}
module.exports.qa = { pop: .23, why: '다리 없이 떠다니며 긴 머리·치마 단·가방이 두 축으로 크게 흔들리는 동작(걷기 21.3%, 장면 확인: 찢어짐·뒤집힘 없음). 늘어남 15.25x 는 기준 14.54x 와 거의 같음' };
