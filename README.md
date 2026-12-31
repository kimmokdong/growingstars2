# 그로잉스타즈 2

**[그로잉스타즈 2 위키 · 전체 진행 상황과 화면별 검수표](그로잉스타즈2_위키.html)** — 이 폴더에서 HTML을 더블클릭하면 서버 없이 열립니다. 기능을 검색하고 게임 화면을 크게 보거나 직접 확인한 항목에 표시할 수 있습니다.

초등학교 6학년 학급을 위한 Three.js 생활·성장 액션 RPG입니다. **현재 개발 위치는 [GS2_Town](GS2_Town/)** 입니다. 교실에서 오늘의 임무를 고르고 운정초와 한빛마을, 운정호수공원을 탐험합니다. 친구들의 활동으로 함께 가꾼 정원이 교실과 마을에 나타납니다.

![8단지 상가를 지나는 학생](GS2_Town/evidence/renewal/final/walk/dojang.png)

## 다른 PC에서 이어서 개발하기

Git과 **Node.js 24**를 준비합니다. 검증에 사용한 버전은 Node.js 24.18.0입니다. 최초 의존성 설치에는 인터넷 연결이 필요합니다.

```sh
git clone https://github.com/kimmokdong/growingstars2.git
cd growingstars2
```

Windows에서는 **[다른PC_개발준비.cmd](다른PC_개발준비.cmd)** 를 실행합니다. 준비가 끝나면 [그로잉스타즈2_실행.cmd](그로잉스타즈2_실행.cmd)를 열어 빌드된 게임과 교사·TV를 확인합니다. 개발 중에는 터미널에서 아래 명령을 사용합니다.

```sh
cd GS2_Town
npm ci
npm run build
npm test
npm run dev
```

준비 스크립트를 이미 실행했다면 `GS2_Town`에서 `npm run dev`만 실행하면 됩니다. 잠금 파일이 변경됐을 때는 `npm ci`로 설치를 갱신합니다. 개발 서버의 터미널에 표시되는 주소를 사용하세요. 기본 개발 포트는 5303, 빌드된 게임은 5302입니다.

| 화면 | 빌드된 게임의 기본 주소 |
| --- | --- |
| 시작 | [실행 도구와 가상 학생 선택](http://127.0.0.1:5302/) |
| 학생 | [학생 게임](http://127.0.0.1:5302/student?room=stars) |
| 교사 | [교사 화면](http://127.0.0.1:5302/teacher?room=stars) |
| 교실 | [교실 TV](http://127.0.0.1:5302/tv?room=stars) |
| 지도 | [건물 편집기](http://127.0.0.1:5302/building-map.html) |

학생 창에서 **이어하기**를 고릅니다. E로 책상을 꾸미고 **오늘의 교실**에서 임무를 선택해 보세요. 정원으로 길을 찾으면 Space를 길게 눌러 걷고, 문 앞에서 E로 나갑니다. 꽃밭에서 E로 봄이에게 말을 건 뒤 E로 물을 줍니다. M → 셔틀 → 운정호수공원을 고르면 가까운 정류장까지 안내합니다. 마을에서는 북쪽 고정과 쿼터뷰를 전환할 수 있습니다.

교사가 **교실로 모이기**를 누르면 10초 뒤 모두 자기 자리로 돌아옵니다. 모이는 동안에는 **모이기 취소**를 누를 수 있고, 돌아온 학생은 바로 활동을 이어갈 수 있습니다. 학생이 내 책상에서 **반에 공유**를 누르면 작품과 현재 별명이 반 전시와 TV에 나옵니다.

WASD 또는 방향키로 움직이고 J로 공격하고 K로 피하며 U로 비법을 씁니다. 태블릿은 왼쪽 스틱과 오른쪽 행동 버튼을 사용합니다.

**운정 전체 지도와 자동 저장을 쓰려면 세 화면 모두 `?room=stars`로 엽니다.** 이 PC에서 가상 학생으로 체험하는 환경입니다. 실제 학생 자료는 입력하지 마세요. 이전 900m 시연반은 실행 도구 하단에서 따로 열 수 있습니다. [저장과 검증 방법](GS2_Town/README.md#운정-전체-지도와-저장-학급)을 확인하세요.

## 개발 자료

- [현재 게임 안내](GS2_Town/README.md) · [시연 순서](아침에_먼저_보기.md) · [개발 기록](PROGRESS.md)
- [게임 설계](GS2_01_GamePlan.md) · [검수 기준](GS2_03_Acceptance.md) · [후속 설계안](05_Final_Plan.md)
- [한빛마을 검수 화면](GS2_Town/evidence/renewal/index.html) · [플레이 영상](GS2_Town/evidence/renewal/final/street-tour.mp4) · [얼굴 비교](GS2_Town/evidence/face-refine/compare.html)
- [지도 재생성 방법](GS2_Town/mapping/README.md) · [자연물 입력 모델](GS2_Asset_Review/models/) · [학교 기기 오프라인 측정 도구](GS2_Town/evidence/renewal/devices/)
- [900m 동네 답사](GS2_Town/evidence/town/index.html) · [성능 개선 전후 비교](GS2_Town/evidence/slow-tuned/COMPARISON.md) · [24명 접속·재접속 검사](GS2_Town/evidence/cohorts/README.md)

검수 HTML은 복제한 폴더에서 Chrome으로 직접 열어 사용합니다. 실제 조작을 검사할 때는 Chrome 설치 후 `GS2_Town`에서 `npm run verify -- --smoke`를 실행합니다. 전체 검사는 `npm run verify:full -- --parallel --neighborhood`입니다. 지도 재생성에는 Python 3, 검수 영상과 미리보기 재생성에는 FFmpeg가 필요합니다.

본게임의 지도 입력 자료와 조경 모델, 현재 검수 화면이 읽는 파일을 함께 관리합니다. 이전 버전 소스는 [300m 시연판](GS2_Demo01/)과 [쿼터뷰 실험판](GS2_QuarterView_Lab/)에 있습니다. 이전 시연 기록에 등장하는 중간 캡처, 백업 ZIP과 외부 에셋 카탈로그는 개발 PC의 별도 자료입니다. 과거 작업 지시서와 일정은 당시의 설계 기록입니다.

### 지도와 그래픽을 다시 검증할 때

게임 개발은 위의 Node.js 준비만으로 시작할 수 있습니다. 지도·성능 자료까지 대조하려면 **`GS2_Town` 폴더**에서 아래 명령을 실행합니다. Python 3.14와 Windows용 Chrome에서 확인했습니다. Python 패키지는 이 프로젝트의 가상 환경에 설치합니다.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -X utf8 mapping/check_blocks.py
.\.venv\Scripts\python.exe -X utf8 mapping/audit.py
.\.venv\Scripts\python.exe -X utf8 mapping/check_900.py
.\.venv\Scripts\python.exe -X utf8 test/slow-device-images.py
node test/town-report.mjs
node test/compare-devices.mjs --neighborhood --sample-only
```

지도 대조는 저장소에 보관한 경로를 사용합니다. 지형이나 충돌 범위를 바꾼 뒤에는 [지도 재현 절차](GS2_Town/mapping/README.md#재현)에 따라 새 경로를 기록하세요. [공개 자료 목록](GS2_Town/mapping/public-inputs.json)에 있는 전국·지역 단위 원자료는 상가·단지 정보를 새로 수집할 때 씁니다. 현재 마을을 편집할 때는 저장소의 추출본을 사용합니다.

## 다른 PC로 옮길 때

**개인이 편집한 지도는 원래 브라우저에서 별도로 내보내야 합니다.** [건물 지도](그로잉스타즈2_건물지도.html)의 **수정본 내보내기 → 수정본 JSON 내려받기**로 저장한 파일을 새 PC의 지도에서 불러옵니다. 기본 지도는 저장소에 포함됩니다. 학급은 시연 서버 메모리에서 동작합니다. 개인 지도 수정본, 학생 정보, 운영 계정 또는 인증 파일은 커밋하지 마세요.

지도는 [OpenStreetMap](https://www.openstreetmap.org/copyright/ko)과 공개 자료를 게임용으로 가공했습니다. 실제 통학로나 영업 여부를 판단하는 자료로 사용할 수 없습니다. [지도 자료 출처](GS2_Town/public/licenses/places.txt) · [자연물 모델 출처와 이용 조건](GS2_Town/public/licenses/nature.txt) · [라이브러리 고지](GS2_Town/public/licenses/libraries.txt)
