// 미끄럼틀(k8h3, set3/e8n) 특징 동작: 젖혀 벌린 거대한 머리가 삼키듯 꿀렁이고, 미끄럼틀 혀가 뿌리→끝 물결로 좌우·위아래 너울거린다(바닥 끝은 붙은 채).
//  등의 갈비 사다리를 오르는 아이 손들이 차례로 한 칸씩 기어오르며 움켜쥐고, 젖은 머리카락이 무겁게 늦게 흔들린다.
//  걷기·대기: 여섯 팔 다리 위에서 머리가 소리 나는 쪽으로 멈칫 돌아가고, 혀가 핥듯이 꿈틀. 추격: 머리를 앞으로 숙여 입을 들이밀고 혀가 크게 요동(불규칙).
//  덮침: 머리를 뒤로 젖혀 웅크렸다가 입과 혀를 앞으로 덮친다.
// 그룹(node motion-groups.js k8h3): 0-15 머리·얼굴·턱, 16 혀 미끄럼틀, 17-20 사다리 기둥, 21-28 가로대(갈비), 29-56 사다리 오르는 손 넷(손목 29·36·43·50),
//  57 목·어깨 혹, 58-105 다리가 된 팔 여섯, 106 젖은 머리카락
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  // 1) 사다리 오르는 손: 한 칸씩 기어오름(차례로) + 손가락 움켜쥠
  const up = U.norm([0, 4.31, 2.2]);
  [29, 36, 43, 50].forEach((h0, k) => {
    const sel = R(h0, h0 + 6), cyc = m === 'chase' ? 2 : 1, ph = k * .27;
    const climb = m === 'attack' ? .15 * U.smooth(a) : .28 * U.wave(ph, cyc);
    U.move(sel, U.mul(up, climb));
    R(h0 + 2, h0 + 5).forEach((fi, j) => { const r = U.root(fi); U.bend([fi], r, [1, 0, 0], p => (m === 'attack' ? 20 : 26 * Math.max(0, -U.wave(ph + .1 + j * .05, cyc))) * U.smooth(U.dist(p, r) / .35)); });
  });
  // 2) 혀 미끄럼틀: 뿌리(입)와 끝(바닥)은 붙은 채 가운데가 너울(좌우 + 위아래, 뿌리→끝 지연)
  const tr = [0, 5.7, -.3], tt = [0, .2, 6.2];
  const s = p => U.along(p, tr, tt), mid = p => Math.sin(Math.PI * s(p));
  if (m === 'attack') U.bend([16], tr, [1, 0, 0], p => (8 * pre - 10 * U.smooth(a / .6)) * mid(p));
  else {
    const A = m === 'chase' ? 7 : m === 'walk' ? 5 : 4;
    U.bend([16], tr, [0, 1, 0], p => A * 1.3 * mid(p) * (m === 'chase' ? U.irr(.1 - s(p) * .6, 2) : U.wave(.1 - s(p) * .6)));
    U.bend([16], tr, [1, 0, 0], p => -A * mid(p) * Math.max(-.3, U.wave(.35 - s(p) * .6, m === 'idle' ? 1 : 2)));
  }
  // 3) 젖은 머리카락: 뒤로 늘어진 채 무겁게 늦게(두 축)
  const hp = [0, 8.3, -1.6];
  if (m !== 'attack') U.orbit([106], hp, [1, 0, 0], [0, 0, 1], m === 'chase' ? 12 : 8, { lag: .22, reach: 4.2, off: .3 });
  else U.rot([106], hp, [1, 0, 0], 12 * pre - 16 * U.smooth(a / .5));
  // 4) 머리(얼굴·머리카락): 삼키듯 꿀렁 + 소리 쪽으로 멈칫, 추격은 앞으로 숙여 입을 들이밈
  const head = [...R(0, 15), 106], np = [0, 5.6, -1.4];
  const hrot = (ax, d) => { if (!d) return; U.rot(head, np, ax, d); U.bend([16], np, ax, p => d * Math.pow(1 - s(p), 2)); }; // (혀 뿌리는 머리를 따라, 끝은 그대로)
  if (m === 'attack') hrot([1, 0, 0], -16 * pre + 24 * U.smooth(a / .5));
  else {
    hrot([1, 0, 0], (m === 'chase' ? 14 : 0) + (m === 'chase' ? 6 * U.irr(.3, 4) : 5 * U.wave(.3, 2)));
    hrot([0, 1, 0], (m === 'idle' ? 22 : m === 'chase' ? 8 : 15) * U.hold(.55, 3));
    hrot([0, 0, 1], 7 * U.wave(.15) + 2 * U.twitch(1));
  }
  // 5) 목·어깨 혹 숨
  U.breathe([57], U.center(57), .1);
  // 6) 몸 전체(머리·혀·사다리): 여섯 팔 위에서 출렁·비틀(팔 58-105 는 그대로, 바닥에 닿은 혀 끝·사다리 밑은 높이로 고정)
  const pitch = m === 'chase' ? 9 + 4 * U.irr(0, 3) : m === 'walk' ? 2 + 4 * U.wave(0, 2) : m === 'idle' ? 3 * U.b : -10 * pre + 14 * U.smooth(a / .5);
  U.spine({ pivot: [0, 4.6, -1.5], lo: 3.6, hi: 8.4, skip: R(58, 105), yaw: 9 * Math.max(g, U.idle * .5) * U.wave(0), roll: 7 * Math.max(g, U.idle * .4) * U.wave(.25), pitch, bob: m === 'attack' ? -.25 * pre + .15 * U.smooth(a) : .15 * Math.max(g, .4) * U.wave(.25, 2) });
};
module.exports.qa = { pop: .2, why: '대기에서 머리카락이 늦게 출렁이고 머리가 두리번 멈칫하는 동작(18.7%). 장면 확인: 혀(미끄럼틀) 끝은 바닥에 그대로, 찢어짐 없음. 늘어남 13.2x 는 기준 14.0x 보다 작음' };
