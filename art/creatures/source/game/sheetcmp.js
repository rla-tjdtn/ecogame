// 점검용: 괴물마다 [새 메시 미리보기 앞 3/4 첫 칸 | 시안 같은 칸] 을 한 장에 → out/mesh/<name>.png
//   node sheetcmp.js <name> id1 id2 ...
const { PNG } = require('pngjs'), fs = require('fs'), path = require('path');
const [name, ...ids] = process.argv.slice(2);
const D = path.join(__dirname, 'out', 'mesh'), W = 300, H = 400, cols = Math.min(ids.length, 6), rows = Math.ceil(ids.length / cols);
const out = new PNG({ width: W * cols, height: H * 2 * rows });
ids.forEach((id, i) => {
  const cx = (i % cols) * W, cy = Math.floor(i / cols) * H * 2;
  [[id + '_anim.png', 0], [id + '_design.png', H]].forEach(([f, oy]) => {
    const p = path.join(D, f); if (!fs.existsSync(p)) return;
    const img = PNG.sync.read(fs.readFileSync(p));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * img.width + x) * 4, d = ((cy + oy + y) * out.width + cx + x) * 4; for (let k = 0; k < 4; k++) out.data[d + k] = img.data[s + k]; }
  });
});
fs.writeFileSync(path.join(D, name + '.png'), PNG.sync.write(out));
console.log(path.join(D, name + '.png'));
