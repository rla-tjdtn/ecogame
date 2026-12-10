// art/sounds/monsters/manifest.json → art/sounds/monsters/index.html (클릭 한 번에 듣는 페이지, 자동 재생 없음)
// 소리 파일을 base64 로 페이지 안에 넣어(약 6MB) 파일 하나만 열어도 어디서든 들린다. --link 면 옆 ogg 파일을 가리킨다.
//   node sounds-page.js   (sounds-export.js 다음에 실행)
const fs = require('fs'), path = require('path');
const DEST = path.resolve(__dirname, '..', '..', '..', 'sounds', 'monsters');
const M = JSON.parse(fs.readFileSync(path.join(DEST, 'manifest.json'), 'utf8'));
const LINK = process.argv.includes('--link');
const data = M.items.map(i => ({ f: LINK ? i.file : 'data:audio/ogg;base64,' + fs.readFileSync(path.join(DEST, i.file)).toString('base64'), file: i.file, id: i.creatureId, ko: i.nameKo, en: i.nameEn, ch: i.chapter, g: i.group, role: i.role, note: i.legacyNote || null, k: i.kind, b: path.basename(i.file, '.ogg'),
  d: i.durationSec, l: i.lufs, t: i.targetLufs, fs: i.source.freesoundId, ti: i.source.title, a: i.source.author, n: i.notes }));
const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>에코포비아 괴물 소리</title>
<style>
:root{--bg:#121214;--card:#1c1c20;--line:#2c2c33;--tx:#e8e6e3;--mut:#9a98a0;--ac:#7fb4ff;--warn:#e0b050}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:14px/1.45 system-ui,"Malgun Gothic",sans-serif}
header{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 20px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
h1{font-size:17px;margin:0}#now{color:var(--ac);min-width:220px}header label{color:var(--mut)}
input[type=range]{vertical-align:middle}button.stop{background:none;border:1px solid var(--line);color:var(--tx);border-radius:6px;padding:4px 10px;cursor:pointer}
main{padding:8px 20px 40px;max-width:1100px}h2{font-size:15px;margin:22px 0 8px;color:var(--mut);font-weight:600}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}
.c{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px 12px}
.c b{font-size:15px}.c .id{color:var(--mut);font-size:12px;margin-left:6px}
.row{display:flex;gap:6px;margin-top:8px}
.p{flex:1;border:1px solid var(--line);background:#24242a;color:var(--tx);border-radius:6px;padding:7px 4px;cursor:pointer;font:inherit;position:relative}
.p:hover{border-color:var(--ac)}.p.on{background:var(--ac);color:#0b1020;border-color:var(--ac)}
.p small{display:block;font-size:11px;opacity:.7}.p.w::after{content:"!";position:absolute;top:2px;right:6px;color:var(--warn);font-weight:700}
.p.on.w::after{color:#0b1020}
footer{color:var(--mut);font-size:12px;padding:0 20px 30px;max-width:1100px}
</style></head><body>
<header><h1>에코포비아 괴물 소리 · 챕터 괴물 ${M.creatures}마리 + 옛 괴물 ${M.legacyCreatures}마리 · ${M.files}개</h1>
<span id="now">버튼을 누르면 재생</span>
<label>볼륨 <input id="vol" type="range" min="0" max="1" step="0.05" value="0.6"></label>
<button class="stop" id="stop">정지 (Esc)</button></header>
<main id="m"></main>
<footer>음량: 괴성·변신 ${M.standard.targets.roar} · 특수·펼침·질척 ${M.standard.targets.special} · 걸음 ${M.standard.targets.step} LUFS, 트루피크 ≤ ${M.standard.truePeakMaxDbtp} dBTP. 「!」 = 문제 있는 소리(마우스를 올리면 이유). 출처 Freesound CC0 — CREDITS.md</footer>
<script>
const D=${JSON.stringify(data)};
const KN={roar:'괴성',step:'걸음',special:'특수',burst:'변신',unfold:'펼침',squelch:'질척'};const ORDER=Object.keys(KN);
const lab=x=>KN[x.k]+(x.b.match(/\d+$/)||[''])[0];
const m=document.getElementById('m'),now=document.getElementById('now'),vol=document.getElementById('vol');
const au=new Audio();au.preload='none';let cur=null;
const byCh={};for(const x of D)((byCh[x.g]=byCh[x.g]||{})[x.id]=byCh[x.g][x.id]||[]).push(x);
const gn=g=>parseInt(g)||99;
for(const ch of Object.keys(byCh).sort((a,b)=>gn(a)-gn(b))){
  const h=document.createElement('h2');h.textContent=ch==='옛 괴물'?'옛 괴물 (챕터 괴물 전, 스테이지 1~5 시절)':ch;m.appendChild(h);
  const g=document.createElement('div');g.className='grid';m.appendChild(g);
  for(const [id,xs] of Object.entries(byCh[ch])){
    const c=document.createElement('div');c.className='c';
    c.innerHTML='<b></b><span class="id"></span><div class="row"></div>';
    c.querySelector('b').textContent=xs[0].ko;c.querySelector('.id').textContent=id+' · '+(xs[0].role=='main'?'메인':xs[0].role=='sub'?'서브':xs[0].note);
    const row=c.querySelector('.row');
    for(const x of xs.slice().sort((a,b)=>ORDER.indexOf(a.k)-ORDER.indexOf(b.k)||a.b.localeCompare(b.b))){
      const b=document.createElement('button');b.className='p'+(x.n.length?' w':'');
      b.innerHTML=lab(x)+'<small>'+x.d+'초 · '+x.l+' LUFS</small>';
      b.title=x.file+'\\nFreesound '+x.fs+' · '+x.ti+' / '+x.a+(x.n.length?'\\n! '+x.n.join('\\n! '):'');
      b.onclick=()=>play(x,b);row.appendChild(b);}
    g.appendChild(c);}
}
function play(x,b){if(cur)cur.classList.remove('on');au.pause();au.src=x.f;au.volume=+vol.value;au.currentTime=0;au.play();cur=b;b.classList.add('on');now.textContent='▶ '+x.ko+' '+lab(x);}
au.onended=()=>{if(cur)cur.classList.remove('on');cur=null;now.textContent='버튼을 누르면 재생';};
function stop(){au.pause();au.onended();}
document.getElementById('stop').onclick=stop;document.addEventListener('keydown',e=>{if(e.key==='Escape')stop();});
vol.oninput=()=>au.volume=+vol.value;
</script></body></html>
`;
fs.writeFileSync(path.join(DEST, 'index.html'), html);
console.log('index.html', data.length, 'sounds');
