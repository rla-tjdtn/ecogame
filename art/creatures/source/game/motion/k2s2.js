// 가위(k2s2, set3/e2n) 특징 동작: 못 하나로 X자로 꿰인 두 몸. 날(다리)은 걷고, 허리 위 두 상반신이 손잡이처럼 서로 반대로 꺾이며 싹둑싹둑 오므렸다 벌린다.
//  머리 위로 맞잡은 팔 고리(손잡이)는 몸보다 늦게 앞뒤로 출렁이며 타원을 그린다. 입 벌린 쪽 머리는 고개를 홱 돌려 멈칫하며 노려보고,
//  꿰맨 눈 쪽 머리는 축 늘어져 다른 박자로 흔들리며 경련한다. 추격: 몸을 앞으로 숙이고 불규칙하게 미친 듯 싹둑거리며 머리를 내민다.
//  덮침: 손잡이를 활짝 벌려 웅크렸다가 벌린 채 앞으로 덮친다(두 고리가 겹치지 않게). 가슴이 숨으로 부푼다.
// 그룹(node motion-groups.js k2s2): 몸 A(꿰맨 눈) 0 골반 1 허리 2 몸통 3 등뼈 4 목 5-12 얼굴 13-28 팔·손 29-32 날 /
//  몸 B(입 벌림) 33 골반 34 허리 35 몸통 36 등뼈 37 목 38-53 얼굴 54-69 팔·손 70-73 날 / 74 못 75 실밥 76 흘러내림
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), ch = m === 'chase';
  const pre = a < 0 ? -a / .15 : 0, hit = a > 0 ? U.smooth(a / .4) : 0;
  const piv = [0, 4.1, 0];
  const bodies = [ // s: 손잡이 벌림 방향(+ 면 바깥으로)
    { s: -1, all: R(1, 28), arms: R(13, 28), head: R(4, 12), torso: 2, awake: false },
    { s: 1, all: R(34, 69), arms: R(54, 69), head: R(37, 53), torso: 35, awake: true },
  ];
  // 싹둑: 손잡이(상반신) 벌림 각
  const snip = m === 'attack' ? 14 * pre + 7 * hit : ch ? 5 + 8 * U.irr(0, 3) : m === 'walk' ? 9 * U.wave(0, 2) : 6 * U.hold(.1, 2);
  for (const bd of bodies) {
    const u = U.norm(U.sub(U.center(bd.torso), piv)), xb = [u[1], -u[0], 0], hp = U.root(bd.head[0]);
    // 1) 머리
    if (m === 'attack') U.rot(bd.head, hp, xb, (bd.awake ? 1 : .6) * (-10 * pre + 20 * hit));
    else if (bd.awake) {
      U.rot(bd.head, hp, u, ch ? 14 * U.irr(.5, 2) : (m === 'idle' ? 32 : 26) * U.hold(.55, 2));
      U.rot(bd.head, hp, [1, 0, 0], (ch ? 18 : 0) + 10 * U.wave(.1, 2) + 4 * U.twitch(1));
      if (ch) U.move(bd.head, [0, -.05, .25]);
    } else {
      U.orbit(bd.head, hp, [0, 0, 1], [1, 0, 0], ch ? 26 : m === 'walk' ? 20 : 14, { lag: .2, reach: 1.2, off: .35, ratio: .7 });
      U.rot(bd.head, hp, u, 8 * U.twitch(4) + (ch ? 10 * U.irr(.2, 6) : 0));
    }
    // 2) 팔 고리(손잡이): 어깨에서 늦게 출렁(두 팔 함께 → 맞잡은 손 그대로)
    const sh = U.mul(U.add(U.root(bd.arms[0]), U.root(bd.arms[8])), .5);
    if (m === 'attack') U.rot(bd.arms, sh, [1, 0, 0], 10 * pre - 28 * hit);
    else U.orbit(bd.arms, sh, [1, 0, 0], xb, ch ? 22 : m === 'walk' ? 18 : 10, { lag: .18, reach: 2.3, off: bd.s > 0 ? 0 : .4, ratio: .6 });
    if (ch) U.rot(bd.arms, sh, [1, 0, 0], -16); // 앞으로 뻗어 덮치려
    // 3) 가슴 숨
    U.breathe([bd.torso], U.center(bd.torso), bd.awake ? .07 : .05);
    // 4) 허리에서 꺾임(손잡이 벌림): 골반 쪽은 그대로, 위로 갈수록 크게
    const w = p => { const d = U.sub(p, piv); return U.smooth((d[0] * u[0] + d[1] * u[1] - .7) / 1.3); };
    U.bend(bd.all, piv, [0, 0, 1], p => (u[0] < 0 ? 1 : -1) * snip * w(p));
  }
  // 5) 몸 전체: 숙이고 비틀고 내려앉음(날 29-32·70-73 은 그대로)
  const pitch = ch ? 13 + 4 * U.irr(.3, 9) : m === 'walk' ? 3 + 4 * U.wave(0, 2) : m === 'idle' ? 4 * U.b : -12 * pre + 18 * hit;
  U.spine({ pivot: piv, lo: 4.5, hi: 7.0, skip: [...R(29, 32), ...R(70, 73)], yaw: m === 'attack' ? 0 : (ch ? 10 * U.irr(0, 2) : 10 * Math.max(g, U.idle * .5) * U.wave(0)), roll: m === 'attack' ? 0 : 7 * Math.max(g, U.idle * .5) * U.wave(.25), pitch, bob: m === 'attack' ? -.25 * pre + .12 * hit : .15 * Math.max(g, .3) * U.wave(.25, 2) });
};
