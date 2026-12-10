// 큰 인형(k8s4, set4/f8n) 특징 동작: 바닥에 붙어 거미처럼 기는 자기 인형. 구체관절 목이 삐걱 — 고개가 뚝뚝 끊기며 돌아가다 멈추고(강한 멈칫),
//  사람이 못 하는 각도로 갸웃 꺾인다. 몸통은 네 다리 사이에서 걸음마다 푹 가라앉았다 솟고 좌우로 흔들리며, 엉긴 가발 타래가 바닥에 끌리며 늦게 출렁인다.
//  추격: 몸을 낮게 앞으로 밀어 머리를 쑥 내밀고 불규칙하게 덜컥대며 튀어 나온다. 덮침: 몸을 뒤로 끌어당겨 웅크렸다가 머리를 앞으로 내지른다.
//  바닥을 짚은 손·발과 팔꿈치·무릎 아래는 그대로 두고, 어깨·엉덩이 쪽 마디만 몸을 따라 휜다.
// 그룹(node motion-groups.js k8s4): 0-5 몸통·원피스(3 바닥 쓰는 치마)·고무줄, 오른팔(−x) 6 어깨공·7·8 위팔·9 팔꿈치공·10 빠진 고무줄·11-14 아래팔·15-20 손,
//  왼팔 21-33, 오른다리 34 엉덩이공·35·36 넓적다리·37 무릎공·38-41 정강이·발, 왼다리 42-49, 50-52 목, 53-63 머리·눈·입, 64 가발
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  // 점마다 비율 w(p) 만큼 옮김(늘어나는 마디용)
  const wmove = (sel, d, w) => { for (const p of sel.flatMap(i => U.G(i))) { const same = p.b === p.a, na = U.add(p.a, U.mul(d, w(p.a))); if (p.t === 0) p.b = same ? na : U.add(p.b, U.mul(d, w(p.b))); p.a = na; } };
  const floorW = p => U.smooth((p[1] - .15) / 1.4); // (바닥에 닿은 치마·가발 끝은 그대로)
  // 1) 머리: 구체관절이 삐걱 — 뚝뚝 끊겨 돌다 멈춤 + 사람이 못 하는 갸웃, 가발은 머리를 따라가되 바닥 끝은 남음
  const head = R(53, 63), hp = U.root(53);
  const hrot = (ax, d) => { if (!d) return; U.rot(head, hp, ax, d); U.bend([64], hp, ax, p => d * floorW(p)); };
  if (m === 'attack') { hrot([1, 0, 0], 14 * pre - 22 * U.smooth(a / .5)); hrot([0, 0, 1], 20 * U.smooth(a / .4)); }
  else {
    hrot([0, 1, 0], (m === 'idle' ? 22 : m === 'chase' ? 12 * U.irr(.6, 3) : 16) * (m === 'chase' ? 1 : U.hold(.6, 4)));
    hrot([0, 0, 1], (m === 'idle' ? 16 : 11) * U.hold(.15, 4) + 3 * U.twitch(1));
    hrot([1, 0, 0], (m === 'chase' ? 10 : 0) + 6 * U.wave(.3, 2));
  }
  // 2) 가발 타래: 바닥에 끌리며 늦게 출렁(끝일수록 크게, 바닥 닿은 곳은 높이로 고정)
  if (m !== 'attack') U.bend([64], [0, 2.8, 1.3], [0, 0, 1], p => (m === 'chase' ? 6 : 5) * floorW(p) * U.wave(.3 - (2.8 - p[1]) * .08));
  // 3) 빠진 팔꿈치 고무줄: 덜렁
  if (m !== 'attack') U.orbit([10], U.root(10), [1, 0, 0], [0, 0, 1], 18, { lag: .2, reach: .6, off: .2, cyc: 2 });
  // 4) 몸통(+ 머리·목·관절공): 걸음마다 푹 가라앉았다 솟고, 좌우로 흔들, 추격은 낮게 앞으로 밀고 나옴. 위팔·넓적다리는 어깨 쪽만 따라 휨
  const body = [0, 1, 2, 4, 5, 6, 21, 34, 42, ...R(50, 63)], soft = [3, 64];
  const upper = [[[7, 8], 6, 9], [[22, 23], 21, 24], [[35, 36], 34, 37], [[43, 44], 42, 45]].map(([sel, s0, e0]) => [sel, U.center(s0), U.center(e0)]);
  const bob = m === 'attack' ? -.25 * pre + .15 * U.smooth(a / .5) : (m === 'chase' ? -.22 + .18 * U.irr(.25, 2) : -.16 * Math.max(0, U.wave(.25, 2)) + (m === 'idle' ? .05 * U.b : 0));
  const push = m === 'attack' ? -.35 * pre + .6 * U.smooth(a / .5) : m === 'chase' ? .25 + .12 * U.irr(.1, 4) : .08 * U.wave(0, 2);
  const d = [0, bob, push];
  wmove(body, d, () => 1); wmove(soft, d, floorW);
  for (const [sel, s0, e0] of upper) wmove(sel, d, p => 1 - U.along(p, s0, e0));
  const C0 = [0, 1.3, -.6], roll = m === 'attack' ? 0 : (m === 'chase' ? 7 : 6) * U.wave(.25) + 1.5 * U.twitch(4), yaw = m === 'attack' ? 0 : 6 * U.wave(0);
  for (const [ax, deg] of [[[0, 0, 1], roll], [[0, 1, 0], yaw]]) { if (!deg) continue; U.rot(body, C0, ax, deg); U.bend(soft, C0, ax, p => deg * floorW(p)); for (const [sel, s0, e0] of upper) U.bend(sel, C0, ax, p => deg * (1 - U.along(p, s0, e0))); }
  // 5) 숨: 몸통
  U.breathe([2], [0, 1.2, -.9], .05);
};
module.exports.qa = { pop: .25, why: '구체관절 목이 삐걱 뚝 끊기며 돌아가다 멈추는 고개(멈칫)와 바닥까지 끌리는 가발이 따라 출렁이는 대기 동작(23.8%, 기준 14.6%). 장면 확인: 찢어짐·뒤집힘 없음, 늘어남 9.07x 는 기준 6.99x 의 1.3배' };
