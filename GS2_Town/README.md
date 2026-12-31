# 그로잉스타즈 2 · 운정초와 운정호수공원

GitHub에서 처음 받았다면 [다른 PC 개발 준비](../README.md#다른-pc에서-이어서-개발하기)를 먼저 진행하세요. **[그로잉스타즈2_실행.cmd](../그로잉스타즈2_실행.cmd)를 더블클릭하고 시연 중에는 실행 창을 열어 두세요.** 실행할 때 필요한 것은 Windows, Node.js 22.18 이상과 WebGL 2가 되는 브라우저입니다. 배포나 로그인 없이 이 PC 안에서만 작동합니다. 실제 학급을 인터넷에 여는 방법은 [배포 안내](deploy/배포_안내.md)에 따로 있습니다.

[아침에 먼저 보기](../아침에_먼저_보기.md) · [한빛마을 검수](evidence/renewal/index.html) · [첫 등교 인쇄물](output/pdf/등교와_반_전시.pdf) · [동네 답사](evidence/town/index.html) · [제작·검사 기록](../PROGRESS.md)

## 이 PC에서 열기

- Node.js 24.18.0과 Windows의 Chrome 159를 사용했습니다. 빌드가 든 실행판은 Node.js 22.18 이상만 있으면 동작합니다. `npm start`는 `dist`, `server`, `src/field/shared`, `src/town`을 사용합니다.
- 기본 주소는 [실행 도구](http://127.0.0.1:5302/), [학생](http://127.0.0.1:5302/student?room=stars), [교사](http://127.0.0.1:5302/teacher?room=stars), [TV](http://127.0.0.1:5302/tv?room=stars), [3D 도감](http://127.0.0.1:5302/assets-lab)입니다.
- `node server/main.mjs --all`은 Windows 기본 브라우저에 시연 탭을 엽니다. `--check`로 브라우저를 열지 않고 포트와 페이지 경로를 확인할 수 있습니다. 첫 포트의 같은 서버는 재사용하며 다른 프로그램이 먼저 쓰는 경우 다음 포트를 검사합니다.
- 디렉터리를 옮길 때는 `GS2_Town` 폴더를 통째로 옮기세요. `server`가 `dist`와 `src`의 공용 규칙을 함께 읽습니다. `file://`로 게임 HTML을 열지 마세요. 검수 화면 `evidence/renewal/index.html`은 파일에서 바로 열립니다.

## 크롬북 체험 데모

- `GS2_Town`에서 `npm run demo` 또는 `node server/main.mjs --demo`로 실행하고 `http://127.0.0.1:5304/`를 엽니다. 데모 화면이 반영된 `dist`가 필요합니다. 기본 포트가 사용 중이면 종료합니다.
- `--demo`는 `--online`, `--dev`, `--pilot8`, `GS2_LOAD`와 함께 사용할 수 없습니다. 교사는 `/teacher?room=stars`에서 26명 좌석표와 기존 교사 도구를 사용합니다. 온라인 학급은 학생 계정과 24석을 사용합니다.
- 학생은 아이디 `3301`~`3326`과 비밀번호 `1234`로 입장합니다. 계정을 바꾸려면 `/?login=1`에서 로그아웃하세요. 교사 아이디는 `teacher`입니다. 첫 실행에 만든 `data/demo-teacher.txt`의 비밀번호를 사용하며, 파일을 8자 이상으로 수정하고 재시작하면 바뀝니다.
- 운정초와 새암에서 체험합니다. 학교 텃밭은 1~24번만 이용합니다. 서버를 끄면 학급 기록과 로그인 세션이 사라집니다.
- 공개 HTTPS 프록시를 쓸 때는 `GS2_PUBLIC_HOST`에 도메인만 지정하고 원래 Host와 마지막 접속자 IP를 `X-Forwarded-For`로 전달합니다. 프록시의 연결 대상은 `127.0.0.1:5304`입니다.
- 시험은 `node --test test/demo.test.mjs`, 40초 부하 측정은 `node test/demo-load.mjs`로 실행합니다. 측정 결과는 `evidence/demo/load.json`에 기록됩니다.

## 운정 전체 지도와 저장 학급

실행 도구의 큰 카드 세 개와 실행 파일이 여는 탭은 모두 `room=stars`입니다. **다른 학생으로 등교**에서 가상 학생 24명 중 한 명을 선택할 수 있습니다. 주소에 반을 붙이지 않은 `/student`, `/teacher`, `/tv`는 저장 학급과 분리된 900m 시연반입니다.

1. 책상에서 내 자리를 꾸미고 **오늘의 교실**을 엽니다. 임무 세 가지 중 하나를 고르고 제시된 활동 중 하나를 해 봅니다. 먼저 끝낸 활동도 그날의 임무로 인정합니다.
2. 교실에서 별빛 타자를 연습하거나 하루 기록을 씁니다. 교사는 오늘의 질문을 바꾸고 제출된 기록에 답장을 남길 수 있습니다. 기록과 답장은 해당 학생과 교사 화면에서만 보여 줍니다.
3. 교문 앞 정원사 봄이와 꽃밭에 물을 주고 분리배출, 곤충 기증, 유리장 관찰에 참여합니다. 정원은 반 전체의 활동에 따라 씨앗, 새싹, 꽃밭, 나비 정원으로 자랍니다. 교실 창가와 TV에서도 성장을 확인합니다.
4. M → 셔틀에서 호수공원 산책 수첩을 열고 목적지를 선택합니다. 안내를 따라 정류장으로 걸어간 다음 E로 셔틀을 탑니다. 호수 동쪽 정류장은 억새 물결과 고래 물놀이터로 연결됩니다.
5. 산책지에 도착하면 E로 관찰하고 도장을 모읍니다. 교실의 하루 기록에서 수첩을 펼치면 다녀온 여섯 장소의 관찰 질문을 다시 볼 수 있습니다. 다음 날에도 수첩은 유지되고, 산책 경험치는 하루 한 번 얻습니다.

### 게임플레이 트레일러

[감상 페이지](output/trailer/index.html)를 내려받은 폴더에서 열면 가상 학급에서 촬영한 1분 20초의 영상을 장면별로 볼 수 있습니다. [720p 공유용](output/trailer/GS2_Trailer_720p.mp4)은 일반 Git 파일입니다. [1080p 원본](output/trailer/GS2_Trailer.mp4)은 Git LFS를 사용합니다. 원본이 없다면 720p를 선택하거나 저장소 루트에서 `git lfs pull --include="GS2_Town/output/trailer/GS2_Trailer.mp4"`을 실행하세요.

### 학생 게임의 소리

- 등교한 뒤 **메뉴** 또는 `Esc`로 **잠깐 쉬기**를 엽니다. **배경음악**과 **효과음**은 각각 이름을 눌러 켜고 끕니다. 옆의 막대로 0~100%까지 조절할 수 있습니다. 효과음에는 빗소리와 발걸음 같은 환경음도 들어갑니다.
- 처음에는 배경음악 45%, 효과음 70%입니다. 꺼도 선택한 음량은 남고, 0%에서 다시 켜면 기본값으로 돌아옵니다. 같은 주소의 브라우저에 `gs2.audio.v1`로 저장하므로 이 브라우저에서 학생을 바꾸면 설정은 이어집니다.
- 교실, 산책, 자연 관찰, 놀이에 맞춰 음악이 바뀝니다. 수업·소집과 박자를 듣는 구간에서는 음악을 멈춥니다. 학생 화면이 숨겨지면 두 채널을 모두 멈춥니다.
- 배경음악 4곡과 행동 효과음 32종(변형 포함 41개)은 `public/sound`에, 환경음은 `src/town/audio`에 있습니다. 초기 자동차 샘플은 한쪽으로 지나가는 방향을 제거해 소형차와 승용차의 주행음으로 사용합니다. 그 외 차종은 기존 주행음입니다. 차의 움직임과 거리에 따라 한 대의 소리만 들립니다.
- 빌드 후 `node test/one.mjs sound-play --stars`로 임시 학급에서 재생 경로와 음소거, 재접속, 터치 조작을 검사합니다.

### 식물 키우기

저장 학급의 자유 활동 시간에 **오늘의 교실 → 학교 텃밭**을 엽니다. 길 안내를 켜고 Space를 길게 눌러 걸은 뒤, 목적지에서 E를 누르세요. 운동장 남서쪽 울타리를 따라 서쪽 10칸, 남쪽 14칸에 한 명당 한 자리가 있습니다. 교실에서는 길 안내와 미리보기만 할 수 있습니다. 개인 화분 심기와 돌봄, 수확은 야외 텃밭에서만 가능합니다.

1. 89종 모두 해당 식물의 씨앗을 먼저 얻어야 합니다. 교실 테라리움에서 **식물도감 · 씨앗 모으기**를 열고 성장 단계를 살펴본 뒤 **기록하고 씨앗 받기**를 누릅니다. 운동장 급수대에서 물을 채우고 **내 밭 → 씨앗 고르기 → 내 씨앗**에서 심습니다. 심기에 성공하면 그 식물의 씨앗 한 개를 씁니다. 다시 심으려면 씨앗을 새로 구하세요.
2. 식물마다 물 주는 날과 재료가 다릅니다. 필요한 재료는 운동장 텃밭 재료대에서 가져오세요. 물 준 날은 한국 시간으로 하루에 한 번만 셉니다. 쉬는 동안에는 그대로 기다립니다.
3. 내 밭에 가까이 가면 지금 자란 모습의 화분이 보입니다. **3D로 관찰하기**에서 잎과 줄기를 돌려 보고 앞 단계와 비교합니다. 친구는 모습과 단계만 볼 수 있습니다. 개인 성장 일지에는 최근 40장이 남습니다.
4. 물을 쉬는 날에는 다 자라기 전까지 관찰한 변화를 네 글자 이상 새로 기록해도 됩니다. 물 주기, 재료 사용, 이 관찰을 합쳐 하루 한 번 텃밭 도장과 2 XP를 받습니다. 성장에는 물과 재료가 모두 필요합니다. 수확하면 밭이 비고 기록은 남습니다.

**기본 재료**인 지주대·잎퇴비·덮개짚·그늘망은 재료대에서 바로 가져갈 수 있습니다. 처음에는 상추나 해바라기처럼 씨앗 목록에 ‘기본 재료로 가능’이라고 적힌 식물을 골라 보세요.

**특수 재료**인 마사토·수태·유인끈·꽃가루붓은 하루 첫 자연 활동 후 재료대에서 하나 고릅니다. 정원 돌봄, 분리배출, 곤충 채집·기증, 유리장 새 관찰, 풍경 엽서, 호수공원 산책 중 하나를 마치면 됩니다. 재료는 한 번에 하나씩 들고 가며, 내 밭에 쓰기 전에는 다시 고를 수 있습니다. 남은 기회는 다음 날에도 유지되고 한 번까지만 쌓입니다.

[종별 재배표](../그로잉스타즈2_위키.html#grow)에서 물 주는 간격, 단계별 횟수와 재료, 최단 기간을 비교합니다. 게임용 수치입니다.

### 야외 텃밭과 일주일 검수

임시 학급을 사용합니다. 검수 자료는 `evidence/school-plot`에 저장됩니다.

- `node --test test/school-plot.test.mjs`로 전체 품종의 모든 성장 경로와 보호 규칙을 확인합니다.
- `node test/school-week.mjs`는 가상 학생 24명의 등교, 역할, 일기, 텃밭, 정원, 호수공원, 교사 확인과 소집을 7일간 반복합니다. 위치는 각 장소에서 직접 등록하고 날짜는 가상 시계로 진행합니다.
- `node test/school-access.mjs`는 길 찾기와 건물별 가까운 활동 지점을 확인합니다. 건물과 활동 사이의 거리는 건물 외곽 사각형 기준이며 방문 통계와 다릅니다.
- `node test/plot-ground.mjs`는 Chrome 개발 서버에서 실제 조경 배치를 계측합니다. 지면과의 높이 차이와 시설물 중심 거리를 이용한 검사로 개별 표면의 모든 겹침을 찾을 수는 없습니다.
- `npm run build` 후 `node test/plot-play.mjs`로 실제 학생 화면에서 급수대와 재료대를 오가고 재시작 후 복원까지 확인합니다.

[식물 89종의 모델과 출처](../plant-lab/README.md)는 본게임과 개발용 관찰실에서 함께 씁니다. 게임 빌드에는 저장소의 `plant-lab` 폴더가 필요합니다. 관찰실을 따로 빌드하거나 실행할 필요는 없습니다. 이전 학급의 옛 재배 기록은 저장 파일에 보존합니다.

### 저장 위치와 범위

- 서버가 `data/stars/class.json`에 학급을 저장합니다. 백업과 사진, 활동 구역도 함께 보관하므로 다른 PC로 옮길 때는 서버를 종료한 뒤 `data/stars` 전체를 복사합니다. 이 폴더는 Git에서 제외됩니다. 검사에서는 `GS2_STARS_FILE`로 저장 파일을 분리합니다.
- 한국 시간으로 날짜가 바뀌면 오늘의 역할 확인, 활동 도장, 선택 임무가 초기화됩니다. 책상, 누적 경험치, 반 정원과 이전 기록은 유지됩니다.
- 로그인 없이 역할을 전환할 수 있는 로컬 가상 학급입니다. 학생 번호만으로 화면을 바꿀 수 있으니 실제 학생 정보와 실제 일기를 입력하지 마세요.

### 검수판 지도와 본게임 확인

- 본게임은 시점 검수판의 운정 경계와 지도 수정 자료를 `public/map/unjeong.json`에서 읽습니다. 개인 브라우저에만 저장된 편집본은 반영되지 않습니다. 개발용 지도 편집 서버 없이 실행할 수 있습니다.
- `npm run build` 후 `node test/stars-play.mjs`로 임시 학급에서 책상, 타자, 일기와 답장, 정원, 호수공원, 소집과 서버 재시작을 확인합니다. Chrome이 필요합니다.
- `node tools/unjeong-ground.mjs`는 3D 지형에서 만든 장애물과 서버가 읽는 `public/map/unjeong-solids.json`을 비교합니다. 배치 변경에 따라 판정을 갱신할 때만 `--write`를 붙입니다. 이후 빌드와 `npm test`를 다시 실행합니다.
- `node test/one.mjs catalog --emit --stage`는 현재 빌드의 3D 도감과 미리보기를 `evidence/catalog-stage`에 생성합니다. 기존 도감과 대조한 뒤 변경분을 `public/catalog`에 반영하고 빌드와 `npm run verify`를 실행합니다.

### 다음 개발 순서 제안

| 순서 | 교실과 마을에서 할 일 | 다음 단계로 넘어갈 기준 |
| --- | --- | --- |
| 1. 학급 운영 | 교사·학생 계정을 분리하고 학급 초대, 기록 보관·삭제, 백업 복구를 마련합니다. | 다른 학생의 기록이나 교사 기능에 접근할 수 없고, 재접속해도 제출·보상이 중복되지 않습니다. |
| 2. 일주일 활동 | 기존 1인 1역의 신청·교대, 주간 임무, 수행평가 제출과 교사 피드백을 연결합니다. | 정원 관찰과 탐험 기록을 골라 제출하고 교사의 피드백을 다음 활동에서 확인합니다. |
| 3. 동네 생활 | 주민별 이동 일정, 비 오는 날 대체 활동, 가게 의뢰와 반 공동 전시를 엮습니다. | 혼자서도 임무를 끝낼 수 있고 여럿이 참여하면 다음날 마을의 모습과 대사가 바뀝니다. |
| 4. 반 행사 | 우편, 별빛 놀이터, 협동 도전과 대회를 학급 설정에 맞게 단계적으로 엽니다. | 중도 합류·이탈과 교사 소집 뒤에도 기록이 유지되고, 비참가 학생의 일과가 막히지 않습니다. |

각 단계마다 학교 기기 24대와 교사 화면·TV를 함께 켜고 한 차시 동안 등교, 탐험, 소집, 재접속을 점검합니다. 실제 기기의 화면 전환 시간, 프레임 저하와 메모리 사용량을 따로 기록합니다.

## 12월 28일 오후 · Field 01

[체험 안내와 검수 결과](../Field01_체험과_검수.md) · [플레이 캡처](evidence/field01/)

- 숲 가장자리의 방해꾼, 곤충 세 종과 유리장, 보물 탐지기, 분리배출, 학급문고 모험, 교사가 여는 얼음땡을 넣었습니다. 서버는 `server/field/`, 화면은 `src/field/`, 함께 쓰는 규칙은 `src/field/shared/`입니다.
- 기본 배치는 `server/field/layout.json`, 교사가 저장한 배치는 `data/field-edits.json`입니다. `GS2_FIELD_FILE`로 저장 위치를 바꿀 수 있습니다.
- `test/building-editor.mjs`는 새 건물지도와 활동 구역을 함께 검사합니다. 자체 시험 서버를 쓰므로 따로 켤 것이 없습니다.

## 야외 생물 탐색과 기증

- 저장 학급에서 **M → 도감**을 열면 곤충·물고기·식물 발견 수, 야외 기록과 씨앗을 봅니다. 교실 테라리움에서 **식물도감 · 씨앗 모으기**를 선택하거나 정원과 서식지에서 **곤충·식물 탐사 → 생물도감 → 식물 89종**을 엽니다. 첫 단계와 마지막 모습을 비교해 씨앗을 받은 뒤 내 밭에 심습니다. 현장에서 여러 동작이 겹치면 Tab으로 대상을 바꿉니다.
- 생물도감은 실제로 채집하는 곤충 50종, 낚시로 만나는 물고기 57종과 텃밭에 심는 식물 89종을 다룹니다. ‘반응 실험’의 식물 18종은 별도로 기록합니다. 도감에서 관찰한 것과 직접 잡은 기록은 구분합니다.
- **B → 기념품**에서 직접 잡은 곤충이나 물고기를 고르면 모형을 돌려 볼 수 있습니다. 곤충 50종은 한 종에 한 칸씩 모입니다. 같은 종을 또 잡으면 수첩에 채집 횟수와 최고 크기를 기록하고, 곤충통에서는 한 마리씩 기증하거나 놓아줄 수 있습니다. 이전 저장의 같은 종 기념품은 불러올 때 한 칸으로 합칩니다. 예전 전시 전용 기록은 저장 파일에 남아 있어도 가방·도감·책상·학급 전시에는 나타나지 않습니다.
- 저장 학급에서 **M → 도전 → 도서관의 수호자**를 고르면 한빛공원 책숲으로 안내합니다. 덕이 방면은 닫아 두며, 새암·한빛공원을 닫으면 이 도전도 닫힙니다.

- 교문 밖에서 **2 잠자리채**를 들면 곤충 탐색을 시작합니다. 노란 원 안의 곤충을 향해 Shift 또는 살금살금으로 접근하고 ‘지금!’이 뜨면 J 또는 휘두르기를 누릅니다. 화면에서 크게 보일 때도 채가 닿는 거리는 같습니다.
- **4 돋보기**를 들면 식물 탐색을 시작합니다. 꽃밭의 나팔꽃·봉선화·해바라기, 풀밭의 민들레·토끼풀·강아지풀 가까이에서 J 또는 관찰하기를 누르고 1.2초간 멈춰 보세요. 개인과 학급의 생물도감에 기록됩니다. 꽃밭 식물을 관찰하면 나비의 다음 꽃, 풀밭 식물을 관찰하면 메뚜기의 착지점이 잠자리채 화면에 표시됩니다.
- 도구를 한 번 더 고르면 학용품으로 돌아갑니다. **3 보물 탐지기**도 그대로 쓸 수 있습니다.
- 낚시를 시작한 뒤 던지기 전에 **1 떡밥 · 2 지렁이 · 3 옥수수** 가운데 하나를 고릅니다. 지렁이는 더 빨리 물지만 낚아챌 시간이 짧고, 옥수수는 오래 기다린 만큼 큰 물고기가 걸릴 확률과 줄의 장력이 높아집니다.
- 공동 테라리움은 학생마다 한 자리를 쓰고 한국 시간으로 하루 한 번 기증합니다. 새로 기증하면 먼저 있던 곤충이 내 곤충통에 돌아옵니다. 같은 종을 여러 학생이 기증할 수 있습니다. 관찰 도감에 기록하는 것만으로는 자리를 사용하지 않습니다.

## 12월 28일 한빛마을

[46초 산책 영상](evidence/renewal/final/street-tour.mp4) · [건물 편집 지도](../그로잉스타즈2_건물지도.html) · [지도 수정 방법](mapping/README.md) · [인물 비교](evidence/face-refine/compare.html) · [학교 기기 측정](evidence/renewal/devices/학교기기_한빛마을_성능측정.html) · [측정 결과 비교](evidence/renewal/devices/학교기기_한빛마을_결과비교.html)

- 운동장 밖에서 움직이는 방해꾼은 J로 공격합니다. K로 회피하고 U와 I로 비법을 씁니다. 곤충은 2로 잠자리채를 들고 J로 잡습니다. 학용품 모험은 가까이 가서 E를 누릅니다. 활동 지점을 벗어나면 걷기가 이어집니다. 결과가 나왔을 때 R을 누르면 상세 화면을 열 수 있습니다.
- 태블릿은 전투 전후 같은 위치에서 스틱을 잡습니다. 첫 타의 판정 전에 회피를 눌러도 당시 방향으로 한 번만 실행됩니다. 피격으로 동작이 끊기거나 활동을 다시 시작하면 대기 중인 회피가 취소됩니다.
- 차도 옆 횡단보도 안내는 E로 선택하고 Space를 누른 채 보도를 따라갑니다. 야당과선교의 철길은 양쪽 고가 보도로만 건널 수 있습니다. 마을과 교실은 같은 캐릭터, 목재·유리 재질과 경량 그림자를 공유합니다.
- 건물 42개에 익숙한 가게 66칸을 보여 줍니다. 상호작용과 자동 시점 전환은 없습니다. 교사용 지도와 상점 후보는 학생 창과 독립적입니다. 수정본은 브라우저 로컬에 저장하며 JSON으로 옮겨 씁니다.

### 현재 판 재검사

1. `python -X utf8 mapping/check_blocks.py`, `node test/road-static.mjs`, `node test/road-curbs.mjs`로 지도와 통행 판정을 확인합니다.
2. 대표 모델이 바뀐 경우 `node test/one.mjs catalog --source --emit`으로 도감을 다시 검수합니다. `npm run build` 후 `npm run verify:full -- --parallel --neighborhood`로 단위 검사와 Chrome 검사를 실행합니다.
3. `node test/one.mjs field-open --stable`과 같은 방식으로 `road-guide`, `lot-visit`, `visit-street`, `visit-street --stable --paper`를 별도 포트에서 검증합니다. `GS2_EVIDENCE`로 출력 경로를 바꿀 수 있습니다.
4. `node test/building-editor.mjs --editor84`, `node test/editor-choices.mjs --editor84`로 편집 기능을 확인합니다. `node test/front-access.mjs`는 `GS2_URL`에 지정한 로컬 개발 서버를 이용합니다. 기본 포트는 5304입니다. `node test/road-view.mjs --all --neighborhood`는 전체 목적지 사이의 경로를 검사합니다.
5. `node tools/hardware.mjs --neighborhood`와 `node tools/compare-devices.mjs --neighborhood`로 독립 HTML 두 장을 생성합니다. `node test/hardware.mjs --neighborhood`와 `node test/compare-devices.mjs --neighborhood` 순서로 저장과 비교를 시험합니다.
6. `python -X utf8 tools/pack.py --devices --unpack-test`로 실행 보존본을 만듭니다. `node test/portable.mjs --renewal --devices`로 압축을 푼 뒤 실행하고 파일을 대조합니다. 제작 자료는 `python -B tools/pack_renewal.py --dry-run`으로 확인하고 `--unpack-test`로 복원 빌드를 검사합니다. 만든 보존본은 덮어쓰지 않습니다.

### 거리 산책과 학교 기기 확인

- `node test/one.mjs early-dodge --stable`로 두 손가락, 같은 명령에 `--arena`를 더해 키보드 방향 회피를 시험합니다. `node test/one.mjs tour-activity --stable`은 나비를 잡고 모험의 마지막 박자까지 마친 뒤 두 소장품과 현재 위치를 확인합니다.
- `node test/one.mjs class-pages --stable`은 한 PC에 학생별 Chrome 컨텍스트 24개와 교사·TV를 띄웁니다. 메모리 여유가 많은 PC에서 다른 부하 시험과 분리해 실행합니다. 한 화면에 24명을 그리는 성능과 실제 기기 24대의 통신은 구분해서 해석하세요.
- `node test/discovery-paths.mjs`는 조경까지 배치한 다음 마지막 방향 단서 13곳의 통행을 확인합니다. `node test/sign-loop.mjs`는 빈 브라우저에서 간판 필터로 점포 후보를 확인하고, 저장·새로고침 후 같은 건물에서 검토합니다. 지도에서 읽은 간판을 게임의 `src/town/retail.json`과 비교합니다.
- `node test/shops-load.mjs`는 오프라인 측정기의 상가 두 곳을 24명으로 각각 20초씩 왕복합니다. 기본과 CPU 4배 감속 결과를 `evidence/renewal/hardware/stores.json`에 기록합니다. GPU와 메모리는 개발 PC의 것을 사용합니다.
- 영상용 원본은 `lot-visit`, `visit-street`, `visit-street --paper`, `field-open`, `tour-activity`의 시험 명령에 `--stable --film`을 붙여 촬영합니다. `node tools/street-tour.mjs --sample`로 장면을 확인하고 `--sample`을 빼면 FFmpeg가 무음 MP4와 시간 정보를 만듭니다. 임시 프레임은 `evidence/renewal/camera`에 두고 배포본에서는 제외합니다.
- [검수 화면](evidence/renewal/index.html)은 파일로 엽니다. 최종 측정 후 `node tools/review-thumbs.mjs --measured`로 정보를 갱신하고 `node test/review-street.mjs`로 링크, 사진, 영상과 터치 조작을 확인합니다.

## 이전 판부터 사용한 개발과 검증

현재 폴더에 개발 의존성이 있습니다. 소스 묶음을 새로 풀어 코드까지 수정할 때는 Node.js 24와 `npm ci`로 잠금 파일을 설치하세요. 처음 의존성을 받을 때만 패키지 저장소가 필요합니다. 게임의 학생·교사·TV는 모두 오프라인에서 로컬 서버에 연결됩니다.

| 명령 | 수행 범위 |
|---|---|
| `npm run dev` | 개발 서버 기본 5303. 로컬 관리와 학생 세션에 같은 Node.js 모듈을 사용합니다. |
| `npm test` | 얼굴·착장과 해제, 교실 배치, 가상 학급의 입력·동기화 규칙을 검사합니다. |
| `npm run build` | TypeScript 검사 후 Vite 번들을 만듭니다. 해시를 가진 파일을 먼저 쓰고 진입 문서를 교체합니다. 지금 시연하는 탭에서 요구할 수 있는 기존 파일은 남깁니다. |
| `npm run verify -- --smoke` | 최적화 빌드 무결성, 격리 서버 기동, 학생·교사·TV와 전체 화면을 확인합니다. |
| `npm run verify` | 단위 시험과 진입, 에셋 4방향 검사, 첫 등교부터 공유·복귀까지의 자동 회귀 시험입니다. |
| `npm run verify:full` | 교실 운용·터치·기본 활동·실제 동네 11곳·낚시·다섯 도전·기념사진·인사·관찰 수첩·전시관·복귀 경계·재접속·24명 표시와 통신을 순서대로 검사합니다. |
| `npm run verify:full -- --parallel` | 나머지 검사는 세 서버에서 나눠 진행하고 성능은 단독으로 측정합니다. `--resume`을 더하면 빌드와 서버·입력 도구·시험 파일이 같은 경우 이전에 통과한 항목의 결과를 재사용합니다. |
| `node tools/review.mjs`, `node test/review.mjs` | 보존한 전후 자료와 실연 결과로 검수 HTML을 만들고 사진·영상과 비교 UI, 모바일 너비를 검사합니다. |

통합 검증은 빈 포트에 가상 학급을 만들고 종료합니다. 결과는 `evidence/verify` 또는 `evidence/verified`에 있습니다. `test/driver.mjs`의 `?qa=1`은 상태를 읽습니다. 실제 조작은 Chrome의 키보드·버튼·터치 이벤트로 실행합니다. 개별 시연은 아래처럼 `test/one.mjs`를 사용하세요. 격리된 로컬 서버에만 초기화 명령을 보냅니다.

### 원하는 시연 하나만 실행하기

```powershell
node test/one.mjs classroom
node test/one.mjs day
node test/one.mjs recall
node test/one.mjs duplicate
node test/one.mjs recovery
node test/one.mjs profile --strict
node test/one.mjs tv-art
node test/one.mjs schoolday
node test/one.mjs battle-end --stable
node test/one.mjs seating --walk
node test/one.mjs class24
node test/cohorts.mjs
node tools/hardware.mjs
node tools/compare-devices.mjs
node test/hardware.mjs
node test/compare-devices.mjs
```

- `--source`를 붙이면 현재 소스와 서버를 `evidence/candidates`에 따로 빌드합니다. 작업 중인 시연판에 영향을 주지 않고 조작을 확인할 때 씁니다. 최신 타입 검사는 `npm run build`에서 수행합니다.
- `profile --strict`는 같은 Chrome 프로필에 두 학생, 교사와 TV를 연 뒤 중복 창·추가 TV·교사 미리보기까지 확인합니다. 교사가 버튼을 누른 순간부터 각 창의 안내 문구가 바뀔 때까지 기록합니다. 실제 픽셀 표시 지연은 별도입니다.
- `tv-art`는 TV와 교사 미리보기에 공개 형식의 시험 자료를 넣어 0~120점, 안내와 방송, 가장 긴 제목과 페이지 순환을 검사합니다. 직접 공개하는 과정은 `classroom`, `day`, `profile` 등에서 별도로 확인합니다.
- `schoolday`는 키보드로 처음 등교한 뒤 외형을 다시 편집하고 두 번의 활동과 공유, 교사 복귀를 거쳐 수업을 10분 동안 유지합니다. `battle-end`는 마지막 일격과 복귀가 겹칠 때, 완료 전송 재시도, 전방 조준을 확인합니다. `duplicate`는 같은 이름으로 연 두 창과 공개 버튼의 반복 키를 검사합니다.
- `?room=studio&crowd=1`은 한 화면에 24명을 그립니다. 통신 시험 `class24`는 시험 전용 방에서 브라우저 학생 2명과 Node.js로 움직이는 22명, 교사와 TV를 사용합니다. 가상 기기 한 대가 통신을 재현하며 학교 24대 접속 결과와 구분합니다.
- `node test/one.mjs catalog --emit`은 최적화 빌드의 실제 모델을 돌려 썸네일과 `public/catalog/index.json`을 만듭니다. 모델을 바꿨다면 생성 후 다시 빌드해서 `node test/one.mjs catalog`로 네 방향의 실물 표시를 확인합니다. 헤어·얼굴·자세 견본을 포함한 수입니다.
- `node test/one.mjs print --source`는 전시판의 모형 그림 12종을 756×654로 다시 렌더해 비교합니다. `--apply`를 더하면 이 12종과 원본 목록의 해당 해시만 갱신합니다. 본편 빌드에는 한 가지 크기만 넣습니다. 4방향 투영 면적 검사는 모든 견본에 252×218을 사용합니다.
- `node test/specimen.mjs collection`은 개발 서버의 모형 검수 화면에서 곤충 50종과 물고기 57종을 가방에서 열어 이름과 3D 모형을 대조합니다. 동작 줄이기를 켜고 파일이 늦게 도착하는 경우만 보려면 `node test/specimen.mjs delayed`를 실행합니다. 기본 검수 주소는 `http://127.0.0.1:5304`입니다. 개발 서버의 포트가 다르면 PowerShell에서 `$env:GS2_URL='http://127.0.0.1:5303'`처럼 지정합니다. 학급에 접속하거나 학생 기록을 읽지 않습니다.
- [지도 근거와 재생성 절차](mapping/README.md)에 지역 자료와 모델링 가정을 적었습니다. 별도 검수 페이지는 개발 서버가 필요합니다. PowerShell에 `$env:GS2_URL='http://127.0.0.1:5303'`을 설정하고 `node test/photo.mjs --full`을 실행하면 13곳의 촬영 위치, 거리와 자세를 비교합니다. 서버가 다른 포트에 열리면 실제 개발 주소를 넣으세요.
- `node test/avatar-browser.mjs`는 같은 개발 주소에서 두 기본 유형, 머리색과 눈동자색, 외형 취소·신발 변경·20회 재편집을 확인합니다. 얼굴, 귀, 손발의 기본색은 `#FFC79F`입니다. 예전 색상 번호를 받은 12가지 학생증과 재적용도 확인합니다. [F01~F07 결과](evidence/avatar/browser-results.json)
- `node test/cohorts.mjs`는 빈 포트로 전용 서버를 실행하고 2명, 6명, 12명, 24명으로 참여 인원을 늘립니다. 학급별 첫 상태와 늦은 참여, 끊어진 네 연결의 복구, 중복 전송과 수업 복귀를 확인합니다. 브라우저를 사용하지 않는 별도 [통신 검사](evidence/cohorts/README.md)입니다.
- `node tools/handout.mjs`는 현재 빌드의 3D 견본과 한글 글꼴을 이용해 [학생용 2인분과 교사용 안내](output/pdf/등교와_반_전시.html)를 만들고 Chrome에서 A4 두 쪽으로 인쇄합니다. 외부 요청, 잘림, 그림과 글자 간격을 검사합니다.
- `node test/stamps.mjs`는 같은 개발 주소에서 보상 엽서 11곳을 사계절과 화면 비율을 바꿔 44회 촬영합니다. 매번 보행 카메라로 복원됐는지 점검합니다. `--angles`와 `--focus`는 가림을 확인하는 촬영 방향 비교용입니다.
- 녹화에는 FFmpeg가 필요합니다. `node test/one.mjs clips`로 기본 전투·모험을, `node test/one.mjs greeting --film`으로 인사를 녹화합니다. `river --film`은 낚시와 수첩, `gallery --film`은 전시관, `arenas arena4 --film`은 올빼미 전투입니다. `GS2_FILM=1`과 `GS2_EVIDENCE=evidence/rehearsal` 환경 변수는 `node test/one.mjs classroom`에서 세 창을 합칠 때만 지정합니다. 영상에는 소리가 없습니다.

### 보존본 만들기

전체 검증이 끝난 빌드에서 아래 순서로 진행합니다. 원본 비교 자료, 수업 유지 기록, 12석 도보, 전투 마감 검사, 기기 성능 보고서와 실제 녹화가 검수 페이지에 쓰입니다. 이미 보존한 같은 이름은 덮어쓰지 않습니다.

```powershell
python -X utf8 tools/pack.py --unpack-test
node test/portable.mjs
node test/cohorts.mjs
node tools/handout.mjs
node tools/review.mjs
node test/review.mjs
node tools/inspection.mjs
python -X utf8 tools/pack.py --proof --preflight
python -X utf8 tools/pack.py --proof
python -X utf8 tools/check-package.py
```

실행용 ZIP에는 최적화한 게임과 로컬 서버, Windows 실행 파일, 안내문만 넣습니다. 소스와 검수용 ZIP에는 같은 실행 파일과 소스, 잠금 파일, 지도 자료, 실제 시험과 캡처를 넣습니다. 두 파일의 공통 항목이 같은지, 압축 안에서 검수 페이지와 안내 문서 5개의 링크와 미디어가 열리는지도 대조합니다. 보존본의 아침 안내에서는 개발 PC에만 있는 300m판과 압축 파일 자체를 가리키는 링크를 생략합니다. 빌드를 새로 만들었으면 안내문의 빌드 번호와 측정 기록도 해당 판에 맞게 갱신하세요.

## 구조와 데이터 경계

| 위치 | 담당 |
|---|---|
| `src/avatar` | 얼굴 카드·표정·헤어, 옷본과 본 리그, 공통 외형·학생증 렌더. 얼굴과 팔다리는 한 색으로 고정합니다. |
| `src/school` | 교실·복도, 좌석 배치와 책상, 착석과 장식 위치, 공개 선반, TV 교실 |
| `src/town`, `public/map` | 게임용 보행 구역, 도형·경로, 건물 입면, 놀이 시설과 조경 |
| `src/stage.ts`, `src/game.ts`, `src/controls.ts` | 직교 카메라, 보행, 입력, 가림 처리와 동작 전환 |
| `src/activities`, `src/encounters`, `src/river` | 채집망, 학용품 코스, 전투와 낚시·방류의 입력·판정·표현 |
| `src/postcard.ts`, `src/snap-view.ts`, `src/greetings.ts` | 현재 3D 지형에서 찍는 개인 기념사진과 친구 사이의 짧은 인사 |
| `src/specimen`, `src/fieldbook.ts`, `src/gallery` | 개인 관찰 수첩과 두 출입구의 반 전시관 |
| `src/student.ts`, `src/teacher.ts`, `src/tv.ts` | 분리된 역할 화면. 학생에게 운영 버튼을 제공하지 않습니다. |
| `server/session.mjs`, `server/main.mjs`, `src/sync.ts` | 메모리 학급, 사건 ID·버전과 순서, 공개·개별·교사 전용 수신 자료, SSE와 로컬 POST |

서버는 `127.0.0.1`로 제한합니다. 가상 학생 두 명과 모의 친구 네 명을 사용합니다. 접속 주소는 인증 수단이 아닙니다. 서버에서 학급별 데이터와 TV에 보낼 항목을 분리합니다. 실제 학생 자료와 평가 정보는 입력하지 마세요. 별도 DB나 영구 저장, 운영 권한, 외부 서비스와의 연결은 없습니다. 책상과 진행은 서버가 살아 있는 시연 세션 동안 유지됩니다. 서버를 종료하면 사라집니다.

공개 전의 장식은 개인 책상에서만 보입니다. 같은 작품 종류의 첫 공개만 단체 전시에 남습니다. 미공개 사진, 기록과 크기는 TV에서 받지 않습니다. 기념사진 PNG는 현재 기기에만 저장합니다. 같은 가상 학생으로 연 창 중 먼저 등교한 쪽이 조작하고, 원래 창을 닫으면 다른 창에서 이어갈 수 있습니다. 서버는 중복 전송 번호를 확인하고 자기 활동의 마지막 완료 번호를 해당 학생에게만 돌려줍니다.

## 제작 자료

`GS2_Town`에서 `node tools/hardware.mjs --school`을 실행하고 저장소 루트의 [학교기기_운정초새암_성능측정.html](../학교기기_운정초새암_성능측정.html)을 Chrome에서 직접 엽니다.
인터넷 없이 운정 전체 지도를 준비하고 운정초·새암 구역을 열어 가상 학생 24명으로 11장면을 약 110초간 측정합니다. 운동장과 거리, 꽃밭 채집, 한빛 숲길 전투, 새암 숲을 포함한 야외 9장면은 게임 기본 카메라로 봅니다. 새암 숲에서는 방해꾼이 학생을 쫓아 모인 뒤 측정을 시작합니다. TXT에 장면별 화면 안 행인·차량·곤충·전투 상대의 최대 수를 기록합니다. `node test/hardware.mjs --school`로 구역, 움직임, 야외 화면의 배경색 비율(0.1% 이하), TXT 저장과 재측정을 검사합니다.

[학교기기_확장판_성능측정.html](../학교기기_확장판_성능측정.html)을 Chrome에서 직접 열어 교실 5명과 24명, 운동장과 세 동네 장면을 약 1분간 측정할 수 있습니다. `node tools/hardware.mjs`로 만든 뒤 `node test/hardware.mjs`로 오프라인 실행·화면 배치·저장과 오류를 확인합니다. [측정 결과 모아보기](../학교기기_측정결과_모아보기.html)는 저장한 TXT를 읽어 같은 조건끼리 비교하는 오프라인 파일입니다. 측정 HTML을 갱신했을 때는 `node tools/compare-devices.mjs`로 참조할 측정판을 바꾸고, `node test/hardware.mjs` 후 `node test/compare-devices.mjs`로 내보내기와 가져오기를 순서대로 확인하세요. [파일 검사 범위](evidence/devices/README.md), [실험 조건](evidence/hardware/README.md)과 [CPU 감속 전후 비교](evidence/slow-tuned/COMPARISON.md)도 남겼습니다. 데스크톱 CPU 감속으로 실제 크롬북 GPU, 네트워크와 배터리 조건을 추정하지 않습니다.

- 캐릭터, 교실, 활동, 건물 외장·가구·시설·효과는 Three.js 기반 자체 생성 모듈입니다. 동일 견본의 색이나 얼굴 카드, 자세만 달라져도 도감에서 비교할 수 있으므로 도감 숫자를 독립 모델 수로 해석하지 않습니다.
- [Three.js와 글꼴 고지](public/licenses/libraries.txt) · [dogfooter의 kArchive 자연물 사용 범위](public/licenses/nature.txt) · [경량 조경 원본 목록](public/nature/manifest.json). 소장한 자료를 변형한 게임용 8종입니다. AI 학습에는 사용하지 않습니다. 원본 경로는 출처 추적용이며 실행 시 접근하지 않습니다.
- [테라리움 숲 재료의 원작자와 사용 조건](public/licenses/forest.txt) · [가공 방법](src/field/terrarium/forest/SOURCES.md). Poly Haven·ambientCG(CC0), Sketchfab 공개 모형(CC BY 4.0·CC0).
- [수족관 물속 재료의 표본 번호와 사용 조건](public/licenses/sea.txt) · [가공 방법](src/field/terrarium/sea/SOURCES.md). 스미스소니언 산호 스캔, GBIF 식물 표본 사진, Poly Haven(모두 CC0).
- [지도 © OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). 응답 원문은 `mapping/overpass-source.json`과 `mapping/overpass-900.json`이며 게임 지도는 `public/map` 아래에 있습니다. 외곽의 확인 여부, 높이와 배치 추정, 관찰 지점의 게임용 이름, 통행 확인의 한계는 지도 문서에 따로 적었습니다.
- D안의 가벼운 동작과 시야를 유지합니다. 실시간 그림자 추적은 쓰지 않습니다. 교실 정적 음영은 공간과 가구가 바뀔 때 갱신하며 월드에서는 조경과 인물의 접지 표현을 가볍게 처리합니다. 저속 장면에서는 내부 렌더 해상도를 조정합니다.
