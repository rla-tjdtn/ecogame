// 뜬눈(k10h1, set3/e10h) 특징 동작: 머리 전체인 눈알이 감지 못한 채 홍채가 휙휙 튀어(멈칫 곡선) 주위를 노려보고,
// 눈꺼풀을 벌린 제 손 넷과 함께 머리 통째로 고개를 돌렸다 멈추며 갸웃한다. 억지로 벌린 눈이라 계속 파르르 떨고 손가락이 경련한다.
// 추격 땐 눈알을 앞으로 쭉 내밀어 너만 노려보며(홍채 고정·떨림) 몸을 숙여 돌진하고, 덮칠 땐 뒤로 젖혔다가 눈을 들이민다.
// 그룹(node motion-groups.js k10h1): 0-15 다리·발, 16 골반, 17 허리, 18 몸통, 19 척추, 20-21 목·목 주름, 22-23 눈알, 24-43 핏줄·홍채·동공·속 얼굴,
//   44-75 눈꺼풀·속눈썹, 76-81 갈고리, 82-89·98-105 앞팔·손, 90-97·106-113 뒤로 넘어온 팔·손, 114 눈물 자국
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const ec = U.center(23);
  // 1) 홍채·동공: 눈알 가운데에서 휙 돌아가 노려봄(멈칫 — 빨리 넘어가고 오래 머묾)
  const iris = R(24, 43);
  if (m !== 'attack') {
    U.rot(iris, ec, [0, 1, 0], m === 'chase' ? 3 * U.twitch(1) : (m === 'idle' ? 22 : 18) * U.hold(.1, 6) + 3 * U.twitch(1));
    U.rot(iris, ec, [1, 0, 0], m === 'chase' ? 3 * U.twitch(2) : 12 * U.hold(.45, 6, 2) * .6 + 2 * U.twitch(2));
  }
  // 2) 손가락: 눈꺼풀을 붙든 채 파르르(경련)
  for (const h of [84, 92, 100, 108]) for (let f = h + 1; f <= h + 4; f++) U.rot([f], U.root(f), [1, 0, 0], m === 'attack' ? 0 : 12 * U.twitch(f));
  // 3) 머리(눈알 + 눈꺼풀 + 붙든 손): 목에서 위로 갈수록 크게 — 고개 돌려 멈춤·갸웃·끄덕, 계속 떨림
  const headSet = R(20, 114).filter(i => ![82, 90, 98, 106].includes(i));
  const yaw = m === 'attack' ? 0 : m === 'chase' ? 6 * U.irr(.3, 1) + 3 * U.twitch(3) : (m === 'idle' ? 30 : 24) * U.hold(.25, 4) + 2 * U.twitch(3);
  const roll = m === 'attack' ? 0 : (m === 'chase' ? 6 : 12) * U.hold(.6, 3) + 3 * U.twitch(4);
  const nod = m === 'chase' ? 16 + 4 * U.irr(0, 2) : m === 'walk' ? 5 * U.wave(.15, 2) : U.idle ? 6 * U.b - 3 : a < 0 ? -16 * (-a / .15) : 26 * U.smooth(a / .5);
  U.spine({ pivot: [0, 7.0, -.05], lo: 6.95, hi: 7.4, only: headSet, yaw, roll, pitch: nod });
  // 4) 숨
  U.breathe([18], U.center(18), m === 'chase' ? .07 : .05);
  // 5) 몸통: 허리에서 비틀고·기울고·숙임, 걸음마다 내려앉음
  const pitch = m === 'chase' ? 12 + 4 * U.irr(.1, 3) : m === 'walk' ? 3 + 3 * U.wave(0, 2) : U.idle ? 3 * U.b : a < 0 ? -10 * (-a / .15) : 16 * U.smooth(a / .6);
  U.spine({ pivot: [0, 4.35, 0], lo: 4.4, hi: 7.2, skip: R(0, 15), yaw: m === 'attack' ? 0 : 10 * Math.max(g, .5) * U.wave(0), roll: m === 'attack' ? 0 : 6 * Math.max(g, .5) * U.wave(.25) + 1.5 * U.twitch(6), pitch, bob: m === 'attack' ? 0 : -.15 * Math.max(g, .4) * Math.abs(U.wave(.1)) });
};
