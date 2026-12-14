// 머리 한 덩어리로(출렁임 없앰): 장면마다 머리 정점에 가장 잘 맞는 강체 변환을 구해, 머리를 잡은 뼈들을 그 변환으로 맞춘다
// (목 쪽 뼈는 머리 몫만큼만 → 이음매 부드럽게). 메시·뼈 자리·무게는 그대로, 프레임(뼈 Transform)만 바뀐다 → 메시 다시 올릴 필요 없음.
// node head-rigid.js [ids]  — src/shared/CreatureRigs/<id>.luau(게임에 있는 것)와 out/rigs/<id>.luau(올리기 전)를 함께,
//   뼈가 out/mesh/<id>_anim.json 과 같은 파일만 고친다. anim.json 프레임도 같이 고친다(미리보기·검사용).
const fs = require('fs'), path = require('path');
const { bestRot, headOf } = require('./qa-slime.js');
// 고개 흔들림 줄임: 머리 회전(쉬는 자세 대비)을 장면 종류별로 이만큼만 남긴다(덮침은 그대로)
const HBK = +(process.env.HBK || 1); // 뼈 머리 몫 키움(머리와 목에 걸친 뼈도 머리 쪽으로 — 머리 안 찌그러짐이 목 아래로 밀려난다)
const DAMP = { walk: .5, idle: .5, chase: .65, attackSeq: 1, attack: 1 };
const LIVE = path.join(__dirname, '../../../../src/shared/CreatureRigs'), STAGE = path.join(__dirname, 'out/rigs');
const qrot = (q, r) => { const u = [q[0], q[1], q[2]], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const t2 = c(u, r).map(x => x * 2); const t3 = c(u, t2); return [r[0] + t2[0] * q[3] + t3[0], r[1] + t2[1] * q[3] + t3[1], r[2] + t2[2] * q[3] + t3[2]]; };
const m2q = m => { const tr = m[0][0] + m[1][1] + m[2][2]; let x, y, z, w;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; w = s / 4; x = (m[2][1] - m[1][2]) / s; y = (m[0][2] - m[2][0]) / s; z = (m[1][0] - m[0][1]) / s; }
  else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; w = (m[2][1] - m[1][2]) / s; x = s / 4; y = (m[0][1] + m[1][0]) / s; z = (m[0][2] + m[2][0]) / s; }
  else if (m[1][1] > m[2][2]) { const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; w = (m[0][2] - m[2][0]) / s; x = (m[0][1] + m[1][0]) / s; y = s / 4; z = (m[1][2] + m[2][1]) / s; }
  else { const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; w = (m[1][0] - m[0][1]) / s; x = (m[0][2] + m[2][0]) / s; y = (m[1][2] + m[2][1]) / s; z = s / 4; }
  const n = Math.hypot(x, y, z, w); return [x / n, y / n, z / n, w / n]; };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(x => -x); d = -d; }
  if (d > .9995) { const r = a.map((x, i) => x + (b[i] - x) * t), n = Math.hypot(...r); return r.map(x => x / n); }
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s; return a.map((x, i) => x * wa + b[i] * wb); };
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const R6 = x => +x.toFixed(4);
function prep(id, D0) {
  const D = D0 || JSON.parse(fs.readFileSync(`out/mesh/${id}_anim.json`)), f = headOf(id); if (!f) return null;
  const n = D.P.length / 3, P = i => [D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]];
  // 정점 머리 몫: 머리 가운데(뒤통수까지 덮는 구)에서 r0 안은 1, r1 까지 줄어듦(목)
  const r0 = f.r * .95, r1 = f.r * 1.6, fv = new Float32Array(n);
  for (let v = 0; v < n; v++) { const p = P(v), d = Math.hypot(p[0] - f.c[0], p[1] - f.c[1], p[2] - f.c[2]); fv[v] = smooth((r1 - d) / (r1 - r0)); }
  // 뼈 머리 몫: 그 뼈 무게가 실린 정점들의 머리 몫 평균
  const num = new Float64Array(D.bones.length + 1), den = new Float64Array(D.bones.length + 1);
  for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w || !j) continue; num[j] += w * fv[v]; den[j] += w; }
  const hb = new Float64Array(D.bones.length + 1); for (let j = 1; j <= D.bones.length; j++) hb[j] = den[j] ? Math.min(1, num[j] / den[j] * HBK) : 0;
  // 따로 떨어진 부품(part: P1..)은 한 몫으로(부품 안에서 몫이 갈리면 부품이 늘어난다)
  const pn = {}, pd = {}; D.bones.forEach((b, i) => { if (!b.part) return; pn[b.part] = (pn[b.part] || 0) + num[i + 1]; pd[b.part] = (pd[b.part] || 0) + den[i + 1]; });
  D.bones.forEach((b, i) => { if (b.part && pd[b.part]) hb[i + 1] = pn[b.part] / pd[b.part]; });
  // 강체를 맞추는 머리 정점: 머리 몫 절반 넘고, 주로 따르는 뼈가 따로 떨어진 부품(손·머리카락)이 아닌 것
  const core = []; for (let v = 0; v < n; v++) { const j = D.J[v * 4]; if (fv[v] > .5 && !(j && D.bones[j - 1].part)) core.push(v); }
  return { D, f, fv, hb, core, P, hc: f.c };
}
function fixFrame(S, F, damp = 1) {
  const { D, fv, hb, core, P, hc } = S;
  const skin = v => { const x = P(v); let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const j = D.J[v * 4 + k], w = D.W[v * 4 + k]; if (!w) continue; if (j === 0) { o = o.map((a, i) => a + x[i] * w); continue; } const fr = F[j - 1], c = D.bones[j - 1].c; const r = qrot(fr, [x[0] - c[0], x[1] - c[1], x[2] - c[2]]); o = o.map((a, i) => a + (c[i] + r[i] + fr[4 + i]) * w); } return o; };
  let W = 0; const c0 = [0, 0, 0], c1 = [0, 0, 0], Q = core.map(v => skin(v));
  core.forEach((v, k) => { const w = fv[v]; W += w; for (let i = 0; i < 3; i++) { c0[i] += P(v)[i] * w; c1[i] += Q[k][i] * w; } });
  for (let i = 0; i < 3; i++) { c0[i] /= W; c1[i] /= W; }
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; core.forEach((v, k) => { const w = fv[v], a = P(v).map((x, i) => x - c0[i]), b = Q[k].map((x, i) => x - c1[i]); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += w * b[i] * a[j]; });
  const R = bestRot(A), q0 = m2q(R);
  // 머리 가운데가 가는 자리(강체 그대로) + 회전만 줄임: p' = q (p - hc) + hc1
  const hc1 = qrot(q0, hc.map((x, i) => x - c0[i])).map((x, i) => x + c1[i]), q = damp < 1 ? slerp([0, 0, 0, 1], q0, damp) : q0;
  return F.map((fr, bi) => { const h = hb[bi + 1]; if (h < .02) return fr; const c = D.bones[bi].c, rc = qrot(q, c.map((x, i) => x - hc[i])), t = rc.map((x, i) => x + hc1[i] - c[i]);
    const qq = slerp(fr.slice(0, 4), q, h), tt = [0, 1, 2].map(i => fr[4 + i] + (t[i] - fr[4 + i]) * h); return [...qq, ...tt].map(R6); });
}
const f7 = fr => '{ ' + fr.map(b => '{' + b.join(',') + '}').join(', ') + ' }';
function fixLuau(file, S, src) {
  let s = fs.readFileSync(file, 'utf8');
  const bm = s.match(/\tbones = \{ (.*) \},\n/); if (!bm) return 'no bones';
  const bc = [...bm[1].matchAll(/\{ ([^}]*) \}/g)].map(m => m[1].split(',').map(Number));
  if (bc.length !== S.D.bones.length || bc.some((c, i) => c.some((x, k) => Math.abs(x - S.D.bones[i].c[k]) > 2e-3))) return 'bones differ — skip';
  const parse = str => [...str.matchAll(/\{([-0-9.e,]+)\}/g)].map(m => m[1].split(',').map(Number));
  // 한 줄짜리 프레임: "\tattack = { ... },"  그리고 목록 안 "\t\t{ ... },"
  let nfr = 0, blk = null; const cnt = {};
  s = s.split('\n').map(line => { const b = line.match(/^\t(idle|attackSeq|walk|chase) = \{$/); if (b) { blk = b[1]; cnt[blk] = 0; return line; }
    let m = line.match(/^(\tattack = )(\{ \{.*\} \})(,)$/), kind = 'attack', idx = 0; if (!m && blk) { m = line.match(/^(\t\t)(\{ \{.*\} \})(,)$/); kind = blk; idx = m ? cnt[blk]++ : 0; }
    if (!m) { if (/^\t\},?$/.test(line)) blk = null; return line; }
    let F = parse(m[2]); if (F.length !== S.D.bones.length) return line;
    if (src) F = kind === 'attack' ? src.attack : src[kind][idx];
    nfr++; return m[1] + f7(fixFrame(S, F, DAMP[kind])) + m[3]; }).join('\n');
  if (!s.includes('머리 한 덩어리')) s = s.replace(/^(--!strict\n)/, '$1-- (head-rigid.js: 머리 한 덩어리로 프레임 보정됨)\n');
  fs.writeFileSync(file, s); return 'frames ' + nfr;
}
// rig.js 가 프레임을 만든 직후 부른다: D = { bones, P, J, W, walk, chase, idle, attackSeq, attack } (게임 좌표) → 프레임을 고쳐 돌려준다
function applyTo(id, D) {
  const S = prep(id, D); if (!S) return false;
  for (const k of ['walk', 'chase', 'idle', 'attackSeq']) if (D[k]) D[k] = D[k].map(F => fixFrame(S, F, DAMP[k]));
  if (D.attack) D.attack = fixFrame(S, D.attack, DAMP.attack);
  return true;
}
module.exports = { applyTo };
if (require.main === module) {
// 원본(고치기 전) 프레임에서 다시 만든다: 게임 리그는 BAK_LIVE 폴더(있으면)의 원본을, 올리기 전 리그는 anim.json 원본 프레임을 쓴다
const BAK = process.env.BAK_LIVE;
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(require('./meshids.json'));
for (const id of ids) {
  const S = prep(id); if (!S) { console.log(id, 'no face'); continue; }
  const orig = JSON.parse(JSON.stringify({ walk: S.D.walk, chase: S.D.chase, idle: S.D.idle, attackSeq: S.D.attackSeq, attack: S.D.attack }));
  const out = [];
  const lf = path.join(LIVE, id + '.luau'); if (fs.existsSync(lf)) { if (BAK && fs.existsSync(path.join(BAK, id + '.luau'))) fs.copyFileSync(path.join(BAK, id + '.luau'), lf); out.push('live: ' + fixLuau(lf, S)); }
  const sf = path.join(STAGE, id + '.luau'); if (fs.existsSync(sf)) out.push('stage: ' + fixLuau(sf, S, orig));
  applyTo(id, S.D); fs.writeFileSync(`out/mesh/${id}_anim.json`, JSON.stringify(S.D));
  console.log(id, 'core', S.core.length, 'bones', [...S.hb].filter(h => h >= .02).length, '|', out.join(' | '));
}
}
