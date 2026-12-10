// 뒤집힌 환자(k4s3, set1/c4n) 특징 동작: 배를 하늘로 젖힌 아치 몸으로 거미처럼 종종거리며, 어깨 사이로 늘어진 목 끝의 거꾸로 된 머리가
// 시계추처럼 크게 좌우로 휘둘리고(목 뿌리→머리 지연, 끝이 타원) 앞으로 쪼듯 끄덕인다. 젖은 머리카락이 바닥을 쓸며 늦게 따라오고,
// 아치 배가 숨에 오르내리며 좌우로 구른다. 골반 끈은 늘어져 흔들림. 덮칠 땐 머리를 뒤로 감았다가 앞으로 내던지며 아치를 튕겨 올린다.
// 손발(바닥 디딤)은 그대로.
// 그룹(node motion-groups.js k4s3): 0 가슴, 1 배·주름, 2 골반, 3-4 수술 자국·실밥, 5-12 왼팔·손, 13-20 왼 다리·발, 21-28 오른팔·손, 29-36 오른 다리·발, 37 목, 38-43 머리, 44 머리카락, 45 골반 끈
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, ch = m === 'chase', id = m === 'idle', at = m === 'attack', R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  // (바닥에 닿은 머리카락 끝은 바닥 그대로: 처음 위치를 기억해 두었다가 끝에서 높이에 따라 되돌림)
  const fw = p => U.clamp((p[1] - .2) / 1.1, 0, 1), floor = U.G(44).map(p => [p, p.a.slice(), p.t === 0 && p.b !== p.a ? p.b.slice() : null]);
  // 1) 머리카락: 바닥 쪽으로 늘어져 늦게 휘감김
  U.orbit([44], [0, 1.2, 2.15], [1, 0, 0], [0, 0, 1], at ? 0 : ch ? 10 : 7, { lag: .35, reach: 1.2, off: .55 });
  // 2) 목·머리: 목 뿌리→머리로 지연된 시계추(두 축), 쪼듯 끄덕, 경련
  const head = R(37, 44), J = [[0, 2.9, 1.5], [0, 2.5, 1.82], [0, 2.1, 1.95], [0, 1.45, 2.2]];
  if (at) U.chain(head, J, [1, 0, 0], j => a < 0 ? 8 * (-a / .15) : -(9 + j * 4) * U.smooth(a / .45) + 5 * U.smooth((a - .7) / .3));
  else {
    U.chain(head, J, [0, 0, 1], j => (ch ? 10 : id ? 8 : 11) * (.5 + j * .35) * U.wave(.2 - j * .15));
    U.chain(head, J, [0, 1, 0], j => (id ? 9 : 7) * (.5 + j * .3) * (ch ? U.irr(.45 - j * .15, 3) : U.hold(.45 - j * .15, 2)));
    U.chain(head, J, [1, 0, 0], j => (ch ? -6 : 0) + (ch ? 7 : 5) * (.5 + j * .3) * U.wave(.05 - j * .12, 2) + 1.5 * U.twitch(j + 4));
  }
  // 3) 골반 끈: 늘어져 흔들림
  U.orbit([45], [0, 3.35, -1.2], [1, 0, 0], [0, 0, 1], at ? 0 : ch ? 18 : 12, { lag: .3, reach: 1.6, off: .3 });
  // 4) 아치 배: 숨 + 걸음마다 오르내림 + 좌우로 구름(어깨·골반 둘레는 작게)
  U.breathe([0, 1, 3, 4], [0, 3.7, -.2], ch ? .07 : .05);
  const trunk = [0, 1, 2, 3, 4, ...R(37, 45)];
  const lift = at ? (a < 0 ? -.15 * (-a / .15) : .16 * U.smooth(a / .4) - .08 * U.smooth((a - .6) / .4)) : (ch ? .12 * U.irr(.25, 2) : .08 * U.wave(.25, 2)) + (id ? .05 * U.b : 0);
  U.bend(trunk, [0, 3.4, -.3], [0, 0, 1], p => (at ? 0 : (ch ? 9 : 6) * U.wave(.2)) * (1 - U.clamp(Math.abs(p[2] + .3) / 2, 0, 1)));
  for (const p of trunk.flatMap(i => U.G(i))) { const w = p2 => 1 - U.clamp(Math.abs(p2[2] + .3) / 2.2, 0, 1) * .6; const same = p.b === p.a, na = U.add(p.a, [0, lift * w(p.a), 0]); if (p.t === 0) p.b = same ? na : U.add(p.b, [0, lift * w(p.b), 0]); p.a = na; }
  for (const [p, a0, b0] of floor) { const L = (x0, x) => { const w = fw(x0); return x0.map((v, i) => v + (x[i] - v) * w); }; const same = p.b === p.a; p.a = L(a0, p.a); if (p.t === 0) p.b = same || !b0 ? p.a : L(b0, p.b); }
};
module.exports.qa = { pop: .24, popA: .35, why: '기준(특징 끔)부터 걷기 튐 20.5%(디자인 걸음, 정점 0) — 특징 동작(목·머리 시계추)은 그 위에 얹음. 장면에서 찢어짐·뒤집힘 없음' };
