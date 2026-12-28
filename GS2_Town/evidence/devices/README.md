# 학교 기기 측정 결과 모아보기

[오프라인 단일 HTML](../../../학교기기_측정결과_모아보기.html)에서 **결과 파일 선택**을 누르고 확장판이 저장한 TXT를 함께 열어 같은 조건의 기록을 확인한 뒤 필요한 묶음을 인쇄한다.

## 확인한 화면

- [처음 열기](open.png) · [휴대폰](open-phone.png) · [이 PC에서 저장한 자료 한 건](local-one.png) · [검증 원문](results.json)
- 아래 화면은 시험용으로 만든 가상 입력이다. 실제 학교 기기나 크롬북 성능 자료로 인용할 수 없다.
- [24건 비교](sim-24.png) · [다른 조건 분리](sim-groups.png) · [중복·오류 제외](sim-invalid.png) · [인쇄용 화면](sim-print.png)
- [1024px](sim-1024.png) · [768px](sim-tablet.png) · [390px](sim-phone.png) · [휴대폰의 조건 전환](sim-mixed-phone.png)

## 해석과 재현

선택한 자료에는 처음부터 번호만 붙인다. 입력 순서대로 표시하며 서로 내용이 같은 기록은 한 번만 센다. 서로 다른 기기가 완전히 같은 결과를 기록했다면 두 기기인지 구분할 수 없다. 조건 묶음은 측정판, 화면 크기, 자리, 계절이 모두 일치하는 자료로 구성한다.

24명 장면마다 평균 30fps 이상과 95% 프레임 간격 34ms 이내를 적용한다. 반올림 때문에 원본 전체 판정만 확인할 수 있는 경우 장면별 판정을 보류한다. 해상도 조정 횟수와 실제로 그린 내부 해상도를 함께 확인한다. 표본은 가상 학생 24명의 화면 처리만 다룬다. 실제 여러 기기의 동시 접속 또는 전투를 측정하지 않는다.

GS2_Town에서 확장판 측정 HTML을 새로 만든 뒤 `node tools/compare-devices.mjs`로 기준 측정판 번호를 반영한다. 이후 새 예시 TXT가 준비되면 `node test/compare-devices.mjs --sample-only`로 새 자료 한 건만 확인할 수 있다. 별도 저장되는 `refresh.json`의 `real.edition`, `reference`, `real.matches`, `ok`와 `local-latest.png`를 확인한다.

전체 재검사는 `node test/compare-devices.mjs`로 실행한다. `results.json`은 시행 당시의 실제 TXT 한 건과 가상 입력 시험을 분리한다. `real.matches`는 기존 실제 TXT가 도구 제작 시점의 기준판과 일치하는지만 나타낸다. 다른 측정판을 읽더라도 비교 묶음은 분리된다. `simulated`는 가상 입력 판별 결과이며, `checks`는 성공한 검증 항목, `errors`와 `outbound`는 페이지 오류와 외부 접근 시도다. 실제 프린터 출력 대신 Chrome의 인쇄 스타일과 표 전체의 노출 여부를 확인했다.
