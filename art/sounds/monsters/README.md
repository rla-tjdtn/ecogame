# 에코포비아 괴물 소리 (음량 맞춤판)

에코포비아 챕터 괴물 **58마리(56종, 10장 '뜬눈'은 A·B·C 세 마리가 소리만 다름)** 의 괴성·걸음·특수 동작 소리를
괴물마다 낱개 파일로 잘라, 같은 기준으로 음량을 맞춘 폴더입니다. 다른 게임에 그대로 가져다 쓸 수 있습니다.
챕터 괴물을 만들기 전(스테이지 1~5 시절)의 **옛 괴물 7마리**(삼각·사각·원·별·육각 머리 괴물, 도플갱어, 꽃괴물) 소리 22개(서로 다른 원본 21개)도
`legacy/` 에 같은 기준으로 넣었습니다(아래 '옛 괴물').

**들어 보기: [index.html](index.html) 을 브라우저로 열고 버튼을 누르면 바로 재생됩니다**(소리가 페이지 안에 들어 있어 파일 하나로 동작).

- 원본: Freesound 의 **CC0(퍼블릭 도메인)** 소리 미리듣기. 소리마다 Freesound 페이지에서 라이선스를 다시 확인했습니다
  (`manifest.json` 의 `source.license`, `source.checked`). CC0 가 아니거나 출처를 확인할 수 없는 소리는 넣지 않고
  `manifest.json` 의 `excluded` 에 적습니다.
- CC0 는 출처 표기 의무가 없지만, 추적용으로 [CREDITS.md](CREDITS.md) 에 작성자·제목을 남겨 두었습니다.

## 폴더 구조

```
art/sounds/monsters/
  README.md            ← 이 문서
  manifest.json        ← 파일마다 괴물·종류·길이·음량·출처·원래 게임 구간(아래 '필드')
  manifest.csv         ← 같은 내용 표(엑셀용, UTF-8 BOM)
  CREDITS.md           ← Freesound 출처 목록
  _freesound_meta.json ← Freesound 페이지에서 읽은 제목·작성자·라이선스 캐시
  ch01/
    k1h1_chestgate/    ← <괴물 id>_<영문 이름>
      roar.ogg         ← 괴성(쫓아올 때)
      step.ogg         ← 걸음 한 번
      special.ogg      ← 특수 동작(소리를 듣고 멈칫할 때: 뼈 꺾임, 속삭임 등)
    k1h2_spine/ ...
  ch02/ ... ch10/
  legacy/              ← 옛 괴물(챕터 괴물 전)
    v1_triangle/ v2_square/ v3_circle/ v4_star/ v5_hexagon/   ← 스테이지 1~5 머리 모양 괴물
    doppel_doppelganger/  ← roar, burst(살 찢어짐), burst2(뼈 우두둑)
    flower_flowermonster/ ← roar, special(쉿), unfold(꽃잎 펼침), squelch(질척), step
  index.html           ← 클릭해서 듣는 페이지
```

- 괴물 id: `k<장><h|s><번호>` — `h` = 메인 괴물(구역을 돌며 쫓아옴), `s` = 서브 괴물(자기 자리를 지킴).
- 파일 이름·폴더 이름은 영문·숫자만 씁니다. 한국어 이름은 `manifest.json` 의 `nameKo`.

## 음량 기준("고르게")

| 항목 | 기준 |
|---|---|
| 측정 방식 | EBU R128 / ITU-R BS.1770 통합 음량(LUFS), ffmpeg `loudnorm` 분석으로 **파일만** 측정(재생하지 않음) |
| 괴성 `roar` | **-16 LUFS** (원래 게임이 쓰던 loudnorm 기준과 같음) |
| 특수 `special` | **-18 LUFS** (괴성보다 2 LU 작게) |
| 걸음 `step` | **-20 LUFS** (자주 반복되므로 괴성보다 4 LU 작게) |
| 허용 오차 | ±0.5 LU |
| 트루피크 | **-1.0 dBTP 이하** — 4배 오버샘플 후 리미터(-2.0 dBFS, 어택 1ms·릴리스 10ms)로 제한 |
| 리미터 상한 | 꼭대기를 **10 dB** 넘게 깎아야 목표에 닿는 소리는 더 키우지 않음(찌그러짐 방지) |
| 이득 상한 | **+40 dB** (+30 dB 넘게 키운 소리는 바닥 잡음이 커질 수 있어 `notes` 에 표시) |
| 앞뒤 무음 | 앞은 -45 dBFS 아래, 뒤는 -50 dBFS 아래를 잘라냄. 시작 5ms 페이드인, 끝 최대 150ms 페이드아웃 |
| 형식 | Ogg Vorbis q6, **모노, 44.1 kHz** (메타데이터 제거) |
| 길이 | 원래 게임과 같은 자르기: `sounds_plan.json` 의 cut 값(onset 0.8초 · short 1.5초 · long 3초, 대개 괴성 3초 · 특수 1.5초 · 걸음 0.8초). 원본이 더 짧으면 그 길이 |

- BS.1770 은 400ms 단위로 재므로 **1.2초보다 짧은 소리는 같은 소리를 이어 붙여 1.2초 이상으로 만든 뒤** 잽니다.
  (걸음처럼 한 번 '쿵' 하는 소리도 같은 잣대로 비교되게)
- 걸음·뼈 소리처럼 순간적으로 튀는 소리는 목표 음량까지 키우면 리미터가 꼭대기를 눌러 줍니다(`manifest.json` 의 `limited: true`).
- 그래도 목표에 못 닿는 소리(딱딱 튀는 소리가 계속 이어지는 것)는 **피크가 상한(약 -2 dBTP)에 닿을 때까지만** 키웠습니다.
  LUFS 는 이런 소리를 실제 들리는 것보다 작게 재므로, 숫자는 목표보다 작아도 귀로는 크게 차이 나지 않는 편입니다.
  어느 파일인지는 아래 '문제 있는 소리'와 `notes` 에 있습니다.
- 측정 결과 범위(전후)는 아래 '측정 결과'와 `manifest.json` 의 `stats` 에 있습니다.

## 다른 게임에 넣는 방법

### Roblox
1. `.ogg` 를 Studio 의 Asset Manager(또는 Open Cloud Assets API)로 오디오 에셋으로 올립니다.
   파일이 174개라 하나씩 올리면 업로드 한도에 걸릴 수 있으니, 필요한 괴물만 올리거나 챕터별로 이어 붙여
   한 에셋으로 올린 뒤 `Sound.PlaybackRegion` 으로 구간 재생하는 원래 방식을 써도 됩니다(아래 대응표).
2. 음량이 이미 종류별로 맞춰져 있으니 `Sound.Volume` 은 종류마다 같은 값(예: 모두 0.5)으로 두고,
   거리감은 `RollOffMinDistance`/`RollOffMaxDistance` 로만 조절하면 됩니다.
3. 원래 게임의 설정값(참고): 괴성 거리 150 스터드(가까이 15), 걸음 거리 120(가까이 10),
   `Config.VoiceMix` 볼륨 괴성 1.0 · 걸음 0.7 · 특수 0.9, 괴성엔 `MonsterLoudness` 2.5 를 더 곱함.
   이 폴더는 음량 차이를 파일에 이미 넣었으므로 VoiceMix 를 다시 곱하면 걸음이 두 번 작아집니다.

### Unity / Godot / Unreal 등
- Unity: `.ogg` 를 Assets 에 넣고 Load Type = Decompress On Load(짧은 소리), Force To Mono 는 이미 모노라 불필요.
  3D 소리는 AudioSource 의 Spatial Blend = 1.
- Godot: `.ogg` 를 그대로 가져오면 `AudioStreamOggVorbis`. 걸음은 Loop 를 끄고 `AudioStreamPlayer3D` 로.
- Unreal: Unreal 은 `.wav` 를 받으므로 `ffmpeg -i roar.ogg roar.wav` 로 바꿔 넣으세요(음량은 그대로 유지됨).
- 어떤 엔진이든 **모든 파일을 같은 볼륨(게인)으로 재생**하면 괴물끼리 크기가 고르고, 종류 차이(괴성 > 특수 > 걸음)도 유지됩니다.
- 코드에서 목록이 필요하면 `manifest.json` 의 `items[]` 를 읽어 `creatureId` + `kind` → `file` 로 찾으면 됩니다.

## 원래 이 게임에서 쓰던 방식과의 대응

원래 게임은 챕터마다 소리 3×괴물 수를 0.3초 간격으로 이어 붙인 묶음 하나(`pack_chN.ogg`)를 Roblox 에 올리고,
`Config.MonsterVoices` 에 `{ 에셋 id, 시작 초, 길이 초 }` 로 구간을 적어 `PlaybackRegion` 으로 재생했습니다
(`art/creatures/source/game/sounds_map.json` → `gen-game.js` → `src/shared/Config.luau`).

| 이 폴더 | 원래 게임 |
|---|---|
| `roar.ogg` | `Scream` (`sounds_map.json` 의 `picks[id].scream`) |
| `step.ogg` | `Steps` (`picks[id].steps`) |
| `special.ogg` | `Special` (`picks[id].special`) |
| `chNN/` | `pack_chN.ogg`, `packs[N].assetId` |
| `manifest.json` 의 `game.start`, `game.length` | `packs[N].index[id][kind].start / dur` = `MonsterVoices` 의 `{ 에셋, 시작, 길이 }` |
| `source.freesoundId` | `picks[id][kind].fs` |

원래 게임의 장별 묶음 에셋 id:

| 장 | 묶음 파일 | Roblox 에셋 id |
|---|---|---|
| 1 | pack_ch1.ogg | 91571656965183 |
| 2 | pack_ch2.ogg | 126579656575718 |
| 3 | pack_ch3.ogg | 81158456574281 |
| 4 | pack_ch4.ogg | 132906482027644 |
| 5 | pack_ch5.ogg | 139570916666564 |
| 6 | pack_ch6.ogg | 75782061847063 |
| 7 | pack_ch7.ogg | 114174835468486 |
| 8 | pack_ch8.ogg | 106197945666716 |
| 9 | pack_ch9.ogg | 113939796310653 |
| 10 | pack_ch10.ogg | 105296463212360 |

차이점:
- 소리 구간(내용)은 같습니다. 같은 원본에서 같은 규칙(앞 무음 제거 → 종류별 길이)으로 잘랐습니다.
  여기서는 끝 무음까지 잘라 몇몇 파일이 조금 짧을 수 있습니다.
- 원래 게임은 모든 소리를 -16 LUFS 로 맞췄는데(짧은 소리에 한 번에 loudnorm 을 걸어 실제로는 고르지 않았음),
  여기서는 측정 → 이득 → 리미터 → 재측정으로 종류별 목표에 정확히 맞췄습니다.
- 원래 묶음 ogg 는 Roblox 에 올라가 있어 다른 게임(다른 계정)에서는 에셋 권한 때문에 그대로 못 쓸 수 있습니다.
  이 폴더의 파일을 새로 올려 쓰세요.

## 다시 만들기

```
cd art/creatures/source/game
node sounds-export.js          # 원본 out/sounds/raw/*.mp3 에서 다시 만듦(Freesound 출처는 캐시 사용)
node sounds-export.js --meta   # Freesound 페이지에서 제목·작성자·라이선스를 다시 확인
```

- 필요: Node 18+, ffmpeg/ffprobe(PATH). 원본 mp3 는 `sounds.js` 가 받아 둔 `art/creatures/source/game/out/sounds/raw/`
  (git 에 넣지 않는 폴더). 없으면 `sounds_map.json` 의 Freesound id 로 다시 받아야 합니다.
- 기준값(목표 LUFS, 트루피크, 길이)은 `sounds-export.js` 위쪽 `KIND`, `TP`, `CUT` 에 있습니다.
- 옛 괴물 원본은 `out/sounds/legacy_raw/`(2026-11-22 에 받은 Freesound 원본, `Downloads` 에서 복사)에 둡니다. 어떤 파일이 어떤 소리인지는 스크립트의 `LEGACY` 표.
- 듣기 페이지: `node sounds-page.js` → `index.html` (`--link` 를 붙이면 소리를 넣지 않고 옆 ogg 를 가리킴).

## 옛 괴물 (legacy/)

챕터 괴물 전 게임의 `Config.MonsterVoices` `"1"`~`"5"`, `Doppel`, `Flower` 소리입니다. 그때는 Freesound 원본 파일을 통째로
하나씩 Roblox 에 올리고 `Config.VoiceMix` 의 `Cut`(초)에서 끊어 재생했습니다. 여기서는 앞 무음을 자르고 같은 `Cut` 길이로 잘라
같은 음량 기준을 썼습니다(변신 `burst` -16, 펼침 `unfold`·질척 `squelch` -18 LUFS). 어떤 파일이 어떤 에셋이었는지는
2026-11-22 Roblox 업로드 기록(에셋 이름 `SonarMaze S1 Scream` 등)과 Config 의 에셋 id 로 맞췄습니다.

| 폴더 | 괴물 | 파일 → Freesound(원래 Roblox 에셋) |
|---|---|---|
| v1_triangle | 삼각(스테이지 1) | roar 580320 (120058293974831), step 221650 (76678088411883), special 134025 (76493509944508) |
| v2_square | 사각(스테이지 2) | roar 725210, step 277585 · step2 502504, special 389679 |
| v3_circle | 원(스테이지 3) | roar 565024, step 208654, special 445987 |
| v4_star | 별(스테이지 4) | roar 837799, step 721601 |
| v5_hexagon | 육각(스테이지 5) | roar 518297, step 521869 |
| doppel_doppelganger | 도플갱어 | roar 673427, burst 565949, burst2 541081 |
| flower_flowermonster | 꽃괴물 | roar 467695, special 763382, unfold 422622, squelch 649982, step 208654 |

에셋 id 전체는 `manifest.json` 의 `game.robloxAssetId`, `game.config`.

- **뺀 소리**: 도플갱어 '지직 괴성'(Freesound 674045)은 CC0 이지만 그때 Roblox 오디오 검토에서 거절됐습니다. 계정 제재 위험이 있어 내보내지 않았습니다(`excluded`).
- **챕터 괴물과 같은 소리**: v1 step = k9h2 step(221650), v1 special = k1h1 special(134025), v3 step = flower step(208654, 원래 게임도 같이 씀).
- 도플갱어 `burst2`(뼈 우두둑, 541081)는 원본 자체가 아주 작아(-49 LUFS) +40 dB 상한까지 키워도 -31.6 LUFS 입니다.
- 원 `special`(씹기) -23.6, 도플갱어 `burst` -22.0, 꽃괴물 `unfold` -22.6 은 순간 소리라 피크 상한에 걸려 목표보다 작습니다.

## 필드(manifest.json `items[]`)

| 필드 | 뜻 |
|---|---|
| `file` | 이 폴더 기준 경로 |
| `creatureId`, `nameKo`, `nameEn`, `chapter`, `role` | 괴물 id, 한국어 이름, 영문 이름, 장, main/sub |
| `kind` / `gameKind` | roar·step·special / 원래 게임의 scream·steps·special |
| `durationSec`, `sampleRate`, `channels`, `format` | 길이(초), 44100, 1, ogg/vorbis q6 |
| `targetLufs`, `lufs`, `truePeakDbtp` | 목표 음량, 맞춘 뒤 잰 음량, 트루피크 |
| `gainDb`, `limited` | 적용한 이득, 리미터가 꼭대기를 눌렀는지 |
| `before` | 자른 원본(음량 맞추기 전)의 음량·피크·길이 |
| `inGameClip` | 원래 게임이 쓰던 클립(`out/sounds/clip`)의 음량·피크·길이 |
| `source` | Freesound id, 제목, 작성자, 라이선스, 라이선스 URL, 소리 URL, 검색어, 확인 날짜 |
| `game` | 원래 게임의 묶음 파일, 에셋 id, 시작, 길이 |
| `notes` | 문제 표시(목표 못 맞춤, 아주 짧음 등) |

## 측정 결과 (2026-11-30, 파일 분석만)

(아래 표는 챕터 괴물 기준. 옛 괴물 22개는 위 '옛 괴물' 참고. `manifest.json` 의 `stats` 는 둘을 합친 범위입니다.)

58마리 × 3종 = **174개 파일**, 빠진 소리 0개. 모두 Freesound 페이지에서 **Creative Commons 0** 확인(CC0 아님·출처 불명 0개).
모두 Ogg Vorbis, 모노, 44.1 kHz, 합계 약 4.5 MB.

| 종류 | 목표 | 맞춘 뒤 LUFS | 목표 ±0.5 안 | 맞추기 전(자른 원본) | 원래 게임 클립 | 트루피크(뒤) | 길이 |
|---|---|---|---|---|---|---|---|
| roar 괴성 | -16 | -21.5 ~ -15.9 | 51 / 58 | -51.7 ~ -5.1 | -24.7 ~ -13.6 | -10.9 ~ -1.2 dBTP | 0.28 ~ 3 초 |
| special 특수 | -18 | -28.7 ~ -17.9 | 45 / 58 | -59.0 ~ -6.4 | -38.3 ~ -16.2 | -15.7 ~ -1.3 dBTP | 0.09 ~ 3 초 |
| step 걸음 | -20 | -29.5 ~ -19.8 | 48 / 58 | -56.1 ~ -1.7 | -35.7 ~ -6.1 | -14.9 ~ -1.7 dBTP | 0.09 ~ 0.8 초 |

- 전체 144 / 174개가 목표 ±0.5 LU 안. 나머지 30개는 피크 상한에 걸려 목표보다 작습니다(아래 표).
- '원래 게임 클립'은 `out/sounds/clip/*.wav`(게임 묶음에 들어간 것)를 같은 방법으로 잰 값입니다. 원래는 모두 -16 을 노렸지만
  실제로는 종류마다 20~30 LU 넘게 흩어져 있었습니다.

### 문제 있는 소리

목표보다 3 LU 넘게 작은 것(피크 상한에 걸림, 다른 게임에서 볼륨을 조금 올려 쓰면 됨):

| 파일 | 괴물 | LUFS | 목표와 차이 |
|---|---|---|---|
| ch02/k2s2_scissors/special.ogg | 가위 | -28.7 | -10.7 |
| ch07/k7h2_stool/step.ogg | 걸상 | -29.5 | -9.5 |
| ch07/k7h4_seeker/special.ogg | 술래 | -27.3 | -9.3 |
| ch04/k4h1_headnurse/special.ogg | 수간호사 | -27.3 | -9.3 |
| ch10/k10s2_fullhouse/step.ogg | 만석 | -28.7 | -8.7 |
| ch06/k6h1_ballroom/step.ogg | 무도회 | -27.7 | -7.7 |
| ch01/k1h2_spine/special.ogg | 척수 | -25.2 | -7.2 (원본이 아주 작아 +40 dB 상한) |
| ch05/k5s1_crouched/special.ogg | 웅크린 것 | -24.4 | -6.4 |
| ch08/k8s1_rags/step.ogg | 누더기 | -25.7 | -5.7 |
| ch09/k9s1_undercar/roar.ogg | 차밑 | -21.5 | -5.5 |
| ch01/k1s2_tree/special.ogg | 나무 | -23.4 | -5.4 |
| ch04/k4s2_backcrawler/special.ogg | 거꾸로 기는 환자 | -23.0 | -5.0 |
| ch09/k9h3_crushed/roar.ogg | 압축 | -20.0 | -4.0 |
| ch01/k1s2_tree/roar.ogg | 나무 | -19.9 | -3.9 |
| ch04/k4s1_wheel/roar.ogg | 바퀴 | -19.8 | -3.8 |
| ch10/k10s1_afterimage/special.ogg | 잔상 | -21.4 | -3.4 |
| ch04/k4h2_surgicallamp/roar.ogg | 무영등 | -19.4 | -3.4 |
| ch03/k3s1_maw/step.ogg | 아가리 | -23.3 | -3.3 |
| ch07/k7s2_chalkboard/special.ogg | 판서 | -21.3 | -3.3 |
| ch02/k2s1_fivefingers/special.ogg | 다섯 손가락 | -21.2 | -3.2 |
| ch09/k9h2_runover/step.ogg | 치인 자 | -23.2 | -3.2 |
| ch08/k8s2_rockinghorse/special.ogg | 흔들말 | -21.1 | -3.1 |

그 밖에:
- **같은 소리 두 번**: `ch02/k2h2_showcase/step.ogg`(Freesound 19292)와 `ch03/k3s2_sevenstars/step.ogg`(Freesound 198962)는
  Freesound 번호·작성자는 다르지만 원본 파일이 바이트까지 똑같습니다(둘 다 CC0). 다른 게임에서 둘 다 쓰면 같은 걸음 소리가 됩니다.
- **아주 짧은 소리(0.3초 미만)**, 원본 자체가 짧음: k2h1 step, k2s1 step(0.09초), k4s1 step, k4s3 step, k5h1 special(0.1초),
  k5s1 roar(0.28초), k6s2 special, k7h2 special, k7s1 special(0.09초), k8s2 special.
- **+30 dB 넘게 키운 소리**(원본 녹음이 아주 작아 바닥 잡음도 커졌을 수 있음): k1h2 special, k1s1 step, k5s2 roar, k5s3 step,
  k6h2 roar, k6s2 step, k7s2 roar·special, k8h3 roar, k8s1 special, k10h1a step.
- 전체 목록과 정확한 값은 `manifest.json` 의 `items[].notes`.
