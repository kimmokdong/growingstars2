# 운정초와 한빛마을의 공간 근거

[장면 비교와 보행 검사](../evidence/town/index.html) · [도형 대조 평면도](../evidence/town/plane.png) · [3D 수직 전경](../evidence/town/bird.png) · [카탈로그 51종](../evidence/town/assets.png)

학생이 학교와 놀이터를 구별할 수 있는 단서를 중심으로 만들었다. 게임에서 이어진 길이 실제 통행 가능하다는 뜻은 없다. 학생의 집이나 실제 통학로, GPS를 사용하지 않는다.

## 1. 원본 확인

동봉 [Overpass 질의](Unjeong_300m.overpassql)를 [Overpass API](https://overpass-api.de/api/interpreter)에 한 번 POST했다. 2026년 12월 27일 15시 19분 26초 UTC 기준으로 HTTP 200과 비어 있지 않은 elements, remark 없음, 좌표와 노드 수 일치를 확인했다. [원문](overpass-source.json)과 [요청 시각·출처](overpass-source.meta.json)를 저장했다. 학생 화면에서는 로컬 [가공 지도](../public/map/town.json)만 불러온다.

| 구분 | 포함 범위 | 도형 수 | 건물 | 차도 | 보행·자전거 길 |
|---|---|---:|---:|---:|---:|
| 수집 원문 | 약 400m 여유를 둔 사각형 | 268 | 85 | 별도 집계 생략 | 별도 집계 생략 |
| 게임에 포함 | 335m와 만나는 도형, 온전한 외곽 유지 | 144 | 48 | 66 | 8 |
| 본편 판정 | 반경 300m 원과 만나는 도형 | 122 | 42 | 53 | 8 |

- 원문 254개 way와 14개 node를 [투영 좌표](projected.json)에 원본 태그와 함께 보존했다. 해당 응답에는 relation과 building:part가 없었으며, 닫히지 않은 건물과 중복 외곽은 발견되지 않았다. 조사 범위 원과 학교·단지 부지에는 건물 높이를 부여하지 않았다.
- 지름 600m를 그대로 유지한다. 원점은 학교 대표점 북위 37.70792°, 동경 126.75402°이다. 동쪽 X는 경도 차이 × 88,179.68, 남쪽 Z는 위도 차이 × −110,990.96이다. 높이는 Y축, 1단위는 1m다. 동봉 [시설점](Unjeong_300m.geojson)은 경도, 위도 순이다.
- 게임 지도에 남긴 1,188개 좌표쌍을 원문 투영값과 대조했다. 전체 원문의 mm 반올림에 따른 최대 차이는 0.000693m 미만이다. 원본의 측량 정확도와 투영 자체의 오차는 이 수치에 포함되지 않는다. [도형 수·보정 내역](../evidence/town/map-audit.json)
- 반경 안에는 보도 7개와 자전거길 1개가 있다. 차도 53개는 3개 보조간선, 19개 주거지 도로, 24개 서비스 도로, 3개 대로 본선과 연결로 3개, 공사 구간 1개다. 이 숫자는 OSM 선의 수이며 각기 다른 도로명 수가 아니다.
- [운정초 부지](https://www.openstreetmap.org/way/641490972)·[교사동](https://www.openstreetmap.org/way/642080883)·[운동장](https://www.openstreetmap.org/way/1182378857)을 구별했다. [운정중](https://www.openstreetmap.org/way/641490973)의 두 동과 지상층이 비는 연결동은 1025150432, 1025150433, 1025150434번을 따랐다. 북쪽 와석초와 운정중 교내는 배경으로 유지한다.
- [한빛마을 7단지](https://www.openstreetmap.org/way/641490971)의 [동별 층수 자료](https://gplace.teamcat.app/complex/6638)와 OSM 태그를 대조했다. 705동은 12층 35m, 707·708동은 각각 25층 71m, 716동은 16층 46m다. 높이 m 값은 OSM에 따른다. 모서리 장식과 파라펫은 건물 높이 위에 더해진다.
- [동서대로](https://www.openstreetmap.org/way/392318173), [한빛로](https://www.openstreetmap.org/way/880314068), [와석순환로](https://www.openstreetmap.org/way/302741218)와 [7단지 보행로](https://www.openstreetmap.org/way/1154648045), [학교 동쪽 보행로](https://www.openstreetmap.org/way/1182378849)는 도면의 중심선을 유지했다. [정류장](https://www.openstreetmap.org/node/3070194880)과 [맞은편 정류장](https://www.openstreetmap.org/node/3070194882)은 서로 다른 위치의 승강장으로 두었다. 후자는 경계 바깥의 배경이다.

## 2. 자료 기반 추정

반경 내 건물 42채 중 28채는 OSM 높이, 3채는 층수, 나머지 11채는 유형을 사용했다. 층수만 있는 학교는 층당 3.9m로 환산했다. 높이와 층수가 모두 비어 있는 일반 건물은 2층, 북쪽 교회는 5층으로 놓고 층당 3.6m를 적용했다. 남쪽 동서대로의 1272953323번과 1365550349번은 원본 외곽을 사용한 저층 상가다. 학교의 동쪽 경계가 회차로 쪽으로 꺾이는 지점에 게임용 교문을 두었다. 건물 출입구와 판석, 울타리의 실제 위치는 검증되지 않았다.

OSM 폭이 있으면 우선하고, 없는 구간은 보도 2.6m, 자전거길 2.8m, 서비스 도로 4.5m, 주거지 도로 6.3m 또는 일방통행 4.5m, 보조간선 11m, 대로 본선 10.2m, 연결로 5.2m, 회차부 지름 16m로 가정했다. [도형 변환 코드](make_map.py)에 각 원본과 게임 폭이 연결되어 있다. 건물과 길의 정확한 현장 폭을 뜻하지 않는다.

### 놀이터 다섯 곳

동봉 자료의 등록 시설명·면적과 기구 단서를 사용했다. 동봉된 개별 life.ttpk 페이지는 이번 환경에서 직접 확인되지 않아 아래 공개 시설 목록과 도형을 추가 대조했다. 등록점이 가리키는 가장 가까운 건물과 시설 이름의 동 번호가 일치하지 않는 경우가 있다. 해당 번호는 시설 등록명으로 보존했다.

| 시설 | 등록 면적 | 게임 단서 | 등록점에서 중심까지의 이동과 이유 | 캡처 |
|---|---:|---|---|---|
| [P0 학교 운동장](https://platformdodam.com/children-play-facilities/34865) | 112㎡ | 모래, 무지개 오름대, 미끄럼틀 | 21.89m · 교사동 안의 대표점을 운동장 북서쪽으로 이동 | [가까이](../evidence/town/P0.png) · [전경](../evidence/town/P0-all.png) |
| [P1 707동 앞](https://www.yugacrew.com/gyeonggi/paju/playground/538654) | 200.1㎡ | 동물 흔들기구 2개, 작은 조합놀이대 | 11.98m · 보행로와 겹치는 지점을 동쪽 공지로 이동 | [가까이](../evidence/town/P1.png) · [전경](../evidence/town/P1-all.png) |
| [P2 705동 옆](https://www.yugacrew.com/gyeonggi/paju/playground/538649) | 696.25㎡ | 흔들기구 4개, 그네, 조합놀이대, 공중놀이기구 | 28.11m · [등록 좌표](https://woori-chunsa.com/playgrounds/538649) 부근 717동 경계를 피해 716동 북쪽으로 이동 | [가까이](../evidence/town/P2.png) · [전경](../evidence/town/P2-all.png) |
| [P3 708동 앞](https://www.yugacrew.com/gyeonggi/paju/playground/538651) | 696.67㎡ | 열린 민트색 바닥, 그네, 두 지붕 조합놀이대 | 0.01m · 713동과 714동 사이 여백 유지 | [가까이](../evidence/town/P3.png) · [전경](../evidence/town/P3-all.png) |
| [P4 716동 앞](https://www.yugacrew.com/gyeonggi/paju/playground/538646) | 489.49㎡ | 그물 오름대, 흔들기구 2개, 그네, 조합놀이대 | 17.55m · 711동과 겹치는 지점을 동쪽 공지로 이동 | [가까이](../evidence/town/P4.png) · [전경](../evidence/town/P4-all.png) |

등록 면적에 맞춘 가상 바닥과 지도상 건물·차도·보도 간 겹침 여부를 매번 검사한다. 특히 P2·P4의 바닥 모서리와 가정한 보도 외곽 사이의 여유는 각각 약 1.6cm, 4.1cm로 작다. 이 값은 모델 경계의 계산 결과다. OSM leisure=playground 도형은 3건이며 P0~P4와의 일대일 대응이 불확실해 배경으로 구별했다. 학교 운동장과 병설유치원 시설을 구분했다.

## 3. 게임 연출

- 현관에서 동쪽 교문과 7단지까지 16개 가상 연결로를 보충했다. G0~G15와 각 폭은 [지도 감사 결과](../evidence/town/map-audit.json)에 별도 저장했다. 바닥은 평면이다. 실제 교문과 잠금 상태를 유추하거나 학교 안팎을 현실에서 통과하도록 안내하지 않는다.
- 차도, 회차부, 건물, 담장, 주요 시설, 나무 줄기에는 충돌을 둔다. 산책로 꽃밭 반경 4m, 잔디 코스 12×12m, 숲 가장자리 반경 6m는 게임 전용이다. 횡단보도 모형은 카탈로그의 확장 견본이다. 본편에서는 확인되지 않은 차도 횡단을 만들지 않았다.
- 외벽은 직접 만든 벽돌·석재 줄눈, 창틀과 유리의 반사 색, 커튼과 옥상 무늬를 공유한다. 반사는 그려 둔 색층이다. 실시간 거울과 그림자 연산을 줄이고 정적 투영 그림자와 접지 음영을 사용한다. 캠퍼스 포장과 화단, 상점 이름과 외관, 수종과 식재, 놀이기구 방향과 색은 창작했다.
- 조경은 dogfooter의 kArchive 경량 GLB 8종을 사용한다. 잎 카드를 빼고 수관을 다듬었으며 사과를 잎에 붙이고 벚나무는 별도 꽃빛을 입혔다. 같은 종류는 구역별 인스턴싱, 정적 표면은 재질별 병합을 쓴다. [에셋 검수표](../evidence/town/assets.json)에서 원본과 생성 부품을 구분할 수 있다.

## 4. 미확인

놀이터 실제 경계, 기구의 현재 교체 상태와 공중놀이기구 외형, 학생 통행 허용 여부, 정류장 등록번호 31624와 개별 승강장 방향의 대응, 창문과 상가 실물, 정확한 고저차는 검증되지 않았다. 위치가 확인되지 않은 하천·목교는 넣지 않았다. 학교 실물 크롬북의 프레임은 이 지도 검수에서 측정하지 않았다.

## 5. 재현과 검사

[도형 대조](../evidence/town/plane.png)는 빨간 원본 건물선과 남색 게임 건물선을 같은 중심으로 겹친다. 흰색 안의 빨간 원은 등록점, 빨간 선은 중심 이동량이다. 녹색은 OSM 보행로, 자주색은 가상 연결로다. [비교 페이지](../evidence/town/index.html)는 학교에서 각 지점까지 게임이 실제 계산한 경로를 따로 표시한다.

프로젝트 루트에서 실행한다. 좌표 처리에는 Python 3, 평면도에는 Pillow와 맑은 고딕 또는 Noto Sans CJK, 검수에는 설치된 Chrome과 프로젝트 Playwright를 쓴다. 첫 명령은 원문을 재요청하지 않는다. 개발 서버를 먼저 열고, 포트를 바꾼 경우 GS2_URL 환경 변수에 주소를 지정한다.

```powershell
python -B -X utf8 mapping/make_map.py
node test/town-review.mjs verify all
node test/town-review.mjs verify --after entrance school schoolFront schoolSide apartment homeDoor tower shops shopCorner roof Hanbit Unjeong gate life cross
node test/town-assets.mjs
python -B -X utf8 mapping/audit.py
python -B -X utf8 mapping/report.py
node test/town-report.mjs
```

- [브라우저 보행](../evidence/town/walking.json)에서 10개 지점의 방향쌍 90건을 이동 반경 0.22m, 최대 7cm 간격으로 검사했다. 경로 도중 재탐색과 활동 지면, 통행 차단점도 확인했다.
- [독립적인 선분 대조](../evidence/town/road-audit.json)는 이동 경로를 원문 도형과 겹쳐 차도·건물·울타리 간격과 교문 통과 횟수를 검사했다. 게임용 가정 폭과 캐릭터 반경을 적용했다.
- [이전](../evidence/town/before/render.json)과 [개선 후](../evidence/town/after/render.json)에는 같은 15개 시점의 Chrome 호출 수·삼각형 수가 있다. 전후에 아바타가 함께 개선돼 인물 포함 장면 수치는 전체 변화다. 전경 시점은 지도 검수용이라 평상시보다 넓은 공간을 그린다. 초기 구성 시간은 한 차례 측정값이며 셰이더 첫 렌더링과 다운로드 전체 시간을 포함하지 않는다.

[© OpenStreetMap contributors · ODbL](https://www.openstreetmap.org/copyright) · [지도 데이터 라이선스](https://opendatacommons.org/licenses/odbl/1-0/)

OSM 원본과 가공 도형은 위 ODbL로 제공한다. [가공 데이터](../public/map/town.json)와 변환 코드가 프로젝트에 포함돼 있다. 지도 이미지나 거리뷰를 게임 텍스처로 복제하지 않았다. 게임 코드와 별도 조경 모델의 출처·라이선스는 지도 데이터와 구분한다.
