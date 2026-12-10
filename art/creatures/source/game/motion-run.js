// 특징 동작 한 번에: 뼈는 올린 메시 그대로(KEEPBONES) → 프레임 다시 → 움직임 검사 → 미리보기(_anim.png 걷기·추격, _seq.png 대기·덮침)
//   node motion-run.js k1h1 [k1h2 ...]   (Edge 헤드리스를 쓰므로 일반 PowerShell 에서, 샌드박스 밖)
//   BASE=1: 먼저 특징 동작을 끈 기준(<id>base)도 만들어 검사 → 늘어남·튐이 특징 동작 때문에 새로 생겼는지 비교
//   KEEPBONES 값(예전 동작 층)은 motion/keep.json 에 괴물별로 적혀 있다. 안 맞으면 다른 값을 차례로 해 본다.
//   어느 값으로도 뼈가 올린 메시와 같지 않으면 멈춘다(그 괴물은 메시를 다시 올려야 함 — 공용 담당에게)
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const KEEP = JSON.parse(fs.readFileSync(path.join(__dirname, 'motion', 'keep.json'), 'utf8').replace(/^﻿/, ''));
const NL = String.fromCharCode(10);
const rig = (id, env) => spawnSync('node', ['rig.js', id], { cwd: __dirname, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 26 });
// 기본: 새 뼈(특징 동작·팔 흔들기·신발 같이 돌리기까지 넣고 뼈를 다시 나눔 → 메시를 다시 올려야 함, 공용 담당이 올린다)
// KEEP=1: 예전처럼 올린 메시 뼈 그대로(프레임만) — keep.json 값부터 해 본다
for (const id of process.argv.slice(2)) {
  let r, out = '', kb = '';
  if (process.env.KEEP) {
    const VARS = [...new Set([KEEP[id], '1', '{"feature":0}', '{"feature":0,"swing":0}', '{"feature":0,"footwin":0}'].filter(Boolean))];
    for (kb of VARS) { r = rig(id, { KEEPBONES: kb, MAMT: '{}' }); out = (r.stdout || '') + (r.stderr || ''); if (r.status !== 3) break; }
  } else { r = rig(id, { KEEPBONES: '', MAMT: '{}' }); out = (r.stdout || '') + (r.stderr || ''); }
  if (r.status) { console.log(out.split(NL).filter(l => /bones|KEEPBONES|Error|rror/.test(l)).join(NL)); console.log(id, r.status === 3 ? '뼈가 올린 메시와 달라 멈춤' : 'rig 실패'); continue; }
  if (process.env.BASE) {
    fs.copyFileSync(path.join(__dirname, 'out', 'mesh', id + '_anim.json'), path.join(__dirname, 'out', 'mesh', id + '_tmp.json'));
    const r0 = rig(id, { KEEPBONES: kb, MAMT: '{"feature":0}' }); // (기준: 특징 동작만 끔 — 뼈도 그에 맞게 다시 나눔)
    if (!r0.status) { fs.copyFileSync(path.join(__dirname, 'out', 'mesh', id + '_anim.json'), path.join(__dirname, 'out', 'mesh', id + 'base_anim.json')); console.log('기준(특징 동작 끔):', spawnSync('node', ['qa-motion.js', id + 'base'], { cwd: __dirname, encoding: 'utf8', env: { ...process.env, STRDBG: '' } }).stdout.trim().split(NL)[0]); }
    // (기준 계산이 CreatureRigs/<id>.luau 를 덮어썼으므로 특징 동작 판으로 다시)
    r = rig(id, { KEEPBONES: kb, MAMT: '{}' }); out = (r.stdout || '') + (r.stderr || '');
    fs.rmSync(path.join(__dirname, 'out', 'mesh', id + '_tmp.json'), { force: true });
  }
  console.log(out.split(NL).filter(l => /bones|jump|QA p90|Error/.test(l)).join(NL));
  console.log(spawnSync('node', ['qa-motion.js', id], { cwd: __dirname, encoding: 'utf8' }).stdout.trim());
  spawnSync('node', ['animview.js', id], { cwd: __dirname, env: { ...process.env, SEQ: '', OUT: '', ATKV: '', CROP: '' } });
  spawnSync('node', ['animview.js', id], { cwd: __dirname, env: { ...process.env, SEQ: '1', OUT: '_seq', ATKV: '', CROP: '' } });
  console.log(id, 'view', path.join(__dirname, 'out', 'mesh', id + '_anim.png'));
}
