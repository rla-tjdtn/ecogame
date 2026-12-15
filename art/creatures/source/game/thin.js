// 괴물 흰 선을 가늘게(다시 굽지 않고 이미 만든 glb 를 그 자리에서 고친다): 몸·뼈·웨이트·움직임은 그대로
//   node thin.js k1h1 ...   (THIN_OT=0.015 바깥 껍질 두께, THIN_FOT=0.006 얼굴 껍질 두께, THIN_DOT=0.75 선 점 크기 배율)
//  · Outline / FaceOutline: 몸에서 법선 방향으로 부풀린 흰 껍질 → 껍질 두께를 줄인다(테두리 선이 가늘어진다)
//  · Lines*: 점 하나 = 정점 4개 정사각형 → 가운데로 줄인다
//  처음 고칠 때 out/mesh/<id>_prethin.glb · _prethin_anim.json 을 남기고, 다시 돌리면 그 원본에서 다시 만든다(두 번 줄어들지 않음)
const fs = require('fs'), path = require('path');
const OT = +(process.env.THIN_OT || 0.015), FOT = +(process.env.THIN_FOT || 0.006), DK = +(process.env.THIN_DOT || 0.75);
const D = path.join(__dirname, 'out', 'mesh');

function thinGLB(id) {
  const file = path.join(D, id + '.glb'), orig = path.join(D, id + '_prethin.glb');
  if (!fs.existsSync(orig)) fs.copyFileSync(file, orig);
  const buf = Buffer.from(fs.readFileSync(orig));
  const jl = buf.readUInt32LE(12), J = JSON.parse(buf.slice(20, 20 + jl).toString('utf8'));
  const binStart = 20 + jl + 8; // (JSON 덩어리 뒤 BIN 덩어리 머리 8바이트)
  const A = JSON.parse(fs.readFileSync(path.join(fs.existsSync(path.join(D, id + '_prethin_anim.json')) ? D : D, fs.existsSync(path.join(D, id + '_prethin_anim.json')) ? id + '_prethin_anim.json' : id + '_anim.json'), 'utf8'));
  const OT0 = A.O ? A.O.t : 0.022, FOT0 = A.F ? A.F.t : 0.009;
  const f32 = acc => { const a = J.accessors[acc], v = J.bufferViews[a.bufferView]; return new Float32Array(buf.buffer, buf.byteOffset + binStart + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * 3); };
  const stat = {};
  for (const m of J.meshes) {
    for (const pr of m.primitives) {
      const P = f32(pr.attributes.POSITION), N = f32(pr.attributes.NORMAL), n = P.length / 3;
      if (m.name === 'Outline' || m.name === 'FaceOutline') {
        // 껍질 = 몸 + 몸법선·t, 껍질 법선 = -몸법선 → 새 껍질 = 껍질 + 껍질법선·(t0 - t)
        const dt = m.name === 'Outline' ? OT0 - OT : FOT0 - FOT;
        for (let i = 0; i < P.length; i++) P[i] += N[i] * dt;
        stat[m.name] = (m.name === 'Outline' ? OT0 : FOT0) + '→' + (m.name === 'Outline' ? OT : FOT);
      } else if (m.name.startsWith('Lines')) {
        for (let q = 0; q + 3 < n; q += 4) for (let k = 0; k < 3; k++) {
          const c = (P[q * 3 + k] + P[q * 3 + 3 + k] + P[q * 3 + 6 + k] + P[q * 3 + 9 + k]) / 4;
          for (let j = 0; j < 4; j++) P[(q + j) * 3 + k] = c + (P[(q + j) * 3 + k] - c) * DK;
        }
        stat[m.name] = 'dots ' + n / 4 + ' ×' + DK;
      } else continue;
      const a = J.accessors[pr.attributes.POSITION], mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i * 3 + k]); mx[k] = Math.max(mx[k], P[i * 3 + k]); }
      a.min = mn; a.max = mx;
    }
  }
  // JSON 다시 쓰기(길이가 바뀔 수 있으니 덩어리를 새로 묶는다)
  let js = Buffer.from(JSON.stringify(J), 'utf8'); const pad = (4 - (js.length % 4)) % 4; js = Buffer.concat([js, Buffer.alloc(pad, 0x20)]);
  const bin = buf.slice(20 + jl); // (BIN 덩어리 머리 포함 그대로)
  const out = Buffer.alloc(12 + 8 + js.length + bin.length);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(js.length, 12); out.writeUInt32LE(0x4e4f534a, 16); js.copy(out, 20); bin.copy(out, 20 + js.length);
  fs.writeFileSync(file, out);
  // 미리보기 데이터(animview.js)도 같게
  const animFile = path.join(D, id + '_anim.json'), animOrig = path.join(D, id + '_prethin_anim.json');
  if (!fs.existsSync(animOrig)) fs.copyFileSync(animFile, animOrig);
  const B = JSON.parse(fs.readFileSync(animOrig, 'utf8'));
  if (B.O) B.O.t = OT;
  if (B.F) B.F.t = FOT;
  if (B.L) { const P = B.L.P; for (let q = 0; q * 12 + 11 < P.length; q++) for (let k = 0; k < 3; k++) { const o = q * 12; const c = (P[o + k] + P[o + 3 + k] + P[o + 6 + k] + P[o + 9 + k]) / 4; for (let j = 0; j < 4; j++) P[o + j * 3 + k] = +(c + (P[o + j * 3 + k] - c) * DK).toFixed(4); } }
  fs.writeFileSync(animFile, JSON.stringify(B));
  console.log(id, JSON.stringify(stat));
}
for (const id of process.argv.slice(2)) thinGLB(id);
