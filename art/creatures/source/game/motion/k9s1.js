// 차밑(k9s1, set4/f9n) 특징 동작: 뺨을 바닥에 댄 머리가 긴 목 끝에서 바닥을 쓸 듯 좌우로 훑다가 멈칫(발목을 찾음),
// 납작한 몸은 머리에서 꼬리 쪽으로 도마뱀처럼 물결치고, 헐떡이듯 가슴이 바닥에서 들썩인다.
// 추격 땐 가슴을 바짝 들어 올리고 머리를 앞으로 쭉 내밀며 불규칙하게 튀어 나가고, 덮칠 땐 바닥에 납작 웅크렸다가 머리부터 튀어 오른다.
// 그룹(node motion-groups.js k9s1): 0 가슴, 1 바닥에 퍼진 배, 2 척추, 3 골반, 4-19 다리·발, 20-22·29-31 팔(팔꿈치 높이 세움), 23-28·32-37 바닥 짚은 손,
//   38 목, 39-54 얼굴, 55 눌린 볼, 56 머리카락(바닥), 57 붉은 자국
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const head = R(38, 57), nb = U.root(38), hc = U.center(39);
  // 1) 머리: 목뿌리에서 바닥을 훑듯 좌우(세로축)로, 멈칫 곡선. 목은 뿌리→끝으로 갈수록 더 돌아감
  const yaw = m === 'attack' ? 0 : m === 'chase' ? 7 * U.irr(.2, 1) : (m === 'idle' ? 7 : 9) * U.hold(.15, 2) + 2 * U.twitch(2); /* (대기 훑기는 작게: 긴 목 끝이라 크게 튐) */
  const keepHair = p => 1 - U.smooth((U.dist(p, hc) - .5) / .9) * (p[1] < .3 ? 1 : 0);
  U.bend(head, nb, [0, 1, 0], p => yaw * U.smooth(U.dist(p, nb) / 1.6) * keepHair(p));
  // 고개 들기: 추격 땐 머리를 들어 앞으로, 덮칠 땐 낮췄다가 튀어 오름(높이만 — 바닥 머리카락은 끝이 덜 움직임)
  const lift = m === 'chase' ? .08 + .06 * U.irr(0, 3) : m === 'walk' ? .04 * U.wave(.3, 2) : U.idle ? .05 * U.b : a < 0 ? -.05 * (-a / .15) : .2 * U.smooth(a / .5);
  U.bend(head, nb, [1, 0, 0], p => -lift * 40 * U.smooth(U.dist(p, nb) / 1.8) * (1 - U.smooth((U.dist(p, hc) - .8) / 1.0)));
  // 2) 숨: 가슴이 바닥에서 헐떡이며 부풂
  U.breathe([0, 2], U.center(0), m === 'chase' ? .09 : .06);
  // 3) 몸: 골반에서 머리 쪽으로 갈수록 더 크게 좌우로 물결(세로축)·옆으로 기울임 — 바닥 짚은 손발 근처는 그대로
  const wz = p => U.smooth((p[2] + 1.4) / 3.0), wy = p => U.smooth((p[1] - .22) / .55);
  const body = [0, 1, 2, 3, 20, 21, 22, 29, 30, 31];
  const sw = m === 'attack' ? 0 : (m === 'chase' ? 4 : 5 * Math.max(g, .5)) * U.wave(.0) + 1.5 * U.twitch(6);
  U.bend(body, [0, .5, -1.4], [0, 1, 0], p => sw * wz(p) * wy(p));
  U.bend(head, [0, .5, -1.4], [0, 1, 0], p => sw * wz(p) * keepHair(p));
  const rl = m === 'attack' ? 0 : 5 * Math.max(g, .5) * U.wave(.25) + 2 * U.twitch(8);
  U.bend(body, [0, .3, 0], [0, 0, 1], p => rl * wz(p) * wy(p));
  // 가슴 들어올리기(앞쪽만): 추격 땐 크게, 덮칠 땐 웅크렸다가 번쩍
  const up = m === 'chase' ? 6 + 4 * U.irr(.1, 2) : m === 'walk' ? 2 * U.wave(.2, 2) : U.idle ? 2 * U.b : a < 0 ? -3 * (-a / .15) : 7 * U.smooth(a / .5);
  U.bend(body, [0, .4, -.6], [1, 0, 0], p => -up * U.smooth((p[2] + .4) / 1.6) * wy(p));
  const hc2 = U.center(39); U.bend(head, [0, .4, -.6], [1, 0, 0], p => -up * U.smooth((p[2] + .4) / 1.6) * (1 - U.smooth((U.dist(p, hc2) - .8) / 1.0) * (p[1] < .12 ? 1 : 0)));
};
module.exports.qa = { pop: .47, popA: .54, why: '2026-12-10: 키 1.35 의 납작한 몸 — 튐은 긴 목 끝 머리(v8673)가 장면 사이 0.6 움직인 것(키 대비로 커 보임). 장면 확인: 찢어짐 없음, 흰 면 점수 낮음' };
