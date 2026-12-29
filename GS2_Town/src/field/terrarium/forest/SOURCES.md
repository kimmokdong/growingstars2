# 테라리움 숲 재료의 출처와 가공

원본은 모두 무료로 공개된 촬영 스캔과 3D 모형이다. 이름, 원작자, 주소, 사용 조건은 [public/licenses/forest.txt](../../../../public/licenses/forest.txt)에 적어 둔다.
CC BY 4.0 자료는 원작자 표시가 의무이므로 그 파일과 관찰 도움말의 "숲 재료 출처" 링크를 지우지 않는다.

- [Poly Haven](https://polyhaven.com), [ambientCG](https://ambientcg.com): CC0(표시 의무 없음)
- Sketchfab 공개 모형 17종([Objaverse](https://huggingface.co/datasets/allenai/objaverse) 배포본): 15종 CC BY 4.0, 2종 CC0. AI 학습 금지(noai) 표시가 있는 모형은 쓰지 않았다.

| 파일 | 내용 |
|---|---|
| `kit.bin` | 풀, 이끼, 들꽃, 관목, 바위, 버섯, 도토리, 솔방울, 석류, 통나무, 난초의 입체 형태 |
| `leaves.webp` | 식물 무늬판(4096×3072). 낱장 잎은 ambientCG LeafSet, 원경 관목 카드는 Poly Haven 관목을 구운 것 |
| `solid.webp`, `solid-n.jpg` | 버섯·열매·통나무의 색과 요철(2048×2560) |
| `bark.webp`, `bark-n.jpg` | bark_brown_02, 나무껍질 |
| `litter.webp`, `litter-n.jpg` | forest_leaves_02, 부엽토 |
| `leaf.webp`, `leaf-n.jpg` | leaves_forest_ground, 쌓인 낙엽 |
| `moss.webp` | forrest_ground_01, 이끼 |
| `rock.webp`, `rock-n.jpg` | mossy_rock, 바위 |
| `log.webp`, `log-n.jpg` | dead_tree_trunk_02, 쓰러진 고사목 |
| `light.bin` | mossy_forest, 표면에 비치는 빛의 분포. 배경으로 보여 주지 않는다. |

큰 나무와 뿌리, 가지, 땅의 굴곡, 물, 꽃줄기는 `forestHabitat.ts`, `forestParts.ts`, `forestProps.ts`가 실행할 때 만들고 겉에 위의 스캔 무늬를 입힌다.
햇살, 꽃가루, 안개 너머 흐린 먼 숲은 코드로 그린다.

## 형식

- `*-n.jpg`: 빨강·초록은 법선 x·y(OpenGL 방향), 파랑은 틈새 그늘.
- `kit.bin`: 머리글 길이(4바이트) + JSON 목록 + 정점(16바이트: 위치 3×i16, 그늘 u16, 법선 4×i8, 무늬 좌표 2×u16) + 색인 u16.
- `light.bin`: 256×128 RGBE.

## 다시 만들기

Poly Haven 원본은 `raw/<이름>/`(질감은 `raw/tex_<이름>/`, 파노라마는 `raw/hdri/`)과 `raw2/ph/<이름>/`, ambientCG 원본은 `raw2/acg/<이름>/`, Sketchfab 원본은 `raw2/obj/<모형 번호 앞 6자리>.glb`에 둔다.
빈 `pack/`, `solid/`, `work/` 폴더를 만든 뒤 그 폴더에서 차례로 실행한다.

```
blender -b --factory-startup -P tools/forest/solids.py -- gym earth amanita0 amanita1 boletus birch chanter trich bracket trunk cone0 cone1 pome acorn0 acorn1 acorn2 orchid
blender -b --factory-startup -P tools/forest/bloom.py
blender -b --factory-startup -P tools/forest/cards.py -- 4 1 3
python tools/forest/textures.py
blender -b --factory-startup -P tools/forest/kit.py -- pack/kit.bin
```
