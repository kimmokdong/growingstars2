# 그로잉스타즈 2 식물 89종과 개발용 성장 관찰실

식물 89종과 단계별 모습 359개를 [본게임의 학교 텃밭과 식물도감](../GS2_Town/README.md#식물-키우기)에서 사용한다. 학생은 운동장 야외 텃밭에서만 개인 화분을 키운다. 아래 관찰실은 개발자가 모형을 비교할 때만 필요하다. 다시 만들 때는 같은 저장소의 `GS2_Town/src/field/shared/crops.ts`를 함께 둔다.

## 보는 법

`dist/plant-stages.html` 을 브라우저로 연다. `dist` 는 저장소에 없으므로 새로 받은 PC에서는 아래 '다시 만들기'의 첫 명령으로 만든다. 3D 재료가 옆의 `dist/data` 폴더에 있으므로 옮길 때는 `dist` 폴더를 통째로 옮긴다.

## 폴더

| 위치 | 내용 |
| --- | --- |
| `dist/` | 완성된 화면과 3D 재료 |
| `src/crops.ts` | 본게임의 식물 이름, 무리, 단계 이름과 설명을 가져온다 |
| `src/models.ts` | 식물마다 부위를 어떻게 조립하는지 |
| `src/hunters.ts` | 식충식물 네 종 조립과 여닫는 덫 |
| `src/kit.ts` | 부위, 잎, 줄기, 흙, 뿌리 관찰창을 만드는 도구 |
| `src/studio.ts` | 조명과 그림자 |
| `src/viewer.ts`, `src/page.ts`, `src/page.html` | 3D 보기 창과 화면 |
| `assets/` | 스캔과 사진에서 잘라 압축한 부위 |
| `sources/` | 원작자, 주소, 사용 조건 목록 |
| `tools/` | 자르기, 묶기, 촬영, 검사 도구 |
| `before/` | 작업 전 파일 (비교용, 저장소에는 없음) |

## 다시 만들기

`plant-lab` 폴더에서 실행한다. `GS2_Town/node_modules` 와 크롬이 있어야 한다.

```
node tools/build.mjs            # 새로 생긴 식물만 촬영하고 화면을 묶는다
node tools/build.mjs tomato     # 고친 식물만 다시 촬영한다
python -X utf8 tools/credits.py # 출처 목록을 다시 쓴다. 이어서 build 를 한 번 더 돌린다
node tools/check-page.mjs       # 모든 단계를 3D로 열어 검사한다
```

`tools/stage-look.mjs <그림.jpg> <칸 크기> <열 수> tomato:5 rose` 로 원하는 단계만 크게 볼 수 있다. `tools/close-look.mjs <그림.jpg> flytrap-4-0:3` 은 완성된 화면의 3D 보기를 확대해 찍는다.

## 움직이는 덫

파리지옥은 화분을 톡 누르면 가까운 덫 하나가, '덫 건드리기'를 누르면 모든 덫이 닫힌다. 잠시 뒤 천천히 다시 열린다. 닫히는 시간은 `src/viewer.ts` 의 `SNAP`, `HOLD`, `OPEN` (밀리초)에서 바꾼다. 실제 파리지옥은 안쪽 털을 두 번 건드려야 닫히고 다시 열리는 데 반나절쯤 걸리지만, 화면에서는 줄여 보여 준다.

원본 스캔과 사진은 용량이 커서 넣지 않았다. 부위를 새로 자를 때는 `CREDITS.txt` 의 주소에서 다시 받아 `tools/cut.py`, `tools/leafcut.py`, `tools/pack.py` 순서로 돌린다.

## 사용 조건

CC BY 4.0 자료가 들어 있으므로 화면 아래의 원작자 목록을 지우지 않는다. 게임에 옮길 때도 `CREDITS.txt` 를 함께 옮긴다. 원작자가 AI 활용을 막아 둔 자료(`noai`)는 쓰지 않았다.
