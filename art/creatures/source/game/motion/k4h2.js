// 무영등(k4h2, set2/d4h) 특징 동작: 머리 대신 달린 수술등이 관절 목 끝에서 탐조등처럼 복도를 훑다 멈칫하고, 일곱 등불의 눈꺼풀이 차례로 깜박인다.
// 등에서 나온 관절 팔 둘이 집게·메스를 찰칵찰칵 벌렸다 닫으며 늦게 휘청이고, 살 팔은 앞으로 내민 채 손가락을 꼼지락.
// 추격 땐 등판을 앞으로 기울여 비추며 관절 팔을 앞으로 뻗어 휘두르고, 덮칠 땐 등판을 뒤로 젖혔다가 내려 비추며 메스·집게를 한꺼번에 내리찍는다.
// 그룹(node motion-groups.js k4h2): 0-15 다리·발, 16 골반, 17 허리, 18 몸통, 19-20 수술복 자락, 21 잘린 목, 22 관절 목, 23 등판, 24-51 등불 일곱(유리·테·눈꺼풀·눈),
//   52-59 왼 살 팔·손, 60-63 왼 관절 팔·집게, 64-71 오른 살 팔·손, 72-75 오른 관절 팔·메스
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, ch = m === 'chase', id = m === 'idle', at = m === 'attack', R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 눈꺼풀: 등불마다 차례로 깜박(위·아래 눈꺼풀이 눈 쪽으로 모임)
  for (let i = 0; i < 7; i++) {
    const eye = U.center(27 + 4 * i), lid = U.G(26 + 4 * i);
    const k = at ? (a < 0 ? .8 * (-a / .15) : 0) : Math.max(0, U.wave(.13 * i + .05, ch ? 2 : 1)) ** 6 * (ch ? .6 : .9);
    for (const p of lid) { const d = U.sub(eye, p.a), dd = [0, d[1], 0]; U.move([p], U.mul(dd, k * .7)); }
  }
  // 2) 관절 팔(등): 어깨→끝 지연 물결, 끝이 타원 + 집게·메스 찰칵
  for (const s of [-1, 1]) {
    const base = s < 0 ? 60 : 72, sel = R(base, base + 3), a3 = [s * 1.55, 5.75, 1.75], J = [[s * .4, 6.8, -.4], [s * .9, 7.3, -.75], [s * 1.35, 7.65, -.9], [s * 2.1, 6.1, .25], a3];
    const snip = at ? (a < 0 ? 18 : 18 - 22 * U.smooth(a / .4)) : (ch ? 14 : 10) * Math.max(0, U.wave(s * .2 + .1, ch ? 3 : 2));
    U.rot([base + 1], a3, [0, 1, 0], snip); U.rot([base + 3], a3, [0, 1, 0], -snip); U.rot([base + 1], a3, [1, 0, 0], 4 * U.twitch(s));
    if (at) U.chain(sel, J, [1, 0, 0], j => a < 0 ? -8 * (-a / .15) : (j < 2 ? 8 : 12) * U.smooth(a / .5));
    else {
      U.chain(sel, J, [1, 0, 0], j => (ch ? -5 - 2 * j : 0) + (ch ? 6 : id ? 4 : 5) * (.5 + j * .3) * U.wave(.1 + (s < 0 ? 0 : .5) - j * .15));
      U.chain(sel, J, [0, 1, 0], j => (ch ? 6 : id ? 4 : 5) * (.5 + j * .3) * U.wave(.35 + (s < 0 ? 0 : .5) - j * .15));
    }
  }
  // 3) 살 팔: 앞으로 내민 손가락 꼼지락 + 늦게 흔들림, 추격은 더 앞으로 뻗음
  for (const s of [-1, 1]) {
    const base = s < 0 ? 52 : 64, arm = R(base, base + 7), sh = [s * .9, 6.8, 0];
    R(base + 3, base + 6).forEach((f, i) => U.rot([f], U.root(f), [1, 0, 0], at ? -20 * U.smooth(a / .5) : (ch ? 22 : 12) * U.wave(.2 + i * .15, 2) + 4 * U.twitch(i + s * 3)));
    if (at) { U.rot(arm, sh, [1, 0, 0], a < 0 ? 10 * (-a / .15) : -32 * U.smooth(a / .5)); continue; }
    if (ch) U.rot(arm, sh, [1, 0, 0], -22 - 6 * U.irr(s * .3, 1));
    U.orbit(arm, sh, [1, 0, 0], [0, 0, 1], ch ? 9 : id ? 5 : 10, { lag: .2, reach: 3, off: s < 0 ? 0 : .5, ratio: .5 });
  }
  // 4) 수술등: 관절 목이 뿌리→끝으로 휘며 탐조등처럼 훑다 멈칫(두 축), 추격은 앞으로 기울여 비춤
  const lamp = R(22, 51), J = [[0, 6.6, -.1], [0, 7.4, -.3], [0, 8.3, -.85], [0, 9.75, .05], [0, 9.35, 1.0]];
  if (at) U.chain(lamp, J, [1, 0, 0], j => j < 2 ? 0 : a < 0 ? -7 * (-a / .15) : 11 * U.smooth(a / .5) - 4 * U.smooth((a - .7) / .3));
  else {
    U.chain(lamp, J, [0, 1, 0], j => j < 1 ? 0 : (id ? 7 : ch ? 4 : 6) * (id || m === 'walk' ? U.hold(.55 - j * .12, 2) : U.irr(.5 - j * .1, 2)));
    U.chain(lamp, J, [1, 0, 0], j => j < 2 ? 0 : (ch ? 6 : 0) + 3 * U.wave(.2 - j * .15, 2) + 1.5 * U.twitch(j + 9));
    U.chain(lamp, J, [0, 0, 1], j => j < 2 ? 0 : (id ? 6 : 4) * U.wave(.4 - j * .15));
  }
  // 5) 수술복 자락: 걸음마다 늦게 펄럭
  U.orbit([19, 20], [0, 6.95, .4], [1, 0, 0], [0, 0, 1], at ? 0 : ch ? 9 : 5, { lag: .3, reach: 5.3, off: .35, ratio: .6 });
  // 6) 숨
  U.breathe([18], [0, 6.24, 0], .05);
  // 7) 몸통
  const pitch = ch ? 13 + 4 * U.irr(0, 2) : m === 'walk' ? 4 + 3 * U.wave(0, 2) : id ? 4 * U.b + 2 * U.hold(.3, 2) : a < 0 ? -8 * (-a / .15) : 16 * U.smooth(a / .6);
  U.spine({ pivot: [0, 4.1, 0], lo: 4.1, hi: 7.4, skip: R(0, 15), yaw: (ch ? 12 : 9) * Math.max(g, id ? .5 : 0) * U.irr(.05, 4), roll: 6 * Math.max(g, id ? .4 : 0) * U.wave(.25), pitch, bob: -.15 * g * Math.abs(U.wave(.25)) - (id ? .05 * U.b : 0) });
};
