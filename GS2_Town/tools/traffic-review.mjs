// 검증한 입력 기록과 24인 통신 수치를 한 화면에서 읽는다.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='evidence/map-pilot/traffic/',read=k=>JSON.parse(readFileSync(dir+k+'.json','utf8'))
const {samples,errors}=read('load'),play=read('play')
assert.ok(!errors.length&&samples.length===2&&play.after.sit&&play.brake.hold==='brake'&&existsSync(dir+'walk.mp4'))
const html=`<!doctype html><html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>운정초 앞 횡단보도 · 그로잉스타즈 2</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:1160px;padding:24px clamp(14px,3vw,42px) 65px;background:#f9f8ef;color:#173d39;font:16px/1.65 "Malgun Gothic",sans-serif;word-break:keep-all}
h1,h2,p{margin:0}h1,h2{letter-spacing:-.06em;line-height:1.32}h1{font-size:clamp(32px,4vw,50px);margin:12px 0}h2{font-size:24px;margin:32px 0 12px}p{margin:10px 0 18px;color:#486459}
nav{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0}a{font-weight:bold;color:#18665e;text-underline-offset:4px}
nav a{border-radius:13px;background:#e1ecde;padding:11px 15px;text-decoration:none;font-size:15px}nav a:first-child{background:#146858;color:white}
nav a:hover,nav a:focus-visible{color:#163931;background:#ffdb7c}
section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}figure{margin:0}
video,img{width:100%;aspect-ratio:1366/768;display:block;border-radius:17px;background:#14372c}
figcaption{margin:8px 0;font-weight:bold}small{color:#53655f;font-size:14px}
table{width:100%;border-collapse:collapse;background:#fffefb;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:10px;border-bottom:1px solid #dbe4d9}th:first-child,td:first-child{text-align:left}th{background:#e2ebdd}
@media(max-width:650px){section{grid-template-columns:1fr}table{font-size:13px}th,td{padding:8px 5px}}
</style></head><body>
<b>그로잉스타즈 2　·　한빛마을 교통 시범</b>
<h1>운정초 앞에서 길 건너기</h1>
<p>이어하기로 입장한 뒤 횡단보도 입구에서 Space를 꾹 누르세요. 빨간불에는 보도에서 기다리고, 초록불이 되면 건너갑니다. 방향키로 직접 걸을 수도 있어요.</p>
<nav><a href="/pilot8?play=trafficGate">운정초에서 걷기</a><a href="/pilot8?play=trafficJunction-sky">사거리 상공</a><a href="/pilot8?play=trafficEntry-sky">7·8단지 상공</a><a href="/pilot8?play=trafficShops">상가 앞 걷기</a><a target="_blank" rel="noopener" href="/pilot8?play=trafficGate&who=s02">두 번째 학생 열기</a></nav>
<video controls playsinline preload="metadata" poster="junction.jpg" src="walk.mp4"></video>
<small>실제 키 입력 영상 · 구간별 시작점은 시범 장소 이동을 사용했습니다. 자유 카메라에서 Esc를 누르면 학생 화면으로 돌아갑니다.</small>
<h2>다른 학생과 함께 본 신호</h2>
<section>${[['red','빨간불에 자동 대기'],['green','초록불에 맞춰 횡단'],['brake','두 학생에게 같은 시각으로 급정지 전달'],['awake','갑작스러운 충돌 뒤 자기 책상으로 복귀']].map(([file,name])=>`<figure><img loading="lazy" src="${file}.jpg" alt="${name}"><figcaption>${name}</figcaption></figure>`).join('')}</section>
<p>보행자의 횡단이 끝날 때까지 신호를 연장합니다. 긴급 제동 때는 시범 구간 전체의 차량이 잠시 멈춥니다. 길을 계속 막고 있으면 10초 뒤 가까운 인도로 옮겨 줍니다.</p>
<h2>학생 24명과 교사·TV의 32초 통신 시험</h2>
<section><img loading="lazy" src="crowd.jpg" alt="운정초에 모인 학생들"><img loading="lazy" src="spread.jpg" alt="여덟 장소로 나뉜 학생들"></section>
<p>운정초 앞에 24명이 모였을 때와 3명씩 8곳으로 나뉠 때를 각각 신호 한 주기 동안 측정했습니다.</p>
<table><thead><tr><th>측정 항목</th><th>한곳에 모임</th><th>8곳에 분산</th></tr></thead><tbody>
${[['학생당 위치 수신량',q=>q.kBpsPerStudent+' KB/s'],['학급 위치 수신 합계',q=>(q.out/1e6).toFixed(2)+' MB'],['교통 시계 수신 합계',q=>(q.control/1e3).toFixed(2)+' KB'],['측정한 송수신 합계',q=>((q.out+q.up+q.other+q.control)/1e6).toFixed(2)+' MB'],['게임 화면',q=>q.graphics.fps+' fps'],['위치 응답 95백분위',q=>q.postP95+' ms']].map(([name,f])=>'<tr><td>'+name+'</td>'+samples.map(q=>'<td>'+f(q)+'</td>').join('')+'</tr>').join('')}
</tbody></table>
<p>분산 시 모든 친구에게 같은 빈도로 전송한다고 가정한 위치 데이터 ${(samples[1].allPeersEstimate/1e6).toFixed(2)} MB와 비교하면 위치 수신량은 ${samples[1].savedPct}% 적습니다. 송수신 합계는 위치 업로드와 측정한 서버 이벤트 본문입니다. 초기 지도, 접속 과정, 헤더는 제외했습니다.</p>
<small>데스크톱 Chrome 1명, Node 모의 학생 23명, 교사와 TV 수신 연결 각 1개 · Radeon RX 6750 XT · 1366×768 · 학교 크롬북 및 무선망 미측정</small>
<p><a href="load.json">통신 원본</a>　<a href="play.json">보행 기록</a>　<a href="walk.mp4">영상 열기</a></p></body></html>`
writeFileSync(dir+'index.html',html)
