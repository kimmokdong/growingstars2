# 수족관 물속 재료의 출처와 가공

원본은 모두 CC0 1.0으로 공개된 박물관 스캔, 식물 표본 사진, 촬영 질감이다. 표본 번호와 주소는 [public/licenses/sea.txt](../../../../public/licenses/sea.txt)에 하나씩 적어 둔다.

- [Smithsonian Open Access](https://www.si.edu/openaccess): 산호·조개·불가사리 3D 스캔 26점. 공식 API의 `usage.access`가 `CC0`인 것만 골랐다.
- [GBIF](https://www.gbif.org): CC0로 표시된 표본 사진 23장(미네소타대 벨 박물관, Naturalis, 스미스소니언, 에든버러 왕립식물원).
- [Poly Haven](https://polyhaven.com): 바위, 조개, 넓은 잎 식물, 모래와 자갈 질감.

| 파일 | 내용 |
|---|---|
| `kit.bin` | 산호, 불가사리, 조개, 바위, 넓은 잎 풀의 입체 형태. 이름 끝에 `~`가 붙은 것은 멀리 있거나 작은 군체용 간략 모형 |
| `coral.webp`, `coral-n.jpg` | 산호·조개 스캔에서 구운 명암과 요철(3072×2048) |
| `plants.webp` | 물풀, 해조류, 부채산호 표본을 곧게 펴고 배경을 걷어 낸 무늬판(4096×2304) |
| `sand.webp`, `sand-n.jpg` | coast_sand_01, 모래 |
| `ripple-n.jpg` | aerial_beach_01, 모래의 물결 자국 |
| `pebble.webp`, `pebble-n.jpg` | ganges_river_pebbles, 강자갈 |
| `rubble.webp`, `rubble-n.jpg` | coral_ground_02, 산호 부스러기 |
| `rock.webp`, `rock-n.jpg` | rock_boulder_dry, 강바위 |
| `crust.webp`, `crust-n.jpg` | coral_fort_wall_01, 암초 |
| `wood.webp`, `wood-n.jpg` | metasequoia_bark, 물에 잠긴 나무 |
| `caustic.webp` | 물결을 지난 햇빛의 무늬. 사진이 아니라 빛줄기를 직접 계산했다. 빨강·초록은 서로 다른 깊이, 파랑은 흐린 무늬 |

말미잘, 다시마 자루, 연잎, 굽은 나무의 형태는 `aquaticPlants.ts`와 `aquaticHabitat.ts`가 실행할 때 만든다.
박물관 산호는 하얗게 탈색된 뼈대다. 살아 있을 때의 색은 `aquaticReef.ts`에서 밑동과 끝에 나누어 입힌 연출이다.
구역마다 산호와 해조류를 함께 놓은 것도 관찰 분위기를 위한 구성이며 한 바다의 실제 종 목록이 아니다.

## 형식

- `*-n.jpg`: 빨강·초록은 법선 x·y(OpenGL 방향), 파랑은 틈새 그늘.
- `kit.bin`: 머리글 길이(4바이트) + JSON(형태 목록, 무늬 칸) + 위치 4×i16(네 번째는 그늘), 법선 4×i8, 무늬 좌표 2×u16, 색인 u16.

## 다시 만들기

작업 폴더 아래 `raw/coral/<이름>_<꾸러미 번호 앞 4자리>.glb`(Medium 품질), `raw/ph/<이름>/<이름>.gltf`(1k), `raw/tex/<이름>/{Diffuse,nor_gl,arm}.jpg`(1k), `raw/press/<이름>.jpg`에 원본을 둔다.

```
python tools/aquarium/plants.py raw pack
blender -b --factory-startup -P tools/aquarium/kit.py -- raw work 0/4
python tools/aquarium/pack.py raw work pack
```

가운데 명령은 `0/4`부터 `3/4`까지 네 개를 동시에 돌릴 수 있다. `pack/`에서 `*-check.*`와 `cells.json`을 뺀 파일을 이 폴더에 복사한다.
