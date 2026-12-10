// 사용: node pngs2gif.js <png 폴더> <출력.gif> [fps] [반복 횟수]
// 외부 프로그램 없이 회색 256단계 gif 로 묶는다(흰 선·검은 몸 미리보기용)
const fs = require('fs'), path = require('path');
const { PNG } = require(require.resolve('pngjs', { paths: [process.cwd()] }));
const dir = process.argv[2], out = process.argv[3], fps = +(process.argv[4] || 7);
const files = fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort();
const frames = files.map(f => PNG.sync.read(fs.readFileSync(path.join(dir, f))));
const W = frames[0].width, H = frames[0].height, delay = Math.round(100 / fps);
const bytes = [];
const u8 = b => bytes.push(b & 255), u16 = v => { u8(v); u8(v >> 8); };
for (const c of 'GIF89a') u8(c.charCodeAt(0));
u16(W); u16(H); u8(0xF7); u8(0); u8(0); // 전역 팔레트 256
for (let i = 0; i < 256; i++) { u8(i); u8(i); u8(i); }
u8(0x21); u8(0xFF); u8(11); for (const c of 'NETSCAPE2.0') u8(c.charCodeAt(0)); u8(3); u8(1); u16(0); u8(0); // 무한 반복
function lzw(idx) {
  const out = []; let cur = 0, nb = 0; const emit = (code, size) => { cur |= code << nb; nb += size; while (nb >= 8) { out.push(cur & 255); cur >>>= 8; nb -= 8; } };
  const CLR = 256, EOI = 257; let dict = new Map(), next = 258, size = 9;
  emit(CLR, size); let w = idx[0];
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], key = w * 4096 + k, f = dict.get(key);
    if (f !== undefined) { w = f; continue; }
    emit(w, size);
    if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
    else { emit(CLR, size); dict = new Map(); next = 258; size = 9; }
    w = k;
  }
  emit(w, size); emit(EOI, size); if (nb > 0) out.push(cur & 255);
  return out;
}
for (const F of frames) {
  const idx = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { const d = F.data; idx[i] = Math.round(d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11); }
  u8(0x21); u8(0xF9); u8(4); u8(0); u16(delay); u8(0); u8(0);
  u8(0x2C); u16(0); u16(0); u16(W); u16(H); u8(0); u8(8);
  const data = lzw(idx); for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); u8(n); for (let j = 0; j < n; j++) u8(data[i + j]); }
  u8(0);
}
u8(0x3B);
fs.writeFileSync(out, Buffer.from(bytes));
console.log(out, frames.length, 'frames', W + 'x' + H);
