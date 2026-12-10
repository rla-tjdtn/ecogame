// 양두(k1s1, set2/d1n) 특징 동작: 허리에서 맞붙은 두 상반신의 머리가 따로 논다.
//  앞(깬) 머리: 입 벌린 채 고개를 홱 돌려 멈칫(냄새·소리 찾기), 추격 땐 목을 쭉 빼 앞으로 들이밀고 불규칙하게 물어뜯듯 까딱.
//  뒤(자는) 머리: 머리카락째 축 늘어져 다른 박자로 타원을 그리며 흔들림. 대기 땐 번갈아 깬다(앞이 떨구면 뒤가 든다).
//  두 상반신은 허리 이음에서 엇박으로 들썩이며 서로 반대로 비틀리고, 가슴이 숨으로 부푼다. 덮칠 땐 둘 다 웅크렸다 앞 상반신이 솟구쳐 머리를 내리꽂는다.
// 그룹(node motion-groups.js k1s1): 앞 0 몸통 1 허리살 2 등뼈 3-18 팔·손(걷는 다리) 19 목 20-25 머리 / 뒤 26 몸통 27 허리살 28 등뼈 29-44 팔·손 45 목 46 머리 47 머리카락 / 48-50 이음 살·솔기
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, R = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), a = U.atk;
  const pre = a < 0 ? -a / .15 : 0, hit = a > 0 ? U.smooth(a / .45) : 0;
  // 1) 앞 머리(깸)
  const fH = R(19, 25), fp = U.root(19);
  if (m === 'attack') { U.rot(fH, fp, [1, 0, 0], -16 * pre + 24 * hit - 7 * U.smooth((a - .7) / .3)); U.rot(fH, fp, [0, 0, 1], 8 * hit); }
  else {
    const yaw = m === 'idle' ? 32 * U.hold(.6, 2) : m === 'chase' ? 14 * U.irr(.6, 1) : 30 * U.hold(.6, 2.5);
    const nod = m === 'idle' ? -10 + 18 * U.b + 4 * U.twitch(1) : m === 'chase' ? -12 + 14 * U.irr(.1, 2) + 6 * U.twitch(2) : 12 * U.wave(.1, 2) + 3 * U.twitch(3);
    U.rot(fH, fp, [0, 1, 0], yaw);
    U.rot(fH, fp, [1, 0, 0], nod);
    U.rot(fH, fp, [0, 0, 1], (m === 'chase' ? 14 : 12) * U.wave(.35));
    if (m === 'chase') U.move(fH, [0, .1 + .08 * U.irr(.2, 3), .3]); // 목을 앞으로 쭉 뺌
  }
  // 2) 뒤 머리(잠): 머리카락째 늘어져 타원을 그림
  const bH = R(45, 47), bp = U.root(45);
  if (m === 'attack') U.rot(bH, bp, [1, 0, 0], 30 * U.smooth((a + .15) / .6) - 10 * pre); // 덮칠 땐 뒤 머리도 깨어 고개를 듦
  else {
    U.orbit(bH, bp, [0, 0, 1], [1, 0, 0], m === 'idle' ? 14 : m === 'chase' ? 30 : 24, { lag: .2, reach: 1.6, off: .15, ratio: .6 });
    if (m === 'idle') U.rot(bH, bp, [1, 0, 0], 30 * (1 - U.b));
    U.rot(bH, bp, [0, 1, 0], (m === 'idle' ? 16 : 10) * U.wave(.85) + 4 * U.twitch(5));
  }
  // 머리카락만 한 박자 더 늦게
  if (m !== 'attack') U.orbit([47], U.root(46), [0, 0, 1], [1, 0, 0], 10 * Math.max(g, .7), { lag: .2, reach: 1.4, off: .45 });
  // 3) 두 상반신: 허리에서 멀수록 크게(허리 이음은 그대로) 엇박으로 들썩·반대로 비틀림, 가슴 숨
  const W = p => U.smooth(Math.abs(p[2]) / 1.4), pv = [0, 3.4, 0];
  for (const f of [1, -1]) {
    const sel = f > 0 ? [0, 1, 2, ...fH] : [26, 27, 28, ...bH];
    U.breathe([f > 0 ? 0 : 26], U.center(f > 0 ? 0 : 26), f > 0 ? .07 : .05);
    const lift = m === 'attack' ? (f > 0 ? -6 * pre + 9 * hit : -4 * pre + 3 * hit)
      : m === 'idle' ? 5 * (f > 0 ? U.b : 1 - U.b) + 1.5 * U.twitch(f)
      : m === 'chase' ? 8 * U.irr(f > 0 ? 0 : .5, f > 0 ? 4 : 5) + (f > 0 ? 4 : 0)
      : 6 * U.wave(f > 0 ? 0 : .5, 2);
    U.bend(sel, pv, [1, 0, 0], p => -f * lift * W(p)); // + 면 그 상반신이 들림
    U.bend(sel, pv, [0, 0, 1], p => f * (m === 'attack' ? 6 * hit : (m === 'idle' ? 4 : m === 'chase' ? 7 : 6) * U.wave(.25)) * W(p));
  }
  // 4) 몸 전체 출렁(걸음마다 내려앉음, 팔·손은 그대로)
  U.spine({ pivot: pv, lo: 2.3, hi: 2.9, skip: [...R(3, 18), ...R(29, 44)], bob: m === 'attack' ? -.12 * pre + .1 * hit : (m === 'chase' ? .12 : .08) * Math.max(g, .6) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .33, popA: .35, why: '기준선부터 추격 28%(네 팔로 기는 걸음). 대기 때 깬 머리가 홱 돌아 멈칫하고 두 상반신이 번갈아 들썩여 32% 남짓 — 장면에서 찢어짐·뒤집힘 없음' };
