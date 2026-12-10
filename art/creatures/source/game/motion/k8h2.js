// 토끼 선생님(k8h2, set4/f8h) 특징 동작: 목에 꿰매진 너무 큰 토끼 탈이 무겁게 늦게 따라오며 끄덕·갸웃(관성), 탈이 두리번거리듯 멈칫하고,
//  축 처진 한쪽 귀와 선 귀가 서로 다른 위상으로 펄럭인다(끝이 타원). 벌린 왼손 손가락이 꼼지락, 빈 산책 줄을 쥔 손은 줄을 끌며 흔든다.
//  추격: 몸을 숙이고 탈을 앞으로 들이밀며(불규칙 박자로 휘청), 벌린 손을 앞으로 뻗어 아이를 잡으려 하고 귀가 미친 듯 펄럭. 덮침: 웅크렸다가 탈과 손을 앞으로 내지른다.
//  앞치마·긴 치마 단이 늦게 흔들린다. 바닥에 끌리는 줄 손잡이는 그대로.
// 그룹(node motion-groups.js k8h2): 0-17 다리·실내화, 18 긴 치마, 19 셔츠, 20 앞치마, 21-27 주머니·끈·손자국, 28-30 오른팔(−x)·소매, 31-33 왼팔,
//  34-39 오른손(줄), 40-45 왼손(벌림), 46 산책 줄, 47-52 손잡이(바닥), 53 목, 54·55 꿰맨 천, 56-92 토끼 탈(84 처진 귀, 88-90 선 귀, 62-74 탈 안 눈)
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  // 1) 귀: 처진 귀는 뿌리에서 늘어진 진자, 선 귀는 뿌리에서 끝으로 휘청(위상 다름)
  const e1 = U.root(84), e2 = U.root(88);
  if (m === 'attack') { U.rot([84], e1, [0, 0, 1], 20 * pre - 30 * U.smooth(a / .5)); U.rot([88, 89, 90], e2, [1, 0, 0], -16 * pre + 26 * U.smooth(a / .5)); }
  else {
    U.orbit([84], e1, [0, 0, 1], [1, 0, 0], m === 'chase' ? 18 : m === 'walk' ? 14 : 12, { lag: .2, reach: 1.7, off: .2 });
    U.orbit([88, 89, 90], e2, [1, 0, 0], [0, 0, 1], m === 'chase' ? 16 : m === 'walk' ? 13 : 9, { lag: .18, reach: 1.9, off: .65 });
  }
  // 3) 벌린 왼손 손가락 꼼지락 / 추격·덮침 움켜쥠
  R(41, 45).forEach((fi, j) => { const r = U.root(fi), d = U.sub(U.center(fi), r), ax = U.norm([-d[2], .01, d[0]]);
    const deg = m === 'attack' ? -10 * pre + 34 * U.smooth((a - .6) / .4) : m === 'chase' ? 22 * U.irr(j * .15, j) : 14 * U.wave(j * .14, 2) + 5 * U.twitch(fi);
    U.bend([fi], r, ax, p => deg * U.smooth(U.dist(p, r) / .7)); });
  // 4) 팔: 왼팔은 늘어져 흔들다 추격·덮침에 앞으로 뻗음. 줄 쥔 오른팔은 줄을 흔들며(줄은 높이에 따라 덜 — 바닥 손잡이는 그대로)
  const shL = [.82, 6.52, .57], shR = [-.82, 6.52, .57], armL = [31, 32, 33, ...R(40, 45)], armR = [28, 29, 30, ...R(34, 39)];
  if (m === 'attack') U.rot(armL, shL, [1, 0, 0], 8 * pre - 36 * U.smooth(a / .5));
  else { if (m === 'chase') U.rot(armL, shL, [1, 0, 0], -(42 + 8 * U.wave(.2))); U.orbit(armL, shL, [1, 0, 0], [0, 0, 1], m === 'chase' ? 12 : 9, { lag: .15, reach: 3.5, off: .5 }); }
  const rr = m === 'attack' ? -10 * U.smooth(a) : (m === 'chase' ? 12 * U.irr(.7, 1) : 9 * U.wave(0));
  U.rot(armR, shR, [1, 0, 0], rr); U.bend([46], shR, [1, 0, 0], p => rr * U.smooth((p[1] - .3) / 3));
  // 5) 큰 탈: 목에서 무겁게, 몸보다 늦게(관성) 끄덕·갸웃, 두리번 멈칫
  const head = R(53, 92), np = [0, 6.64, .65];
  if (m === 'attack') { U.rot(head, np, [1, 0, 0], -16 * pre + 28 * U.smooth(a / .5)); U.rot(head, np, [0, 0, 1], 12 * U.smooth(a / .5)); }
  else {
    U.rot(head, np, [1, 0, 0], (m === 'chase' ? 18 : 0) + (m === 'chase' ? 7 * U.wave(.2, 2) + 3 * U.irr(.2, 4) : 8 * U.wave(.2, 2)));
    U.rot(head, np, [0, 0, 1], (m === 'idle' ? 16 : 10) * U.wave(.4) + 2 * U.twitch(3));
    U.rot(head, np, [0, 1, 0], (m === 'idle' ? 32 : m === 'chase' ? 10 : 22) * U.hold(.6, 3));
  }
  // 6) 치마·앞치마 단: 허리에서 아래로 늦게 흔들
  if (m !== 'attack') { U.orbit([18], [0, 5.0, 0], [1, 0, 0], [0, 0, 1], m === 'chase' ? 7 : 5, { lag: .2, reach: 3.4, off: .3 }); }
  // 7) 숨
  U.breathe([19], [0, 5.9, .3], .05);
  // 8) 몸통: 비틀고 기울고 걸음마다 내려앉음, 추격은 숙임 (늘어진 왼팔은 어깨 각도로 통째로, 줄 쥔 팔도)
  const pitch = m === 'chase' ? 15 + 4 * U.irr(0, 2) : m === 'walk' ? 4 + 4 * U.wave(0, 2) : m === 'idle' ? 4 * U.b : -14 * pre + 20 * U.smooth(a / .5);
  const o = { pivot: [0, 4.8, 0], lo: 4.8, hi: 7.0, skip: [...R(0, 17), 18, 46, ...R(47, 52)], yaw: 11 * Math.max(g, U.idle * .5) * U.wave(0), roll: 7 * Math.max(g, U.idle * .5) * U.wave(.25), pitch, bob: m === 'attack' ? -.2 * pre + .12 * U.smooth(a) : .13 * Math.max(g, .3) * U.wave(.25, 2) };
  U.spine({ ...o, skip: [...o.skip, ...armL, ...armR] });
  const w = U.smooth((shL[1] - o.lo) / (o.hi - o.lo));
  for (const sel of [armL, armR]) { U.rot(sel, o.pivot, [1, 0, 0], o.pitch * w); U.rot(sel, o.pivot, [0, 0, 1], o.roll * w); U.rot(sel, o.pivot, [0, 1, 0], o.yaw * w); U.move(sel, [0, o.bob * w, 0]); }
  for (const [ax, d] of [[[1, 0, 0], o.pitch], [[0, 0, 1], o.roll], [[0, 1, 0], o.yaw]]) if (d) U.bend([46], o.pivot, ax, p => d * w * U.smooth((p[1] - .3) / 3));
};
module.exports.qa = { pop: .21, why: '축 처진 귀가 걸음마다 늦게 펄럭이는 동작(걷기 19.3%). 늘어남 22.7x 는 기준 24.1x 보다 작음. 남은 문제: 리깅 QA p99 0.20(기준 0.18 넘음), 덮침에서 뻗은 왼손 근처 검은 조각이 조금 보임' };
