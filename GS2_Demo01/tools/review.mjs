import {readFile,writeFile,stat} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../evidence',import.meta.url)))
const json=async f=>JSON.parse(await readFile(f+'.json','utf8'))
const build=await json('build'),test=await json('verified/results').catch(()=>null)
const full=test?.passed&&test?.build===build.hash
const rehearsal=await json('rehearsal/results'),avatar=await json('avatar/browser-results')
const loc=(key)=>full?'verified/'+key:key
const reading=(key,name)=>json(loc(key)+'/'+name)
const perf=await reading('perf','results'),catalog=await reading('catalog','report'),recall=await reading('recall','results')
const tab=await reading('tablet','device'),shared=await reading('shared','results'),day=await reading('day','day')
const proof=full?test:await json('verify/results')
const cases=await reading('notice','results')
const first=await json('classroom/results')
const tvDay=await reading('tv-day','results')
assert.ok(tvDay.ok&&tvDay.cases.length===15&&tvDay.cases.every(c=>c.overflow===0))
const seating=await json('seating/results'),walk=await json('seating/walk/results')
assert.ok(seating.passed===96&&walk.passed===12&&seating.reset&&walk.reset)
const portable=await json('portable')
assert.ok(portable.ok&&portable.build===build.hash&&portable.requests===build.files)
for(const arr of [perf.errors,rehearsal.errors,avatar.errors,catalog.missing,catalog.duplicateThumbs,tab.errors,recall.errors,day.errors,cases.overflows])assert.equal(arr.length,0)
assert.ok(day.passed&&recall.passed===6)
const paths=new Set()
const asset=file=>{paths.add(file);return file}
const href=(label,file)=>`<a class="resource" href="${asset(file)}">${label} ↗</a>`
const image=(t,file)=>`<button class="photo" data-full="${asset(file+'.png')}"><img loading="lazy" alt="${t}" src="${file}.png"><span>${t}</span></button>`
const pair=(label,dir,name)=>`<section class="cut"><div class="compare" style="--cut:47%"><img loading="lazy" src="${asset(dir+'/after/'+name+'.png')}" alt="${label} 개선 후"><img loading="lazy" class="previous" src="${asset(dir+'/before/'+name+'.png')}" alt="${label} 개선 전"><i></i><input type="range" value="47" min="0" max="100" aria-label="${label} 전후 비교"></div><footer><a href="${dir}/before/${name}.png">이전</a><b>${label}</b><a href="${dir}/after/${name}.png">현재</a></footer></section>`
const trio=(stem)=>`<div class="triplet">${['student','teacher','tv'].map((k,i)=>image(['학생 게임','교사 관리자','교실 TV'][i],stem+'-'+k)).join('')}</div>`
const shots=(items)=>`<div class="triplet">${items.map(([t,file])=>image(t,file)).join('')}</div>`
const links=(items)=>`<div class="links">${items.map(([t,file])=>href(t,file)).join('')}</div>`
const n=x=>x.toLocaleString('ko-KR')
const count=proof.tests.find(v=>v.label==='unit')?.total
const time=(m)=>(m/1000).toFixed(2)
const activity=loc('day')
const rows=[
 ['학생 만들기 F01~F07','통과','남녀 유형, 부위별 그림 카드와 색상 보존, 편집 취소와 적용, 20회 재진입, 여섯 종류의 머리와 장비 자세를 확인했습니다. 최신 요청으로 F03의 피부는 전원 같은 살구빛 한 색으로 고정했습니다. 머리와 눈동자 색은 독립적입니다.','avatar/browser-results.json'],
 ['교실·복도와 24석','통과','짝꿍·모둠·개별·ㄷ자 배치, 두 문과 거울, 자리 바꾸기·되돌리기, 개인·공동 전시를 확인했습니다.','school/render.json'],
 ['방송과 공유','통과','두 번째 등교 리허설에서 방송 '+rehearsal.broadcastMs+'ms, 전시 '+rehearsal.shareMs+'ms였습니다. 공개 전 TV로 전시 항목이 전송되지 않았습니다. 교사 전용 메모도 수신 자료에서 제외했습니다.','rehearsal/results.json'],
 ['동네와 탐험','통과','지도 도형을 대조했습니다. P0 체육 시설과 P1~P4를 구별하고 방향키로 단서에서 관찰 지점까지 진행했습니다. 엽서 4장이 다른 이미지임을 확인했습니다.','town/index.html'],
 ['네 활동과 공동 전시','통과','실제 입력으로 네 활동을 마치고 반에 공개했습니다. 두 번째 가상 학생이 같은 종류를 한 점 더 전시해 총 다섯 점이 TV에서 순환했습니다. 한 세션의 시험 시간은 '+Math.round(day.seconds)+'초입니다.',activity+'/day.json'],
 ['교실 복귀와 취소','통과',recall.passed+'개 시나리오 '+recall.checks+'개 항목을 통과했습니다. 외형 초안, 앉기, 모험, 전투, 마감 직전 귀환과 완료 결과를 확인했습니다.',loc('recall')+'/results.json'],
 ['동시 접속과 재연결','통과',shared.checks.length+'개 항목에서 두 학생의 위치·분리 학급·중복 창·초기화를 확인했습니다. 네트워크를 일부러 끊은 구간의 단절 오류는 복구 시험 기록입니다.',loc('shared')+'/results.json'],
 ['TV와 안내','통과','교사 일정 편집, 가장 긴 안내와 급식·날씨, 수업·복귀 등 '+cases.cases.length+'개 화면의 내용 영역을 확인했습니다. Chrome 전체 화면 버튼은 실제 브라우저에서 진입과 종료를 확인했습니다.',loc('notice')+'/results.json'],
 ['모의 태블릿','통과','Chrome 터치 입력으로 헤어와 회전, 이동·채집, 이동 중 회피와 비법, 귀환을 시험했습니다. 1024×768 가로와 세로 전환을 포함합니다.',loc('tablet')+'/device.json'],
 ['에셋 대조','통과',catalog.loaded+'개 견본 · '+catalog.projectedChecks+'회 렌더 검사. 빈 견본, 중복 ID와 같은 썸네일이 없었습니다. 부위·자세를 바꾼 견본을 포함한 개수입니다.',loc('catalog')+'/report.json'],
 ['재현 가능한 검사',full?'통과':'별도 확인',full?count+'개 단위 시험과 '+(proof.tests.length-1)+'개 브라우저 시나리오 묶음. 배포 대상 '+proof.checked+'개 파일의 크기와 무결성을 대조했습니다.':'단계별 검증 결과를 먼저 정리했습니다. 완전한 빌드 대조는 최종 기록을 확인하세요.',(full?'verified':'verify')+'/results.json'],
 ['현장 기기와 실제 동선','미검증','실물 크롬북의 30fps, 두 대의 물리 모니터, 태블릿 실기, 24대 동시 접속, 학교 안팎의 실제 통행과 사유지 접근은 확인하지 않았습니다.','../mapping/README.md']
]
const title='그로잉스타즈 2 · 운정초 300m 시연 기록'
const body=`<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
*{box-sizing:border-box}html{scroll-padding-top:82px;scroll-behavior:smooth}body{margin:0;background:#f7f6ee;color:#173e37;word-break:keep-all;font:16px/1.72 'Malgun Gothic',sans-serif;letter-spacing:-.04em}main,nav>div,body>footer{width:min(1300px,93%);margin:auto}nav{position:sticky;top:0;z-index:4;background:#fffef7f5;border-bottom:1px solid #d6ded3;backdrop-filter:blur(12px)}nav>div{display:flex;align-items:center;gap:26px;overflow:auto;white-space:nowrap;height:62px}nav b{margin-right:auto}nav img{vertical-align:middle;margin-right:9px}a{color:#087254;font-weight:750;text-underline-offset:.28em}nav a{text-decoration:none;font-size:14px}a:hover{color:#8f4500}
h1,h2,h3,p,figure{margin:0}h1,h2{font-weight:900;line-height:1.24;letter-spacing:-.066em}h1{font-size:clamp(33px,4.2vw,64px);margin:12px 0 18px}h2{font-size:clamp(25px,3.2vw,42px);margin:6px 0 12px}h3{font-size:21px;margin:28px 0 10px}small,.number{color:#32735d;font-size:14px;font-weight:800}p{max-width:900px;color:#455e55;margin-bottom:15px}main>section{padding:52px 0 36px;border-bottom:1px solid #cddbd0}
.hero{display:grid;grid-template-columns:4fr 6fr;gap:4.3%;align-items:center;padding:56px 0 42px}.hero img{width:100%;box-shadow:0 15px 40px #39582b20;border-radius:23px}.facts{display:flex;flex-wrap:wrap;gap:8px}.facts span{font-size:14px;font-weight:800;color:#205948;padding:6px 12px;border:1px solid #c8ded0;background:#edf6ea;border-radius:18px}
video{background:#153a31;width:100%;display:block;border-radius:18px;margin-top:19px}.triplet,.pair{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:12px 0 24px}.pair{grid-template-columns:1fr 1fr;margin-top:24px}.photo,.cut{background:#fffef7;padding:7px;border-radius:16px;border:1px solid #dae4d5;color:inherit;display:block;overflow:hidden;min-width:0;box-shadow:0 2px 4px #21462a06}.photo{cursor:zoom-in;display:flex;flex-direction:column;font:700 15px/1.4 'Malgun Gothic',sans-serif;letter-spacing:-.04em;gap:8px;align-items:stretch;text-align:left}.photo img{width:100%;aspect-ratio:16/9;object-fit:contain;background:#eeeee4;border-radius:10px}.photo span{padding:1px 6px 6px}.photo:hover{border-color:#12815f}.compare{position:relative;overflow:hidden;display:grid;place-items:center;border-radius:9px;background:#e8ecdf}.compare img{width:100%;display:block;grid-area:1/1;height:auto}.compare .previous{clip-path:inset(0 calc(100% - var(--cut)) 0 0)}.compare i{position:absolute;top:0;left:var(--cut);height:100%;width:3px;background:#fff;box-shadow:0 0 5px #0004}.compare i:after{content:'↔';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);padding:2px 9px;border-radius:30px;background:white;font-size:18px;font-weight:800;font-style:normal}.compare input{position:absolute;inset:0;margin:0;width:100%;height:100%;cursor:ew-resize;opacity:0}.compare:focus-within{outline:3px solid #b18121}.cut footer{display:flex;align-items:center;justify-content:space-between;padding:8px 12px 3px;font-size:15px}.links{display:flex;gap:8px 20px;flex-wrap:wrap;margin:15px 0}.resource{font-size:14px}
.table{border:1px solid #d3dece;border-radius:16px;background:#fffef9;overflow:auto;margin:24px 0}table{border-collapse:collapse;width:100%;text-align:left;min-width:720px;font-size:15px}td,th{padding:14px 17px;border-bottom:1px solid #e6e9dd;vertical-align:top}th{background:#e7f1e6;white-space:nowrap}tr:last-child td{border-bottom:0}td:first-child{font-weight:750;white-space:nowrap}td:not(:first-child){font-variant-numeric:tabular-nums}.check{display:inline-block;border-radius:8px;background:#dff4e9;color:#105e46;font-weight:800;font-size:13px;padding:3px 8px;white-space:nowrap}.wait{background:#ffedb6;color:#79451a}.tests td:last-child{white-space:nowrap}
aside{font-size:15px;border-radius:14px;background:#ecf1e6;padding:14px 18px;color:#344e41}dialog{max-width:96vw;width:max-content;background:#0f2824;color:#fff;border:0;padding:14px;border-radius:18px}dialog::backdrop{background:#092e26c7}dialog img{max-width:91vw;max-height:78vh;display:block;object-fit:contain}dialog footer{display:flex;align-items:center;gap:20px;margin:12px 4px 2px}dialog a{color:white}dialog button,#copy{display:inline-block;background:#16664e;color:white;font:700 15px 'Malgun Gothic';border:0;padding:10px 18px;border-radius:10px;cursor:pointer}dialog button{margin-left:auto;background:#faf4dd;color:#1d4537}label{display:block;font-weight:bold;margin-top:16px}textarea{display:block;width:100%;margin-top:8px;font:inherit;border-radius:11px;padding:12px;border:1px solid #bac9bb;background:#fffef8;color:inherit;resize:vertical}#copy{margin:15px 12px 0 0}body>footer{padding:28px 0 58px;font-size:14px;color:#657667}.muted{color:#637d70;font-size:14px}button:focus-visible,a:focus-visible{outline:3px solid #df9423;outline-offset:2px}
@media(max-width:800px){.hero,.pair{display:block}.hero img{margin-top:28px}.triplet{grid-template-columns:repeat(2,minmax(0,1fr))}.cut{margin-bottom:13px}nav>div{gap:14px}main>section{padding-block:30px}.hero{padding-top:30px}}@media(max-width:520px){.triplet{grid-template-columns:1fr}nav b{display:none}nav>div{gap:13px;height:52px}.photo span{font-size:14px}}@media print{nav,dialog,#copy{display:none}.photo,.cut{break-inside:avoid}body{background:white}}
</style></head><body>
<nav><div><b><img width="33" height="33" src="${asset('../public/mark.svg')}" alt="">그로잉스타즈 2</b><a href="#start">세 화면</a><a href="#design">전후 비교</a><a href="#play">플레이</a><a href="#checks">검수</a><a href="#perf">성능</a><a href="#notes">체험 메모</a></div></nav>
<main>
<header class="hero"><div><small>운정초 · 6학년 2반 가상 학급</small><h1>내가 만든 학생으로<br>동네 한 바퀴</h1><p>선생님의 방송을 듣고, 꽃밭에서 나비를 관찰하고, 내 책상에 올린 첫 작품이 교실 TV에 나타나는 순간까지. 한 컴퓨터에서 직접 조작한 세 창의 기록입니다.</p><div class="facts"><span>학교 반경 300 m</span><span>네 가지 활동</span><span>24석</span><span>기기 한 대</span></div></div><img alt="운정초 6학년 2반의 등교 화면" src="${asset('rehearsal/title.png')}"></header>
<section id="start"><div class="number">01　세 화면으로 체험하기</div><h2>손으로 잡은 나비가 반 전시에 오르기까지</h2>
<p>왼쪽이 학생, 오른쪽 위가 교사, 오른쪽 아래가 TV입니다. Chrome 창 세 개를 같은 시각으로 합쳤습니다. 이동부터 전시까지 장면을 건너뛰지 않았습니다. 소리는 없습니다.</p>
<video controls preload="metadata" playsinline src="${asset('rehearsal/share-live.mp4')}"></video>
<h3>반에 공유한 순간</h3><p>같은 PC에서 방송은 ${rehearsal.broadcastMs}ms, 공개 전시는 ${rehearsal.shareMs}ms 안에 반영됐습니다. 첫 시연은 각각 ${first.broadcastMs}ms와 ${first.shareMs}ms였습니다.</p>
${trio('rehearsal/share')}
<h3>교사가 교실로 모으는 순간</h3>${trio('rehearsal/recall')}
${links([['첫 번째 등교 기록','classroom/results.json'],['두 번째 등교 기록','rehearsal/results.json'],['영상의 세 창별 시간','rehearsal/share-live.json'],['네 활동 한 세션',activity+'/day.json']])}
</section>
<section id="design"><div class="number">02　형태와 재질</div><h2>같은 자리에서 본 개선 전후</h2><p>구분선을 옮기거나 좌우 방향키로 비교하세요. 얼굴과 전신은 같은 피부색으로 맞추고 눈빛, 앞머리와 옆머리, 후드와 가방의 재질을 다듬었습니다. 건물에는 벽돌과 창살, 타일, 조명과 차양을 더했습니다.</p>
<div class="pair">${pair('얼굴과 눈빛','avatar','portrait')}${pair('옷감과 장비','avatar','clothing')}${pair('교실 창가','school','windows')}${pair('상가의 모서리','town','shopCorner')}${pair('교사동 외벽','town','schoolSide')}${pair('아파트 입면','town','apartment')}</div>
${links([['학교와 동네 15개 구도','town/index.html'],['얼굴과 장비 검사','avatar/browser-results.json'],['전체 에셋 목록','../public/catalog/index.json'],['자연물 사용 조건','../public/licenses/nature.txt'],['라이브러리와 글꼴','../public/licenses/libraries.txt']])}
${shots([['옆얼굴과 정면','avatar/after/angles'],['손잡이와 손바닥','avatar/after/hands'],['여러 옷 조합','avatar/after/silhouettes'],['눈·표정 카드','avatar/F04-joy'],['전신 착장','rehearsal/outfit-back'],['캐릭터 도감',loc('catalog')+'/students']])}
</section>
<section id="play"><div class="number">03　등교부터 돌아오기까지</div><h2>교실과 동네의 하루</h2>
<p>본편에서는 이동과 선택을 직접 해야 활동이 기록됩니다. 다음 장면은 미리 만든 자동 시연이 아니라 키보드와 터치 입력으로 플레이한 화면입니다. 사진을 누르면 크게 열립니다.</p>
${shots([['기본 24석','rehearsal/class'],['현관으로 가는 복도','rehearsal/hall'],['운동장과 교문','rehearsal/yard'],['나비를 놓친 순간','rehearsal/net-miss'],['포충망을 휘두르기','rehearsal/net'],['관찰 카드','rehearsal/reward'],['접이식 자',activity+'/bridge'],['지우개와 잉크',activity+'/ink'],['박자 신호',activity+'/timing'],['돌진 예고',activity+'/charge-warning'],['옆으로 회피',activity+'/dodge'],['회전 비법',activity+'/spell']])}
<h3>직접 피하고, 건너고, 박자 맞추기</h3>
<p>실제 키 입력으로 시작부터 보상을 받을 때까지 이어서 플레이했습니다. 전투에서는 바닥의 주황색 공격 예고와 옆으로 피하는 순간을, 학용품 모험에서는 세 번 바뀌는 조작을 확인해 보세요. 두 영상은 1280×720, 초당 30프레임의 무음 기록입니다.</p>
<div class="pair"><div><video controls preload="metadata" playsinline poster="${asset(activity+'/charge-warning.png')}" src="${asset('clips/battle.mp4')}"></video><h4>종이 방해꾼　·　회피와 비법</h4></div>
<div><video controls preload="metadata" playsinline poster="${asset(activity+'/bridge.png')}" src="${asset('clips/quest.mp4')}"></video><h4>학용품 모험　·　발판부터 마지막 신호까지</h4></div></div>
${links([['활동 영상 속 주요 시각','clips/events.json'],['전투 영상','clips/battle.mp4'],['모험 영상','clips/quest.mp4']])}
<h3>놀이터를 발견하고 찍은 엽서</h3>
${shots([['P0 운동장','town/P0'],...['P1','P2','P3','P4'].map(id=>[id+' 발견 사진',activity+'/record-'+id]),['지도에 남은 도장','town/neighbor/map-after']])}
<aside>공개 지도에서 300 m 원과 만나는 건물 외곽 42개, 차도 선 53개, 보행·자전거 선 8개를 확인했습니다. 이 중 28채는 등록 높이, 3채는 층수, 11채는 유형으로 높이를 잡았습니다. 놀이터 등록점·종류와 게임에 맞춘 외형, 교문 위치를 구분했습니다. 실제 통학 경로 안내에는 사용할 수 없습니다.</aside>
${links([['지도 출처와 추정 구분','../mapping/README.md'],['평면도','town/plane.png'],['길찾기 대조','town/road-audit.json'],['관찰 지점 네 곳','town/neighbor/approaches.json']])}
<h3>두 문에서 꽃밭까지, 다시 내 책상으로</h3>
<p>첫 학생은 앞문, 24번 자리로 옮긴 학생은 뒷문을 사용했습니다. 꽃밭에서 직접 길을 따라 걸어 현관과 복도를 지나온 뒤 E로 내 책상을 열었습니다. 뒷문과 가까운 자리에서도 내 의자 옆에서는 책상을 먼저 선택합니다.</p>
${shots([['앞문으로 출발',loc('roundtrip')+'/s01-door'],['뒷문으로 출발',loc('roundtrip')+'/s06-door'],['24번 자리로 돌아와 연 책상',loc('roundtrip')+'/s06-desk-panel']])}
${links([['앞문·뒷문 왕복 기록',loc('roundtrip')+'/roundtrip.json'],['서버 재시작 후 재접속',loc('restart')+'/results.json'],['압축을 푼 실행본 검증','portable.json']])}
<h3>교사 관리와 교실 TV</h3>
<p>기본 시간표를 놓고 Chrome의 시험 시계에서 수업 시작과 끝, 쉬는 시간, 점심, 자정을 확인했습니다. 기기 시각은 바꾸지 않았습니다.</p>
${shots([['쉬는 시간과 다음 준비물',loc('tv-day')+'/rest'],['점심시간',loc('tv-day')+'/lunch'],['마지막 교시와 다음 등교일',loc('tv-day')+'/late']])}
${links([['시간표 15개 시각 확인',loc('tv-day')+'/results.json']])}
<p>모든 배치에서 의자 옆에 서서 E로 책상을 열고, 앉고 일어난 뒤 내 자리로 돌아갔습니다. 전체 ${seating.passed}자리 가운데 ${walk.passed}자리에서는 직접 걸어 나가 길 찾기로 제자리까지 돌아오는 조작도 확인했습니다.</p>
${links([['교실 배치 4종과 96자리','seating/results.json'],['12자리 도보 귀환','seating/walk/results.json'],['24번 자리에서 본 안내','seating/walk/pairs-24-student.png']])}
${shots([['자리 교환 미리보기','rehearsal/seat-preview'],['학생과 활동별 기록','rehearsal/log-detail'],['학생의 전시 선반',activity+'/shelf-3d'],['등교 전 TV','rehearsal/tv-home'],['실제 방송','rehearsal/tv-broadcast'],['수업 중 TV','rehearsal/lesson-reopened'],['공동 목표 달성',activity+'/complete-tv'],['TV 전시 모드',activity+'/tv-four'],['학생 두 명의 작품 순환',activity+'/tv-rotated']])}
</section>
<section id="checks"><div class="number">04　인수 검사</div><h2>통과한 조건과 현장에 남은 질문</h2>
<div class="table"><table class="tests"><thead><tr><th>시험</th><th>결과</th><th>확인한 범위</th><th>근거</th></tr></thead><tbody>${rows.map(([label,result,detail,link])=>`<tr><td>${label}</td><td><span class="check ${result==='통과'?'':'wait'}">${result}</span></td><td>${detail}</td><td>${href('열기',link)}</td></tr>`).join('')}</tbody></table></div>
<h3>태블릿과 수업 복귀</h3>
${shots([['터치로 헤어 바꾸기',loc('tablet')+'/touch-hair'],['두 손가락 동시 입력',loc('tablet')+'/two-fingers'],['세로로 돌린 편집 화면',loc('recall')+'/notice-face-768x1024'],['모험 중 복귀 예고',loc('recall')+'/quest-recall-student'],['전투 중 복귀 예고',loc('recall')+'/battle-recall-student'],['마감 직전 엽서 귀환',loc('recall')+'/finish-late-home-student']])}
<p>초기 반복 과정에서 등교 편집 위의 방송 가림, 세 번째 놀이터 막힘, 창과 빌드 갱신이 겹친 파일 누락을 고쳤습니다. 배포본 파일 목록을 별도로 만들고 새 자료가 준비된 뒤 시작 페이지를 교체합니다.</p>
</section>
<section id="perf"><div class="number">05　렌더링과 실행 비용</div><h2>한 컴퓨터에서 측정한 값</h2>
<p>Chrome ${perf.browser} · Radeon RX 6750 XT · 학생 1280×720, TV 1920×1080. 초당 프레임은 보이는 학생 창의 브라우저 프레임 간격으로 계산했습니다. 95백분위 수치는 프레임 100개 중 95개가 이 시간 안에 표시됐다는 뜻입니다.</p>
<div class="table"><table><thead><tr><th>장면</th><th>학생 수</th><th>평균 fps</th><th>95백분위</th><th>그리기</th><th>삼각형</th></tr></thead><tbody>${perf.metrics.map(m=>`<tr><td>${m.title}</td><td>${m.stats.actors}</td><td>${m.fps}</td><td>${m.p95Ms} ms</td><td>${m.stats.calls}회</td><td>${n(m.stats.triangles)}</td></tr>`).join('')}</tbody></table></div>
${shots([['24명 로컬 렌더',loc('perf')+'/crowd'],['4인 모둠',loc('perf')+'/crowd-groups'],['ㄷ자 배치',loc('perf')+'/crowd-u']])}
<aside>24명은 가상 리그를 그리는 부하 장면입니다. 실제 접속은 조작 학생 1명과 모의 친구 4명으로 유지합니다. CPU 감속만으로 실제 학교 기기의 GPU·발열·배터리 상황을 알 수 없습니다.</aside>
<h3>학교 기기에서는 파일 하나로 확인하세요</h3>
<p>상위 폴더의 <b>학교기기_24명_성능측정.html</b>을 기기에 복사해 Chrome에서 열고 ‘두 장면 측정’을 누르세요. 같은 교실에서 5명과 24명을 각각 12초 동안 그립니다. 약 30초가 지나면 평균 속도와 프레임 간격, 실제 그린 해상도를 비교할 수 있습니다. 보고서는 버튼으로 직접 저장할 때에만 파일로 남습니다.</p>
${links([['실행 결과 예시','hardware/summary.png'],['이 PC의 측정 파일','hardware/sample.txt'],['오프라인 검사','hardware/results.json']])}
<p class="muted">확인한 빌드 ${build.hash} · 패키지 모듈 제외 본편 ${(build.bytes/1048576).toFixed(2)} MiB · Vite 번들 및 파일 교체 ${build.seconds}초</p>
${links([['렌더링 원자료',loc('perf')+'/results.json'],['빌드 기록','build.json'],['모델별 렌더 비용','../public/catalog/index.json']])}
</section>
<section id="notes"><div class="number">06　교사 체험 메모</div><h2>다시 해 보고 싶은 순간</h2><p>실명이나 개인 정보를 적지 마세요. 입력한 내용은 이 탭에서만 보이고 서버에 저장하지 않습니다. 필요한 내용은 선택해서 복사할 수 있습니다.</p>
<label>처음에 설명이 필요했던 조작이나 길<textarea rows="3" placeholder="예를 들어, 탐험 단서가 나타났을 때 어느 방향으로 갈지"></textarea></label>
<label>쉬는 시간에 다시 해 보고 싶은 활동과 이유<textarea rows="3"></textarea></label>
<label>교사 화면과 TV에서 보완할 점<textarea rows="3"></textarea></label><button id="copy">메모 모아서 선택</button><span id="tip" role="status"></span><textarea id="combined" hidden readonly rows="7" aria-label="모은 메모"></textarea>
</section>
</main><footer>그로잉스타즈 2 · 학교용 로컬 검토본　/　지도 © OpenStreetMap contributors · ODbL　/　경량 자연물 dogfooter · kArchive</footer>
<dialog id="viewer"><img alt=""><footer><b></b><a href="" target="_blank">원본 열기</a><button>닫기</button></footer></dialog>
<script>
const pop=document.querySelector('#viewer')
for(const input of document.querySelectorAll('.compare input'))input.oninput=()=>input.parentElement.style.setProperty('--cut',input.value+'%')
for(const b of document.querySelectorAll('.photo'))b.onclick=()=>{
 const i=b.querySelector('img')
 pop.querySelector('img').src=i.src;pop.querySelector('img').alt=i.alt;pop.querySelector('b').textContent=i.alt
 pop.querySelector('a').href=i.src;pop.showModal()
}
pop.querySelector('button').onclick=()=>pop.close()
pop.addEventListener('click',e=>{if(e.target===pop)pop.close()})
document.querySelector('#copy').onclick=()=>{
 const all=[...document.querySelectorAll('label')].map(x=>x.firstChild.data+'\\n'+x.querySelector('textarea').value).join('\\n\\n')
 const out=document.querySelector('#combined');out.value=all;out.hidden=false;out.select()
 document.querySelector('#tip').textContent=' Ctrl+C를 누르면 복사됩니다.'
}
</script></body></html>`
for(const path of paths){
 const info=await stat(path);assert.ok(info.isFile()&&info.size>0,path)
}
await writeFile('index.html',body)
await writeFile('report-files.json',JSON.stringify([...paths].sort(),null,2)+'\n')
console.log('검수 자료',paths.size,'개 ·',full?'최종 검사':'1차 검사')
