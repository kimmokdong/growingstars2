// 지형 검수 결과만 읽는다. 건물지도와 브라우저의 검수 상태는 수정하지 않는다.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {hills} from '../src/town/hills.ts'
const out='evidence/map-pilot/'
const read=id=>JSON.parse(readFileSync(out+id+'.json','utf8'))
const grid=JSON.parse(readFileSync('src/town/relief.json','utf8'))
const qa=read('hill-checks'),video=read('hills'),walk=read('walk-grid'),peaks=read('terrain-peaks')
const start='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838)+'/pilot8?play='
const rows=Object.entries(hills).map(([key,h])=>{
 const peak=peaks.find(p=>p.name===h.name)
 const check=qa.checks.find(q=>q.key===key&&!q.flat)
 const route=walk.hills.find(q=>q.name===h.name)
 assert.ok(peak&&route?.connected&&route.walkable&&check?.error<.001&&Math.abs(check.y-check.expected)<.001)
 return {key,name:h.name,peak:peak.height.toFixed(2),height:check.y.toFixed(2),flat:['hill-saeam','hill-lake','hill-yubi'].includes(key)}
})
assert.ok(!walk.protected.failures.length&&!qa.errors.length&&!video.errors.length&&video.results.every(r=>r.completed))
const paths=['새암공원 남쪽 왕복','호수공원 서쪽','유비파크 서쪽']
const html=`<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>한빛마을 언덕과 산책길 · 그로잉스타즈 2</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:38px 24px 70px;max-width:1210px;background:#f8f8ee;color:#153f39;font:16px/1.6 "Malgun Gothic",sans-serif;word-break:keep-all}
small,.sub{font-size:14px;color:#4b655d}h1,h2{letter-spacing:-.05em;line-height:1.23;margin:6px 0 14px}h1{font-size:clamp(28px,4vw,46px)}h2{margin-top:36px}p{margin:8px 0 14px}a{color:#106754;text-underline-offset:3px}
nav,.tabs{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0}button,nav a,#visit{border:0;border-radius:10px;background:#e3ebdf;padding:8px 13px;color:#184941;cursor:pointer;font:inherit;font-weight:700;text-decoration:none}
button:hover,nav a:hover{background:#ffde94}button[aria-pressed=true],nav a:first-child{color:#fff;background:#156451}#visit{background:#ffde94}
.layout{display:grid;grid-template-columns:1fr 272px;gap:22px;align-items:start;margin-top:22px}
aside{display:grid;gap:6px}aside button{display:flex;align-items:center;justify-content:space-between;text-align:left;font-size:14px;gap:6px}aside b{font-size:13px;font-variant-numeric:tabular-nums}main{min-width:0}img,video{display:block;width:100%;border-radius:15px;background:#174a42;aspect-ratio:1366/768}
.tabs{margin-top:0;font-size:14px}.tabs a{margin-left:auto}.vis{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:6px}
hr{border:0;border-bottom:1px solid #cbd9ca;margin:24px 0}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;border-bottom:1px solid #cddccc;padding:7px 4px}th:first-child,td:first-child{text-align:left}
.half{display:grid;grid-template-columns:1.28fr 1fr;gap:24px;align-items:center}footer{margin-top:32px;font-size:14px;color:#456157}section{overflow:auto}
@media(max-width:900px){.layout,.half{grid-template-columns:1fr}aside{grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}body{padding:22px 12px}.tabs a{margin-left:0}th,td{font-size:13px}}
</style></head><body>
<small>그로잉스타즈 2　/　운정 전역　/　로컬 지형 검수</small>
<h1>언덕을 따라 걷는 우리 동네</h1>
<p>평지와 달라진 산책길을 같은 자리에서 비교하세요. 오른쪽 숫자는 각 구간에서 가장 높은 곳과 게임 평지의 차이입니다. 실제 해발고도와는 다릅니다.</p>
<nav><a href="${start}hills">자유 카메라 열기 ↗</a><a href="${start}flat-hills">평지에서 비교 ↗</a><a href="#walk">보행 영상</a><a href="#checks">검사와 성능</a></nav>
<div class="layout"><main>
<div class="tabs"><button data-mode="flat-">기존 평지</button><button data-mode="">지형 적용</button><button data-mode="contour-">등고선 1m</button><button data-mode="play-">학생 시점</button><a id="visit">여기서 걷기 ↗</a></div>
<a id="large"><img id="photo" alt="게임 지형"></a>
<div class="vis"><strong id="name"></strong><span id="info" class="sub"></span></div></main>
<aside>${rows.map(r=>`<button data-place="${r.key}">${r.name} <b>+${r.peak} m</b></button>`).join('')}</aside></div>
<p class="sub">큰 사진을 누르면 원본이 열립니다. 기존 평지 사진은 새암공원 남쪽, 호수공원 서쪽, 유비파크 서쪽에서 비교할 수 있습니다. 게임에서는 장소 이동으로 언덕을 고르고 F로 시선을 낮춰 보세요. Esc는 비행 전 위치로 돌아갑니다.</p>
<hr><h2 id="walk">직접 걸어 본 세 구간</h2>
<div class="half"><video controls preload="metadata" playsinline poster="full-play-hill-saeam.jpg" src="hills.mp4"></video>
<div><p>각 구간의 시작점으로만 이동한 뒤 학생판에서 방향키를 눌렀습니다. 아래는 멈춘 지점에서 읽은 캐릭터 높이입니다.</p>
${video.results.map((r,i)=>`<strong>${paths[i]}</strong><p>${r.heights.map(n=>n.toFixed(2)).join(' → ')} m</p>`).join('')}
<a href="hills.mp4">보행 영상 원본</a> · <a href="hills.json">이동 좌표</a></div></div>
<h2 id="checks">높이와 이동 검사</h2>
<p>9곳의 잔디 삼각형에 학생 좌표를 투영해 바닥 간격 4.7cm를 보정한 뒤 비교했습니다. 높이 오차는 모두 1mm 미만입니다. 1m 격자에서 학교와 아홉 곳이 이어졌습니다. 건물·도로·수면·교정 등 원래 평지를 유지하는 구간에서 외곽선과 중심선을 따라 최대 2m 간격으로 ${walk.protected.checks.toLocaleString('ko-KR')}개 표본을 검사했고 추가 높이는 모두 0이었습니다.</p>
<section><table><thead><tr><th>지점</th><th>평균 fps</th><th>상위 5% 경계</th><th>그리기 호출</th><th>삼각형</th></tr></thead><tbody>
${qa.frames.map(r=>`<tr><td>${r.name}</td><td>${r.fps}</td><td>${r.p95} ms</td><td>${r.calls}</td><td>${r.triangles.toLocaleString('ko-KR')}</td></tr>`).join('')}
</tbody></table></section>
<p class="sub">로컬 Chrome 1366 × 768 · ${qa.frames[0].gpu} · 각 장면에서 로딩 후 120회 화면 갱신을 관찰했습니다. 수치는 고정된 시점에서 측정했습니다. 학교 크롬북은 실측 전입니다. 녹화본은 24fps로 변환했습니다.</p>
<a href="hill-checks.json">지면 및 성능 기록</a> · <a href="walk-grid.json">보행 연결 검사</a>
<footer><hr><strong>지형 자료와 해석</strong><p><a href="https://registry.opendata.aws/copernicus-dem/">Copernicus GLO-30</a>의 약 30m 간격 표면 높이를 <a href="https://www.mapzen.com/blog/terrain-tile-service/">Mapzen 지형 타일</a>과 대조했습니다. 나무와 건물의 영향이 남을 수 있습니다. 구간별 기준과 높이 압축률을 정한 뒤 8m 격자로 보간해 경사와 평지를 연결했습니다. 개별 계단과 실제 측량 경사는 재현하지 않습니다.</p>
<p>© OpenStreetMap contributors · ODbL · ${grid.credit}</p></footer>
<script>
const rows=${JSON.stringify(rows)},get=id=>document.getElementById(id)
let picked=rows[0],mode=''
function show(){
 if(!picked.flat&&mode==='flat-')mode=''
 for(const b of document.querySelectorAll('[data-mode]')){
   b.hidden=!picked.flat&&b.dataset.mode==='flat-'
   b.setAttribute('aria-pressed',b.dataset.mode===mode)
 }
 for(const b of document.querySelectorAll('[data-place]'))b.setAttribute('aria-pressed',b.dataset.place===picked.key)
 get('name').textContent=picked.name
 get('info').textContent=mode==='flat-'?'기존 평지 · 0 m':'보행 시작점 +'+picked.height+' m　구간 최고 +'+picked.peak+' m'
 get('visit').href='${start}'+picked.key
 get('large').href=get('photo').src='full-'+mode+picked.key+'.jpg'
 get('photo').alt=picked.name+' · '+document.querySelector('[data-mode][aria-pressed=true]').textContent
}
for(const b of document.querySelectorAll('[data-place]'))b.onclick=()=>{picked=rows.find(r=>r.key===b.dataset.place);show()}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;show()}
show()
</script></body></html>`
writeFileSync(out+'terrain.html',html)
