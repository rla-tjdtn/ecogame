# CC0 외부 에셋

## Kenney — Factory Kit (3.0)
- 출처: https://kenney.nl/assets/factory-kit (공식 페이지, 무료 다운로드. 기부는 하지 않음)
- 라이선스: Creative Commons Zero (CC0), `kenney-factory/License.txt`
- 받은 날: 2026-12-16 (사용자 허락 후). 압축에서 GLB 모델, 미리보기, 라이선스만 꺼냈다. 실행 파일이나 스크립트는 없었다.
- 쓰는 곳: 지금은 없음.
  - 1~10장 소품과 대응 모델(조종반, 기계, 통로, 계단, 배전반, 교통 표지)을 선 미리보기로 나란히 비교했다.
  - Kenney 모델은 둥글고 두툼한 만화풍(조종반이 얼굴처럼 보인다)이라 지금 소품보다 사실감이 떨어져서 맵에 넣지 않았다.
- 원본 파일(약 4MB, `art/props/cc0/kenney-factory/`)은 저장소에 넣지 않는다(.gitignore). 실제로 쓰게 되면 그 모델만 넣고 여기에 적는다.

## Quaternius — Ultimate Furniture Pack
- 출처: https://quaternius.com/packs/ultimatefurniture.html (공식 페이지, 파일은 Google Drive 폴더), 라이선스 CC0.
- 받기 실패: Google Drive가 "Quota exceeded"(최근 다운로드가 너무 많음)를 돌려줬다. 오류 페이지는 지웠고, 아무것도 쓰지 않는다.

## 파이프라인
- `art/props/lib/glb.js`: glb 삼각형을 읽고(노드 변환 적용), 테두리와 꺾임 모서리(기본 40도)를 선으로 뽑는다. 겹선은 model.build가 합친다.
- 모델 파일에서 `m.mesh('<경로 cc0 아래>.glb', { fit: [sx, sy, sz], crease })`로 쓴다. 몸은 모델 삼각형이고, 다른 도형 속에 묻힌 선은 잘린다.
