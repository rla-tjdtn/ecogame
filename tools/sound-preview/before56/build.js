// list.json + 깃 기록의 괴성 후보 → ../before56.html   (node build.js)
const fs = require('fs'), { execSync } = require('child_process');
const L = JSON.parse(fs.readFileSync('list.json', 'utf8'));
const cand = new Map();
for (const [c, t] of [['3a4cde3', '1차 후보'], ['abf1e28', '2차 후보(귀신 비명)'], ['c06ba3a', '3차 후보(찢어지는 비명)'], ['70e8f83', '4차 후보(사이렌)'], ['63c3514', '마지막 후보(외계인·웅웅, 게임에 남은 1~12번)']]) {
  const s = execSync(`git show ${c}:src/shared/Config.luau`, { encoding: 'utf8', maxBuffer: 1e8 });
  const b = s.slice(s.indexOf('Config.RealScreams = {')).split('\n}')[0];
  let n = 0; for (const ln of b.split('\n')) {
    const m = /\{ Id = (\d+), Start = ([\d.]+), Dur = ([\d.]+), Volume = ([\d.]+), Name = "([^"]+)"(?:, Layer = \{ Id = (\d+), Start = ([\d.]+), Dur = ([\d.]+), Volume = ([\d.]+), Delay = ([\d.]+))?/.exec(ln); if (!m) continue; n++;
    const key = m[1] + '/' + (m[6] || ''); if (cand.has(key) && c !== '63c3514') continue; 
    cand.set(key, { g: t, n, name: m[5], a: [+m[1], +m[2], +m[3], +m[4]], b: m[6] ? [+m[6], +m[7], +m[8], +m[9], +m[10]] : null });
  }
}
const mons = [...new Set(L.map(x => x.mon))].map(m => ({ m, s: L.filter(x => x.mon === m).map(x => ({ k: x.kind, f: x.file, t: x.name, fs: x.fs, by: (/by (.+)$/.exec(x.desc) || [])[1] })) }));
const data = {}; for (const x of L) if (x.file) data[x.file] = 'data:audio/mpeg;base64,' + fs.readFileSync(x.file).toString('base64');
const C = [...cand.values()], groups = [...new Set(C.map(c => c.g))].reverse();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let id = 0; const items = [];
const btn = (o, t, sub) => { items.push(o); return `<div class=c><button onclick="play(${id})" id=b${id}><b>${esc(t)}</b><small>${esc(sub)}</small></button><label><input type=checkbox data-n="${esc(o.label)}"> 고름</label></div>` + (id++, ''); };
const link = (o, t, sub) => `<div class=c><a target=_blank rel=noopener href="https://create.roblox.com/store/asset/${o.a[0]}"><b>${esc(t)} ↗</b><small>${esc(sub)}</small></a>${o.b ? `<a target=_blank rel=noopener href="https://create.roblox.com/store/asset/${o.b[0]}"><small>겹치는 비명 듣기 ↗</small></a>` : ''}<label><input type=checkbox data-n="${esc(o.label)}"> 고름</label></div>`;
let h = '';
for (const { m, s } of mons) h += `<h2>${esc(m)}</h2><div class=g>` + s.map(x => btn({ f: x.f, label: m + ' - ' + x.k, low: x.k.includes('낮게') }, x.k, `Freesound ${x.fs} · ${x.by}`)).join('') + '</div>';
h += '<h1>괴성 후보</h1><p>메인 괴물 괴성을 정할 때 만든 후보입니다. 누르면 Roblox 상점에서 들을 수 있습니다.</p>';
for (const g of groups) h += `<h2>${esc(g)}</h2><div class=g>` + C.filter(c => c.g === g).map(c => link({ a: c.a, b: c.b, label: g + ' ' + c.n + '번 ' + c.name }, `${c.n}번`, c.name + (g.startsWith('마지막') && c.n === 9 ? ' (설정에서 고른 것)' : ''))).join('') + '</div>';
fs.writeFileSync('../before56.html', `<!doctype html><html lang=ko><meta charset=utf-8><meta name=viewport content="width=device-width"><title>예전 괴물 소리</title><style>body{background:#111;color:#eee;font:16px/1.6 "Malgun Gothic",sans-serif;max-width:960px;margin:24px auto;padding:0 16px 110px}h1{margin-top:48px}h2{font-size:19px;margin:28px 0 8px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}.c{border:1px solid #444;border-radius:10px;background:#1b1b1b;display:flex;flex-direction:column}button{all:unset;cursor:pointer;padding:12px 14px;flex:1;border-radius:10px}button:focus-visible{outline:2px solid #fff}button b,button small,a b,a small{display:block}a{color:#eee;text-decoration:none;padding:12px 14px;flex:1}a:hover b{text-decoration:underline}small{color:#aaa}.on{background:#e9e9e9;color:#111}.on small{color:#333}.bad small{color:#fb8}label{padding:6px 14px 10px;color:#ccc;font-size:14px}#bar{position:fixed;left:0;right:0;bottom:0;background:#000;border-top:1px solid #444;padding:12px 16px;display:flex;gap:16px;align-items:center;justify-content:center}#bar button{flex:none;background:#eee;color:#111;padding:8px 16px}</style><h1 style="margin-top:0">예전 괴물 소리</h1><p>챕터 괴물 56종을 만들기 전 괴물 7종의 소리입니다. 누르면 재생됩니다. 다시 누르면 멈춥니다.</p>${h}<div id=bar><span id=st>0개 고름</span><button onclick="stop()">멈추기</button><button onclick="copy()">고른 소리 복사</button></div><script>
const D=${JSON.stringify(data)},I=${JSON.stringify(items)};let cur=[],ci=-1,tm=[];
function stop(){cur.forEach(a=>a.pause());tm.forEach(clearTimeout);cur=[];tm=[];if(ci>=0)document.getElementById('b'+ci).classList.remove('on');ci=-1}
function one(src,st,dur,vol,rate,done,bad){const a=new Audio();a.src=src;a.volume=vol;a.playbackRate=rate;a.preservesPitch=false;cur.push(a);a.onerror=bad;a.onended=done;a.onloadedmetadata=()=>{if(st)a.currentTime=st};a.play().then(()=>{if(dur)tm.push(setTimeout(()=>{a.pause();done()},dur*1000))}).catch(e=>{if(e.name!=='AbortError')bad()});}
function play(i){if(ci===i)return stop();stop();ci=i;const b=document.getElementById('b'+i),o=I[i];b.classList.add('on');const end=()=>{if(ci===i)stop()},bad=()=>{b.classList.add('bad');end()};
one(D[o.f],0,0,1,o.low?.7:1,end,bad)}
const K='before56',cb=[...document.querySelectorAll('input')];let sv=[];try{sv=JSON.parse(localStorage[K]||'[]')}catch{}
function upd(){const p=cb.filter(c=>c.checked).map(c=>c.dataset.n);document.getElementById('st').textContent=p.length+'개 고름';try{localStorage[K]=JSON.stringify(p)}catch{}return p}
cb.forEach(c=>{c.checked=sv.includes(c.dataset.n);c.onchange=upd});upd();
function copy(){navigator.clipboard.writeText(upd().join('\\n')).then(()=>document.getElementById('st').textContent='복사했어요',()=>prompt('복사하세요',upd().join(' / ')))}
</script></html>`);
console.log('items', items.length, 'mon', L.length, 'missing', L.filter(x => !x.file).map(x => x.mon + x.kind), 'cand', C.length);
