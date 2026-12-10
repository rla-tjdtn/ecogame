// 벨보이(k6h2, set4/f6h) 특징 동작: 굳은 너무 넓은 미소의 머리가 기계처럼 홱 꺾여 갸웃한 채 멈칫(hold)하고 경련하며,
// 걸음마다 허리를 꾸벅꾸벅 굽혀 인사한다. 내민 열쇠와 마름모 열쇠패는 고리에 매달려 짤랑짤랑 흔들리고, 다른 손의 낡은 가방은 손잡이에 매달려 크게 그네 탄다.
// 추격: 깊이 숙여 얼굴을 앞으로 내밀고 열쇠 든 팔을 앞으로 쭉 내밀어 들이밀며, 가방이 마구 휘둘리고 머리가 불규칙하게 홱홱 꺾인다.
// 덮침: 깊게 인사하듯 숙였다가(예비) 튀어 오르며 열쇠를 얼굴 앞으로 들이민다, 가방이 앞으로 휙.
// 그룹(node motion-groups.js k6h2): 0-5 바지 다리·구두, 6 엉덩이, 7 재킷, 8-11 단추·명찰, 12-13 견장, 14 깃, 15 목, 16-33 얼굴·미소, 34-35 모자, 36 턱끈, 37 머리카락,
//   38-50 오른(-x) 팔(소매·소맷단·손·열쇠 47-50), 51-65 왼 팔(소매·손·가방 손잡이 60·가방 61-65)
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 열쇠: 고리에서 매달려 짤랑(두 축, 끝이 타원)
  const kp = U.add(U.root(47), [0, .05, 0]), key = R(47, 50);
  U.orbit(key, kp, [1, 0, 0], [0, 0, 1], m === 'attack' ? 0 : m === 'chase' ? 22 : m === 'idle' ? 14 : 20, { lag: .2, reach: 1.1, off: .3 });
  if (m === 'attack') U.rot(key, kp, [1, 0, 0], a < 0 ? 10 * (-a / .15) : 10 - 30 * U.smooth(a / .7));
  // 2) 가방: 손잡이에서 그네(무거워서 늦게, 크게)
  const bp = [1.15, 3.6, .08], bag = R(60, 65);
  U.orbit(bag, bp, [1, 0, 0], [0, 0, 1], m === 'attack' ? 0 : m === 'chase' ? 18 : m === 'idle' ? 7 : 16, { lag: .25, reach: 1.4, off: .45, ratio: .5 });
  if (m === 'attack') U.rot(bag, bp, [1, 0, 0], a < 0 ? 15 * (-a / .15) : 15 - 40 * U.smooth(a / .7));
  // 3) 가방 든 왼팔: 어깨에서 흔들(가방 무게로 늦게)
  const ls = U.root(51), la = R(51, 65);
  if (m === 'attack') U.rot(la, ls, [1, 0, 0], a < 0 ? 12 * (-a / .15) : 12 - 35 * U.smooth(a / .7));
  else U.orbit(la, ls, [1, 0, 0], [0, 0, 1], m === 'chase' ? 14 : m === 'idle' ? 5 : 12, { lag: .12, reach: 3, off: .5, ratio: .35 });
  // 4) 열쇠 든 오른팔: 걷기는 내밀었다 거뒀다(권하듯), 추격은 앞으로 쭉 들이밀어 불규칙하게 찌름
  const rs = U.root(38), ra = R(38, 50), kn = U.norm(U.sub(U.root(45), U.root(42)));
  for (let f = 42; f <= 45; f++) U.rot([f], U.root(f), kn, m === 'attack' ? 0 : 14 * U.twitch(f * .7));
  if (m === 'attack') U.rot(ra, rs, [1, 0, 0], a < 0 ? 15 * (-a / .15) : 15 - 75 * U.smooth(a / .7));
  else if (m === 'chase') { U.rot(ra, rs, [1, 0, 0], -55 + 14 * U.irr(.2, 3)); U.rot(ra, rs, [0, 0, 1], 8 * U.irr(.45, 1)); }
  else { U.rot(ra, rs, [1, 0, 0], (m === 'idle' ? -12 : -16) * (.5 + .5 * U.hold(.1, 2.5))); U.orbit(ra, rs, [1, 0, 0], [0, 0, 1], m === 'idle' ? 6 : 12, { lag: .12, reach: 3, off: 0, ratio: .4 }); }
  // 5) 머리: 기계처럼 홱 꺾여 갸웃한 채 멈칫 + 경련(모자·턱끈·머리카락째)
  const head = R(15, 37), np = U.root(15);
  if (m === 'attack') { U.rot(head, np, [0, 0, 1], a < 0 ? 25 * (-a / .15) : 25 - 40 * U.smooth(a / .4)); U.rot(head, np, [1, 0, 0], a < 0 ? 10 : -20 * U.smooth(a / .5)); }
  else {
    U.rot(head, np, [0, 0, 1], (m === 'chase' ? 12 * U.irr(.3, 2) : (m === 'idle' ? 18 : 12) * U.hold(.3, 2.5)) + 3 * U.twitch(3));
    U.rot(head, np, [0, 1, 0], m === 'chase' ? 6 * U.irr(.7, 2) : (m === 'idle' ? 16 : 12) * U.hold(.75, 2.5));
    U.rot(head, np, [1, 0, 0], m === 'chase' ? -12 + 3 * U.twitch(1) : 5 * U.wave(.1, 2));
  }
  // 6) 숨: 재킷 가슴
  U.breathe([7], [0, 6.2, .15], m === 'chase' ? .05 : .035);
  // 7) 몸통: 걸음마다 꾸벅 인사(허리에서 숙였다 폄), 비틀림, 추격 땐 깊이 숙여 앞으로
  const pitch = m === 'chase' ? 20 + 8 * U.irr(0, 2) : m === 'walk' ? 6 + 6 * U.hold(.1, 1.5, 2) : U.idle ? 10 * U.hold(.2, 3) + 4 * U.b : a < 0 ? 22 * (-a / .15) : 22 - 22 * U.smooth(a / .4);
  U.spine({ pivot: [0, 4.7, 0], lo: 4.7, hi: 7.4, skip: R(0, 5), yaw: (m === 'chase' ? 12 * U.irr(.15, 5) : 12 * g * U.wave(0)) + (U.idle ? 6 * U.hold(.55) : 0), roll: 7 * g * U.wave(.25), pitch, bob: -.15 * g * (.5 + .5 * U.wave(.25, 2)) });
};
