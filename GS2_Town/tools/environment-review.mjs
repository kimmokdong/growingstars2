// 시범판의 플레이 기록과 같은 카메라에서 촬영한 원본을 나란히 검수한다.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const out='evidence/map-pilot/detail26/',read=k=>JSON.parse(readFileSync(out+k+'.json','utf8'))
const q=read('checks'),walk=read('walk'),list=q.locations
assert.ok(walk.results.length===7&&walk.results.every(r=>r.completed)&&!walk.errors.length)
assert.ok(q.server.ok&&!q.errors.length&&q.collisions.every(c=>c.ok)&&q.routes.every(c=>c.ok)&&q.compare.length===3)
assert.ok(q.views.every(v=>v.north===(v.dir==='north')&&v.miss<.12))
assert.ok(existsSync(out+'walk.mp4'))
for(const [id] of list)for(const tag of ['after','before'])assert.ok(existsSync(out+tag+'-'+id+'.jpg'))
const url='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838)+'/pilot8?play='
const fmt=n=>n.toLocaleString('ko-KR')
const points=q.routes.reduce((n,r)=>n+r.checks,0),fps=q.frames.map(r=>r.fps)
const names=Object.fromEntries(q.routes.map(r=>[r.key,r.name]))
const ref='https://unjeong-e.goepj.kr/unjeong-e/cm/cntnts/cntntsView.do?cntntsId=2875&mi=7752'
const html=`<!doctype html><html lang="ko"><head><meta charset="UTF-8">
<title>8단지에서 운정초까지 · 그로잉스타즈 2</title><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:auto;max-width:1250px;padding:30px 24px 70px;font:16px/1.58 "Malgun Gothic",sans-serif;background:#f8f7ee;color:#153c38;word-break:keep-all}
h1,h2,h3{margin:5px 0;line-height:1.3;letter-spacing:-.05em}h1{font-size:clamp(28px,4vw,44px)}h2{margin-top:34px;font-size:25px}
small,.sub,figcaption{font-size:14px;color:#4f6b62}a{color:#18655a;text-underline-offset:3px}p{margin:10px 0 16px}
.bar,.nav{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.bar{justify-content:space-between;margin:16px 0}.nav a,button,select{font:inherit;font-size:14px;font-weight:700;background:#e5ece1;border:none;border-radius:11px;text-decoration:none;color:#184f45;padding:9px 14px;cursor:pointer}
.nav a:first-child,.on{background:#196654;color:#fff}button:hover,.nav a:hover{color:#173d37;background:#ffdb78}
.top{display:grid;grid-template-columns:minmax(0,1fr) 237px;gap:16px;align-items:start}
figure{margin:0}img,video{width:100%;aspect-ratio:1366/768;display:block;border-radius:14px;background:#183c36}
#photo{--pos:32%;position:relative;border-radius:14px;overflow:hidden;background:#183c36}
#old{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--pos)) 0 0)}
#divider{position:absolute;inset:0 auto 0 var(--pos);width:3px;background:#fff9dd;pointer-events:none}
#divider:before{content:"◀　▶";font-size:12px;font-weight:800;color:#154338;background:#fffbed;padding:10px;border-radius:100px;position:absolute;top:50%;left:50%;white-space:nowrap;transform:translate(-50%,-50%);box-shadow:0 2px 12px #18302744}
#photo input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0;touch-action:none}
#photo:focus-within{outline:3px solid #e29134}#photo span{position:absolute;top:13px;left:13px;color:#fff;background:#153f38de;border-radius:30px;padding:5px 12px;font-weight:bold;font-size:13px;pointer-events:none}
#photo span+span{left:auto;right:13px;background:#ffde84;color:#123d39}
aside{display:grid;gap:5px;max-height:min(43vw,549px);overflow-y:auto;scrollbar-width:thin;padding-right:4px}
aside button{text-align:left;display:flex;align-items:center;gap:10px;padding:6px 10px}aside img{width:67px;border-radius:6px}aside button:not(.on){background:#ecf0e8}
.half{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:12px 0}
.cards{display:flex;flex-wrap:wrap;gap:8px;margin:19px 0}.cards div{flex:1 1 143px;padding:16px;background:#e7efe1;border-radius:16px}.cards strong{display:block;font-size:23px}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}td,th{padding:8px 4px;text-align:right;border-bottom:1px solid #d7dfcf}th:first-child,td:first-child{text-align:left}
details{margin:18px 0}summary{cursor:pointer;font-weight:bold}footer{border-top:1px solid #cad7c6;margin-top:34px;padding-top:15px}
@media(max-width:850px){.top,.half{grid-template-columns:1fr}aside{display:flex;max-height:none;padding-bottom:5px}aside button{display:block;flex:none;white-space:nowrap;font-size:12px}aside img{width:107px;margin-bottom:6px}body{padding:20px 13px}td,th{font-size:12px}.nav a,button,select{padding:8px 9px}}
</style></head><body>
<small>그로잉스타즈 2　 /　 동네 환경 시범　 /　 01</small>
<div class="bar"><h1>8단지에서 운정초까지</h1><div class="nav"><a id="launch">이곳에서 플레이 ↗</a><a href="#video">걸어 보기</a><a href="#test">검증 결과</a></div></div>
<div class="bar"><h3 id="title"></h3><div class="nav"><button data-at="100">이전</button><button data-at="50">절반씩</button><button data-at="0">개선판</button><button id="prev" aria-label="이전 장소">←</button><button id="next" aria-label="다음 장소">→</button></div></div>
<div class="top"><div>
<div id="photo"><img id="new" alt="개선판"><img id="old" alt="이전 시범"><div id="divider"></div><span id="left">이전</span><span id="right">개선판</span><input type="range" id="range" min="0" max="100" value="32" aria-label="화면 비교 경계"></div>
<div class="bar"><small>사진을 좌우로 밀어 비교하세요. 같은 3D 좌표와 카메라를 사용했습니다.</small><small><a id="original">이전 원본</a> · <a id="latest">개선판 원본</a></small></div>
</div><aside>${list.map(([k,,name],i)=>`<button data-i="${i}"><img src="after-${k}.jpg" alt="">${name}</button>`).join('')}</aside></div>
<p>정문·경비실·지하주차장과 상가 소품은 게임용 시범 배치입니다. 지하주차장은 진입부까지만 묘사했습니다. 운정초는 사진지도와 <a href="${ref}">학교 배치도</a>를 참고했고 건물 단차와 재료 색은 게임에 맞춰 조정했습니다. 동쪽 놀이대, 북쪽 주차장, 서쪽 중정과 남서쪽 울타리의 ㄴ자 텃밭 24개를 유지했습니다.</p>
<h2 id="video">학생이 걸어 본 일곱 구간</h2>
<p>교문부터 횡단보도, 아파트 안길, 상가 앞, 주민 쉼터, 놀이대, 텃밭, 운동장 깃발 순입니다. 구간마다 시작점으로 이동하고 실제 키보드 입력을 보냈습니다. <a href="walk.mp4">영상 파일</a> · <a href="walk.json">도착 좌표</a></p>
<video controls preload="metadata" poster="quarter-envDoor.jpg" src="walk.mp4"></video>
<h2>두 시점에서 직접 비교</h2>
<div class="bar"><select id="views" aria-label="학생 시점 관찰 장소">${q.views.filter(v=>v.north).map(v=>`<option value="${v.key}">${names[v.key]}</option>`).join('')}</select><a id="go">선택한 곳에서 시작 ↗</a></div>
<div class="half"><figure><img id="north" alt="북쪽 고정"><figcaption>북쪽 고정 · 48°</figcaption></figure><figure><img id="quarter" alt="쿼터뷰"><figcaption>쿼터뷰 · 48°</figcaption></figure></div>
<div class="half"><figure><img src="cover-guard-north.jpg" alt="경비실 뒤에 가려진 학생"><figcaption>경비실 뒤 · 지붕 높이 유지, 가려진 부분만 실루엣</figcaption></figure><figure><img src="cover-scooter-north.jpg" alt="스쿠터 뒤 학생"><figcaption>배달통 뒤 · 부분 가림</figcaption></figure></div>
<h2 id="test">시범판 검증 결과</h2>
<div class="cards"><div>장소별 왕복 경로<strong>${q.routes.length}개 통과</strong></div><div>경로 위 검사<strong>${fmt(points)}지점</strong></div><div>시설 충돌 검사<strong>${q.collisions.length}곳 통과</strong></div><div>개발 PC 평균 범위<strong>${Math.min(...fps)}~${Math.max(...fps)} fps</strong></div></div>
<p>운정초 현관과 ${q.routes.length/2}개 위치 사이를 각각 양방향으로 계산해 10cm 이하 간격에서 캐릭터 반경 20cm로 확인했습니다. 막힌 지점과 횡단보도 밖 차도 진입은 없었습니다. 경비실·단지명 표지·스쿠터 뒤와 열린 길에서 가림 판정을 대조했습니다.</p>
<p>수목, 소나무, 운동장 깃발, 실개천은 같은 시점의 2초 간격 렌더에서 움직임을 확인했습니다. 동작 줄이기 설정에서는 같은 네 장면에 변화가 없었습니다.</p>
<details open><summary>장소와 카메라별 측정값</summary>
<p class="sub">Chrome 1366 × 768 · ${q.frames[0].gpu} · 로딩 후 각 정지 시점에서 180회 화면 갱신을 관찰했습니다. 영상의 24fps는 녹화 설정입니다. 학교 크롬북은 실측 전입니다.</p>
<table><thead><tr><th>학생 시점</th><th>평균 fps</th><th>95% 프레임 간격</th><th>그리기 호출</th><th>삼각형</th></tr></thead><tbody>
${q.frames.map(f=>{const [k,dir]=f.key.split('-');return `<tr><td>${names[k]} · ${dir==='north'?'북쪽':'쿼터'}</td><td>${f.fps}</td><td>${f.p95}ms</td><td>${f.calls}</td><td>${fmt(f.triangles)}</td></tr>`}).join('')}
</tbody></table></details>
<footer class="sub"><a href="checks.json">검사 기록 원본</a> · <a href="../terrain.html">동네 언덕 비교</a> · © OpenStreetMap contributors · ODbL<br>이전 모습과 개선판은 환경 시범 전용입니다. 등록되지 않은 시설의 위치는 현장 안내에 사용하지 마세요.</footer>
<script>
const list=${JSON.stringify(list)},base=location.hostname==='127.0.0.1'?location.origin+'/pilot8?play=':'${url}',el=k=>document.getElementById(k)
let index=0
function pick(i){
 index=(i+list.length)%list.length
 const [key,stop,title]=list[index]
 el('title').textContent=(index+1)+' / '+list.length+'　'+title
 el('launch').href=base+stop
 el('original').href=el('old').src='before-'+key+'.jpg'
 el('latest').href=el('new').src='after-'+key+'.jpg'
 document.querySelectorAll('[data-i]').forEach(b=>{
   const active=Number(b.dataset.i)===index
   b.classList.toggle('on',active)
   b.setAttribute('aria-pressed',active)
   if(active){
     const a=b.parentElement
     if(b.offsetTop-a.offsetTop<a.scrollTop||b.offsetTop-a.offsetTop+b.offsetHeight>a.scrollTop+a.clientHeight)a.scrollTop=b.offsetTop-a.offsetTop-16
     if(a.scrollWidth>a.clientWidth)a.scrollLeft=b.offsetLeft-a.offsetLeft-25
   }
 })
}
function split(v){
 el('range').value=v
 el('photo').style.setProperty('--pos',v+'%')
 el('left').hidden=v<13;el('right').hidden=v>87
 el('divider').hidden=v==0||v==100
 document.querySelectorAll('[data-at]').forEach(b=>b.classList.toggle('on',b.dataset.at==v))
}
el('range').oninput=e=>split(e.target.value)
document.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>split(b.dataset.at))
document.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>pick(Number(b.dataset.i)))
el('prev').onclick=()=>pick(index-1);el('next').onclick=()=>pick(index+1)
el('views').onchange=()=>{
 const k=el('views').value
 el('north').src='north-'+k+'.jpg'
 el('quarter').src='quarter-'+k+'.jpg'
 el('go').href=base+k
}
pick(0);split(32);el('views').onchange()
</script></body></html>`
writeFileSync(out+'index.html',html)
