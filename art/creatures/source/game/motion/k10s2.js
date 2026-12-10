// 만석(k10s2, set1/c10n) 특징 동작: 의자째 붙은 관객 넷이 제각각 다른 박자로 몸을 흔들고(줄지어 앉은 사람들이 꿈틀대듯 물결),
// 고개 넷이 한 명씩 차례로 돌아가 멈칫하며 두리번거린다. 머리카락이 늦게 따라 흔들린다.
// 추격 땐 넷이 동시에 앞으로 숙여 고개를 너에게 들이밀고 경련하듯 떨며, 덮칠 땐 넷이 차례로 뒤로 젖혔다가 앞으로 쏟아진다.
// 그룹(node motion-groups.js k10s2): 사람 i(왼→오른) = [골반, 허리, 몸통, 등에 붙은 살 둘] 2-6 / 43-47 / 86-90 / 126-130, 목 35 / 76 / 119 / 147,
//   머리 36-39 / 77-82 / 120-122 / 148-151, 머리카락 40 / 83 / 123, 이웃과 이은 팔(어깨 쪽) 24-25·26-27 / 65-66·67-68 / 108-109·110-111,
//   의자·팔걸이·다리·발·바깥 집게팔·뒤 팔꿈치는 그대로(걸음)
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const P = [
    { x: -2.7, body: [3, 4, 5, 6], neck: 35, head: R(36, 40), arms: [24, 25] },
    { x: -.88, body: [44, 45, 46, 47], neck: 76, head: R(77, 83), arms: [26, 27, 65, 66] },
    { x: .86, body: [87, 88, 89, 90], neck: 119, head: R(120, 123), arms: [67, 68, 108, 109] },
    { x: 2.75, body: [127, 128, 129, 130], neck: 147, head: R(148, 151), arms: [110, 111] },
  ];
  P.forEach((q, i) => {
    const off = i * .27, nb = U.root(q.neck), hs = [q.neck, ...q.head], wN = p => U.smooth((p[1] - nb[1]) / .5);
    // 1) 고개: 한 명씩 차례로 돌아가 멈칫(대기·걷기), 추격 땐 모두 앞으로 내밀고 떨림
    if (m === 'attack') U.bend(hs, nb, [1, 0, 0], p => (a < 0 ? -14 * (-a / .15) : 26 * U.smooth((a - i * .06) / .5)) * wN(p));
    else {
      const yaw = m === 'chase' ? 5 * U.twitch(i * 3) : (m === 'idle' ? 40 : 30) * U.hold(off, 4) + 3 * U.twitch(i);
      U.bend(hs, nb, [0, 1, 0], p => yaw * wN(p));
      U.bend(hs, nb, [0, 0, 1], p => ((m === 'chase' ? 6 : 12) * U.hold(off + .4, 3) + 3 * U.twitch(i + 5)) * wN(p));
      U.bend(hs, nb, [1, 0, 0], p => ((m === 'chase' ? 16 + 5 * U.irr(off, i) : 0) + 6 * U.wave(off + .2, 2)) * wN(p));
    }
    if (q.head.length > 4 || i < 3) if (m !== 'attack') { const hair = q.head[q.head.length - 1], hc = U.center(q.head[0]); U.orbit([hair], U.add(hc, [0, .4, 0]), [1, 0, 0], [0, 0, 1], m === 'chase' ? 12 : 8, { lag: .2, reach: 1.2, off }); }
    // 2) 몸: 골반에서 위로 갈수록 흔들림(사람마다 박자 다름 → 줄 전체가 물결), 이은 팔은 어깨 쪽만 따라옴
    U.breathe([q.body[1]], U.center(q.body[1]), m === 'chase' ? .07 : .05);
    const sel = [...q.body, ...hs, ...q.arms], pv = [q.x, 2.8, -.1], w = p => U.smooth((p[1] - 3.3) / 1.3);
    const roll = m === 'attack' ? 0 : (m === 'chase' ? 7 * U.irr(off, i + 1) : 10 * Math.max(g, .5) * U.wave(off)) + 2 * U.twitch(i + 9);
    const pitch = m === 'chase' ? 14 + 5 * U.irr(off + .3, i) : m === 'walk' ? 4 * U.wave(off + .25, 2) : U.idle ? 4 * U.b + 3 * U.hold(off + .5, 3) : a < 0 ? -12 * (-a / .15) : 22 * U.smooth((a - i * .06) / .6);
    const yawB = m === 'attack' ? 0 : 8 * Math.max(g, .5) * U.wave(off + .5);
    U.bend(sel, pv, [0, 0, 1], p => roll * w(p));
    U.bend(sel, pv, [1, 0, 0], p => pitch * w(p));
    U.bend(sel, pv, [0, 1, 0], p => yawB * w(p));
  });
};
