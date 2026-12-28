# 운정초에서 소리천까지 · 반경 900m의 공간 근거

[동네 답사와 전후 비교](../evidence/town/index.html) · [원문·보정 경로 대조](../evidence/town/grid900.png) · [게임 지도](../evidence/town/atlas.png) · [3D 수직 전경](../evidence/town/field/whole.png) · [학교 도형 대조](../evidence/town/plane.png) · [모델 51종](../evidence/town/assets.png)

운정초 중심 반경을 300m에서 900m로 넓혔다. 원의 넓이는 약 2.545㎢로 9배다. 건물과 학교, 차도, 물길과 시공 구역 때문에 학생이 걸을 수 있는 면적은 이보다 작다. 실제 통학, 횡단, 수변 출입이나 낚시 안내로 사용하면 안 된다. 실제 학생의 집, 통학 이력이나 GPS를 수집하지 않는다.

## 12월 28일 · 한빛마을 건물 지도와 게임 간판

[건물 지도](../../그로잉스타즈2_건물지도.html) · [간판 선택 화면](../evidence/renewal/editor84/choices/alias-summary.png) · [실제 게임과 비교](../evidence/renewal/index.html) · [자료 기준일과 원본 지문](public-inputs.json)

### 선생님이 직접 확인할 때

가게만 빠르게 확인하려면 **간판 66**으로 시작한다. 원본 기준으로 건물 42곳이 남는다. 숫자는 간판 수이며 직접 지정하면 바뀐다. 건물 아래의 짧은 간판 이름을 누르면 해당 점포 카드로 이동한다. 확인을 마친 건물에서 **확인 완료 → 다음 미확인**을 누르면 같은 필터 안에서 다음 건물로 이동한다. 표시할 간판을 모두 생략한 건물은 **수정한 곳**에서 다시 찾을 수 있다.

1. 한 주소에서 편집을 이어간다. HTML 파일을 더블클릭해도 되고 실행 중인 [교사용 편집 지도](http://127.0.0.1:5302/building-map.html)를 이용해도 된다. 브라우저와 주소가 다르면 자동 저장 내용이 공유되지 않는다.
2. 단지명, 동 번호, 상가명 또는 가게 이름을 찾는다. 건물을 선택해 이름·층·주소·출입구·메모를 보완한다. 아파트는 건물 동 번호만 쓴다. 학생별 정보는 쓰지 않는다.
3. **게임 간판**에서 아이들이 금방 알아보는 곳만 **직접 지정 · 표시**로 두고 원치 않는 후보는 **생략**한다. 표시할 가게를 위아래로 옮겨 순서를 정한다. 숨긴 가게가 있을 때 남은 후보가 자동으로 채워지지 않는다.
4. **위치 확인**에는 근거가 부족한 좌표가 모인다. 건물이 빠졌다면 **건물 추가**로 외곽을 그린다. 아는 범위까지만 적고 **수정본 내보내기 → 수정본 JSON 내려받기**로 백업한다. 다른 컴퓨터에서는 **불러오기**로 이어서 편집한다.
5. 편집기는 게임 화면과 분리되어 있다. 편집 중인 학교와 게임 속 건물은 자동으로 바뀌지 않는다. 위치나 업종을 확정하기 어렵다면 비워 둔다.

### 지도의 숫자를 읽는 법

- 학교 900m와 만나는 353개 건물·건물 부분에 바깥 배경까지 더해 지도에서 406개 외곽을 선택할 수 있다. 아파트 194개와 주소가 있는 도형 347개는 이 전체를 기준으로 센다. 주소는 단지·학교의 공통 주소를 포함한다.
- [공개 상가정보](https://www.data.go.kr/data/15083033/fileData.do)와 OpenStreetMap 등에 있는 상호 중 576건을 도형 66개에 연결했다. 건물 배정 근거가 약한 152곳의 590건은 따로 보관했다. 도형 안에 좌표가 있어도 현재 영업 여부·출입구·층·호실까지 알려 주지 않는다.
- 실제 장면은 건물 42개, 외벽 43면, 간판 66칸이다. 문구·완구, 서점, 빵집, 분식, 미술·음악·태권도처럼 아이들이 기억할 만한 업종을 먼저 골랐다. 8단지 상가는 양쪽 합쳐 네 곳이다. 나머지는 한 건물당 한두 곳을 중심으로 표시한다. 실제 층수와 관계없이 대표 점포를 1층에 나란히 배치한다. 디자인과 그림 표식은 게임용이다.
- [선별 기준](shop-picks.json)은 11개 건물의 우선 점포, 긴 상호의 간판용 짧은 이름, 골목이 좁거나 막힌 9개 건물의 기본 정면을 정한다. 사용자가 직접 지정한 면과 표시 여부가 우선한다. 서쪽 입면을 보이게 하려고 카메라를 돌리지 않는다. 가게에 들어가거나 거래하는 동작은 없다.
- 게임용 횡단 연결 84개를 지도·흰 띠·연석 안내·길찾기에서 함께 사용한다. [북쪽 보행로](https://www.openstreetmap.org/way/933635261)와 [남쪽 보행로](https://www.openstreetmap.org/way/933635264)를 기준으로 야당과선교 양쪽을 경사 보도로 연결했다. 철길에는 내려설 수 없다. 산책로는 지면을 유지한다. 횡단 위치·높이·경사·난간은 게임에서 걷기 위한 설계값이다.
- [파주시 공동주택현황](https://www.data.go.kr/data/15022129/fileData.do)과 [학교 위치 표준데이터](https://www.data.go.kr/data/15021148/standard.do)는 단지 이름과 학교 주소를 대조할 때 썼다. 시점이 다른 자료의 충돌은 확인 항목으로 남겼다.

### 수정본을 제작에 쓸 때

GS2_Town 폴더에서 실행한다. 새로 받은 수정본은 우선 별도 파일에 보관한다.

```powershell
python -X utf8 mapping/blocks.py --edits "수정본.json" --preview
python -X utf8 mapping/check_blocks.py
```

첫 명령은 `evidence/renewal/facades-preview.json`에 수정 건물과 간판 배치를 쓴다. 기존 게임 자료와 교사용 지도를 유지한다. `waiting`에 남은 것은 외벽 길이 또는 도형 연결을 재검토한다. 두 번째 명령은 기본 지도와 선택 규칙을 검사한다.

제작자가 확인한 뒤 `--preview`를 `--apply`로 바꾸면 기존 도형의 간판과 단지 이름 자료를 갱신한다. 구조가 달라진 외벽, 지붕, 새로 그린 건물은 검토 자료를 보고 3D 모델과 충돌 영역을 별도로 설계한다. 새 도형이 즉시 3D로 생성되지는 않는다. 수정본 없이 `mapping/blocks.py`를 실행하면 기본 지도와 추천 배치가 다시 생성된다. 채택한 변경분을 별도로 보관한다.

게임에서는 `node test/road-static.mjs`와 `node test/road-curbs.mjs`로 차로와 연석을 검사한다. 로컬 개발 서버에서 `node test/front-access.mjs`로 나무와 시설물까지 포함해 정류장부터 각 간판 앞 보도까지 왕복 확인한다. [보행 검사 원자료](../evidence/renewal/final/front-access.json)에 출발점과 실제 경로를 남긴다.

## 공개 자료와 수집 범위

- [확장 질의](Unjeong_900m.overpassql)를 [Overpass API](https://overpass-api.de/api/interpreter)에 전송했다. 응답의 원본 자료 시각은 2026년 12월 27일 17시 32분 36초 UTC, 수집 시각은 17시 33분 32초 UTC다. HTTP 200, 비어 있지 않은 elements와 서버의 remark 부재를 확인했다. [원문](overpass-900.json), [요청 기록](overpass-900.meta.json), [변환 전 투영값](projected900.json), [집계와 보정 목록](../evidence/town/outer-audit.json)을 보관했다. 실행 중에는 외부 지도를 요청하지 않는다.
- 수집 사각형은 북위 37.69873°~37.71711°, 동경 126.74244°~126.76560°다. 학교 대표점은 북위 37.70792°, 동경 126.75402°다. 이 점에서 경도 차이 × 88,179.68을 동쪽 X, 위도 차이 × −110,990.96을 남쪽 Z로 두었다. 1단위는 1m이며 기본 보행면은 Y=0이다. 야당과선교의 두 철로 횡단 보행면은 높이가 달라진다.
- [변환기](world.py)는 300m판 원문 268건 모두가 이번 응답에도 같은 형태로 포함됐는지 검사한다. 기존 [학교 주변 144개 도형](../public/map/town.json)에 [확장 1,124개 도형](../public/map/outer.json)을 더해 1,268개를 사용한다. 새 구역의 배경은 945m와 만나는 선까지 준비했다. 수집 사각형에는 node 318개, way 1,786개, relation 15개가 있고 이 중 building 태그가 있는 항목은 608개다. 수집 항목 수, 화면에 포함할 도형 수, 반경과 만나는 도형 수는 다르다.
- 반경 900m와 만나는 항목 1,135개에는 건물·건물 부분 353개, 차도 348개, 보행·자전거 등 경로 211개, 공원 5개, 학교 부지 11개, 운동 시설 19개, 놀이터 13개, 철도 2개, 하천 2개 등이 포함된다. 공원 5개 중 2개는 오름공원의 분리된 영역이다. 선은 하나의 실제 도로를 여러 조각으로 나누기도 한다.
- 건물 외곽 353개 중 아파트 174개다. 170개는 원문의 높이를 적용하고, 27개는 층수로 높이를 환산했다. 부분 건물 1개와 유형에서 높이를 추정한 155개가 있다. 정면의 출입구, 창틀, 상점, 표지판, 난간과 지붕은 가까이서 구분하기 위한 게임용 외관이다.
- [독립 대조](../evidence/town/reference900.json)에서 외곽 8,104개와 내부 고리 14개 좌표쌍을 검사했다. 원본 투영값을 mm로 반올림한 최대 차이는 약 0.000702m다. 현장 측량의 정확도와 별도 이동한 제방길 좌표 14개는 이 값에 포함되지 않는다.

## 새로 만나는 일곱 풍경

각 풍경은 권장 정류장에서 단서까지 실제 길찾기로 이동하고, 마지막 16m는 화살표 없이 8방향 중 한 방향으로 접근한다. 안내를 시작할 지점과 관찰 대상은 [게임 좌표와 단서](../src/town/map.ts)에 분리했다. 아래 링크는 촬영 구도와 사용한 도형 또는 지역 자료다.

| 게임 풍경 | 공개 근거 | 게임에 덧붙인 연출 |
|---|---|---|
| [P5 새암공원 시비길](../evidence/town/field/card-P5.png) | [공원 경계](https://www.openstreetmap.org/way/302749883) · [파주시의 공원과 시비 소개](https://tour.paju.go.kr/news/user/BD_newsView.do?newsSeq=609&q_ctgCd=1002) · [한국관광공사 식생 소개](https://access.visitkorea.or.kr/ms/detail.do?cotId=21ca6d70-5ba0-4f50-ae67-e562ac8f4144) | 시비 위치, 세 개의 비석과 창작 시구, 꽃밭의 배열 |
| [P6 한빛공원 쉼터](../evidence/town/field/card-P6.png) | [한빛공원 경계](https://www.openstreetmap.org/way/302749888) | 팔각 정자와 벚나무, 벤치 |
| [P7 오름공원 바람길](../evidence/town/field/card-P7.png) | [서로 분리된 공원 경계](https://www.openstreetmap.org/way/556041089) · [두 번째 영역](https://www.openstreetmap.org/way/583278814) | 바람개비와 주변 정원 |
| [P8 소리천 보행교](../evidence/town/field/card-P8.png) | [교량 선](https://www.openstreetmap.org/way/643634231) · [하천 중심선](https://www.openstreetmap.org/way/469324159) · [파주시 소리천 친수공간 자료](https://www.paju.go.kr/webcontent/ckeditor/2026/2/3/03888673-92ac-4f99-9b6a-e3ea833002a4.pdf#page=39) | 다리의 폭, 하늘색 아치, 목재와 돌 제방 |
| [P9 고양시 덕이도서관](../evidence/town/field/card-P9.png) | [건물선](https://www.openstreetmap.org/way/645296328) · [고양시 도서관 현황](https://goyanglib.or.kr/MN/program/dataStatus.do) | 지상 3층에 4.1m씩 적용한 높이 12.3m, 책 조형물과 현관 |
| [P10 덕이근린공원 축구장](../evidence/town/field/card-P10.png) | [공원 경계](https://www.openstreetmap.org/way/577980029) · [축구장 경계](https://www.openstreetmap.org/way/666419579) | 골대, 경기장 선과 외곽 시설 |
| [P11 야당역 앞](../evidence/town/field/card-P11.png) | [역 건물](https://www.openstreetmap.org/way/603742883) · [야당역 K328](https://www.openstreetmap.org/node/4643555327) | 서쪽 출입구 위치, 파란 차양과 시계 및 표지 방향 |

## 물길과 도보 연결의 한계

소리천 원본은 중심선이다. 같은 형상의 1156194759번과 1156194821번은 중복을 피하고 469324159번만 사용했다. 수면 폭을 14.2m, [남서쪽 지류](https://www.openstreetmap.org/way/470725803)는 5.4m로 추정했다. 추정 수면과 충돌하던 [동쪽 제방길](https://www.openstreetmap.org/way/1204323836)은 원문을 별도 보존하고 게임 안의 14개 점만 동쪽으로 최대 8.408m 옮겼다. 보정 후 추정 제방길과 물 사이의 계산상 최소 여유는 0.5929m다.

[체험용 목재 데크](../evidence/town/field/deck.png)는 소리천 서쪽에 놓은 게임 시설이다. 중심 (584.6, −133)에서 동쪽을 향하면 1m 앞에 데크 끝, Y=−0.21에 수면이 있다. 물가의 실제 출입과 낚시 허용 여부는 확인되지 않았다.

보행 자료에는 footway 203개, 자전거길 2개, 계단 2개, 기타 길 4개가 있다. 이 중 횡단선 태그는 62개, 교량 태그는 14개다. 접근 제한이 있는 길과 미표시 횡단선은 차도 통과 근거에서 제외했다. [원문 교차 검사](../evidence/town/reference900.json)에 기록한 통행 예외는 다음과 같다.

- [643634228](https://www.openstreetmap.org/way/643634228), [1204323829](https://www.openstreetmap.org/way/1204323829), [1204323831](https://www.openstreetmap.org/way/1204323831)의 횡단선 경로가 차도와 만나는 구간이다.
- [야당과선교](https://www.openstreetmap.org/way/402146075) 하부와 [보행로](https://www.openstreetmap.org/way/768068062)가 만나는 곳은 입체 교차로 처리했다. 교량 아래 통로 크기와 외관은 추정이다. 소리천은 원문에 교량으로 표시된 보도교 구간에서만 물 위를 건넌다.
- 학교 주변 G0~G15는 [기존 연결로](../evidence/town/map-audit.json), 추가 U0~U17은 [새 연결로](../public/map/links.json)다. 가상 연결로 34개는 기존 길들을 잇기 위해 추가했으며 OSM에 등록된 길과 구분했다. [평면도](../evidence/town/grid900.png)에서 보라색으로 표시했다. 차도나 철도를 가로지르는 임의의 지름길을 만들지 않았다.

학교와 도로 남쪽을 잇는 보행 근거가 부족해 게임에서 Z가 142보다 큰 쪽을 분리했다. 학교 쪽 26개 지점과 남쪽 4개 지점 사이에는 가상 버스를 쓴다. 버스 7개 정차 지점은 실제 승강장 노선과 관계가 없다. 북쪽은 운정초, 새암공원, 한빛공원, 오름공원, 소리천, 야당역이고 남쪽은 덕이근린공원이다.

### 게임용 횡단보도 추가

학교 앞과 단지, 외곽에 보행 위치를 알아보기 쉬운 횡단보도 72곳을 추가했다. [게임용 위치 목록](../src/town/crossings.ts)의 X1~X72는 추정 배치이며 실제로 횡단보도가 설치되었는지는 확인하지 않았다. 각 항목의 `road`는 기준 도로의 OpenStreetMap 번호다. 흰 띠의 방향은 지도에서 가져온 도로 중심선에 수직으로 맞추고 차도 폭과 표식 폭, 양쪽의 대기 지점을 함께 기록했다. 원본 도로와 보행로 파일은 유지했다. 실제 관찰·통학에는 현장 신호와 횡단시설을 이용해야 한다.

교문 동쪽의 회차 공간은 계속 막혀 있다. 차량 회차 공간을 따라 바깥으로 걸으면 [북쪽 횡단보도](../evidence/road-fix/school.png)에서 양쪽 보도를 오갈 수 있다. 건너편에서는 [회차 공간을 우회하는 보도](../evidence/road-fix/roundabout.png)로 꽃밭까지 이어진다. 게임의 보행 판정과 길 찾기가 같은 선분과 폭을 사용하며 보도와 차도 사이에는 단차를 두지 않았다. 횡단보도가 없는 차도와 철도, 하천, 학교 경계는 기존 제한을 적용한다.

| 확인한 내용 | 재현 명령과 증거 |
|---|---|
| 추가한 횡단보도 72곳의 중앙과 양 가장자리, 양방향 이동, 보행 허용선 밖 144곳의 차단 | `node test/road-static.mjs` · [원본 도형과 대조](../evidence/road-fix/static.json) |
| 3D 소품을 포함한 양방향 길 찾기와 주변 동선 147건, 동네 30지점의 방향쌍 870건 중 도보 662건과 셔틀 구역 분리 208건 | `node test/road-view.mjs --all` · [Chrome 판정 결과](../evidence/road-fix/views.json) |
| 실제 학생창에서 횡단보도 왕복, 한빛로 무단 진입 차단, 회차부 동쪽에서 꽃밭으로 이동한 뒤 현관 복귀 | `node test/road-keys.mjs` · [입력별 좌표](../evidence/road-fix/keyboard.json) · [횡단 중](../evidence/road-fix/play-middle.png) · [흰 띠 바깥](../evidence/road-fix/play-road-blocked.png) |

두 브라우저 검사는 5304번 로컬 개발 서버를 사용한다. 키보드 검사를 재현할 때는 다른 시연과 겹치지 않게 비어 있는 자유 활동 시험방 `test2`를 쓴다. 이전 검사 항목의 평면도와 거리표는 이 횡단부 추가 전의 측정 자료다.

| 추가 연습장 | 출발 정류장 | 도보 거리 |
|---|---|---:|
| [한빛 숲길](../evidence/town/field/arena1.png) | 운정초 | 95.27m |
| [새암 숲터](../evidence/town/field/arena2.png) | 새암공원 | 189.96m |
| [오름 마당](../evidence/town/field/arena3.png) | 오름공원 | 34.68m |
| [덕이 풀밭](../evidence/town/field/arena4.png) | 덕이근린공원 | 167.82m |
| [소리천 둔치](../evidence/town/field/arena5.png) | 소리천 | 99.68m |

각 연습장은 학교와 놀이터 등 생활 장소를 피한 반경 6m의 게임 전용 평지다. 가장자리의 낮은 풀과 들꽃은 발밑 공격 예고를 가리지 않게 배치했다. 연습장 사진은 지형만 확인하기 위한 장면이다.

## 학교 주변 300m의 원본 근거

동봉 [Overpass 질의](Unjeong_300m.overpassql)를 [Overpass API](https://overpass-api.de/api/interpreter)에 한 번 POST했다. 2026년 12월 27일 15시 19분 26초 UTC 기준으로 HTTP 200과 비어 있지 않은 elements, remark 없음, 좌표와 노드 수 일치를 확인했다. [원문](overpass-source.json)과 [요청 시각·출처](overpass-source.meta.json)를 저장했다. 학교 주변은 로컬 [기존 도형](../public/map/town.json)을 사용한다.

| 구분 | 포함 범위 | 도형 수 | 건물 | 차도 | 보행·자전거 길 |
|---|---|---:|---:|---:|---:|
| 수집 원문 | 약 400m 여유를 둔 사각형 | 268 | 85 | 별도 집계 생략 | 별도 집계 생략 |
| 게임에 포함 | 335m와 만나는 도형, 온전한 외곽 유지 | 144 | 48 | 66 | 8 |
| 본편 판정 | 반경 300m 원과 만나는 도형 | 122 | 42 | 53 | 8 |

- 원문 254개 way와 14개 node를 [투영 좌표](projected.json)에 원본 태그와 함께 보존했다. 해당 응답에는 relation과 building:part가 없었으며, 닫히지 않은 건물과 중복 외곽은 발견되지 않았다. 조사 범위 원과 학교·단지 부지에는 건물 높이를 부여하지 않았다.
- 원래 지름 600m의 학교 주변을 확장판에 유지했다. 원점은 학교 대표점 북위 37.70792°, 동경 126.75402°이다. 동쪽 X는 경도 차이 × 88,179.68, 남쪽 Z는 위도 차이 × −110,990.96이다. 높이는 Y축, 1단위는 1m다. 동봉 [시설점](Unjeong_300m.geojson)은 경도, 위도 순이다.
- 게임 지도에 남긴 1,188개 좌표쌍을 원문 투영값과 대조했다. 전체 원문의 mm 반올림에 따른 최대 차이는 0.000693m 미만이다. 원본의 측량 정확도와 투영 자체의 오차는 이 수치에 포함되지 않는다. [도형 수·보정 내역](../evidence/town/map-audit.json)
- 학교 주변 300m 안에는 보도 7개와 자전거길 1개가 있다. 차도 53개는 3개 보조간선, 19개 주거지 도로, 24개 서비스 도로, 3개 대로 본선과 연결로 3개, 공사 구간 1개다. 이 숫자는 OSM 선의 수이며 각기 다른 도로명 수가 아니다.
- [운정초 부지](https://www.openstreetmap.org/way/641490972)·[교사동](https://www.openstreetmap.org/way/642080883)·[운동장](https://www.openstreetmap.org/way/1182378857)을 구별했다. [운정중](https://www.openstreetmap.org/way/641490973)의 두 동과 지상층이 비는 연결동은 1025150432, 1025150433, 1025150434번을 따랐다. 북쪽 와석초와 운정중 교내는 배경으로 유지한다.
- [한빛마을 7단지](https://www.openstreetmap.org/way/641490971)의 [동별 층수 자료](https://gplace.teamcat.app/complex/6638)와 OSM 태그를 대조했다. 705동은 12층 35m, 707·708동은 각각 25층 71m, 716동은 16층 46m다. 높이 m 값은 OSM에 따른다. 모서리 장식과 파라펫은 건물 높이 위에 더해진다.
- [동서대로](https://www.openstreetmap.org/way/392318173), [한빛로](https://www.openstreetmap.org/way/880314068), [와석순환로](https://www.openstreetmap.org/way/302741218)와 [7단지 보행로](https://www.openstreetmap.org/way/1154648045), [학교 동쪽 보행로](https://www.openstreetmap.org/way/1182378849)는 도면의 중심선을 유지했다. [정류장](https://www.openstreetmap.org/node/3070194880)과 [맞은편 정류장](https://www.openstreetmap.org/node/3070194882)은 서로 다른 위치의 승강장으로 두었다. 후자는 경계 바깥의 배경이다.

## 학교 주변 300m의 추정과 놀이터

학교 주변 300m 내 건물 42채 중 28채는 OSM 높이, 3채는 층수, 나머지 11채는 유형을 사용했다. 층수만 있는 학교는 층당 3.9m로 환산했다. 높이와 층수가 모두 비어 있는 일반 건물은 2층, 북쪽 교회는 5층으로 놓고 층당 3.6m를 적용했다. 남쪽 동서대로의 1272953323번과 1365550349번은 원본 외곽을 사용한 저층 상가다. 학교의 동쪽 경계가 회차로 쪽으로 꺾이는 지점에 게임용 교문을 두었다. 건물 출입구와 판석, 울타리의 실제 위치는 검증되지 않았다.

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

## 모델과 계절 표현

- 학교, 아파트, 상점 외관은 직접 만든 벽돌, 석재 줄눈, 창틀, 색유리와 커튼, 옥상 무늬를 공유한다. 유리의 반사는 미리 그린 색으로 표현했다. 야당역과 도서관은 기둥, 손잡이, 타일, 차양과 책 조형물을 따로 만들었다. 판자 데크에 나뭇결과 못, 난간에 접지 음영을 더했다.
- 조경은 dogfooter의 kArchive 경량 GLB 8종에서 출발했다. 카드를 제거한 잎의 색과 연결 군집을 바탕으로 겹친 수관과 둥근 넓은 잎, 이어진 가지를 구성했다. 수관 표면 가까이로 사과를 붙이고 작은 꼭지와 잎을 달았다. 수관, 나무껍질과 바위 단면은 [공유 질감](../src/town/grove.ts)으로 처리한다. [재사용 모델 51종의 출처와 검사 결과](../evidence/town/assets.json)에 조경과 창작 부품이 구분돼 있다.
- 기본 봄 색을 원본으로 기억하고 [야외](../src/town/seasons.ts)와 [창밖 정원](../src/school/campus.ts)에서 같은 계절 처리를 쓴다. [사계절 비교](../evidence/town/seasons/check.json)에서 계절별 결과가 다르고 봄으로 복귀한 화면이 처음과 일치했다. [교실과 복도](../evidence/town/seasons/campus-check.json)의 정원은 모델 로드 전 계절 변경과 폐기 후 정리도 확인했다.
- [전후 비교 13쌍](../evidence/town/index.html#compare)은 같은 카메라에서 촬영했다. [초기](../evidence/town/plain/detail.json)와 [최종](../evidence/town/refined/detail.json)의 그리기 호출 수는 13쌍 모두 같았다. [정자 장면](../evidence/town/refined/park.png)의 삼각형은 64,880개에서 66,118개로 약 1.9% 늘었다. 이 비교는 조경과 건물의 세부 수정에 한정한다.
- 실물 놀이터 경계, 기구의 현재 교체 상태, 실제 학생 통행 허용 여부, 31624번과 개별 승강장 방향의 대응, 출입구와 수종, 정확한 고저차와 수위는 확인하지 않았다.

## 보행과 비용 검사

1. [전체 경로](../evidence/town/walking900.json)에서 이동 반경 0.22m로 출발지와 목적지 방향쌍 870개를 확인했다. 같은 구역 662개가 연결되고 다른 구역 208개가 차단됐다. 활동 지점 가까이에서 출발한 472건도 검사했다. 마지막 16m 후보는 P1과 P2 각각 2개를 포함해 13개다. 전체 검사에 중복 포함 8,651,120개 위치를 사용했다.
2. [독립 선분 검사](../evidence/town/reference900.json)는 [중복을 뺀 선분 684개](../evidence/town/segments900.json)와 가상 연결로 18개를 원본 도형에 겹쳤다. 차도·회차부·건물·학교·수면에 닿는 부분의 통행 예외를 검사했다. 허용하지 않은 접촉은 0건이었다. [학교 주변 검사](../evidence/town/road-audit.json)에서도 기존 방향쌍 90개와 고유 선분 257개, 교문 통과 32건을 대조했다. 계산상 폭과 거리이며 현장 안전성 판단에 사용할 수 없다.
3. [실제 지도 그리기](../evidence/town/atlas-check.json)에서는 30개 위치 각각에서 한 변 56m, 300m, 1,900m 크기로 축척을 바꿔 90회 그렸다. 빈 화면, 그린 뒤 좌표계 복구와 별도 22개 경로 면적을 검사했다. [동네 답사](../evidence/town/index.html)에서 경로 지도와 전체 지도를 전환할 수 있다.
4. 1m 길찾기 격자는 필요한 64m 구역만 확보한다. 3D 조경 37,285개는 같은 종류별로 묶어 그린다. 48m 건물 구역은 가까울 때 상세 외벽을 추가하고 멀어지면 비운다. 화면 안의 묶음만 장면에 연결한다. 지면의 접지 음영과 일부 구역의 정적 투영 그림자를 사용한다. 지도를 열 때는 [3D 전경 촬영](../evidence/town/field/whole.png) 대신 2D 도형을 그린다.
5. Chrome 159, Radeon RX 6750 XT, 1366×768인 이 PC에서 한 명의 동네 이동 10구간을 측정했다. 구간별 시작 부분의 9프레임을 준비한 뒤 48프레임 동안 측정한 결과, 최종 74.63~75.03fps였다. [초기](../evidence/town/speed-baseline.json)에서 [최종](../evidence/town/speed.json)까지 각 구간의 CPU 명령 제출 시간 중앙값은 1.8~2.2ms에서 0.7~1.1ms로 줄었다. 두 측정 사이에 화면 밖 물체 관리와 모델 개선을 함께 반영했다. 별도 장거리 이동 961회 갱신 시 상세 건물은 531개 구역 중 최대 9개 구역을 유지했다. 갱신의 95백분위는 0.5ms다.
6. 동네 단독 검사에는 24명, 전투 연출과 게임 UI가 포함되지 않는다. 이 결과로 실제 학교 크롬북에서의 프레임을 추정하지 않는다. [53개 시점](../evidence/town/field/render.json) 중 수직 전경과 넓은 검수 시점은 평소 플레이 중 사용하지 않는다.

## 재현

`GS2_Town`에서 실행한다. Python 3과 Pillow, 맑은 고딕 또는 Noto Sans CJK, 프로젝트 Playwright와 설치된 Chrome을 사용한다. [새 PC의 설치와 대조 방법](../../README.md#지도와-그래픽을-다시-검증할-때)대로 준비했다면 PowerShell에서 `.\.venv\Scripts\Activate.ps1`로 가상 환경을 활성화하거나 아래 명령의 `python`을 `.\.venv\Scripts\python.exe`로 바꾼다. 원문을 재요청하지 않고 저장해 둔 수집 시점의 파일을 읽는다. 브라우저 검사는 별도 창에서 진행하며 먼저 이 프로젝트의 개발 서버가 실행 중이어야 한다. 포트는 현재 서버 주소에 맞춘다. 갤러리의 초기 비교 이미지는 수정 전 기록으로 유지한다.

```powershell
python -B -X utf8 mapping/make_map.py
python -B -X utf8 mapping/world.py
python -B -X utf8 mapping/links.py
python -B -X utf8 mapping/extent.py
$env:GS2_URL = 'http://127.0.0.1:5304'
node test/town-review.mjs verify entrance gate life quest battle P0 P1 P2 P3 P4 P0-all P1-all P2-all P3-all P4-all bird schoolFront schoolSide tower homeDoor shopCorner roof Hanbit
node test/town-routes.mjs
python -B -X utf8 mapping/audit.py
python -B -X utf8 mapping/check_900.py
node test/town-assets.mjs
node test/town-field.mjs all
node test/town-detail.mjs
node test/town-seasons.mjs
node test/town-campus.mjs
node test/town-speed.mjs
node test/town-atlas.mjs
python -B -X utf8 mapping/report.py
node test/town-report.mjs
```

## 데이터 출처와 이용 조건

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

OSM 원본과 가공한 지도 데이터는 위 ODbL로 함께 제공한다. 원문과 질의 및 가공 코드는 이 폴더, 게임에서 사용하는 결과는 [지도 데이터 폴더](../public/map/)에 있다. 항공 사진, 거리뷰나 지도 이미지를 게임 텍스처로 넣지 않았다. 게임 코드와 별도 조경 모델의 출처·라이선스는 지도 데이터와 구분한다.
