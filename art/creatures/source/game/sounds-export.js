// 괴물 소리 내보내기: 에코포비아 괴물 58마리(56종)의 괴성·걸음·특수 소리를 다른 게임에 그대로 쓸 수 있게
// 괴물마다 낱개 파일로 자르고, 모든 파일을 같은 기준으로 음량을 맞춰 art/sounds/monsters/ 에 정리한다.
//
//   node sounds-export.js           → art/sounds/monsters/<chNN>/<id>_<name>/{roar,step,special}.ogg
//                                      + manifest.json, manifest.csv, CREDITS.md
//   node sounds-export.js --meta    → Freesound 소리 페이지(제목·작성자·라이선스)를 다시 읽는다(캐시 무시)
//
// 원본: sounds.js 가 받아 둔 Freesound 미리듣기 out/sounds/raw/<freesound id>.mp3 (새로 받지 않는다).
// 옛 괴물(챕터 괴물 전, 스테이지 1~5 머리 모양 괴물·도플갱어·꽃괴물): 2026-11-22 에 Freesound 에서 받은 원본 파일을
//   out/sounds/legacy_raw/<id>__<작성자>__<제목>.wav|mp3|flac 에 두면 legacy/ 로 같은 기준으로 정리한다(LEGACY 표).
// 자르기는 sounds.js 와 같다(앞 무음 -45dB 제거 → 종류별 길이 → 끝 0.15초 페이드). 그 뒤
//   끝 무음(-50dB) 제거, 시작 5ms 페이드인, 모노 44.1kHz,
//   EBU R128(ITU-R BS.1770) 통합 음량을 종류별 목표에 맞춤 + 4배 오버샘플 리미터로 트루피크 제한, Ogg Vorbis q6.
// 소리는 절대 재생하지 않는다: 음량은 ffmpeg 의 loudnorm 분석(print_format=json)으로 파일만 재서 정한다.
// Freesound 메타데이터만 페이지(HTML)로 읽는다(소리 파일은 받지 않음). 결과는 _freesound_meta.json 에 캐시.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const HERE = __dirname, ROOT = path.resolve(HERE, '..', '..', '..', '..');
const MAP = JSON.parse(fs.readFileSync(path.join(HERE, 'sounds_map.json'), 'utf8'));
const PLAN = JSON.parse(fs.readFileSync(path.join(HERE, 'sounds_plan.json'), 'utf8'));
const RAW = path.join(HERE, 'out', 'sounds', 'raw'), OLDCLIP = path.join(HERE, 'out', 'sounds', 'clip');
const TMP = path.join(HERE, 'out', 'sounds', 'export_tmp'), LEGACY_RAW = path.join(HERE, 'out', 'sounds', 'legacy_raw');
const DEST = path.join(ROOT, 'art', 'sounds', 'monsters');
const METAF = path.join(DEST, '_freesound_meta.json');
for (const d of [TMP, DEST]) fs.mkdirSync(d, { recursive: true });

// 종류: 게임 안 이름(sounds_map) → 내보낼 파일 이름, 자를 길이(sounds.js CUT 과 같다), 목표 음량
const KIND = {
  scream: { file: 'roar', lufs: -16 },   // 괴성: 가장 크게(원래 게임 loudnorm 기준 -16 과 같음)
  special: { file: 'special', lufs: -18 }, // 특수 동작(뼈 꺾임·속삭임 등): 괴성보다 2 LU 작게
  steps: { file: 'step', lufs: -20 },    // 걸음: 자주 반복되므로 괴성보다 4 LU 작게
  // 옛 괴물에만 있는 종류
  burst: { file: 'burst', lufs: -16 },   // 도플갱어 변신(살 찢어짐·뼈): 괴성만큼
  unfold: { file: 'unfold', lufs: -18 }, // 꽃괴물 꽃잎 펼치기: 특수와 같게
  squelch: { file: 'squelch', lufs: -18 }, // 꽃괴물 질척: 특수와 같게
};
// 옛 괴물(Config.MonsterVoices "1"~"5", Doppel, Flower). 자르는 길이는 그때 게임의 Config.VoiceMix Cut(초).
// 어떤 파일이 어떤 에셋이었는지는 2026-11-22 Roblox 업로드 기록(에셋 이름 SonarMaze S1 Scream 등)과 Config 의 에셋 id 로 맞췄다.
const LCUT = { scream: 3.5, steps: 1.2, special: 2.5, burst: 2.5, unfold: 1.3, squelch: 1.0 };
const LEGACY = [
  { id: 'v1', en: 'triangle', ko: '삼각', note: '스테이지 1 머리 모양 괴물', sounds: [['scream', 580320, 120058293974831], ['steps', 221650, 76678088411883], ['special', 134025, 76493509944508]] },
  { id: 'v2', en: 'square', ko: '사각', note: '스테이지 2 머리 모양 괴물', sounds: [['scream', 725210, 105287149316706], ['steps', 277585, 79801539256457], ['steps', 502504, 128595779168447], ['special', 389679, 114002785847325]] },
  { id: 'v3', en: 'circle', ko: '원', note: '스테이지 3 머리 모양 괴물', sounds: [['scream', 565024, 116389741993620], ['steps', 208654, 134919568490352], ['special', 445987, 83953676554672]] },
  { id: 'v4', en: 'star', ko: '별', note: '스테이지 4 머리 모양 괴물', sounds: [['scream', 837799, 78248585425234], ['steps', 721601, 137748804042134]] },
  { id: 'v5', en: 'hexagon', ko: '육각', note: '스테이지 5 머리 모양 괴물', sounds: [['scream', 518297, 123342966944903], ['steps', 521869, 119059498928351]] },
  { id: 'doppel', en: 'doppelganger', ko: '도플갱어', note: '플레이어 모습으로 변신하는 괴물', sounds: [['scream', 673427, 111740849904916], ['burst', 565949, 85832788832876], ['burst', 541081, 74039555089610]],
    skip: [[674045, '지직 괴성: Roblox 오디오 검토에서 거절됨(계정 제재 위험이 있어 내보내지 않음)']] },
  { id: 'flower', en: 'flowermonster', ko: '꽃괴물', note: '꽃잎을 펼치는 괴물', sounds: [['scream', 467695, 74933650585675], ['special', 763382, 132007379899903], ['unfold', 422622, 103473951609932], ['squelch', 649982, 125203001018778], ['steps', 208654, 134919568490352]] },
];
const CUT = { onset: .8, short: 1.5, long: 3 };
const TP = -1.0;           // 트루피크 상한(dBTP)
const LIMIT_AT = TP - 1.0; // 리미터는 1dB 더 낮게(Vorbis 인코딩·오버샘플 되돌림에서 생기는 넘침 여유)
const MAX_LIMIT = 10;      // 리미터가 꼭대기를 깎는 양의 상한(dB). 더 깎아야 하면 목표보다 작게 둔다
const MAX_GAIN = 40;       // 이보다 더 키워야 하는 소리는 목표보다 작게 둔다(dB). +30dB 넘게 키운 소리는 notes 에 표시(잡음도 커짐)
const TOL = 0.5;           // 목표 음량 허용 오차(LU)

// 폴더 이름용 영문 이름(영문·숫자만)
const EN = {
  k1h1: 'chestgate', k1h2: 'spine', k1s1: 'twohead', k1s2: 'tree',
  k2h1: 'hook', k2h2: 'showcase', k2s1: 'fivefingers', k2s2: 'scissors',
  k3h1: 'swollen', k3h2: 'waterweed', k3s1: 'maw', k3s2: 'sevenstars',
  k4h1: 'headnurse', k4h2: 'surgicallamp', k4h3: 'lung', k4s1: 'wheel', k4s2: 'backcrawler', k4s3: 'flippedpatient', k4s4: 'merged',
  k5h1: 'guide', k5h2: 'spiral', k5s1: 'crouched', k5s2: 'wedged', k5s3: 'listener',
  k6h1: 'ballroom', k6h2: 'bellboy', k6h3: 'manager', k6s1: 'suitcase', k6s2: 'half', k6s3: 'bathtub', k6s4: 'wetguest',
  k7h1: 'hallchild', k7h2: 'stool', k7h3: 'handraiser', k7h4: 'seeker', k7s1: 'anatomymodel', k7s2: 'chalkboard', k7s3: 'organ',
  k8h1: 'rabbit', k8h2: 'rabbitteacher', k8h3: 'slide', k8s1: 'rags', k8s2: 'rockinghorse', k8s3: 'mobile', k8s4: 'bigdoll',
  k9h1: 'tallman', k9h2: 'runover', k9h3: 'crushed', k9s1: 'undercar', k9s2: 'cover', k9s3: 'headlight', k9s4: 'bonnet',
  k10h1a: 'openeyeA', k10h1b: 'openeyeB', k10h1c: 'openeyeC', k10s1: 'afterimage', k10s2: 'fullhouse', k10s3: 'projectionist',
};

const sleep = ms => new Promise(r => setTimeout(r, ms));
const ff = args => execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], { stdio: 'pipe' }).toString();
const dur = f => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const r2 = x => Math.round(x * 100) / 100;

// 음량 재기(파일 분석만). BS.1770 은 400ms 블록으로 재므로 1.2초보다 짧은 소리는 같은 소리를 이어 붙여 잰다.
function measure(f) {
  const d = dur(f), loops = d < 1.2 ? Math.ceil(1.2 / d) - 1 : 0;
  const args = ['-hide_banner', '-nostats', ...(loops ? ['-stream_loop', String(loops)] : []), '-i', f,
    '-af', 'loudnorm=I=-16:TP=-1:print_format=json', '-f', 'null', '-'];
  const out = require('child_process').spawnSync('ffmpeg', args).stderr.toString();
  const j = JSON.parse(out.slice(out.lastIndexOf('{'), out.lastIndexOf('}') + 1));
  return { lufs: parseFloat(j.input_i), tp: parseFloat(j.input_tp), dur: d };
}

async function freesoundMeta(id, cache, force) {
  if (cache[id] && !force) return cache[id];
  const r = await fetch('https://freesound.org/s/' + id + '/', { headers: { 'User-Agent': 'Mozilla/5.0' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  const html = await r.text();
  const url = r.url, author = (url.match(/\/people\/([^/]+)\/sounds\/\d+/) || [])[1] || null;
  let title = (html.match(/property="og:title" content="([^"]*)"/) || [])[1] || null;
  if (title && author && title.endsWith(' by ' + author)) title = title.slice(0, -(' by ' + author).length);
  const lic = html.match(/title="Go to the full license text" href="([^"]+)"[^>]*>([^<]+)</);
  const m = { id, ok: r.ok, url, title: title && title.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"'), author,
    licenseName: lic ? lic[2].trim() : null, licenseUrl: lic ? lic[1] : null, checked: new Date().toISOString().slice(0, 10) };
  m.cc0 = !!(m.licenseUrl && /publicdomain\/zero\/1\.0/.test(m.licenseUrl));
  cache[id] = m;
  fs.writeFileSync(METAF, JSON.stringify(cache, null, 1));
  await sleep(1000);
  return m;
}

(async () => {
  const force = process.argv.includes('--meta');
  const cache = fs.existsSync(METAF) ? JSON.parse(fs.readFileSync(METAF, 'utf8')) : {};
  const chOf = id => Number(id.match(/^k(\d+)/)[1]);
  const items = [], excluded = [], jobs = [];
  // 1) 할 일 목록: 챕터 괴물(sounds_map) + 옛 괴물(LEGACY)
  for (const [id, picks] of Object.entries(MAP.picks)) {
    const c = chOf(id), en = EN[id];
    if (!en || !/^[A-Za-z0-9]+$/.test(en)) throw new Error('영문 이름 없음: ' + id);
    const pack = MAP.packs[c];
    for (const kind of ['scream', 'steps', 'special']) {
      const p = picks[kind]; if (!p) { excluded.push({ creatureId: id, kind, reason: 'sounds_map 에 소리 없음' }); continue; }
      const idx = pack && pack.index[id] && pack.index[id][kind];
      jobs.push({ id, kind, file: KIND[kind].file, dirRel: 'ch' + String(c).padStart(2, '0') + '/' + id + '_' + en,
        base: { creatureId: id, nameKo: PLAN[id].name, nameEn: en, chapter: c, group: c + '장', role: /h/.test(id.replace(/^k\d+/, '')) ? 'main' : 'sub' },
        raw: path.join(RAW, p.fs + '.mp3'), len: CUT[PLAN[id][kind].cut] || 1.5, fs: p.fs, q: p.q, oldClip: path.join(OLDCLIP, id + '_' + kind + '.wav'),
        game: idx ? { pack: pack.file, robloxAssetId: pack.assetId || null, start: idx.start, length: idx.dur } : null });
    }
  }
  const legacyFiles = fs.existsSync(LEGACY_RAW) ? fs.readdirSync(LEGACY_RAW) : [];
  for (const L of LEGACY) {
    const n = {};
    const base = { creatureId: L.id, nameKo: L.ko, nameEn: L.en, chapter: null, group: '옛 괴물', role: 'legacy', legacyNote: L.note };
    const key = L.id === 'doppel' ? 'Doppel' : L.id === 'flower' ? 'Flower' : L.id.slice(1);
    for (const [kind, fsid, asset] of L.sounds) {
      n[kind] = (n[kind] || 0) + 1;
      const f = legacyFiles.find(x => x.startsWith(fsid + '__'));
      jobs.push({ id: L.id, kind, file: KIND[kind].file + (n[kind] > 1 ? n[kind] : ''), dirRel: 'legacy/' + L.id + '_' + L.en, base,
        raw: f ? path.join(LEGACY_RAW, f) : path.join(LEGACY_RAW, fsid + '__(없음)'), len: LCUT[kind], fs: String(fsid), q: null, oldClip: null,
        game: { robloxAssetId: asset, config: 'Config.MonsterVoices["' + key + '"].' + kind[0].toUpperCase() + kind.slice(1) + '[' + n[kind] + ']', cutSec: LCUT[kind] } });
    }
    for (const [fsid, why] of L.skip || []) excluded.push({ ...base, freesoundId: String(fsid), reason: why });
  }
  // 원본 파일이 바이트까지 같거나 Freesound 번호가 같은 소리 찾기
  const md5 = f => require('crypto').createHash('md5').update(fs.readFileSync(f)).digest('hex'), same = {};
  for (const j of jobs) if (fs.existsSync(j.raw)) for (const k of ['md5:' + md5(j.raw), 'fs:' + j.fs]) (same[k] = same[k] || []).push(j);
  const dupOf = j => [...new Set(Object.values(same).filter(g => g.length > 1 && g.includes(j)).flat())].filter(x => x !== j);

  // 2) 하나씩 처리
  for (const J of jobs) {
    const { id, kind, base, raw, len, game } = J, p = { fs: J.fs, q: J.q };
    const dir = path.join(DEST, ...J.dirRel.split('/'));
    {
      const K = { ...KIND[kind], file: J.file };
      if (!fs.existsSync(raw)) { excluded.push({ ...base, kind: J.file, freesoundId: p.fs, reason: '원본 파일 없음(' + path.relative(ROOT, raw) + ')' }); continue; }
      let meta;
      try { meta = await freesoundMeta(p.fs, cache, force); } catch (e) { meta = { id: p.fs, ok: false, error: e.message }; }
      const src = { freesoundId: p.fs, title: meta.title || null, author: meta.author || null, license: meta.licenseName || null, licenseUrl: meta.licenseUrl || null,
        url: 'https://freesound.org/s/' + p.fs + '/', pageUrl: meta.url || null, searchQuery: p.q, checked: meta.checked || null };
      if (!meta.ok || !meta.cc0) { excluded.push({ ...base, ...src, reason: !meta.ok ? '출처 확인 불가(페이지 읽기 실패)' : '라이선스가 CC0 아님: ' + meta.licenseName }); continue; }

      // 1) 자르기(sounds.js 와 같은 구간) + 끝 무음 제거
      const t1 = path.join(TMP, `${id}_${J.file}_a.wav`), t2 = path.join(TMP, `${id}_${J.file}_b.wav`);
      ff(['-i', raw, '-af', `silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:${len},areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse`, '-ac', '1', '-ar', '44100', '-c:a', 'pcm_f32le', t1]);
      const d1 = dur(t1), fo = Math.min(0.15, d1 / 3);
      ff(['-i', t1, '-af', `afade=t=in:d=0.005,afade=t=out:st=${Math.max(0, d1 - fo).toFixed(3)}:d=${fo.toFixed(3)}`, '-c:a', 'pcm_f32le', t2]);
      const before = measure(t2);
      const inGame = J.oldClip && fs.existsSync(J.oldClip) ? measure(J.oldClip) : null;

      // 2) 음량 맞추기: 이득 → 4배 오버샘플 리미터 → 다시 재서 모자라면 이득 보정. 시도 중 목표에 가장 가까운 결과를 쓴다.
      //    리미터가 꼭대기를 MAX_LIMIT dB 넘게 깎아야 하는 순간 소리(뼈 꺾임·클릭)는 찌그러지므로 더 키우지 않고 목표보다 작게 둔다.
      fs.mkdirSync(dir, { recursive: true });
      const out = path.join(dir, K.file + '.ogg'), tryF = path.join(TMP, `${id}_${J.file}_try.ogg`);
      const lim = Math.pow(10, LIMIT_AT / 20).toFixed(4);
      const gainCap = Math.min(MAX_GAIN, LIMIT_AT - before.tp + MAX_LIMIT), capWhy = gainCap < MAX_GAIN ? 'limit' : 'gain';
      let gain = K.lufs - before.lufs, best = null, capped = false;
      for (let it = 0; it < 6; it++) {
        if (gain >= gainCap) { gain = gainCap; capped = true; }
        ff(['-i', t2, '-af', `volume=${gain.toFixed(2)}dB,aresample=176400,alimiter=limit=${lim}:attack=1:release=10:level=false,aresample=44100`,
          '-ac', '1', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '6', '-map_metadata', '-1', tryF]);
        const m = measure(tryF), err = Math.abs(m.lufs - K.lufs);
        if (!best || err < best.err) { best = { ...m, err, gain, capped, limited: before.tp + gain > LIMIT_AT }; fs.copyFileSync(tryF, out); }
        if (err <= TOL || (capped && m.lufs < K.lufs)) break;
        capped = false;
        gain += K.lufs - m.lufs;
      }
      const after = best; gain = best.gain; const limited = best.limited;
      const notes = [];
      if (after.lufs < K.lufs - TOL && best.capped) notes.push(capWhy === 'limit'
        ? `순간적으로 튀는 소리라 리미터를 ${MAX_LIMIT}dB 넘게 걸지 않으려고 목표보다 ${r2(K.lufs - after.lufs)} LU 작게 둠`
        : `원본이 너무 작아 이득 상한 +${MAX_GAIN}dB 에서 멈춤(목표보다 ${r2(K.lufs - after.lufs)} LU 작음)`);
      else if (Math.abs(after.lufs - K.lufs) > TOL) notes.push(`목표 음량과 ${r2(after.lufs - K.lufs)} LU 차이`);
      if (after.tp > TP + 0.05) notes.push('트루피크가 상한보다 높음');
      if (after.dur < 0.3) notes.push('아주 짧은 소리(원본이 짧음)');
      if (gain > 30) notes.push(`원본이 매우 작아 +${Math.round(gain)}dB 키움(바닥 잡음도 커짐)`);
      for (const d of dupOf(J)) notes.push(d.fs === J.fs ? `같은 Freesound 소리(${d.fs})를 ${d.id} ${d.file} 에도 씀` : `원본 소리가 ${d.id} ${d.file}(Freesound ${d.fs})와 똑같음`);
      items.push({
        file: path.relative(DEST, out).split(path.sep).join('/'), ...base, kind: J.file.replace(/\d+$/, ''), gameKind: kind,
        durationSec: r2(after.dur), sampleRate: 44100, channels: 1, format: 'ogg/vorbis q6',
        targetLufs: K.lufs, lufs: r2(after.lufs), truePeakDbtp: r2(after.tp), gainDb: r2(gain), limited,
        before: { lufs: r2(before.lufs), truePeakDbtp: r2(before.tp), durationSec: r2(before.dur) },
        inGameClip: inGame ? { lufs: r2(inGame.lufs), truePeakDbtp: r2(inGame.tp), durationSec: r2(inGame.dur) } : null,
        source: src, game, notes,
      });
      console.log(id, J.file, p.fs, `${r2(before.lufs)} → ${r2(after.lufs)} LUFS, TP ${r2(after.tp)}, ${r2(after.dur)}s`, notes.join('; '));
    }
  }

  const range = (arr, f) => { const v = arr.map(f).filter(Number.isFinite); return v.length ? [r2(Math.min(...v)), r2(Math.max(...v))] : null; };
  const stats = {};
  for (const k of Object.values(KIND)) {
    const a = items.filter(i => i.kind === k.file);
    if (!a.length) continue;
    stats[k.file] = { count: a.length, targetLufs: k.lufs, afterLufs: range(a, i => i.lufs), afterTruePeak: range(a, i => i.truePeakDbtp),
      beforeRawLufs: range(a, i => i.before.lufs), inGameClipLufs: range(a, i => i.inGameClip && i.inGameClip.lufs), durationSec: range(a, i => i.durationSec) };
  }
  const manifest = {
    title: 'Echophobia monster sounds (normalized)', generated: new Date().toISOString().slice(0, 10), generator: 'art/creatures/source/game/sounds-export.js',
    creatures: new Set(items.filter(i => i.chapter).map(i => i.creatureId)).size, legacyCreatures: new Set(items.filter(i => !i.chapter).map(i => i.creatureId)).size, files: items.length,
    standard: { method: 'EBU R128 / ITU-R BS.1770 integrated loudness (ffmpeg loudnorm analysis)', targets: Object.fromEntries(Object.values(KIND).map(k => [k.file, k.lufs])),
      truePeakMaxDbtp: TP, tolerance: TOL, sampleRate: 44100, channels: 1, format: 'Ogg Vorbis q6',
      trim: 'leading silence < -45 dBFS and trailing < -50 dBFS removed, 5 ms fade-in, up to 150 ms fade-out', shortClipMeasure: 'clips < 1.2 s are measured looped to >= 1.2 s' },
    stats, excluded, items,
  };
  fs.writeFileSync(path.join(DEST, 'manifest.json'), JSON.stringify(manifest, null, 1));
  const cols = ['file', 'creatureId', 'nameKo', 'nameEn', 'chapter', 'role', 'kind', 'durationSec', 'targetLufs', 'lufs', 'truePeakDbtp', 'gainDb', 'limited',
    'freesoundId', 'title', 'author', 'license', 'url', 'gamePack', 'gameStart', 'gameLength', 'notes'];
  const q = v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const rows = items.map(i => [i.file, i.creatureId, i.nameKo, i.nameEn, i.chapter, i.role, i.kind, i.durationSec, i.targetLufs, i.lufs, i.truePeakDbtp, i.gainDb, i.limited,
    i.source.freesoundId, i.source.title, i.source.author, i.source.license, i.source.url, i.game && i.game.pack, i.game && i.game.start, i.game && i.game.length, i.notes.join('; ')].map(q).join(','));
  fs.writeFileSync(path.join(DEST, 'manifest.csv'), '﻿' + [cols.join(','), ...rows].join('\n') + '\n');
  // 출처 목록(CC0 는 표기 의무가 없지만 고마움 표시·추적용)
  const credits = ['# Credits — Echophobia monster sounds', '', 'All sounds are from Freesound and released under Creative Commons 0 (public domain dedication). Attribution is not required; listed for reference.', '',
    '| File | Freesound | Title | Author | License |', '|---|---|---|---|---|',
    ...items.map(i => `| ${i.file} | [${i.source.freesoundId}](${i.source.url}) | ${(i.source.title || '').replace(/\|/g, '\\|')} | ${i.source.author} | ${i.source.license} |`)];
  fs.writeFileSync(path.join(DEST, 'CREDITS.md'), credits.join('\n') + '\n');
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('\n', JSON.stringify(stats, null, 1), '\nexcluded:', excluded.length, JSON.stringify(excluded));
})();
