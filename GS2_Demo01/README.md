# 그로잉스타즈 2 · 운정초 300m 플레이판

**300m판은 상위 폴더의 [그로잉스타즈2_300m_실행.cmd](../그로잉스타즈2_300m_실행.cmd)를 사용합니다.** 이 페이지는 시연 이후 개발과 검증을 이어갈 때 참고하세요. 키보드·태블릿 체험 순서는 [300m 시연 안내](../300m_시연_안내.md), 캡처와 실측 표는 [검수 페이지](evidence/index.html)에 있습니다.

## 이 PC에서 열기

- Node.js 24.18.0과 Windows의 Chrome 159를 사용했습니다. 빌드가 든 실행판은 Node.js 22.12 이상만 있으면 동작합니다. `npm start`는 `dist`와 `server`만 사용합니다.
- 기본 주소는 [실행 도구](http://127.0.0.1:5300/), [학생](http://127.0.0.1:5300/student), [교사](http://127.0.0.1:5300/teacher), [TV](http://127.0.0.1:5300/tv), [3D 도감](http://127.0.0.1:5300/assets-lab)입니다.
- `node server/main.mjs --all`은 Windows 기본 브라우저에 시연 탭을 엽니다. `--check`로 브라우저를 열지 않고 포트와 페이지 경로를 확인할 수 있습니다. 첫 포트의 같은 서버는 재사용하며 다른 프로그램이 먼저 쓰는 경우 다음 포트를 검사합니다.
- 디렉터리를 옮기더라도 `server`와 `dist`가 나란히 있어야 합니다. `file://`로 게임 HTML을 열지 마세요. 정리해 둔 `evidence/index.html`은 파일에서 바로 열립니다.

## 개발과 검증

현재 폴더에 개발 의존성이 있습니다. 소스 묶음을 새로 풀어 코드까지 수정할 때는 Node.js 24와 `npm ci`로 잠금 파일을 설치하세요. 처음 의존성을 받을 때만 패키지 저장소가 필요합니다. 게임의 학생·교사·TV는 모두 오프라인에서 로컬 서버에 연결됩니다.

| 명령 | 수행 범위 |
|---|---|
| `npm run dev` | 개발 서버 기본 5297. 로컬 관리와 학생 세션에 같은 Node.js 모듈을 사용합니다. |
| `npm test` | 얼굴·착장과 해제, 교실 배치, 가상 학급의 입력·동기화 규칙을 검사합니다. |
| `npm run build` | TypeScript 검사 후 Vite 번들을 만듭니다. 해시를 가진 파일을 먼저 쓰고 진입 문서를 교체합니다. 지금 시연하는 탭에서 요구할 수 있는 기존 파일은 남깁니다. |
| `npm run verify -- --smoke` | 최적화 빌드 무결성, 격리 서버 기동, 학생·교사·TV와 전체 화면을 확인합니다. |
| `npm run verify` | 단위 시험과 진입, 에셋 4방향 검사, 첫 등교부터 공유·복귀까지의 자동 회귀 시험입니다. |
| `npm run verify:full` | 위 시험에 TV·시간표, 두 가상 학생과 분리 학급, 오프라인 복귀, 터치, 탐험 네 곳, 모험, 전투, 통합 체험, 양쪽 문 왕복·재접속·복귀 예외와 성능을 추가합니다. 긴 검사입니다. |
| `npm run verify:full -- --parallel` | 나머지 검사는 세 서버에서 나눠 진행하고 성능은 단독으로 측정합니다. `--resume`을 더하면 빌드와 서버·입력 도구·시험 파일이 같은 경우 이전에 통과한 항목의 결과를 재사용합니다. |
| `node tools/review.mjs`, `node test/review.mjs` | 보존한 전후 자료와 실연 결과로 검수 HTML을 만들고 사진·영상과 비교 UI, 모바일 너비를 검사합니다. |

회귀 시험은 시스템이 지정한 빈 포트에 별도 프로세스로 검수 학급을 만들고 종료합니다. 검수 결과를 `evidence/verify` 또는 `evidence/verified`에 기록합니다. `test/driver.mjs`의 `?qa=1`은 플레이 상태를 읽는 용도입니다. 실제 행동은 Chrome의 키보드·버튼·터치 이벤트로 실행합니다. 24명 장면은 GPU 표시 부하를 재현합니다. 서버 접속자 수는 실제 가상 학생과 모의 친구 수를 유지합니다.

### 특정 시연 다시 실행하기

직접 시나리오를 돌리는 경우에는 최적화 서버를 먼저 켜고 새 PowerShell 창을 이 폴더에서 여세요. 수업 복귀 시험은 `test2` 방만 사용합니다. 두 학생 시험은 별도 두 방을 초기화하므로 같은 방에서 병렬로 실행하지 마세요.

```powershell
$env:GS2_URL = 'http://127.0.0.1:5300'
$env:GS2_ROOM = 'test'
node test/roundtrip.mjs
node test/day.mjs
$env:GS2_ROOM = 'test2'
node test/recall.mjs
```

- `test/classroom.mjs`에 환경 변수 `GS2_FILM=1`을 지정하면 설치된 FFmpeg로 세 Chrome 창을 동시에 녹화합니다. 영상에는 PC 음성이나 음악이 포함되지 않습니다.
- 도감은 실제 모델·리그를 불러와 회전, 확대, 부착점과 경계를 확인합니다. 모델 변경 후 `node test/catalog.mjs --emit`을 현재 빌드에서 실행한 뒤 다시 빌드하면 썸네일과 `public/catalog/index.json`이 함께 반영됩니다. 사용 중인 서버와 변경한 소스가 일치하는지 먼저 확인하세요.
- 별도 검사 페이지는 개발 서버에 있습니다. `node test/avatar-browser.mjs`, `node test/school-view.mjs`, `node test/town-review.mjs verify all`은 `GS2_URL`에 개발 서버 주소가 필요합니다. 지도는 [공간 근거와 재생성 절차](mapping/README.md)를 따릅니다.
- Windows에서 `python -X utf8 tools/pack.py --unpack-test`로 실행 파일만 보존합니다. `node test/portable.mjs`는 이 압축 해제본의 모든 런타임 자료와 브라우저 동작을 대조합니다. `python -X utf8 tools/pack.py --proof`는 최신 빌드의 완전한 검증을 확인한 뒤 소스와 검수 자료를 따로 묶습니다. 같은 이름의 기존 묶음은 덮어쓰지 않습니다.

## 구조와 데이터 경계

| 위치 | 담당 |
|---|---|
| `src/avatar` | 얼굴 카드·표정·헤어, 옷본과 본 리그, 공통 외형·학생증 렌더. 얼굴과 팔다리는 한 색으로 고정합니다. |
| `src/school` | 교실·복도, 좌석 배치와 책상, 착석과 장식 위치, 공개 선반, TV 교실 |
| `src/town`, `public/map` | 게임용 보행 구역, 도형·경로, 건물 입면, 놀이 시설과 조경 |
| `src/stage.ts`, `src/game.ts`, `src/controls.ts` | 직교 카메라, 보행, 입력, 가림 처리와 동작 전환 |
| `src/activities` | 채집망, 실제 장면 촬영, 학용품 코스와 전투의 판정·표현 |
| `src/student.ts`, `src/teacher.ts`, `src/tv.ts` | 분리된 역할 화면. 학생에게 운영 버튼을 제공하지 않습니다. |
| `server/session.mjs`, `server/main.mjs`, `src/sync.ts` | 메모리 학급, 사건 ID·버전과 순서, 공개·개별·교사 전용 수신 자료, SSE와 로컬 POST |

서버는 `127.0.0.1`로 제한합니다. 가상 학생 두 명과 모의 친구 네 명을 사용합니다. 접속 주소는 인증 수단이 아닙니다. 서버에서 학급별 데이터와 TV에 보낼 항목을 분리합니다. 실제 학생 자료와 평가 정보는 입력하지 마세요. 별도 DB나 영구 저장, 운영 권한, 외부 서비스와의 연결은 없습니다. 책상과 진행은 서버가 살아 있는 시연 세션 동안 유지됩니다. 서버를 종료하면 사라집니다.

Chrome 내장 시계로 등교부터 하교, 점심과 날짜 변동을 확인하려면 `node test/tv-day.mjs`, 전투와 모험을 다시 녹화하려면 `node test/clips.mjs`를 사용하세요. 녹화에는 ffmpeg가 필요합니다. 두 명령 모두 시험용 test 학급을 사용합니다. `python -X utf8 tools/check-package.py`로 실행용과 소스용 ZIP의 공통 파일을 비교하고 검수 화면의 파일 연결을 검사합니다.

## 제작 자료

상위 폴더의 `학교기기_24명_성능측정.html`은 Chrome에서 직접 여는 오프라인 진단 파일입니다. 본편과 같은 Stage의 교실, 두 나무 메시, 가상 학생의 모델을 사용합니다. `node tools/hardware.mjs`로 빌드한 뒤 `node test/hardware.mjs`로 오프라인, 기기 회전, 배치 전환, 결과 파일 저장과 오류를 확인합니다. `node test/seating.mjs`와 `node test/seating.mjs --walk`는 5297 개발 서버에서 별도 test2 가상 학급을 초기화해 내 자리와 이동을 검증합니다.

- 캐릭터, 교실, 활동, 건물 외장·가구·시설·효과는 Three.js 기반 자체 생성 모듈입니다. 동일 견본의 색이나 얼굴 카드, 자세만 달라져도 도감에서 비교할 수 있으므로 도감 숫자를 독립 모델 수로 해석하지 않습니다.
- [Three.js와 글꼴 고지](public/licenses/libraries.txt) · [dogfooter의 kArchive 자연물 사용 범위](public/licenses/nature.txt) · [경량 조경 원본 목록](public/nature/manifest.json). 소장한 자료를 변형한 게임용 8종입니다. AI 학습에는 사용하지 않습니다. 원본 경로는 출처 추적용이며 실행 시 접근하지 않습니다.
- [지도 © OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). 응답 원문은 `mapping/overpass-source.json`, 게임 도형은 `public/map/town.json`입니다. 외곽의 확인 여부, 높이와 배치 추정, 관찰 지점의 게임용 이름, 통행 확인의 한계는 지도 문서에 따로 적었습니다.
- D안의 가벼운 동작과 시야를 유지합니다. 실시간 그림자 추적은 쓰지 않습니다. 교실 정적 음영은 공간과 가구가 바뀔 때 갱신하며 월드에서는 조경과 인물의 접지 표현을 가볍게 처리합니다. 저속 장면에서는 내부 렌더 해상도를 조정합니다.
