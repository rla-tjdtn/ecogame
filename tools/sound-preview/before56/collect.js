// 챕터 괴물 56종 이전의 괴물 소리: Roblox 에셋 설명에 적힌 Freesound CC0 번호를 찾아 원본 미리듣기를 sounds/ 에 받고 list.json 을 만든다
const fs = require('fs'), path = require('path');
const V = [
  ['삼각 괴물', [['괴성', 120058293974831], ['걸음', 76678088411883], ['멈칫(머리 돌 때 뼈)', 76493509944508]]],
  ['사각 괴물', [['괴성', 105287149316706], ['걸음 1', 79801539256457], ['걸음 2', 128595779168447], ['멈칫(상체 꺾임)', 114002785847325]]],
  ['원 괴물', [['괴성', 116389741993620], ['걸음(손톱 톡톡)', 134919568490352], ['멈칫(씹기)', 83953676554672]]],
  ['별 괴물', [['괴성', 78248585425234], ['걸음(쿵)', 137748804042134]]],
  ['육각 괴물', [['괴성', 123342966944903], ['걸음(곤충)', 119059498928351]]],
  ['도플갱어', [['괴성', 111740849904916], ['예전 괴성(Roblox 검토 거절)', 102508063645161], ['변신 1(살 찢어짐)', 85832788832876], ['변신 2(뼈)', 74039555089610]]],
  ['꽃괴물', [['괴성', 74933650585675], ['깨어날 때(쉿)', 132007379899903], ['꽃잎 펼침', 103473951609932], ['질척', 125203001018778], ['걸음(원 괴물과 같은 소리를 낮게)', 134919568490352]]],
];
const sl = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const out = [];
  for (const [mon, items] of V) for (const [kind, id] of items) {
    const e = { mon, kind, id }; out.push(e);
    try {
      const d = await (await fetch(`https://economy.roblox.com/v2/assets/${id}/details`)).json();
      e.name = d.Name; e.desc = d.Description; const m = /Freesound\s+CC0\s+(\d+)/i.exec(d.Description || '') || /(\d{4,7}) by/.exec(d.Description || '');
      if (m) {
        e.fs = m[1]; const h = await (await fetch(`https://freesound.org/s/${e.fs}/`, { headers: { 'User-Agent': 'Mozilla/5.0' } })).text();
        e.cc0 = /publicdomain\/zero|Creative Commons 0/.test(h);
        e.title = (/<title>([^<]*)/.exec(h) || [])[1];
        const u = h.split(/["' ]/).filter(s => s.startsWith("https://cdn.freesound.org/previews/") && s.includes("/" + e.fs + "_") && s.endsWith("q.mp3"));
        if (u.length && e.cc0) { const f = `sounds/${e.fs}.mp3`; if (!fs.existsSync(f)) { const r = await fetch(u[0].replace("-lq", "-hq")); if (!r.ok) throw Error('mp3 ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); } e.file = f; }
      }
    } catch (x) { e.err = String(x); }
    console.log(mon, '|', kind, '|', e.name, '|', e.desc, '|', e.cc0, '|', e.file || e.err || 'NO'); await sl(900);
  }
  fs.writeFileSync('list.json', JSON.stringify(out, null, 1));
})();
