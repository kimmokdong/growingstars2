// 릴리스별 Chrome 검증 자료로 오프라인 결과 페이지와 측정 요약을 만든다.
import {access,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const load=async file=>JSON.parse(await readFile('output/playwright/'+file+'.json','utf8'))
const baseline=await load('performance')
const check=await load('checks')
const digest=createHash('sha256').update(await readFile('그로잉스타즈2.html')).digest('hex')
if(baseline.sha256!==digest || check.sha256!==digest)throw new Error('실행 파일을 다시 검증해야 합니다.')
const datasets=[baseline,await load('performance-low')]
for (const d of datasets){
  const good=d.sha256===digest && d.trials.length===6 && d.trials.every((v,i)=>
    v.style==='ABC'[i%3] && v.mode===(i<3?5:24) && v.durationMs>=22000 && v.warmupMs>=5500 &&
    v.people.length===1 && v.people[0]===v.mode && v.resolution.length===1)
  if(!good)throw new Error(d.quality+' 화질에서 6개 조건의 측정이 끝난 후 다시 실행해 주세요.')
}
if(check.errors.length || check.external.length)throw new Error('실행 검증 단계의 오류 또는 외부 요청을 확인하세요.')
let film
try{
  const meta=await load('film')
  await access('output/공원플레이.mp4')
  if(meta.sha256===digest && meta.points.every(p=>p.ok))film=meta
}catch(e){if(e.code!=='ENOENT')throw e}
const filmLabel=film?'플레이 영상 · '+Math.round(film.length/film.fps)+'초':''
let battle=''
try{
  const c=await load('combat')
  if(c.sha256===digest && c.rows.length===2 && c.rows.every(v=>v.ms>=22000 && v.actors===24)){
    const normal=c.rows[0], slowed=c.rows[1]
    battle='별도 전투 검사에서는 B 기본 화질, 가상 학생 24명으로 22초 동안 연필 공격과 방향 회피, 회오리, 별 던지기를 반복했습니다. 카메라 이동 중 화면에는 '+(normal.visible[0]===24?'항상 24명':normal.visible.join('~')+'명')+'이 보였습니다. 데스크톱에서 평균 '+normal.fps.toFixed(1)+'fps, P95 '+normal.p95Ms.toFixed(1)+'ms, 한 프레임 최대 '+normal.calls[1]+'회 그리기를 기록했습니다. Chrome 개발자 도구로 CPU만 4배 느리게 설정했을 때 평균 '+slowed.fps.toFixed(1)+'fps, P95 '+slowed.p95Ms.toFixed(1)+'ms였습니다. 이 조건에서도 데스크톱 GPU를 그대로 사용하므로 학교 기기 성능을 예측하기는 어렵습니다.'
  }
}catch(e){if(e.code!=='ENOENT')throw e}
const names=['생활형','캐주얼 액션형','애니메이션형']
const details=check.measurements.proportions
const shape=k=>details[k].ratio.toFixed(2)
const coverage=k=>details[k].screenPercent.toFixed(2)+'%'
const summary=k=>'약 '+shape(k)+'등신 · 화면 높이 '+coverage(k)
const captures=[
  ['B-Combat','돌진 예고'],['B-Dodge','회피'],['B-Hit','연필 타격'],['B-Whirl','회오리'],['B-Star','별 던지기'],
  ['B-Fishing','찌 던지기'],['B-Bite','입질'],['B-Catch','물고기 낚기'],['B-Pick','채집'],['B-Bridge','다리 건너기'],
  ['B-Explore','쉼터 발견'],['B-Gate','차양 가림 처리'],['B-24','24명 부하'],['B-Tablet','태블릿'],['B-Touch','동시 터치'],
  ['B-1366','1366×768'],['B-Play','기본 조작판'],['B-Metrics','실시간 수치']
]
await Promise.all([...check.screens,'Performance.png','Performance-low.png'].map(s=>access('output/playwright/'+s)))
const qualities=datasets.map(d=>d.quality)
const rows=d=>d.trials.map(r=>[r.style,r.mode+'명',r.fps.toFixed(1),r.p95Ms.toFixed(1)+' ms',Math.round(r.drawCalls.mean),Math.round(r.triangles.mean).toLocaleString('ko-KR'),(r.durationMs/1000).toFixed(1)+'초'])
const table=d=>'<table><thead><tr><th>화풍</th><th>학생</th><th>평균 FPS</th><th>P95</th><th>그리기 호출</th><th>삼각형</th><th>측정 시간</th></tr></thead><tbody>'+rows(d).map(row=>'<tr class="'+row[0]+'"><td>'+row.join('</td><td>')+'</td></tr>').join('')+'</tbody></table>'
const env=baseline.facts
const gpu=env.gpu.match(/^ANGLE \([^,]+, ([^,]+), /)?.[1]?.split(' (0x')[0]??env.gpu
const hardware=env.cpu+' · '+gpu+' · Windows '+env.os.split(' ')[1]+' · Chrome '+env.chrome
const note='30fps 목표를 학교 크롬북에서 달성할지는 아직 확인하지 못했습니다. 24명은 한 브라우저 안의 가상 학생이며 네트워크 지연이나 서버 부하는 포함하지 않습니다.'
const method='각 조건에서 5.5초 이상 준비한 뒤 5.5초 길이의 걷기·달리기·멈추기 경로를 네 번 반복했습니다. P95는 브라우저의 프레임 간격 중 95%가 이 값 이하였다는 뜻입니다. 그리기 호출과 삼각형은 프레임당 평균입니다.'
const findings='기본 화풍으로 B를 권합니다. 짙은 머리와 노란 후드, 민트색 가방이 잘 구분되고 작은 화면에서 표정과 공격 동작을 읽기 쉽습니다. 둥근 곡면이 많은 A와 잎 묶음이 많은 C보다 같은 화면의 삼각형 수가 적습니다. 한 학기 이상 옷과 동작을 추가할 때도 단순한 면과 단계별 명암을 반복해서 쓰기 좋습니다.'
const html=`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>그로잉스타즈 2 · 공원 플레이 비교</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f7ee;color:#192f38;font:16px/1.7 'Malgun Gothic',system-ui,sans-serif;word-break:keep-all}
main{max-width:1200px;margin:0 auto;padding:32px 4.3vw 60px}
header,nav,.line,.rail{display:flex;gap:10px;align-items:center;flex-wrap:wrap}header,.line{justify-content:space-between}
header{border-bottom:1px solid #b9cfc4;padding-bottom:19px}
a{color:#166950;font-weight:bold;text-decoration-thickness:1px;text-underline-offset:3px}
header strong{font-size:19px;letter-spacing:-.6px}header a{border-radius:32px;background:#153b39;color:#fff;padding:10px 21px;text-decoration:none}
h1,h2{letter-spacing:-.06em;line-height:1.15;margin:0}h1{font-size:clamp(30px,5vw,54px);margin:36px 0 16px}h2{font-size:29px;margin-bottom:9px}
h3{font-size:19px;margin:0 0 6px}p{margin:5px 0 16px}em{font-style:normal;color:#0c7458;font-weight:700}
section{padding-top:42px}button,select{appearance:none;border:1px solid #b9ccc0;background:white;color:#184143;padding:10px 15px;border-radius:16px;font:inherit;font-size:14px;font-weight:700;line-height:1.25;cursor:pointer}
[aria-pressed=true]{background:#135b4f;color:#fff;border-color:#135b4f}button:hover{box-shadow:0 2px 6px #142f3321}
#viewer{aspect-ratio:16/9;position:relative;overflow:hidden;border-radius:19px;isolation:isolate;background:#cde5aa;box-shadow:0 5px 18px #13372520;touch-action:pan-y;margin-top:16px}
#viewer img{position:absolute;inset:0;width:100%;height:100%;user-select:none;pointer-events:none}
#front{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--pct)) 0 0)}
#viewer.focus img{transform:scale(2.5);transform-origin:50% 54%}
.poses{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:10px}
.poses button{font-size:13px;padding:7px 12px}
.poses #zoom{margin-left:auto}
#cut{position:absolute;inset:0 auto 0 var(--pct);width:3px;background:white;box-shadow:0 0 6px #14382a80;transform:translateX(-50%);pointer-events:none}
#cut:after{content:'↔';position:absolute;top:18%;transform:translate(-50%,-50%);background:white;border-radius:100%;font-size:23px;padding:0;text-align:center;width:40px;height:40px;font-weight:800}
#split{position:absolute;inset:0;border:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0}
#viewer:has(#split:focus-visible){outline:4px solid #098257}
#viewer.single #cut,#viewer.single #front,#viewer.single #split{display:none}
.line{margin-top:12px;font-size:14px;color:#48605d}.line label{display:flex;align-items:center;gap:5px;font-weight:700}
.notes{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin:24px 0 0}.notes article{border-top:3px solid #aac8b6;padding-top:15px}.notes article:nth-child(2){border-color:#148862}
small,footer{color:#496660;font-size:14px}.rail{margin:12px 0}
#action{display:block;background:#142839;border-radius:18px;overflow:hidden}#action img{width:100%;object-fit:contain;display:block;max-height:78vh}
.table{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap;font-variant-numeric:tabular-nums;margin-bottom:12px}
th,td{text-align:right;padding:11px 15px;border-bottom:1px solid #d7ded6}th{background:#203e3e;color:white;font-size:13px}th:first-child,td:first-child{text-align:left}
td:first-child{font-weight:900}.B{background:#d9eee2;color:#0d503d}.device{background:#fff2d4;border-left:4px solid #eaad48;padding:14px 18px;margin-top:15px}
details{border-top:1px solid #c8d7cf;padding:15px 0}summary{cursor:pointer;font-weight:bold}li{break-inside:avoid}ol{columns:2;column-gap:36px;font-size:14px}footer{margin-top:30px}
@media(max-width:700px){main{padding:16px 15px 45px}header strong{font-size:16px}button,select{padding:9px 12px}body{font-size:15px}.notes{grid-template-columns:1fr;gap:7px}section{padding-top:24px}ol{columns:1}}
</style></head>
<body>
<main>
<header><strong>★　그로잉스타즈 2</strong><nav>${film?'<a href="공원플레이.mp4">'+filmLabel+'</a>':''}<a href="../그로잉스타즈2.html">직접 플레이　↗</a></nav></header>
<h1>별빛초 앞 공원, 세 가지 화풍</h1>
<p>2027학년도 6학년 생활·성장 RPG를 위한 3D 실험입니다. 같은 카메라, 같은 시작 시각에 Chrome에서 캡처했습니다.</p>
<nav id="picks">${names.map((n,i)=>'<button data-mode="'+('ABC'[i])+'">'+('ABC'[i])+' · '+n+'</button>').join('')}<button data-mode="mix">겹쳐 보기</button></nav>
<div id="viewer" style="--pct:50%">
<img id="back" src="playwright/B.png" alt="비교할 공원 화면"><div id="front"><img src="playwright/A.png" alt="왼쪽 화풍"></div><i id="cut"></i>
<input type="range" id="split" value="50" aria-label="화풍 비교 경계">
</div>
<nav class="poses" aria-label="주인공 자세"><button data-pose="" aria-pressed="true">첫 장면</button><button data-pose="-Face" aria-pressed="false">정면</button><button data-pose="-Run" aria-pressed="false">달리기</button><button id="zoom" aria-pressed="false">캡처 확대 ×2.5</button></nav>
<div class="line">
 <label>왼쪽 <select id="left"><option>A</option><option>B</option><option>C</option></select></label>
 <span id="explain">경계선을 좌우로 끌어 보세요.</span>
 <label>오른쪽 <select id="right"><option>B</option><option>C</option><option>A</option></select></label>
</div>
<div class="notes">
<article><h3>A　생활형</h3><p>${summary('A')}<br>큰 얼굴과 동그란 운동화가 잘 보입니다. 채집처럼 허리를 숙이면 손이 얼굴에 가려지기 쉽습니다.</p></article>
<article><h3><em>B　캐주얼 액션형</em></h3><p>${summary('B')}<br>별 가방과 연필이 잘 드러납니다. 다리와 팔이 움직이는 방향을 읽기 쉽습니다.</p></article>
<article><h3>C　애니메이션형</h3><p>${summary('C')}<br>긴 팔다리와 잔가지가 차분한 분위기를 줍니다. 작은 화면에서는 표정과 손끝이 덜 보입니다.</p></article>
</div>
<small>등신과 화면 높이는 첫 장면의 3D 정점으로 계산했습니다. 확대는 캡처를 볼 때만 적용됩니다.</small>
<section><h2>공원에서 할 수 있는 일</h2>
${film?'<p><a href="공원플레이.mp4">'+filmLabel+'</a>에서 전투, 채집, 낚시와 다리 왕복을 한 번에 볼 수 있습니다. 게임 시계를 30fps로 진행해 원래 효과음과 함께 녹화했습니다. 기기 성능은 아래 실시간 측정표에서 확인하세요.</p>':''}
<div class="rail" id="scenes">${captures.map(([key,label])=>'<button data-image="'+key+'">'+label+'</button>').join('')}</div>
<a id="action" href="playwright/B-Dodge.png"><img src="playwright/B-Dodge.png" alt="방해꾼의 돌진을 피하는 모습"></a>
<p><small>이미지를 누르면 원본 크기로 확인할 수 있습니다. 액션 장면은 입력을 보낸 뒤 게임 시간을 고정해 촬영했습니다.</small></p></section>

<section><h2>기기 성능 비교</h2>
<p><strong>${hardware}</strong><br>오프라인 HTML · Chrome 헤드리스 · 화면 1280×720 · DPR 1 · WebGL 2</p>
<p>${method}</p>
${datasets.map((d,i)=>'<h3>'+qualities[i]+' 화질 · '+d.trials[0].resolution[0]+'</h3><div class="table">'+table(d)+'</div>').join('')}
<p>이 데스크톱에서는 모든 조건에서 약 ${Math.round(baseline.trials[0].fps)}fps로 측정돼 FPS만으로 화풍 간 차이를 판단하기 어렵습니다. 기본 화질·24명에서 B는 화면당 삼각형이 A보다 약 ${Math.round(100*(1-baseline.trials[4].triangles.mean/baseline.trials[3].triangles.mean))}%, C보다 약 ${Math.round(100*(1-baseline.trials[4].triangles.mean/baseline.trials[5].triangles.mean))}% 적었습니다.</p>
<p class="device">${note}</p>
${battle?'<h3>24명 전투 검사</h3><p>'+battle+' <a href="playwright/combat.json">전투 측정값</a></p>':''}
<p>확인할 기기에서 게임 상단의 조절 아이콘을 누르고 <strong>기기 성능 비교</strong>를 선택하세요. 같은 창에서 약 3분 동안 여섯 조건을 측정한 뒤 결과를 저장할 수 있습니다. 화면 크기를 바꾸거나 탭을 숨기면 측정을 중단합니다.</p>
</section>
<section><h2>학급 도입 제안</h2><p>${findings}</p>
<p>참고 그림의 교차로와 다리·교문 배치는 유지했습니다. 찌가 실제 수면에 뜨도록 낚시 친구의 위치와 방향을 바꿨습니다. 학생의 접지 그림자는 고정된 윤곽이라 팔 동작까지 그대로 따라가지는 않습니다.</p>
<p>검토 과정에서 정면을 볼 때 눈을 가리던 앞머리를 줄이고, 화면 크기를 바꾸면 정지 중에도 배경을 다시 그리도록 손봤습니다. 다른 화풍의 나무와 풀은 여러 프레임에 나눠 준비합니다. 24명으로 60번 전환한 뒤에도 GPU에 등록된 형상·텍스처·프로그램 수가 늘지 않았습니다.</p>
<details><summary>Chrome 확인 내역 · ${check.tests.length}건 통과</summary><ol>${check.tests.map(t=>'<li>'+t+'</li>').join('')}</ol></details>
<footer>실제 브라우저에서 만든 자료만 포함했습니다. <a href="playwright/checks.json">조작 검증 원자료</a>　<a href="playwright/performance.json">기본 화질 측정값</a> ${datasets.length===2?'<a href="playwright/performance-low.json">절전 측정값</a>':''}</footer>
</section>
</main>
<script>
const get=s=>document.querySelector(s),buttons=[...document.querySelectorAll('#picks button')],left=get('#left'),right=get('#right'),viewer=get('#viewer')
let pose='',selected='B'
function setMode(mode) {
  selected=mode
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))
  viewer.classList.toggle('single',mode!=='mix')
  get('#front img').src='playwright/'+left.value+pose+'.png'
  get('#back').src='playwright/'+(mode==='mix'?right.value:mode)+pose+'.png'
  get('#explain').textContent=mode==='mix'?'경계선을 좌우로 끌어 보세요.':'비교할 화풍 두 개를 선택해 보세요.'
}
for(const b of buttons)b.onclick=()=>setMode(b.dataset.mode)
for(const b of document.querySelectorAll('[data-pose]'))b.onclick=()=>{
  pose=b.dataset.pose
  for(const p of document.querySelectorAll('[data-pose]'))p.setAttribute('aria-pressed',String(p===b))
  setMode(selected)
}
get('#zoom').onclick=e=>e.currentTarget.setAttribute('aria-pressed',String(viewer.classList.toggle('focus')))
left.onchange=right.onchange=e=>{
  if(left.value===right.value){
    const alt=e.target===left?right:left
    alt.value='ABC'[('ABC'.indexOf(e.target.value)+1)%3]
  }
  setMode('mix')
}
get('#split').oninput=e=>viewer.style.setProperty('--pct',e.target.value+'%')
setMode('B')
const cuts=document.querySelectorAll('[data-image]')
for(const b of cuts) b.onclick=()=>{
  const path='playwright/'+b.dataset.image+'.png'
  for(const c of cuts)c.setAttribute('aria-pressed',String(b===c))
  get('#action').href=path
  get('#action img').src=path
  get('#action img').alt=b.textContent
}
cuts[1].click()
</script>
</body></html>`
await writeFile('output/화풍비교.html',html)
const md=`# 그로잉스타즈 2 공원 실험 결과

[화풍별 화면 겹쳐 보기](화풍비교.html) · [로컬 플레이](../그로잉스타즈2.html)${film?' · ['+filmLabel+'](공원플레이.mp4)':''}

## 권장 방향

${findings}

| 안 | 머리 대비 신장 | 세로 투영 비율 | 검토 의견 |
| --- | ---: | ---: | --- |
| [A 생활형](playwright/A.png) | ${shape('A')} | ${coverage('A')} | 동글동글한 얼굴과 옷이 잘 보인다. 숙일 때 팔과 도구가 얼굴 뒤로 가려진다. |
| [B 캐주얼 액션형](playwright/B.png) | ${shape('B')} | ${coverage('B')} | 실루엣, 가방과 손의 구분이 좋다. 전투와 일상에 모두 적합하다. |
| [C 애니메이션형](playwright/C.png) | ${shape('C')} | ${coverage('C')} | 나뭇잎과 자연색, 긴 팔다리가 매력적이다. 머리와 손이 작아 표정 표현과 관절 보정에 더 많은 작업이 필요하다. |

초기 자세에서 측정한 키는 ${Object.entries(details).map(([k,v])=>k+' '+v.height.toFixed(3)+'m').join(', ')}다. 게임과 같은 카메라에 관절 변형을 마친 정점들을 투영했다. 비교 페이지에서 첫 장면·정면·달리기와 확대를 선택할 수 있다. 각 자세는 세 안 모두 게임 시간과 줌을 맞췄다.

미술 선호와 제작 부담은 이 프로토타입에 대한 제작자 관찰이다. 학생 선호 조사와 실제 제작 단가 비교는 진행하지 않았다.

직교 카메라의 방위각은 45°, 고도각은 48°다. 기본 16:9 세로 폭 8.5m, 1280×720에서 발 중심은 (640, 439.2)이다. 4:3에서는 좌우 끝까지 보이도록 세로 범위를 약 10.4m로 넓혔다. 세 안의 줌과 시각, 친구 보행 위상은 동일하다.

입력 그림과 같은 갈림길, 교문, 하천 구도를 재현했다. 3D 공간에서 물고기와 찌가 유효 수면에 있도록 낚시 친구와 찌를 옮겼다. 시연 중 다리를 지나면 숲길이 펼쳐지며 건축물과 물체의 옆면·뒷면이 드러난다. 얼굴과 소품은 직접 만든 입체 모델이다. 그림의 붓 터치나 광원 변화까지 일치하지는 않는다. 실시간 그림자 갱신은 껐다. 정적인 건물·나무는 화풍을 적용할 때 그림자를 굽고, 학생·방해꾼은 고정된 접지 모양을 사용하므로 팔·다리 윤곽이 그림자에 반영되지 않는다.

## 브라우저 검증

- ${check.tests.length}개 확인 항목 통과. 콘솔 오류·경고 ${check.errors.length}건, 오프라인 HTML에서 외부 HTTP 요청 ${check.external.length}건. [조작과 경계 검사 원자료](playwright/checks.json)
- 키보드 입력으로 화면 8방향 각 0.2초에 0.636m를 확인했다. 상판 중앙에서는 약 0.392m 높이에 올라갔고 하천과 난간, 담장에서는 이동이 멈췄다.
- [적 예고](playwright/B-Combat.png) 뒤 정지 시 체력 84→71, [옆으로 회피](playwright/B-Dodge.png)·무적 시간에 통과 시 체력 84 유지. [연필](playwright/B-Hit.png), [회오리](playwright/B-Whirl.png), [별](playwright/B-Star.png), [열매](playwright/B-Berries.png), [낚시](playwright/B-Fishing.png), [입질](playwright/B-Bite.png), [탐험](playwright/B-Explore.png)을 확인했다.
- [1280×720](playwright/B.png), [1366×768](playwright/B-1366.png), [1024×768](playwright/B-Tablet.png)에서 핵심 HUD, 플레이어, 적과 화면 경계를 점검했다. [두 손가락 입력](playwright/B-Touch.png)은 Chrome 터치 에뮬레이션으로 확인했다.
- [24명 화면](playwright/B-24.png)에서 시작 시 24명의 머리 위치와 상태창·미니맵·행동 버튼을 대조하고, 19명 추가 학생의 좌표가 변하는지 검사했다. 미리 모든 화풍을 한 번씩 올린 뒤 60회 추가 전환했다. Three.js가 집계한 형상 ${check.measurements.switches.final.geometries}개, 텍스처 ${check.measurements.switches.final.textures}개, 프로그램 ${check.measurements.switches.final.programs}개가 유지됐다.
- 포즈와 판정을 정확히 비교할 때는 실제 키·터치 이벤트를 보낸 후 120Hz 게임 시계를 지정한 시간까지 진행했다. 프레임 속도와 실시간 조작은 일반 브라우저 시계로 별도 검사했다.
${film?'- [시연 영상](공원플레이.mp4)은 초기화 없이 두 방해꾼 정리, 열매와 꽃 채집, 낚시, 쉼터 발견과 귀환, 24명 전환을 한 흐름으로 담았다. 1초를 30프레임으로 고정해 Chrome에서 컴포지팅된 게임 화면과 원래 Web Audio 효과음을 수록했다. [동선 및 파일 검사](playwright/film.json)':''}

## 프레임 측정

${hardware} · 오프라인 Chrome 헤드리스 · DPR 1 · 창 1280×720 · 설치 없이 실행되는 HTML 사용.

${method} 정지 없이 실제 게임을 렌더링하는 브라우저의 requestAnimationFrame 간격을 기록했다. 고정 그림자는 준비 구간에만 계산됐다.

${datasets.map((d,i)=>'### '+qualities[i]+' 화질 · 렌더 해상도 '+d.trials[0].resolution[0]+'\n\n| 화풍 | 인원 | 평균 FPS | P95 | 그리기 호출 | 삼각형 | 측정 |\n|---|---:|---:|---:|---:|---:|---:|\n'+rows(d).map(row=>'| '+row.join(' | ')+' |').join('\n')+'\n\n[측정 원자료](playwright/performance'+(i?'-low':'')+'.json) · [기기 결과창](playwright/Performance'+(i?'-low':'')+'.png)').join('\n\n')}

${battle?'### 24명 전투 중 추가 검사\n\n'+battle+' [전투 측정값](playwright/combat.json)\n':''}
화면 갱신 주기의 영향을 받아 데스크톱의 FPS만으로 화풍 간 성능 차이를 판정하기 어렵습니다. ${note} 태블릿 실기기의 터치 지연, 장시간 발열과 배터리 소모, 교실 네트워크 환경은 아직 확인하지 못했습니다. 운영 전에는 학교 기기에서 설정의 기기 성능 비교를 실행해 평균 FPS와 P95 시간, 24명 구간을 확인하는 것이 좋습니다.
`
await writeFile('output/검증결과.md',md)
