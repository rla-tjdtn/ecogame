// 압축(k9h3, set3/e9n) 특징 동작: 눌려 정육면체가 된 살덩이가 아래 팔다리 위에서 출렁이며 굴러 넘어가려는 듯 크게 기울고,
// 안에 갇힌 사람들이 숨 쉬듯 덩어리 전체가 부풀었다 꺼진다. 위로 삐져나온 팔 셋이 제각각 엇박으로 허우적대고 손가락이 꿈틀,
// 추격 땐 덩어리가 앞으로 쏠리며 팔 셋이 앞으로 뻗어 움켜쥐려 하고, 덮칠 땐 뒤로 젖혀 웅크렸다가 앞으로 덮어 누른다.
// 그룹(node motion-groups.js k9h3): 0-212 덩어리(면·얼굴·손바닥·쇠띠·미등), 213-260 아래 팔다리 여섯(윗마디 213·221·229·237·245·253),
//   261-268 · 269-276 · 277-284 위로 삐져나온 팔 셋
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // 1) 위 팔 셋: 어깨에서 끝으로 갈수록 크게, 두 축으로 타원(팔마다 위상 다름) + 추격 땐 앞으로 뻗음, 덮칠 땐 앞으로 내려침
  [[261, 0], [269, .37], [277, .71]].forEach(([s, off], k) => {
    const sel = R(s, s + 7), pv = U.root(s);
    if (m === 'attack') { U.rot(sel, pv, [1, 0, 0], a < 0 ? -25 * (-a / .15) : 55 * U.smooth(a / .55)); }
    else {
      U.orbit(sel, pv, [1, 0, 0], [0, 0, 1], m === 'chase' ? 15 : m === 'walk' ? 14 : 10, { lag: .18, reach: 2.8, off, ratio: .8 });
      if (m === 'chase') U.rot(sel, pv, [1, 0, 0], 24 + 5 * U.irr(off, k));
    }
    for (let f = s + 3; f <= s + 6; f++) U.rot([f], U.root(f), [1, 0, 0], m === 'attack' ? (a > .3 ? 30 : -20) : 10 * U.twitch(f) + 6 * U.wave(off + f * .1, 2));
  });
  // 2) 숨: 덩어리 전체가 부풀었다 꺼짐(갇힌 사람들의 숨)
  U.breathe(R(0, 212), [0, 3.5, 0], m === 'chase' ? .06 : .045);
  // 3) 덩어리: 아래에서 위로 갈수록 크게 기울어 출렁(구르려는 듯), 걸음마다 내려앉음. 아래 팔다리는 윗마디만 따라옴
  const skip = [...R(214, 220), ...R(222, 228), ...R(230, 236), ...R(238, 244), ...R(246, 252), ...R(254, 260)];
  const pitch = m === 'chase' ? 12 + 5 * U.irr(0, 3) : m === 'walk' ? 4 * U.wave(.1, 2) + 3 * U.hold(.6, 3) : U.idle ? 5 * U.b - 2 : a < 0 ? -14 * (-a / .15) : 24 * U.smooth(a / .6);
  const roll = m === 'attack' ? 0 : (m === 'chase' ? 10 * U.irr(.25, 5) : m === 'walk' ? 11 * U.wave(.25) : 6 * U.hold(.3, 3)) + 2 * U.twitch(4);
  U.spine({ pivot: [0, 1.7, 0], lo: 1.6, hi: 4.2, skip, yaw: m === 'attack' ? 0 : (m === 'idle' ? 10 * U.hold(0, 3) : 9 * g * U.wave(0)), roll, pitch, bob: m === 'attack' ? (a < 0 ? -.25 * (-a / .15) : .2 * U.smooth(a)) : -.18 * Math.max(g, .4) * Math.abs(U.wave(.1)) });
};
module.exports.qa = { pop: 0.29, popA: 0.5, why: '2026-12-10 장면 확인(대기·덮침·추격 앞/옆): 찢어짐·흰 판 없음, 흰 면 점수 낮음 — 큰 특징 동작이라 장면 사이 이동이 큼' };
