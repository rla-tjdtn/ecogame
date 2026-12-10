// 인체모형(k7s1, set3/e7h) 특징 동작: 과학실 모형이 반쯤 살아 움직인다 — 관절이 덜컥덜컥 끊기는 박자(멈칫)로 고개를 꺾어 돌리고,
//  경첩에 매달린 가슴판이 문짝처럼 덜렁이며, 쏟아진 장기 덩어리가 늦게 출렁인다. 벗겨진 팔은 앞으로 뻗은 채 손가락을 꼼지락.
//  추격: 뻣뻣한 몸을 앞으로 기울여 비틀대며(불규칙) 오고, 두 팔을 앞으로 뻗어 움켜쥐려 하고, 가슴판이 크게 펄럭인다.
//  덮침: 움츠렸다가 두 팔을 앞으로 내지르며 얼굴을 들이민다. 등에 박힌 받침대 쇠막대는 몸을 따라 끌려온다.
// 그룹(node motion-groups.js k7s1): 0-17 다리·발, 18 골반, 19-25 몸통(살갗 반쪽·창 테두리), 26 쏟아진 장기, 27 경첩, 28 가슴판, 29 판 끈,
//  30-36 벗겨진 어깨·가슴 근육, 37-44 오른팔·손(−x, 살갗), 45-54 왼팔·손(+x, 벗겨져 앞으로 뻗음), 55-61 목·목 근육, 62-77 머리·얼굴, 78 받침대 쇠막대
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  // 1) 벗겨진 손가락(뻗은 손): 꼼지락 → 추격·덮침은 움켜쥠
  const wp = U.root(48);
  R(49, 53).forEach((fi, j) => { const r = U.root(fi), dd = U.sub(U.center(fi), r), ax = U.norm([dd[2], 0, -dd[0]]);
    const deg = m === 'attack' ? -12 * U.smooth(a / .5) + 40 * U.smooth((a - .65) / .35) : m === 'chase' ? 22 * U.irr(j * .15, j) : 12 * U.wave(j * .13, 2) + 4 * U.twitch(fi);
    U.bend([fi], r, ax, p => -deg * U.smooth(U.dist(p, r) / .6)); });
  // 2) 가슴판: 경첩에서 문짝처럼 덜렁(두 축), 추격 땐 크게 펄럭
  const hinge = U.root(27), plate = [27, 28, 29];
  if (m !== 'attack') U.orbit(plate, hinge, [0, 1, 0], [1, 0, 0], m === 'chase' ? 32 : m === 'walk' ? 20 : 12, { lag: .2, reach: 1.6, off: .3, ratio: .6, cyc: m === 'chase' ? 2 : 1 });
  else U.rot(plate, hinge, [0, 1, 0], 30 * pre - 40 * U.smooth(a / .6));
  // 3) 쏟아진 장기: 창에서 늘어진 채 늦게 출렁(두 축)
  const op = [.24, 5.4, .45];
  if (m !== 'attack') U.orbit([26], op, [1, 0, 0], [0, 0, 1], m === 'chase' ? 12 : 8, { lag: .25, reach: 2.6, off: .45 });
  else U.rot([26], op, [1, 0, 0], 10 * pre - 12 * U.smooth(a / .6));
  // 4) 팔: 뻗은 벗겨진 팔은 위아래로 더듬고, 살갗 팔은 늘어져 흔들리다 추격 땐 앞으로 뻗음
  const shL = [1.0, 7.3, 0], shR = [-1.1, 7.35, 0], armL = R(45, 54), armR = R(37, 44);
  if (m === 'attack') { U.rot(armL, shL, [1, 0, 0], 6 * pre - 10 * U.smooth(a / .5)); U.rot(armR, shR, [1, 0, 0], 10 * pre - 62 * U.smooth(a / .5)); }
  else {
    U.orbit(armL, shL, [1, 0, 0], [0, 1, 0], m === 'chase' ? 12 : 8, { lag: .15, reach: 3, off: .1, cyc: 1 });
    if (m === 'chase') U.rot(armR, shR, [1, 0, 0], -(50 + 8 * U.wave(.4)));
    U.orbit(armR, shR, [1, 0, 0], [0, 0, 1], m === 'chase' ? 8 : 9, { lag: .18, reach: 4, off: .6 });
  }
  // 5) 머리: 덜컥 끊기는 고개 꺾기(멈칫이 강함) + 경련, 추격은 앞으로 내밀음
  const head = R(55, 77), np = [0, 7.65, -.05];
  if (m === 'attack') { U.rot(head, np, [1, 0, 0], -14 * pre + 24 * U.smooth(a / .5)); U.rot(head, np, [0, 0, 1], 14 * U.smooth(a / .4)); }
  else {
    U.rot(head, np, [0, 1, 0], (m === 'idle' ? 36 : m === 'chase' ? 12 : 26) * U.hold(.6, 6) + 4 * U.twitch(1));
    U.rot(head, np, [0, 0, 1], (m === 'chase' ? 6 : 12) * U.hold(.15, 6) + 3 * U.twitch(2));
    U.rot(head, np, [1, 0, 0], (m === 'chase' ? 16 : 0) + 6 * U.wave(.1, 2));
  }
  // 6) 숨: 살갗 몸통 반쪽
  U.breathe([19, 21], [0, 6.0, 0], .04);
  // 7) 몸통: 뻣뻣하게 덜컥(멈칫 박자) 비틀기·기울기, 추격은 앞으로 쏠림. 쇠막대는 아래 끝이 바닥에 남고 위는 몸을 따라옴
  const pitch = m === 'chase' ? 15 + 4 * U.irr(0, 3) : m === 'walk' ? 4 + 4 * U.wave(0, 2) : m === 'idle' ? 4 * U.b : -14 * pre + 20 * U.smooth(a / .5);
  spineRigid(U, { pivot: [0, 4.5, 0], lo: 4.5, hi: 7.6, skip: R(0, 17), yaw: 12 * Math.max(g, U.idle * .5) * U.hold(0, 3), roll: 7 * Math.max(g, U.idle * .4) * U.hold(.25, 3) + 2 * U.twitch(4), pitch, bob: m === 'attack' ? -.2 * pre + .12 * U.smooth(a) : .12 * Math.max(g, .3) * U.wave(.25, 2) }, [[armR, shR], [armL, shL]]);
};
// 몸통 휘기 + 늘어진 팔은 어깨 높이의 휨 각도로 통째로 따라 돌림(팔이 비틀려 늘어나지 않게)
function spineRigid(U, o, rig) {
  U.spine({ ...o, skip: [...(o.skip || []), ...rig.flatMap(r => r[0])] });
  for (const [sel, anc] of rig) { const w = U.smooth((anc[1] - o.lo) / (o.hi - o.lo));
    if (o.pitch) U.rot(sel, o.pivot, [1, 0, 0], o.pitch * w); if (o.roll) U.rot(sel, o.pivot, [0, 0, 1], o.roll * w); if (o.yaw) U.rot(sel, o.pivot, [0, 1, 0], o.yaw * w); if (o.bob) U.move(sel, [0, o.bob * w, 0]); }
}

module.exports.qa = { pop: .2, why: '추격에서 해부 모형 팔을 앞으로 뻗어 휘젓고 가슴판이 경첩에서 크게 열렸다 닫히는 동작(18.6%). 장면 확인: 찢어짐·뒤집힘 없음. 늘어남 14x 는 왼쪽 겨드랑이 정점 하나(두 뼈 0.48/0.48 가중치, 기준에서도 가장 늘어나는 같은 정점) — 그림에는 안 보임' };
