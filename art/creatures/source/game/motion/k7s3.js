// 풍금(k7s3, set3/e7n) 특징 동작: 등에 솟은 아홉 개의 목구멍 파이프가 저마다 다른 위상으로 노래하듯 너울거리고(뿌리→끝, 끝이 타원),
//  안쪽의 두 손이 건반(이빨)을 번갈아 두드리며, 등받이에서 밀려 나온 손들이 꿈틀댄다. 옆구리 바람통이 숨처럼 부풀었다 꺼진다.
//  걷기·대기: 여섯 팔로 기며 몸통이 앞뒤로 출렁, 파이프 몇 개가 멈칫 고개를 돌려 소리를 찾는다.
//  추격: 몸을 앞으로 숙이고 파이프들이 불규칙하게 요동, 손이 미친 듯 빨리 두드린다. 덮침: 뒤로 웅크렸다가 파이프와 건반 입을 앞으로 내지른다.
// 그룹(node motion-groups.js k7s3): 0-5 몸통·건반 입, 6 흘러내린 줄기, 파이프 7·14·23·40·47·64·71·78·87(뒤따르는 번호까지 끝의 얼굴),
//  94-111 등받이 얼굴, 112-135 등받이 손 넷, 136-149 건반 치는 손 둘, 150-171 옆구리 얼굴, 172-219 팔 여섯(다리), 220·221 바람통
module.exports = (B, U) => {
  const g = U.gait, m = U.mode, a = U.atk, R = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i), pre = a < 0 ? -a / .15 : 0;
  const P = [7, 14, 23, 40, 47, 64, 71, 78, 87, 94];
  // 1) 파이프(목구멍) + 끝의 입 얼굴: 밑동에서 끝으로 갈수록 크게, 파이프마다 위상 다름(합창), 두 축 → 끝이 타원
  for (let i = 0; i < 9; i++) {
    const sel = R(P[i], P[i + 1] - 1), base = U.root(P[i]), L = Math.max(1, Math.max(...sel.flatMap(k => U.G(k).map(q => q.a[1]))) - base[1]), ph = i * .19;
    if (m === 'attack') { U.rot(sel, base, [1, 0, 0], -14 * pre + (26 + 4 * (i % 3)) * U.smooth(a / .5)); continue; }
    const amp = m === 'chase' ? 10 : m === 'walk' ? 10 : 9;
    U.bend(sel, base, [0, 0, 1], p => amp * U.smooth((p[1] - base[1]) / L) * (m === 'chase' ? U.irr(ph - .15 * (p[1] - base[1]) / L, i) : U.wave(ph - .15 * (p[1] - base[1]) / L)));
    U.bend(sel, base, [1, 0, 0], p => U.smooth((p[1] - base[1]) / L) * ((m === 'chase' ? 14 : 0) + amp * .7 * U.wave(ph + .25 - .15 * (p[1] - base[1]) / L, m === 'walk' ? 2 : 1)));
    if (i % 3 === 1) U.rot(R(P[i] + 1, P[i + 1] - 1), U.center(P[i] + 1), [0, 1, 0], (m === 'idle' ? 30 : 18) * U.hold(ph + .4, 4)); // 몇 입은 멈칫 고개를 돌려 소리를 찾음
  }
  // 2) 건반 치는 손 둘: 손목에서 번갈아 내리침(추격은 더 빠르고 세게)
  for (const [w0, s] of [[136, 0], [143, .5]]) {
    const sel = R(w0, w0 + 6), wp = U.root(w0 + 1);
    if (m === 'attack') U.rot(sel, wp, [1, 0, 0], -20 * pre + 18 * U.smooth(a / .5));
    else U.rot(sel, wp, [1, 0, 0], (m === 'chase' ? 22 : 16) * Math.max(-.3, U.wave(s, m === 'chase' ? 4 : 2)) + 4 * U.twitch(w0));
  }
  // 3) 등받이에서 밀려 나온 손 넷: 손가락이 꿈틀(손마다 위상)
  for (let h = 0; h < 4; h++) { const h0 = 112 + h * 6, wp = U.root(h0); U.rot(R(h0, h0 + 5), wp, [1, 0, 0], (m === 'attack' ? 0 : 14 * U.wave(h * .3, 2) + 6 * U.twitch(h0))); U.rot(R(h0, h0 + 5), wp, [0, 0, 1], m === 'attack' ? 0 : 10 * U.wave(h * .3 + .25)); }
  // 4) 옆구리 얼굴: 늦게 출렁
  if (m !== 'attack') for (const [f0, s] of [[150, -1], [156, 1]]) U.orbit(R(f0, s < 0 ? 155 : 171), [s * 2.08, 3.72, -.06], [1, 0, 0], [0, 1, 0], 10, { lag: .2, reach: .8, off: s < 0 ? .1 : .6 });
  // 5) 바람통·몸통 숨(바람통은 크게)
  U.breathe([220, 221], [0, 1.55, .15], .25);
  U.breathe([0], [0, 3.0, -.3], .05);
  // 6) 몸통: 여섯 팔 위에서 앞뒤로 출렁이며 기어 옴, 추격은 앞으로 숙여 들이받듯(팔 172-219 는 그대로)
  const pitch = m === 'chase' ? 12 + 6 * U.irr(0, 3) : m === 'walk' ? 3 + 6 * U.wave(0, 2) : m === 'idle' ? 5 * U.b - 2 : -14 * pre + 22 * U.smooth(a / .5);
  U.spine({ pivot: [0, 2.3, -.2], lo: 2.1, hi: 5.0, skip: R(172, 219), yaw: 9 * Math.max(g, U.idle * .5) * U.wave(0), roll: 8 * Math.max(g, U.idle * .4) * U.wave(.25), pitch, bob: m === 'attack' ? -.25 * pre + .15 * U.smooth(a) : .14 * Math.max(g, .4) * U.wave(.25, 2) });
};
module.exports.qa = { pop: 0.21, popA: 0.35, why: '2026-12-10 장면 확인(대기·덮침·추격 앞/옆): 찢어짐·흰 판 없음, 흰 면 점수 낮음 — 큰 특징 동작이라 장면 사이 이동이 큼' };
