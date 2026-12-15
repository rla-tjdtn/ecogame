// glb 읽기(외부 CC0 모델): 삼각형(노드 변환 적용)만 꺼낸다. 텍스처·재질·애니메이션은 쓰지 않는다
//   readGLB(file) → { tris: [[a,b,c], ...] }  (a,b,c = [x,y,z])
const fs = require('fs');
function mat4mul(a, b) { const r = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return r; }
function nodeMat(n) {
  if (n.matrix) return n.matrix.slice();
  const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
  const [x, y, z, w] = q;
  const R = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1];
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) R[c * 4 + r] *= s[c];
  R[12] = t[0]; R[13] = t[1]; R[14] = t[2];
  return R;
}
function readGLB(file) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546C67) throw new Error('not glb: ' + file);
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const n = buf.readUInt32LE(off), t = buf.readUInt32LE(off + 4); const d = buf.subarray(off + 8, off + 8 + n);
    if (t === 0x4E4F534A) json = JSON.parse(d.toString('utf8')); else if (t === 0x004E4942) bin = d;
    off += 8 + n;
  }
  const acc = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView];
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const start = (v.byteOffset || 0) + (a.byteOffset || 0);
    const stride = v.byteStride || 0; const out = [];
    const size = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[a.componentType];
    const rd = (o) => a.componentType === 5126 ? bin.readFloatLE(o) : a.componentType === 5125 ? bin.readUInt32LE(o) : a.componentType === 5123 ? bin.readUInt16LE(o) : bin.readUInt8(o);
    for (let k = 0; k < a.count; k++) { const base = start + k * (stride || comps * size); const e = []; for (let c = 0; c < comps; c++) e.push(rd(base + c * size)); out.push(comps === 1 ? e[0] : e); }
    return out;
  };
  const tris = [];
  const walk = (ni, parent) => {
    const n = json.nodes[ni]; const M = mat4mul(parent, nodeMat(n));
    if (n.mesh !== undefined) for (const pr of json.meshes[n.mesh].primitives) {
      if (pr.mode !== undefined && pr.mode !== 4) continue;
      const P = acc(pr.attributes.POSITION).map(p => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]]);
      const I = pr.indices !== undefined ? acc(pr.indices) : P.map((_, i) => i);
      for (let i = 0; i + 2 < I.length; i += 3) tris.push([P[I[i]], P[I[i + 1]], P[I[i + 2]]]);
    }
    for (const c of n.children || []) walk(c, M);
  };
  const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of json.scenes[json.scene || 0].nodes) walk(r, I4);
  return { tris };
}
// 꺾임선: 같은 자리 꼭짓점을 합친 뒤, 면 하나에만 붙은 모서리(테두리)와 두 면 사이 각이 crease 도 넘는 모서리
function creaseEdges(tris, creaseDeg = 35) {
  const q = (p) => p.map(x => Math.round(x * 1000)).join(',');
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const edges = new Map();
  for (const t of tris) {
    const n = cross(sub(t[1], t[0]), sub(t[2], t[0])); if (Math.hypot(...n) < 1e-9) continue;
    const nn = norm(n);
    for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; const ka = q(a), kb = q(b); const key = ka < kb ? ka + '|' + kb : kb + '|' + ka; let e = edges.get(key); if (!e) { e = { a, b, ns: [] }; edges.set(key, e); } e.ns.push(nn); }
  }
  const cosT = Math.cos(creaseDeg * Math.PI / 180), out = [];
  for (const e of edges.values()) {
    let keep = e.ns.length === 1;
    if (!keep) { // 면이 여럿이면 가장 큰 사이각
      let minDot = 1; for (let i = 0; i < e.ns.length; i++) for (let j = i + 1; j < e.ns.length; j++) { const d = e.ns[i][0] * e.ns[j][0] + e.ns[i][1] * e.ns[j][1] + e.ns[i][2] * e.ns[j][2]; if (d < minDot) minDot = d; }
      keep = minDot < cosT && minDot > -0.999; // (-1: 같은 면 앞뒤 — 얇은 판은 테두리에서 걸린다)
    }
    if (keep) out.push([e.a, e.b]);
  }
  return out;
}
module.exports = { readGLB, creaseEdges };
