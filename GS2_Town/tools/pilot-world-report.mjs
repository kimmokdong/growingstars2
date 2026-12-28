// 검수용 자료를 한 화면으로 모은다. 외부 요청은 개별 검수 링크를 직접 누를 때만 보낸다.
import {readFileSync,writeFileSync} from 'node:fs'
const out='evidence/map-pilot/'
const read=name=>JSON.parse(readFileSync(out+name+'.json','utf8'))
const flight=read('flight'),yards=read('schoolyards')
const r=read('full-results'),w=read('full-walk'),f=read('full-fishing'),ed=read('integration')
const audit=read('audit'),{stats,held}=read('world-review')
const signs=read('signs-test')
const grid=read('walk-grid'),tour=read('tour'),verified=read('review-test')
const play=JSON.parse(readFileSync(out+'check.html','utf8').split('id="data">')[1].split('</script>')[0])
const checked=play.rows.filter(b=>b.confirmed).length
const shops=play.rows.filter(b=>b.shopSite)
const port=Number(process.env.GS2_PORT)||5838
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const needs=audit.buildings.filter(b=>b.state==='검토 필요'&&b.score>=5).sort((a,b)=>b.score-a.score)
const names={fountain:'분수',park:'호숫가 쉼터','8':'8단지 상가',front:'815동 앞',back:'815동 뒤',station:'야당역',shops:'야당역 상가',cinema:'영화관',mart:'이마트',lake:'호수공원',school:'학교',brook:'실개천'}
const img=(key,title)=>`<figure><a href="${key}"><img loading="lazy" src="${key}" alt="${title}"></a><figcaption>${title}</figcaption></figure>`
const pair=(a,b,c,d)=>`<div class="grid">${img(a,b)}${img(c,d)}</div>`
const table=(titles,rs)=>`<div class="scroll"><table><thead><tr>${titles.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${rs.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const check=(name,address)=>{
 const q=encodeURIComponent('파주시 '+(address||name))
 return address||name?`<a target="_blank" rel="noreferrer" href="https://map.naver.com/p/search/${q}">네이버</a>　<a target="_blank" rel="noreferrer" href="https://map.kakao.com/link/search/${q}">카카오</a>`:'주소 미상'
}
const main=`http://127.0.0.1:${port}/pilot8`
const move=key=>`<a class="btn" href="${main}?play=${key}">${names[key]}에서 시작</a>`
const compare=(name,title)=>pair('full-old-'+name+'.jpg',title+' · 수정 전','full-new-'+name+'.jpg',title+' · 수정 후')
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>한빛마을을 걷다 · 전체 지도 플레이 검수</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1160px;padding:32px 24px 100px;background:#f8f6ee;color:#1b3a38;font:16px/1.7 "Malgun Gothic",sans-serif;word-break:keep-all}a{color:#056558;text-underline-offset:4px}
header{padding:34px;border-radius:25px;background:#174b47;color:white}header p{margin:12px 0}h1{font-size:clamp(28px,5vw,46px);margin:0;line-height:1.28;letter-spacing:-.05em}h2{margin:46px 0 10px;font-size:25px;letter-spacing:-.05em}h3{margin-bottom:6px}
.btn{display:inline-block;background:#fff8db;border-radius:10px;padding:8px 14px;margin:6px 6px 0 0;color:#214b41;text-decoration:none;font-weight:bold}.btn:first-child{background:#ffd174}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:15px}img,video{width:100%;display:block;background:#e4eee2;border-radius:14px}figure{margin:8px 0;min-width:0}figcaption{margin:6px 3px;font-size:14px;font-weight:bold}video{max-height:560px}
.scroll{overflow:auto;border-radius:14px;max-height:455px}table{border-collapse:collapse;width:100%;background:white;font-size:14px;white-space:nowrap;text-align:left}th,td{padding:10px 16px;border-bottom:1px solid #e2e6dd}th{color:#e9faf5;background:#32706a;position:sticky;top:0}tr:hover{background:#fff6da}
summary{cursor:pointer;font-weight:bold;padding:12px 0}small{color:#486653}header small{color:#b1e8ce}p{margin:10px 0 18px}details{border-bottom:1px solid #d4dcd2}nav{padding-top:12px}nav a{margin-right:15px}kbd{padding:2px 6px;border-radius:5px;background:#fff;color:#214b41}
@media(max-width:730px){.grid{grid-template-columns:1fr}body{padding:14px}header{padding:22px}}
</style>
<header><small>그로잉스타즈 2　 /　 로컬 미리보기　 /　 2026.12.28</small>
<h1>운정초에서 야당역과 호수공원까지</h1>
<p>체험 이어하기를 누르고 <kbd>Space</kbd>를 길게 눌러 보세요. 한빛마을 8단지를 지나 나무 데크에 닿으면 <kbd>E</kbd>로 낚시를 시작해요.</p>
<div><a class="btn" href="${main}?play=sky">자유 카메라로 둘러보기</a>${move('school')}${move('brook')}${move('8')}${move('station')}<a class="btn" href="check.html">인게임 검수</a><a class="btn" href="${main}">도형 편집기</a></div></header>
<nav><a href="#flight">자유 카메라</a><a href="#roads">도로·재질</a><a href="#schools">학교와 공공 건물</a><a href="#water">물길</a><a href="#city">상가와 아파트</a><a href="#review">지도 검수</a><a href="#routes">보행</a><a href="#perf">성능</a></nav>
<h2 id="flight">공중에서 동네 둘러보기</h2>
<p>전체맵 미리보기의 상단 <b>자유 카메라</b>를 누르세요. 체험 이어하기 화면이 뜨면 한 번 눌러 입장합니다. 지도 안을 누르거나 장소를 고르면 카메라만 이동합니다. 접기 버튼으로 지도를 숨길 수 있습니다.</p>
${pair('full-fly-wide.jpg','야당역 일대 · 최대 광각','full-fly-map.jpg','지도에서 호수공원을 누르고 수직 보기')}
<p><kbd>WASD</kbd> 또는 화살표와 마우스 드래그로 이동합니다. <kbd>Shift</kbd>를 함께 누르면 빨라집니다. 휠 또는 <kbd>＋</kbd> <kbd>−</kbd>로 배율을 조절하고, <kbd>Q</kbd> <kbd>E</kbd>로 회전하고, <kbd>R</kbd> <kbd>F</kbd>로 기울입니다. <b>내 위치</b>는 카메라를 원래 자리로 옮깁니다. <kbd>Esc</kbd>와 플레이 복귀 버튼은 캐릭터 조작을 되돌립니다.</p>
<p>8단지에서 출발해 경의로와 호수공원, 상가, 학교로 비행한 동안 캐릭터 좌표가 (${flight.points.start.x}, ${flight.points.start.z})로 유지됐습니다. 복귀한 뒤 실제 이동 입력도 확인했습니다. <a href="flight.json">검사 좌표와 측정값</a></p>
<h2 id="roads">차도와 보행로</h2>
<p>야당역에서는 같은 방향의 지하차도 진입로와 경의로가 포장과 황색 선을 따로 그리고 있었습니다. 도색할 곳이 다른 포장 안에 들어가는지 확인하고, 상행과 하행 사이에만 중앙선을 남겼습니다. 도로 폭이 좁아지면 바깥 흰 선이 모이고 점선이 끝납니다. 교차로의 횡단보도·정지선과 통행 규칙은 유지했습니다.</p>
${compare('split','야당역 경의로 분기')}
${compare('street','도로 근접 화면')}
${pair('full-new-merge.jpg','동서대로 분기','full-new-corner.jpg','와석순환로 사거리와 횡단보도')}
${pair('full-new-alley.jpg','흙길과 보도블록의 연결부','full-new-grade.jpg','보도 경계석과 빗물받이')}
<h2>옥상과 외벽</h2>
<p>건물 장변을 따라 팬이 드러나는 실외기, 연결관, 출입실, 물탱크와 태양광 패널을 배치했습니다. 장비와 가장자리 사이 여유가 모자라거나 중정을 침범하면 그 자리는 비웁니다. 방수 시트 이음새, 석재 색과 벽돌 무늬도 조정했습니다.</p>
${compare('tile','야당역 상가 옥상')}
${pair('full-new-roof-close.jpg','환기 팬과 배관','full-new-foot.jpg','8단지 연결 보도와 옥상')}
<h2 id="schools">다른 학교 운동장에 들어가기</h2>
<p>상단 <b>더보기</b>에서 학교를 고르면 교문 밖에서 출발합니다. 운정초의 수업 판정은 그대로 두고, 여섯 학교에만 통행 가능한 문과 담장을 만들었습니다. 교문과 운동장, 소방차와 교회 외관, 옥상 설비는 게임용으로 구성했습니다. 실제 시설의 출입 가능 여부나 설비 위치를 뜻하지 않습니다.</p>
${compare('yard','운정중학교 운동장')}
${pair('full-new-gate-han.jpg','한빛초등학교 정문','full-new-gate-mid.jpg','운정중학교 정문')}
<video controls preload="metadata" src="schoolyards.mp4" poster="full-new-gate-han.jpg"></video>
<p>영상은 각 학교 정문 앞에서 시작합니다. 지점 사이를 건너뛴 뒤 교문부터 운동장 중앙까지는 실제 키보드 입력으로 이동했습니다. <a href="schoolyards.json">보행 기록</a> · <a href="walk-grid.json">운정초 출발 1m 격자 검사</a></p>
${table(['학교','운정초와 연결','교문 통과','담장 차단','실제 키 입력'],grid.campuses.map((g,i)=>[g.name,...[g.reachable,g.opening,g.fence,yards.results[i]?.completed].map(v=>v?'통과':'재검사')]))}
${compare('fire','운정 119 안전센터')}
${compare('church','삼마교회')}
${pair('full-new-fire-close.jpg','차고와 소방차 전면','full-new-chapel.jpg','충만한교회 장미창과 종탑')}
<h2>게임에 들어간 건물 확인하기</h2>
<p><a href="check.html">검수 지도 열기</a> · 게임 건물 ${verified.compared}곳과 검수 지도의 외곽선·층수 불일치 ${verified.differences.length}곳. 이번 검수에서 위치·존재가 맞는 ${checked}곳은 현 위치를 유지하고 미반영 후보 ${play.batch.excluded}곳은 제외했습니다. <a href="review-complete.json" download>검수 결과 JSON 저장</a></p>
<p>상가·업무시설 ${shops.length}곳 중 ${shops.filter(b=>b.shops.length).length}곳에 대표 간판 ${verified.labels}개가 있습니다. 상호가 없는 ${shops.filter(b=>!b.shops.length).length}곳은 건물 단위로, 간판이 있는 곳은 점포별로 영업 중을 일괄 적용했습니다. 실제 영업을 개별 확인한 결과와 구분해 주세요. 검수 지도에서 상태를 수정한 뒤 <b>검수 결과 저장</b>을 누르면 일괄 처리와 개별 수정을 함께 저장합니다.</p>
${pair('check-main.jpg','전체 게임 경계와 검수 완료 건물','check-mart.jpg','부분 확대와 간판별 검수 · 예시 입력')}
<h2>교차로와 실개천</h2>
${pair('full-junction-original.jpg','기존 · 차선이 교차로 안까지 연장됨','full-junction-8.jpg','수정 · 사거리 안에서 노면 표시가 끊김')}
${pair('before-full-brook.jpg','이전 전체 지도 · 단지 쪽 낚시터','full-brookplan-8.jpg','수정 · 와석순환로 남쪽 인도 옆으로 이동')}
<h2 id="water">학교에서 가장 가까운 낚시터</h2>
<p>제공한 지도를 바탕으로 와석순환로 인도 가장자리에 실개천을 옮겼습니다. 물길 폭은 약 1.5~1.9m, 낚시터는 최대 5.18m입니다. 횡단보도 진입부와 교차로는 물길을 덮었습니다. 나무 데크와 산책길은 게임용입니다. 실측 수로와 실제 낚시 가능 여부를 뜻하지 않습니다.</p>
${pair('full-brook.jpg','한빛 실개천 · 816동 북쪽','full-cast.jpg','찌를 던지고 입질 기다리기')}
${pair('full-catch.jpg','물고기 관찰','full-release.jpg','실개천에 놓아주기')}
<p>학교 현관부터 자동 보행 약 ${(f.route.at(-1)[0]/1000).toFixed(1)}초. 입질, 줄 감기, 관찰, 방류 후 도감에 ${f.book.silver.best}cm 기록을 확인했습니다. <a href="full-fishing.json">이동과 낚시 기록</a></p>
<h2 id="city">한빛마을과 야당역</h2>
<p>점선 안쪽에 외곽선 사각형 중심이 있는 게임 건물 ${r.buildings}개 중 아파트 ${r.apartments}개는 가로와 세로를 각각 90%로 줄였습니다. 바닥 면적은 원래의 약 81%입니다. 외곽의 방향과 중심을 고정하고, 카메라 48도에서 5층 13.5m로 표시합니다. 8단지 상가는 1층 두 곳과 2층 두 곳으로 구성했습니다.</p>
${pair('full-street-original.jpg','8단지 상가 · 기존','full-street-8.jpg','8단지 상가 · 2층과 계단 입구')}
${pair('full-market-original.jpg','경의로 · 기존','full-market-8.jpg','경의로 · 5층 상한과 골목 확장')}
<h3>북쪽 고정 화면에서 간판 읽기</h3>
<p>상가 ${signs.valid}곳을 불러와 정면 방향을 확인했습니다. 동서향 ${signs.valid-signs.kept}곳에 세로 간판 ${signs.added}개를 추가하고 나머지 ${signs.kept}곳에는 기존 간판만 유지했습니다. 점포가 늘어난 것은 아닙니다. 층수는 게임 내 배치 기준입니다. <a href="signs-test.json">두 시점의 간판 검증</a></p>
${pair('full-shops-north.jpg','북쪽 고정 · 야당역 상가 골목','full-shops-angled.jpg','같은 자리에서 쿼터뷰로 전환')}
${pair('full-shops-short.jpg','단층 상가 · 짧은 돌출 간판','full-shops-legacy.jpg','기존 점포 · 기울어진 벽에서 돌출 거리 보정')}
${pair('full-stationwide-8.jpg','야당역 · 시계탑과 자전거 거치대','full-shopswide-8.jpg','상가 골목 · 테라스와 화단')}
${pair('full-cinemawide-8.jpg','영화관 · 팝콘 매대와 별 모양 보도','full-martwide-8.jpg','이마트 · 카트와 과일 진열대')}
${pair('full-fountain.jpg','운정호수공원 분수 전망대','full-park.jpg','숲속 쉼터')}
<p>분수·보행교·시계탑·매대 등은 동네에 맞춘 게임용 소품입니다. 가게의 실제 호수나 시설의 정확한 위치를 보장하지 않습니다.</p>
${pair('full-mart.jpg','이마트 앞','full-lake.jpg','운정호수공원 보행교')}
<video controls preload="metadata" poster="full-back.jpg" src="full-walk.mp4"></video>
<p>815동을 돌아 원래 자리로 돌아오는 키보드 플레이 ${(w.ms/1000).toFixed(1)}초. ${w.frames.length.toLocaleString('ko-KR')}회 위치 검사에서 충돌 영역 진입 ${w.blocked.length}회. 건물에 가린 부분에만 캐릭터의 실제 자세를 실루엣으로 합성합니다. <a href="full-walk.mp4">영상 열기</a> · <a href="full-walk.json">가림 기록</a></p>
${pair('full-front.jpg','815동 앞 · 원래 모습','full-back.jpg','815동 뒤 · 고정 높이와 실루엣')}
<h2 id="review">점선 경계와 검수 자료</h2>
<p>교사용 지도와 게임이 사용하던 900m 반경이 달랐고, 공공 건물과 게임 외곽선이 일대일로 연결되지 않는 곳이 있었습니다. 대표 주소 하나에 여러 도형이나 점포가 붙어도 위치가 어긋납니다. ${r.boundary}개 꼭짓점 경계를 읽고 신규 건물 ${stats.added}개를 추가했습니다. 제외된 기존 도형 ${stats.omitted.length}개는 미리보기에서 숨겼습니다. ${held.length}개는 중복 또는 도로 침범 등으로 보류했다가 검수에서 제외했습니다.</p>
${pair('plan-before.png','교사 평면도 · 수정 전','plan-after.png','교사 평면도 · 수정본 반영')}
${pair('baseline8.png','검수용 3D · 기준','changed.png','같은 시점 · 외곽 65cm 이동과 검수 가게 표시')}
<p>브라우저 편집 전후, 제외, 복원 검증 ${ed.passed?'통과':'재확인 필요'}. 기준 지도에서 건물 내부 ${ed.baseline8.wallTests.toLocaleString('ko-KR')}지점 중 보행이 허용된 곳 ${ed.baseline8.pass}개. 개별 편집 즉시 반영은 8단지 상가와 814~816동입니다. 다른 구역은 내보낸 v2 수정본으로 다시 생성합니다. <a href="integration.json">세부 결과</a></p>
<p><a href="buildings.csv">건물 전체 CSV</a> · <a href="shops.csv">점포 대조 CSV</a> · <a href="world-review.json">제외 전 원자료</a> · <a href="full-atlas.jpg">게임 전도</a></p>
<details open><summary>검수 전 원자료 분석 ${needs.length}건</summary>
${table(['위치','단서','도형','개별 확인'],needs.map(b=>[esc(b.address||b.name||b.id),esc(b.cause.join(' · ')),`<a href="${main}?building=${encodeURIComponent(b.id)}">검수</a>`,check(b.name,b.address)]))}</details>
<details><summary>검수 전 보류 이력 ${held.length}건</summary>${table(['대상','사유','개별 확인'],held.map(([id,name,address,why])=>[esc(address||name||id),esc(why),check(name,address)]))}</details>
<details><summary>개선형 상가의 간판 배치 · 상가 ${r.shops}곳, 표기 ${r.labels}개</summary>
<p>공공 상가정보, 편집기 우선순위와 개별 주소를 참고했습니다. 업종과 간판은 어린이가 알아보기 쉽게 골랐습니다. 지하·지상 실제 호수의 복제나 전 점포의 현재 영업 확인을 뜻하지 않습니다. 층수는 자료가 있는 곳을 우선하고 누락 시 기존 값이나 추정치를 쓰며 최대 5층으로 표시합니다. 기존 게임에 있던 일부 간판은 이 집계에 포함하지 않습니다.</p>
${table(['건물 또는 게임 ID','게임 층수','대표 간판'],r.signs.map(s=>[esc(s.name||s.id),s.levels,esc(s.labels.join(' · '))]))}</details>
<h2 id="routes">길과 충돌 판정</h2>
<video controls preload="metadata" poster="full-station.jpg" src="tour.mp4"></video>
<p>구역 사이만 시작 위치를 옮기고 방향키로 걸었습니다. 야당역, 상가 골목, 영화관, 이마트 출입구, 한울로 횡단보도, 호수 보행교, 분수 진입 다리, 분수, 과선교, 실개천까지 ${tour.results.filter(a=>a.completed).length}/${tour.results.length}구간 통과. <a href="tour.mp4">보행 영상</a> · <a href="tour.json">키 입력 도착 기록</a></p>
<p>최초 검사에서 연결되지 않았던 상점 앞 16곳을 확인해 횡단보도 5곳과 철길 위 경사로 출구, 일부 상가 입면을 조정했습니다. 충돌 반경 24cm, 1m 격자와 이동 중간점을 검사했습니다. 학교와 연결된 보행 가능 지점은 ${grid.connected.toLocaleString('ko-KR')} / ${grid.walkable.toLocaleString('ko-KR')}입니다. 상점 앞 기준점에서 각 축으로 두 칸 안에 도달한 결과는 ${grid.signs.filter(p=>p.ok).length}/${grid.signs.length}곳입니다. 모든 길을 직접 걸었다는 의미는 아닙니다. <a href="walk-grid.json">격자 검사 결과</a></p>
<p>시작점이 경계 안에 있는 안길·골목 ${r.alleys}개를 보행로로 바꿨습니다. 일반 차도와 겹치는 지점은 횡단보도일 때만 건널 수 있습니다. 학교에서 ${r.routes.length/2}개 목적지까지 왕복 경로를 8cm 간격으로 검사했습니다. 전체 왕복 결과는 계산 경로 검사이며 실개천으로 가는 길과 815동 주위는 키보드로도 확인했습니다.</p>
${table(['학교 기준','방향','거리','충돌','차도 침범','도착 오차'],r.routes.map(q=>[names[q.key],q.out?'가는 길':'돌아오는 길',q.distance+'m',q.blocked,q.traffic,q.miss+'m']))}
<details><summary>안길, 큰길, 물가, 건물, 지도 밖 판정</summary>${table(['지점','좌표','기대 동작','검사'],r.probes.map(p=>[p.name,p.x+', '+p.z,p.walk?'통행 가능':'차단',p.ok?'통과':'확인 필요']))}</details>
<h2 id="perf">렌더링 실측</h2>
<p>이 PC에서 Chrome ${r.browser}, ${r.viewport.width} × ${r.viewport.height}, ${esc(r.gpu)}. 각 장소로 이동하고 620ms가 지난 뒤 180프레임의 화면 갱신 간격을 쟀습니다. 최초 진입·장거리 이동 시 로딩 지연은 포함되지 않습니다. 학교 크롬북의 30fps 목표 달성 여부는 기기 검증 전입니다.</p>
${table(['장소','평균 fps','95% 프레임 시간','33.3ms 초과','그리기 횟수','삼각형 수'],r.frames.map(q=>[names[q.k],q.fps,q.p95+'ms',q.over33,q.calls,q.triangles]))}
<h3>자유 카메라</h3>
<p>시야별로 135번의 브라우저 화면 갱신 간격을 기록했습니다. 최대 광각은 일반 플레이보다 훨씬 많은 건물을 한꺼번에 표시합니다. 화면 갱신 속도와 실제 저사양 기기 성능은 차이가 날 수 있습니다.</p>
${table(['시야','평균 fps','95% 프레임 시간','33.3ms 초과','그리기 횟수','삼각형 수'],flight.frames.map(q=>[q.name,q.fps,q.p95+'ms',q.over33,q.calls,q.triangles]))}
<p><a href="full-results.json">측정 원본</a> · <a href="full-build.log">빌드</a> · <a href="full-tests.log">자동 테스트</a></p>
<small>건물과 도로는 게임용으로 조정했습니다. 실제 길 안내에 사용할 수 없습니다. 자료는 국토교통부 GIS건물통합정보, 소상공인시장진흥공단 상가정보, <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a> 및 사용자 제공 지도입니다.</small></html>`
writeFileSync(out+'full.html',html)
console.log(needs.length,r.shops,r.labels,r.frames.map(x=>x.fps),r.routes.filter(x=>x.blocked||x.traffic||x.miss))
