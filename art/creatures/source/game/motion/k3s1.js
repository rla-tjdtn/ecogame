// 아가리(k3s1, set1/c3n) 특징 동작: 수면에 납작 엎드린 몸. 어깨너비 턱이 쉬지 않고 딱딱 맞부딪히며(추격 땐 불규칙하게 연달아),
// 낮게 깔린 머리가 냄새를 쫓듯 좌우로 훑다가 멈칫, 물풀 머리카락이 늦게 휘감긴다. 몸통은 걸음마다 옆으로 구르듯 기울고 숨에 부풀었다 꺼진다.
// 덮칠 땐 머리를 바닥에 붙여 움츠렸다가 턱을 끝까지 벌리고 쳐들며 앞으로 물어뜯는다(손·발은 바닥 그대로).
// 그룹(node motion-groups.js k3s1): 0 몸통, 1 등뼈, 2 윗머리, 3 눈, 4 아래턱, 5-6 찢어진 볼, 7 입 안, 8 혀, 9 이빨(위·아래), 10-17·27-34 팔·손, 19-26·36-43 다리·발, 44 머리카락
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, ch = m === 'chase', id = m === 'idle', at = m === 'attack';
  const hinge = [0, 1.08, 1.62];
  const teeth = U.G(9), lowT = teeth.filter(p => p.b && p.b[1] > p.a[1]), upT = teeth.filter(p => !(p.b && p.b[1] > p.a[1]));
  const low = [...U.G(4), ...U.G(8), ...lowT], up = [...U.G(2), ...U.G(3), ...upT];
  // 1) 턱: 딱딱 맞부딪힘(아래턱 크게, 윗머리 조금 들림). 볼 가닥은 그 사이에서 반만
  const snap = at ? (a < 0 ? -.3 * (-a / .15) : U.smooth(a / .45) * 1.6 - 1.9 * U.smooth((a - .75) / .25))
    : ch ? .55 + .5 * U.wave(.1, 2) : id ? .4 + .6 * Math.max(0, U.hold(.2, 2)) : .2 + .5 * Math.max(0, U.wave(.15, 2));
  const jl = 16 * snap, ju = -6 * snap;
  U.rot(low, hinge, [1, 0, 0], jl);
  U.rot(up, hinge, [1, 0, 0], ju);
  U.bend([5, 6], hinge, [1, 0, 0], p => (jl + ju) / 2);
  // 2) 물풀 머리카락: 뿌리에서 늦게 휘감김(두 축)
  U.orbit([44], U.center(2), [1, 0, 0], [0, 1, 0], at ? 0 : ch ? 12 : 9, { lag: .3, reach: 1.6, off: .35, ratio: .8 });
  // 3) 머리 전체: 냄새를 쫓듯 좌우로 훑다 멈칫 + 갸웃, 추격은 앞으로 쭉 내밀고 비틀댐
  const head = [2, 3, 4, 5, 6, 7, 8, 9, 44], np = [0, 1.15, 1.55]; // (목 뿌리를 어깨보다 앞에 — 어깨 살이 덜 늘어나게)
  if (at) { U.rot(head, np, [1, 0, 0], a < 0 ? 8 * (-a / .15) : -14 * U.smooth(a / .5) + 6 * U.smooth((a - .7) / .3));  }
  else {
    U.rot(head, np, [0, 1, 0], (id ? 10 : ch ? 5 : 8) * U.hold(.6, 1.5) + (ch ? 3 * U.irr(.3, 2) : 0));
    U.rot(head, np, [0, 0, 1], (id ? 6 : 4) * U.wave(.35) + 1.5 * U.twitch(1));
    U.rot(head, np, [1, 0, 0], (ch ? -4 : 0) + 2.5 * U.wave(.1, 2));
  }
  // 4) 숨: 몸통이 부풀었다 꺼짐
  U.breathe([0], [0, 1.1, -.9], .04);
  // 5) 몸통: 긴 축으로 구르듯 기울고(걸음과 같은 박자), 걸음마다 내려앉음 — 어깨·엉덩이 둘레는 작게
  const body = [0, 1, ...head], pv = [0, .9, -.5]; // (어깨 둘레는 덜: 팔이 붙은 곳)
  const roll = at ? 0 : (ch ? 5 * U.irr(.25, 5) : id ? 2.5 * U.wave(.2) : 4 * U.wave(.25));
  U.bend(body, pv, [0, 0, 1], p => roll * (.4 + .6 * U.smooth((p[2] + 1) / 2.5)));
  U.move(body, [0, at ? 0 : -.08 * g * Math.abs(U.wave(.25)) - (id ? .04 * U.b : 0), 0]);
};
module.exports.qa = { pop: .3, popA: .35, why: '기준(특징 끔)부터 추격 튐 27.1%(몸 높이 2.6 으로 납작해 기준이 엄격, 디자인 팔다리 걸음) — 특징 동작(턱·머리)은 그 위에 얹음' };
