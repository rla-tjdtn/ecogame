// 칠성(k3s2, set3/e3h) 특징 동작: 칠성장어 입 원판 안에서 이빨 고리 네 겹이 서로 반대로 갈아 돌고, 사람 혀가 채찍처럼 날름거린다.
// 목 옆 아가미 일곱 쌍이 위에서 아래로 차례차례 벌렁이고, 굵은 목은 뱀장어처럼 S 로 휘며 원판을 들이민다. 등지느러미는 아래→위로 물결친다.
// 추격 땐 원판을 앞으로 쭉 내밀고 물갈퀴 손을 뻗어 움켜쥐려 하며, 덮칠 땐 목을 움츠렸다 원판째 들이박고 혀를 내뻗는다.
// 그룹(node motion-groups.js k3s2): 0-15 다리·발, 16 골반, 17 허리, 18 몸통, 19-31 지느러미 가시, 32 지느러미 막, 33 목, 34-61 아가미(구멍·속),
//   62 입 원판, 63 목구멍, 64 이빨 고리, 65 혀, 66-73 눈, 74-82 왼 팔·손·물갈퀴, 83-91 오른 팔·손·물갈퀴
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, ch = m === 'chase', id = m === 'idle', at = m === 'attack', R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const dir = U.norm([0, .12, 1]), F0 = [0, 7.95, 2.25];
  // 1) 이빨 고리: 고리마다 반대로 갈아 돎(원판 축 둘레)
  const spin = at ? (a < 0 ? 0 : 20 * U.smooth(a)) : (ch ? 16 : id ? 10 : 12) * U.wave(.1) + (ch ? 3 * U.twitch(3) : 0);
  U.bend([64], F0, dir, p => { const d = U.sub(p, F0), ax = U.mul(dir, d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2]), r = U.dist(d, ax); const k = r > .7 ? 0 : r > .52 ? 1 : r > .36 ? 2 : 3; return (k % 2 ? -1 : 1) * spin * (1 + k * .2); });
  // 2) 혀: 뿌리에서 끝으로 채찍(두 축, 끝이 타원), 덮칠 땐 앞으로 내뻗음
  const tg = U.G(65), tp = [U.add(F0, [0, -.1, -.58])];
  { const p = tg.filter(q => !q.op); const pts = p.map(q => q.a).concat(p.length ? [p[p.length - 1].b || p[p.length - 1].a] : []); pts.sort((x, y) => U.dist(x, tp[0]) - U.dist(y, tp[0])); const J = [tp[0], ...pts.filter((x, i) => i % Math.max(1, Math.floor(pts.length / 4)) === 0).slice(1), pts[pts.length - 1]].filter((x, i, A) => i === 0 || U.dist(x, A[i - 1]) > .15);
    const n = Math.max(1, J.length - 1);
    if (J.length > 1) {
      U.chain([65], J, [0, 1, 0], j => at ? 0 : (ch ? 6 : id ? 4 : 5) * (.5 + j / n) * U.wave(.2 - j * .15, ch ? 2 : 1));
      U.chain([65], J, [1, 0, 0], j => at ? (a < 0 ? 5 * (-a / .15) : -8 * U.smooth(a / .5)) * (.5 + j / n) : (ch ? 5 : 4) * (.5 + j / n) * U.wave(.45 - j * .15, 2));
    }
  }
  // 3) 입 원판: 쩍 벌렸다 오므림(갈아 무는 박자)
  U.breathe([62, 63, 64, 65], F0, at ? .07 : .05);
  // 4) 아가미: 위→아래로 차례차례 벌렁임
  for (let i = 0; i < 14; i++) { const gs = [34 + i * 2, 35 + i * 2], c = U.center(gs[0]), k = i % 7; if (at || !U.G(gs[0]).length) continue; const amp = (ch ? .9 : .6) * (.5 + .5 * U.wave(-k * .14, ch ? 2 : 1)); U.breathe(gs, c, amp * .6); }
  // 5) 목: 뱀장어처럼 S 로 휘며 원판을 들이밂(뿌리→끝 지연), 소리 찾듯 멈칫
  const head = R(33, 73), J = [[0, 5.9, .1], [0, 6.3, .45], [0, 7.3, 1.05], [0, 7.85, 1.95]];
  if (at) U.chain(head, J, [1, 0, 0], j => a < 0 ? -5 * (-a / .15) : (6 + j * 2) * U.smooth(a / .5) - 3 * U.smooth((a - .7) / .3));
  else {
    U.chain(head, J, [0, 1, 0], j => (id ? 5 : ch ? 4 : 5) * (.6 + j * .4) * (id ? U.hold(.5 - j * .15, 2) : U.wave(.15 - j * .15)));
    U.chain(head, J, [0, 0, 1], j => (ch ? 3.5 : 3) * (.6 + j * .4) * U.wave(.4 - j * .18));
    U.chain(head, J, [1, 0, 0], j => (ch ? 5 + 2 * U.irr(.2, 2) : 2 * U.wave(.1 - j * .12, 2)) * (.5 + j * .3) + 1 * U.twitch(j));
  }
  // 6) 등지느러미: 뿌리선 둘레로 아래→위 물결(가시와 막 같이)
  const r0 = [0, 4.1, -.75], fa = U.norm([0, 2.9, .63]);
  U.bend([...R(19, 32)], r0, fa, p => { const t = U.clamp((p[1] - 4.1) / 2.9, 0, 1), off = U.clamp(-(p[2] - (-.75 + t * .63 + Math.sin(t * 2.2) * .35)) / .9, 0, 1); return at ? 0 : (ch ? 26 : id ? 14 : 20) * off * U.wave(.3 - t * .6, ch ? 2 : 1); });
  // 7) 팔: 길게 늘어져 늦게 흔들림 → 추격은 앞으로 뻗어 움켜쥐려, 덮칠 땐 뒤로 젖혔다 앞으로 휘두름
  for (const s of [-1, 1]) {
    const arm = s < 0 ? R(74, 82) : R(83, 91), sh = [s * .95, 6.35, .55];
    if (at) { U.rot(arm, sh, [1, 0, 0], a < 0 ? 14 * (-a / .15) : -42 * U.smooth(a / .5)); U.rot(arm, sh, [0, 0, 1], s * -8 * U.smooth(a / .5)); continue; }
    if (ch) U.rot(arm, sh, [1, 0, 0], -32 - 8 * U.irr(s * .3, 1));
    U.orbit(arm, sh, [1, 0, 0], [0, 0, 1], ch ? 12 : id ? 7 : 14, { lag: .25, reach: 4, off: s < 0 ? 0 : .5, ratio: .6 });
  }
  // 8) 숨: 몸통
  U.breathe([18], [0, 5.8, .1], .05);
  // 9) 몸통: 굽은 등에서 비틀고 숙이고, 걸음마다 내려앉음
  const pitch = ch ? 16 + 6 * U.irr(0, 1) : m === 'walk' ? 5 + 4 * U.wave(0, 2) : id ? 5 * U.b + 3 * U.hold(.3, 2) : a < 0 ? -8 * (-a / .15) : 16 * U.smooth(a / .6);
  U.spine({ pivot: [0, 3.9, -.2], lo: 4.0, hi: 7.6, skip: R(0, 15), yaw: 12 * Math.max(g, id ? .5 : 0) * U.irr(.05, 2), roll: 7 * Math.max(g, id ? .4 : 0) * U.wave(.25), pitch, bob: -.15 * g * Math.abs(U.wave(.25)) - (id ? .05 * U.b : 0) });
};
module.exports.qa = { pop: .22, popA: .35, why: '기준(특징 끔) 추격 튐 12.2% → 20.4%: 원판 머리 위끝(목 S 휨으로 원판을 들이미는 추격 동작, 몸 높이 9 의 꼭대기 9.1). 장면에서 찢어짐·뒤집힘 없음' };
