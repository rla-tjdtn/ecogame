// 움직임 gif(소리 없음): node animgif.js <id> → out/mesh/<id>_motion.gif
//   한 장면 = 2×2 칸: [걷기 3/4 앞 | 추격 3/4 앞] / [걷기 옆 | 추격 옆], 8장면 고리를 두 번. 대기·덮침은 MODE=idle,attackSeq
//   검은 몸은 테두리 빛을 조금 밝게(실제 게임보다 잘 보이게) — 흰 선(lines3d)이 _anim.json 에 있으면 같이 그린다
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { PNG } = require('pngjs');
const id = process.argv[2], OUT = path.join(__dirname, 'out/mesh');
const D = JSON.parse(fs.readFileSync(path.join(OUT, id + '_anim.json'), 'utf8'));
const MODES = (process.env.MODE || 'walk,chase').split(',');
const seq = nm => nm === 'attackSeq' ? [...D.attackSeq, ...D.attackSeq.slice().reverse()] : D[nm];
const NF = Math.max(...MODES.map(m => seq(m).length));
const TW = 320, TH = 420, ROWS = MODES.length * 2; // (모드마다 앞·옆 두 줄)
const tiles = []; MODES.forEach((m, mi) => [215, 90].forEach((yaw, vi) => { for (let k = 0; k < NF; k++) { const L = seq(m); tiles.push({ F: L[k % L.length], yaw, row: mi * 2 + vi, col: k }); } }));
const html = `<!doctype html><body style="margin:0;background:#05070a"><canvas id=c width=${TW * NF} height=${TH * ROWS}></canvas><script>
const D=${JSON.stringify({ bones: D.bones, P: D.P, N: D.N, J: D.J, W: D.W, T: D.BT || D.T, L: D.L || null, F: D.F || null })};const TL=${JSON.stringify(tiles.map(t => ({ F: t.F, yaw: t.yaw, row: t.row, col: t.col })))};
const NB=D.bones.length,gl=document.getElementById('c').getContext('webgl2',{antialias:true,preserveDrawingBuffer:true});
const vs=\`#version 300 es
in vec3 p;in vec3 n;in vec4 j;in vec4 w;uniform mat4 B[${D.bones.length + 1}];uniform mat4 M;out vec3 vn;void main(){mat4 S=B[int(j.x)]*w.x+B[int(j.y)]*w.y+B[int(j.z)]*w.z+B[int(j.w)]*w.w;vn=mat3(S)*n;gl_Position=M*(S*vec4(p,1));}\`;
const fsh=\`#version 300 es
precision highp float;in vec3 vn;uniform vec3 V;uniform float uL;out vec4 o;void main(){if(uL>.5){o=vec4(.97,.96,.93,1);return;}vec3 n=normalize(vn);float r=pow(1.-abs(dot(n,V)),2.2);float d=max(dot(n,normalize(vec3(.3,.8,.5))),0.);float f=.05+.32*r+.1*d;o=vec4(f*.92,f*.95,f,1);}\`;
const pr=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fsh]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(pr,h)}gl.linkProgram(pr);gl.useProgram(pr);
const buf=(a,l,n)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);const L=gl.getAttribLocation(pr,l);gl.enableVertexAttribArray(L);gl.vertexAttribPointer(L,n,gl.FLOAT,false,0,0)};
const mk=(P,N,J,W,T)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);buf(P,'p',3);buf(N,'n',3);buf(J,'j',4);buf(W,'w',4);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(T),gl.STATIC_DRAW);return [v,T.length]};
const body=mk(D.P,D.N,D.J,D.W,D.T),face=D.F?mk(D.F.P,D.F.N,D.F.J,D.F.W,D.F.T):null,lines=D.L?mk(D.L.P,new Array(D.L.P.length).fill(0),D.L.J,D.L.W,D.L.T):null;
let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<D.P.length;i+=3)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],D.P[i+k]);mx[k]=Math.max(mx[k],D.P[i+k])}
const c=mn.map((v,i)=>(v+mx[i])/2),R=Math.max(mx[1]-mn[1],mx[0]-mn[0],mx[2]-mn[2])*.62;
function bonesOf(F){const out=new Float32Array(16*(NB+1));out.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],0);for(let b=0;b<NB;b++){const [x,y,z,w,tx,ty,tz]=F[b];const cc=D.bones[b].c;const m=[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,0,0,0,1];const rc=[m[0]*cc[0]+m[4]*cc[1]+m[8]*cc[2],m[1]*cc[0]+m[5]*cc[1]+m[9]*cc[2],m[2]*cc[0]+m[6]*cc[1]+m[10]*cc[2]];m[12]=cc[0]+tx-rc[0];m[13]=cc[1]+ty-rc[1];m[14]=cc[2]+tz-rc[2];out.set(m,16*(b+1));}return out}
gl.enable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);gl.clearColor(.02,.027,.04,1);
const UB=gl.getUniformLocation(pr,'B'),UM=gl.getUniformLocation(pr,'M'),UV=gl.getUniformLocation(pr,'V'),UL=gl.getUniformLocation(pr,'uL');
const RW=${TW},RH=${TH},NR=${ROWS};
for(const t of TL){const x0=t.col*RW,y0=(NR-1-t.row)*RH;gl.viewport(x0,y0,RW,RH);gl.scissor(x0,y0,RW,RH);gl.clear(16640);
 const yaw=t.yaw*Math.PI/180,cy=Math.cos(yaw),sy=Math.sin(yaw),pt=.12,cp=Math.cos(pt),sp=Math.sin(pt),s=1/R,a=RH/RW;
 const Rx=[cy,0,-sy],Uy=[-sy*sp,cp,-cy*sp],Dz=[sy*cp,sp,cy*cp];const M=[Rx[0]*s*a,Uy[0]*s,-Dz[0]*.01,0,Rx[1]*s*a,Uy[1]*s,-Dz[1]*.01,0,Rx[2]*s*a,Uy[2]*s,-Dz[2]*.01,0,0,0,0,1];M[12]=-(c[0]*M[0]+c[1]*M[4]+c[2]*M[8]);M[13]=-(c[0]*M[1]+c[1]*M[5]+c[2]*M[9]);M[14]=-(c[0]*M[2]+c[1]*M[6]+c[2]*M[10]);
 gl.uniformMatrix4fv(UM,false,M);gl.uniform3fv(UV,[sy*cp,sp,cy*cp]);gl.uniformMatrix4fv(UB,false,bonesOf(t.F));gl.uniform1f(UL,0);
 for(const q of [body,face])if(q){gl.bindVertexArray(q[0]);gl.drawElements(gl.TRIANGLES,q[1],gl.UNSIGNED_INT,0);}
 if(lines){gl.uniform1f(UL,1);gl.bindVertexArray(lines[0]);gl.drawElements(gl.TRIANGLES,lines[1],gl.UNSIGNED_INT,0);}}
</script>`;
const h = path.join(OUT, id + '_gif.html'), big = path.join(OUT, id + '_gifsheet.png'); fs.writeFileSync(h, html);
execFileSync(process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--use-angle=d3d11', '--mute-audio', '--hide-scrollbars', `--window-size=${TW * NF},${TH * ROWS}`, `--screenshot=${big}`, 'file:///' + encodeURI(h.split(path.sep).join('/'))], { stdio: 'ignore' });
// 칸 → 장면 그림(2×모드 수 칸)
const S = PNG.sync.read(fs.readFileSync(big)), tmp = path.join(OUT, id + '_gif'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp);
const cols = MODES.length, FW = TW * cols, FH = TH * 2;
for (let k = 0; k < NF; k++) {
  const fr = new PNG({ width: FW, height: FH });
  for (let mi = 0; mi < MODES.length; mi++) for (let vi = 0; vi < 2; vi++) for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const si = (((mi * 2 + vi) * TH + y) * S.width + k * TW + x) * 4, di = ((vi * TH + y) * FW + mi * TW + x) * 4; for (let q = 0; q < 4; q++) fr.data[di + q] = S.data[si + q];
  }
  fs.writeFileSync(path.join(tmp, 'f' + String(k).padStart(2, '0') + '.png'), PNG.sync.write(fr));
}
const gif = path.join(OUT, id + '_' + (process.env.MODE ? MODES.join('-') : 'motion') + '.gif'), FF = process.env.FFMPEG || 'ffmpeg';
execFileSync(FF, ['-y', '-loglevel', 'error', '-stream_loop', '1', '-framerate', String(process.env.FPS || 7), '-i', path.join(tmp, 'f%02d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse', '-loop', '0', gif]);
console.log(gif);
