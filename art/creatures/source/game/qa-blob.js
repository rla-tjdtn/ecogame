// 흰 덩어리 점수: 미리보기 png 칸(6×2)마다 7×7 이 전부 흰 픽셀 수 — node qa-blob.js out/mesh/<id>_seq.png ...
// solid white blob pixels per tile (white pixel whose 7x7 neighbourhood is all white): node blob.js png...
const fs=require('fs'),{PNG}=require(require.resolve('pngjs',{paths:[process.cwd()]}));
for(const f of process.argv.slice(2)){const I=PNG.sync.read(fs.readFileSync(f));const W=I.width,H=I.height;const wh=new Uint8Array(W*H);for(let i=0;i<W*H;i++)wh[i]=I.data[i*4]>200&&I.data[i*4+1]>200?1:0;
// integral image
const S=new Int32Array((W+1)*(H+1));for(let y=0;y<H;y++)for(let x=0;x<W;x++)S[(y+1)*(W+1)+x+1]=wh[y*W+x]+S[y*(W+1)+x+1]+S[(y+1)*(W+1)+x]-S[y*(W+1)+x];
const r=3,tiles=[];for(let ty=0;ty<2;ty++)for(let tx=0;tx<6;tx++){let n=0;for(let y=ty*400+r;y<ty*400+400-r;y++)for(let x=tx*300+r;x<tx*300+300-r;x++){const s=S[(y+r+1)*(W+1)+x+r+1]-S[(y-r)*(W+1)+x+r+1]-S[(y+r+1)*(W+1)+x-r]+S[(y-r)*(W+1)+x-r];if(s===49)n++;}tiles.push(n);}
console.log(f.split(/[\/]/).pop(),'max',Math.max(...tiles),'tiles',tiles.join(' '));}
