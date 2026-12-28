import {readFile,writeFile,stat} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../evidence',import.meta.url)))
const json=async f=>JSON.parse(await readFile(f+'.json','utf8'))
const build=await json('build'),test=await json('verified/results')
const full=test.passed&&test.build===build.hash
assert.ok(full,'이 빌드로 전체 검사를 먼저 실행해 주세요.')
const rehearsal=await json('rehearsal/results'),avatar=await json('avatar-polish/outfits/measures')
const cohort=await json('cohorts/results')
assert.ok(cohort.ok&&cohort.build.hash===build.hash&&cohort.firstPackets.withCard===22&&cohort.recall.returnedOnce===24&&cohort.adjacent.unwantedEvents===0)
const handout=await json('../output/pdf/check')
assert.ok(handout.build===build.hash&&handout.ok&&handout.rows.length===3)
const face=await json('avatar/browser-results')
assert.ok(face.errors.length===0&&face.resources.length===20&&face.layouts.length===48&&face.layouts.every(x=>!x.overflow))
assert.ok(face.complexion.tone==='#ffc79f'&&face.complexion.rows.length===12&&face.complexion.rows.every(r=>r.identical))
for(let i=1;i<=7;i++)assert.ok(face.checks.some(s=>s.startsWith('F0'+i)))
const rehearsalTime=await json('rehearsal/share-live')
const oldChapters=await json('rehearsal/chapters').catch(()=>null)
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const chapters=[]
// 녹화와 같은 시점에 입력 시험이 남긴 화면의 시각을 쓴다. 압축을 풀어도 원래 시점을 보존한다.
if(oldChapters?.start===rehearsalTime.start)chapters.push(...oldChapters.chapters)
else{
 for(const [label,snapshot,offset] of [['꽃밭 도착','life',120],['나비 포착','net',-125],['관찰 카드','reward',625],['내 책상','personal',590],['반에 공유','share-tv',376]]){
   const at=(await stat('rehearsal/'+snapshot+'.png')).mtimeMs-rehearsalTime.start+offset
   chapters.push({label,snapshot,time:Math.round(at/10)/100})
 }
}
assert.ok(chapters.length===5&&chapters.every(({time},i)=>time>(chapters[i-1]?.time??0)&&time<rehearsalTime.seconds))
if(oldChapters?.start!==rehearsalTime.start)await writeFile('rehearsal/chapters.json',JSON.stringify({start:rehearsalTime.start,chapters},null,2)+'\n')
const loc=key=>'verified/'+key
const reading=(key,name='results')=>json(loc(key)+'/'+name)
const perf=await reading('perf'),catalog=await reading('catalog','report'),recall=await reading('recall')
const tab=await reading('tablet','device'),shared=await reading('shared'),day=await reading('day','day')
const proof=test, cases=await reading('notice'), first=await reading('classroom')
const tvDay=await reading('tv-day')
const load=await reading('class24'),river=await reading('river'),arenas=await reading('arenas')
const card=await reading('souvenir'),greet=await reading('greeting'),recovery=await reading('recovery')
const views=await reading('sights'),gallery=await reading('gallery'),week=await json('schoolday/results')
const machine=await json('hardware/results'),outer=await json('town/outer-audit')
const profile=await json('profile/results'),jam=await json('profile/before/results')
const wall=await json('tv-art/results'),print=await json('print/results')
const baseCPU=await json('slow-device/full'),warmCPU=await json('slow-tuned/warm/full')
const loadTime=(v,key)=>v.metrics.find(q=>q.id===key).inputs.find(i=>i.intent==='enter').firstStateMs
const fixedShots=Object.values(await json('slow-tuned/views/pixels'))
assert.ok(profile.passed&&profile.allTabsPassed&&profile.separated&&profile.corridor.meters>.95)
assert.ok(wall.passed&&wall.rotations.gallery.unique===120&&wall.issues.length===0)
assert.ok(print.ok&&print.matches&&print.rows.length===12)
assert.ok(fixedShots.every(p=>!p.changed)&&fixedShots.length===13)
const devices=await json('devices/results'),stamps=await json('stamps/results')
assert.ok(stamps.passed&&stamps.runs.length===44&&stamps.runs.every(r=>r.restored))
assert.ok(devices.ok&&devices.real.matches&&devices.reference===machine.revision)
const release=await json('../dist/release')
const jua='../dist/'+release.files.find(r=>r.name.includes('jua-korean')&&r.name.endsWith('woff2')).name
assert.ok(machine.ok&&week.passed&&gallery.recall&&card.passed&&greet.passed&&recovery.passed)
assert.ok(arenas.length===5&&river.length===4&&views.length===7)
assert.ok(load.proof.contacts===24&&load.proof.sameClass===24&&load.proof.otherClassChanges===0)
assert.equal(load.metrics.net.deliveredToNodePeers,load.metrics.net.expected)
assert.equal(release.hash,build.hash)
assert.ok(tvDay.ok&&tvDay.cases.length===15&&tvDay.cases.every(c=>c.overflow===0))
const seating=await reading('seating'),walk=await json('seating/walk/results')
assert.ok(seating.passed===96&&walk.passed===12&&seating.reset&&walk.reset)
const portable=await json('portable')
assert.ok(portable.ok&&portable.build===build.hash&&portable.requests===build.files)
for(const arr of [perf.errors,rehearsal.errors,avatar.errors,catalog.missing,catalog.duplicateThumbs,tab.errors,recall.errors,day.errors,cases.overflows])assert.equal(arr.length,0)
assert.ok(day.passed&&recall.passed===6)
const paths=new Set()
const asset=file=>{paths.add(file);return file}
const href=(label,file)=>`<a class="resource" href="${asset(file)}">${label} ↗</a>`
const image=(t,file)=>{
 const src=asset(/\.(png|jpg|webp)$/.test(file)?file:file+'.png')
 return `<button class="photo" data-full="${src}"><img loading="lazy" alt="${t}" src="${src}"><span>${t}</span></button>`
}
const pair=(label,dir,name)=>compare(label,dir+(dir==='town'?'/plain/':'/before/')+name+'.png',dir+(dir==='town'?'/refined/':'/after/')+name+'.png')
const compare=(label,one,two)=>{
 const before=asset(one),after=asset(two)
 return `<section class="cut"><div class="compare" style="--cut:47%"><img loading="lazy" src="${after}" alt="${label} 개선 후"><img loading="lazy" class="previous" src="${before}" alt="${label} 개선 전"><i></i><input type="range" value="47" min="0" max="100" aria-label="${label} 전후 비교"></div><footer><a href="${before}">이전</a><b>${label}</b><a href="${after}">현재</a></footer></section>`
}
const movie=(title,file,poster)=>`<figure><video controls preload="metadata" playsinline poster="${asset(poster+'.png')}" src="${asset(file+'.mp4')}"></video><figcaption>${title}</figcaption></figure>`
const trio=(stem)=>`<div class="triplet">${['student','teacher','tv'].map((k,i)=>image(['학생 게임','교사 관리','교실 TV'][i],stem+'-'+k)).join('')}</div>`
const shots=(items)=>`<div class="triplet">${items.map(([t,file])=>image(t,file)).join('')}</div>`
const links=(items)=>`<div class="links">${items.map(([t,file])=>href(t,file)).join('')}</div>`
const n=x=>x.toLocaleString('ko-KR')
const count=proof.tests.find(v=>v.label==='unit')?.total
const time=(m)=>(m/1000).toFixed(2)
const activity=loc('day')
const rows=[
 ['기본 유형과 얼굴 카드 F01·F02','통과','기본 유형을 바꿔도 직접 고른 머리와 색이 남았습니다. 얼굴 여섯 부위 중 눈만 다시 고르고 카드마다 선택 표시가 하나인지 확인했습니다.','avatar/browser-results.json'],
 ['색상 F03','통과','피부는 요청에 따라 '+face.complexion.tone.toUpperCase()+'로 고정했습니다. 두 유형에 예전 값 6개씩을 넣어도 학생증이 달라지지 않았습니다. 머리색과 눈동자색은 독립적입니다.','avatar/browser-results.json'],
 ['표정과 옷 F04·F05','통과','정면과 좌우 45도, 옆모습, 표정 네 가지와 깜빡임을 확인했습니다. 움직일 때 밑창, 도구와 손의 위치, 머리와 가방 간격도 검사했습니다.','avatar-polish/outfits/measures.json'],
 ['외형 적용과 재편집 F06·F07','통과','신발만 변경해 취소한 뒤 다시 적용했습니다. 편집창과 가방을 각각 20회 열고 닫고, 편집창의 네 가지 화면 크기와 12개 탭을 확인했습니다.','avatar/browser-results.json'],
 ['교실·복도와 24석','통과','짝꿍·모둠·개별·ㄷ자 배치, 두 문과 거울, 자리 바꾸기·되돌리기, 앉기와 장식 위치를 확인했습니다.',loc('seating')+'/results.json'],
 ['방송과 공유','통과','두 번째 등교에서 방송 '+rehearsal.broadcastMs+'ms, 전시 '+rehearsal.shareMs+'ms였습니다. 공유하기 전 가방과 개인 책상 기록은 TV에 없었고, 교사의 개인 메모도 전송되지 않았습니다.','rehearsal/results.json'],
 ['동네와 탐험','통과','공개 지도와 게임 도형을 대조했습니다. P0와 P1~P4를 구별하고 추가한 풍경 '+views.length+'곳까지 직접 접근해 엽서를 만들었습니다.',loc('sights')+'/results.json'],
 ['기본 네 활동과 공동 전시','통과','한 세션에서 채집·탐험·모험·전투를 마치고 반에 공유했습니다. 두 번째 가상 학생이 한 점 더 올린 뒤 다섯 점이 TV에서 순환했습니다. 소요 시간은 '+Math.round(day.seconds)+'초입니다.',activity+'/day.json'],
 ['낚시와 방류','통과','찌와 입질, 줄의 긴장도, 물고기 '+river.length+'종의 방류·수첩·장식과 수업 복귀를 확인했습니다.',loc('river')+'/results.json'],
 ['방해꾼과 추가 도전','통과','실제 키 입력으로 기본 전투와 추가 도전 '+arenas.length+'개를 완주하고, 우두머리와 두 번째 물결도 확인했습니다.',loc('arenas')+'/results.json'],
 ['관찰 수첩과 전시관','통과','종류별 모형 회전과 대표 동작, 두 출입구, 친구의 전시 갱신과 교실 복귀를 확인했습니다.',loc('gallery')+'/results.json'],
 ['기념사진과 인사','통과','터치 회전과 카메라, 4개 자세, 1344×936 PNG 저장, 교실과 복도 인사 '+greet.frames.length+'건의 전달 대상을 확인했습니다. 사진은 본인 기기에서만 저장됩니다.',loc('souvenir')+'/results.json'],
 ['등교와 두 차시','통과','처음 등교, 외형 재편집, 활동 두 가지와 공개, 교실 복귀 두 차례를 키보드로 조작했습니다. 이후 수업 중인 세 화면을 '+Math.floor(week.holdMs/60000)+'분간 유지했습니다.','schoolday/results.json'],
 ['교사 미리보기와 일곱 탭','통과','같은 브라우저에서 두 학생과 교사, TV, 미리보기를 함께 사용했습니다. 첫 TV를 닫은 뒤 다른 TV가 연결을 이어받았습니다. 비공개 작품은 두 반 모두 0점, 공유 후에는 우리 반에만 1점이었습니다.','profile/results.json'],
 ['TV 전시판','통과','시험용 작품 0~120점으로 그림, 제목, 방송과 안내의 잘림을 확인했습니다. 작품 120점씩을 전시와 쉬는 시간에 각각 한 바퀴 돌렸습니다.','tv-art/results.json'],
 ['중복 창과 재전송','통과','한 학생을 두 창에서 열 때 이동과 채집이 충돌하지 않았습니다. 완료 요청 실패와 응답 유실 뒤 동일한 활동이 한 번만 기록됐습니다.',loc('recovery')+'/results.json'],
 ['교실 복귀와 취소','통과',recall.passed+'개 시나리오 '+recall.checks+'개 항목을 통과했습니다. 외형 초안, 앉기, 모험, 전투, 마감 직전 귀환과 완료 결과를 확인했습니다.',loc('recall')+'/results.json'],
 ['동시 접속과 재연결','통과',shared.checks.length+'개 항목에서 두 학생의 위치·분리 학급·중복 창·초기화를 확인했습니다. 네트워크를 일부러 끊은 구간의 단절 오류는 복구 시험 기록입니다.',loc('shared')+'/results.json'],
 ['TV와 안내','통과','교사 일정 편집, 가장 긴 안내와 급식·날씨, 수업·복귀 등 '+cases.cases.length+'개 화면의 내용 영역을 확인했습니다. Chrome 전체 화면 버튼은 실제 브라우저에서 진입과 종료를 확인했습니다.',loc('notice')+'/results.json'],
 ['모의 태블릿','통과','Chrome 터치 입력으로 헤어와 회전, 이동·채집, 이동 중 회피와 비법, 귀환을 시험했습니다. 1024×768 가로와 세로 전환을 포함합니다.',loc('tablet')+'/device.json'],
 ['에셋 대조','통과',catalog.loaded+'개 견본 · '+catalog.projectedChecks+'회 렌더 검사. 빈 견본, 중복 ID와 같은 썸네일이 없었습니다. 부위·자세를 바꾼 견본을 포함한 개수입니다.',loc('catalog')+'/report.json'],
 ['실행판 대조','통과',count+'개 단위 시험과 '+(proof.tests.length-1)+'개 브라우저 시험 묶음. 실행 파일 '+proof.checked+'개의 크기와 무결성을 대조했습니다.','verified/results.json'],
 ['현장 기기와 실제 동선','미검증','실물 크롬북의 30fps, 두 대의 물리 모니터, 태블릿 실기, 24대 동시 접속, 학교 안팎의 실제 통행과 사유지 접근은 확인하지 않았습니다.','../mapping/README.md']
]
const places=['운정초 현관','두 친구 놀이터','하늘길 놀이터','바람 놀이터','오름 놀이터','새암공원 시비길','한빛공원 쉼터','오름공원 바람길','소리천 보행교','덕이도서관','덕이근린공원 축구장','야당역 앞','소리천 체험 데크']
const lenses=['봄 · 전신','여름 · 손인사','가을 · 가까이','겨울 · 응원']
const album=places.map((label,index)=>{
 const id=index===0?'entrance':index===12?'water':'P'+index
 return {label,frames:['','-mirror','-closer','-winter'].map(variant=>asset('portrait/'+id+variant+'.jpg'))}
})
const title='그로잉스타즈 2 · 운정초에서 소리천까지'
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
@font-face{font-family:GS;src:url('${asset(jua)}') format('woff2');font-display:swap}
h1,h2,nav b{font-family:GS,'Malgun Gothic',sans-serif;font-weight:400;letter-spacing:-.025em}h1{font-size:clamp(36px,4.5vw,68px);line-height:1.08;color:#143d38}h1 em{font-style:normal;display:inline-block;color:#147257;background:linear-gradient(0deg,#ffe499 13%,transparent 13%)}h2{letter-spacing:-.035em;font-size:clamp(26px,3.6vw,44px)}nav b{font-size:20px}.hero{padding-top:42px;grid-template-columns:42fr 58fr}.hero .facts span:first-child{background:#ffedba;color:#653e18;border-color:#f3d88b}.hero>figure{position:relative}.hero img{display:block;aspect-ratio:1.6;object-fit:cover}.hero>figure figcaption{position:absolute;left:16px;bottom:12px;color:#fffde8;background:#173e37e5;padding:5px 13px;border-radius:20px;font-size:13px}figcaption{font:700 16px/1.45 'Malgun Gothic',sans-serif;padding:10px 2px}.pair.video-list{margin-top:2px}.pair.video-list video{margin-top:7px}.number{font-weight:800;color:#277362;letter-spacing:.02em}.compare input{touch-action:pan-y}.compare .previous{will-change:clip-path}.cut footer b{text-align:center}.cut:focus-within{border-color:#a4741a}.cut a{min-height:32px;display:flex;align-items:center}section header p{max-width:830px}
dialog{overflow:auto}dialog footer b{font-size:15px;flex:1}dialog footer button{flex:none}dialog footer button.move{margin-left:0;background:#25483b;color:white}dialog footer{gap:10px;flex-wrap:wrap}dialog footer a{font-size:14px}.sights-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:16px 0}.sights-row .photo img{aspect-ratio:1.6;object-fit:cover}
@media(max-width:800px){.sights-row{grid-template-columns:1fr 1fr}.hero img{margin-top:20px}nav b{font-size:16px}dialog footer b{flex:1 0 100%}.hero>figure figcaption{left:8px;bottom:8px;font-size:12px}}
.photo-tour{margin:1.3em 0 .65em;display:flex;gap:10px;align-items:center;flex-wrap:wrap}.photo-tour>b{font:22px Jua,sans-serif;margin-right:auto;color:#125840}.photo-tour>div{display:flex;align-items:center;gap:7px;width:min(100%,344px)}.photo-tour :is(select,button){padding:10px 13px;border:1px solid #b4cfc0;border-radius:12px;background:white;color:#194a39;font:600 15px/1.4 'Malgun Gothic',sans-serif;cursor:pointer;min-height:44px}.photo-tour button{width:44px;flex:none;background:#176d55;color:white;border:0}.photo-tour select{flex:1;min-width:0}.photo-tour small{color:#4b6b61;font:700 14px 'Malgun Gothic',sans-serif}
#trio{--ink:#133f36;--tray:#fffef6;margin:18px 0 26px}
.film-toolbar,.jumps,.transport{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
#trio button{min-height:41px;cursor:pointer;border:1px solid #bdcec3;border-radius:10px;padding:6px 15px;color:#184236;background:var(--tray);font:700 14px/1.4 'Malgun Gothic',sans-serif;letter-spacing:-.04em}
#trio button[aria-pressed="true"],#trio #film-toggle{background:#12654e;color:white;border-color:#12654e}
#trio button:focus-visible{outline:3px solid #edad4d;outline-offset:2px}
#trio button:hover{border-color:#277b64}#trio #film-expand{margin-left:auto}
#film-box{position:relative;aspect-ratio:8/3;overflow:hidden;border-radius:16px;background:#0a2923;margin:12px auto}
#film-box video{margin:0;border-radius:0;position:absolute;top:0;left:0;width:100%;height:auto;max-width:none}
#trio:not([data-pane="all"]) #film-box{aspect-ratio:16/9}
@media(min-width:730px) and (min-height:700px){
 #trio:not(:fullscreen):not([data-pane="all"]){max-width:calc((100dvh - 264px) * 16 / 9);margin-inline:auto}
 #trio:not(:fullscreen)[data-pane="all"]{max-width:calc((100dvh - 205px) * 8 / 3);margin-inline:auto}
}
#trio[data-pane="student"] video{width:150%}
#trio[data-pane="teacher"] video,#trio[data-pane="tv"] video{width:300%;left:-200%}
#trio[data-pane="tv"] video{top:-100%}
#trio[data-pane="all"] .transport{display:none}
.transport{background:#f1f2e8;padding:7px 10px;border-radius:12px;margin-bottom:8px}
.transport input{min-width:3em;accent-color:#127254;flex:1;margin:0;touch-action:pan-y}
.transport output,.jumps span{font:700 13px/1.3 Arial,sans-serif;letter-spacing:0;color:#416657}
.transport output{min-width:7.1em;text-align:right}
#trio .jumps button{color:#244938;display:flex;gap:7px;align-items:center;padding:6px 11px;justify-content:center}
#trio .jumps button[aria-current="true"]{background:#ffefbe;border-color:#d7b95a}
#trio:fullscreen{background:#f7f6ee;margin:0;width:100%;height:100%;box-sizing:border-box;overflow:auto;padding:10px 17px;display:flex;justify-content:center;align-items:center;flex-direction:column;gap:8px}
#trio:fullscreen>*{flex-shrink:0;width:100%}
#trio:fullscreen #film-box{margin:0;max-width:calc((100vh - 166px) * 16 / 9)}
#trio:fullscreen[data-pane="all"] #film-box{max-width:calc((100vh - 117px) * 8 / 3)}
#trio:fullscreen .transport{margin:0}
@media(max-width:720px){#trio button,#trio .jumps button{font-size:13px;min-height:42px;padding:6px 10px}.film-toolbar{gap:5px}#trio #film-expand{margin-left:0}#trio #film-box{border-radius:10px}.transport output{min-width:0}.transport{flex-wrap:nowrap;padding:4px 5px}.jumps{gap:5px}}
@media(max-width:720px),(max-height:510px){#trio:fullscreen .jumps{display:none}#trio:fullscreen #film-box{max-width:calc((100vh - 166px) * 16 / 9)}}
</style></head><body>
<nav><div><b><img width="33" height="33" src="${asset('../public/mark.svg')}" alt="">그로잉스타즈 2</b><a href="#start">세 화면</a><a href="#design">전후 비교</a><a href="#play">플레이</a><a href="#town">동네</a><a href="#checks">검수</a><a href="#perf">성능</a><a href="#notes">체험 메모</a></div></nav>
<main>
<header class="hero"><div><small>그로잉스타즈 2　/　운정초 6학년 2반</small><h1>교실에서 출발해<br><em>소리천까지</em></h1><p>직접 만든 학생으로 등교해 나비를 잡고, 친구에게 인사하고, 반 전시를 여는 하루입니다. 아래 영상과 사진은 같은 PC에서 키보드와 터치 입력으로 조작한 게임 화면입니다.</p><div class="facts"><span>학교 반경 900 m</span><span>풍경 11곳</span><span>활동 5종</span><span>24석</span></div></div><figure><img alt="운정초 교문 앞에서 기념사진을 찍은 학생" src="${asset('portrait/entrance-closer.jpg')}"><figcaption>학생증에서 찍은 기념사진 · 가을</figcaption></figure></header>
<section id="start"><div class="number">01　세 화면으로 체험하기</div><h2>포충망으로 잡은 나비가 반 전시에 오르기까지</h2>
${links([['학생 두 장과 교사용 시연표 PDF','../output/pdf/등교와_반_전시.pdf'],['인쇄용 화면','../output/pdf/등교와_반_전시.html']])}
<p>왼쪽은 학생, 오른쪽 위는 교사, 오른쪽 아래는 교실 TV입니다. 실제 Chrome 창 세 개를 같은 시각으로 맞춘 무음 녹화입니다. 장면을 고르면 그 순간에 멈춥니다. <b>내 책상</b>과 <b>반에 공유</b>를 번갈아 누르며 교사 기록과 TV를 살펴보세요. 위쪽 버튼으로 같은 순간의 한 화면을 크게 볼 수 있습니다.</p>
<div id="trio" data-pane="all">
<div class="film-toolbar" role="group" aria-label="같은 녹화에서 크게 볼 화면">
${[['all','세 화면'],['student','학생'],['teacher','교사'],['tv','TV']].map(([pane,who])=>`<button type="button" data-pane="${pane}" aria-pressed="${pane==='all'}">${who}</button>`).join('')}
<button id="film-expand" type="button">전체 화면</button></div>
<div id="film-box"><video controls preload="metadata" playsinline aria-label="교문에서 나비를 만나 반에 공유하기까지" src="${asset('rehearsal/share-live.mp4')}"></video></div>
<div class="transport"><button id="film-toggle" type="button">재생</button><input id="film-track" aria-label="녹화 시점" type="range" min="0" max="${rehearsalTime.seconds}" value="0" step="0.05"><output id="film-time">00:00 / ${clock(rehearsalTime.seconds)}</output></div>
<div class="jumps" role="group" aria-label="장면을 골라 멈춰 보기">${chapters.map(c=>`<button data-at="${c.time}" type="button"><span>${clock(c.time)}</span>${c.label}</button>`).join('')}</div>
</div>
<h3>반에 공유한 순간</h3><p>같은 PC에서 방송은 ${rehearsal.broadcastMs}ms, 공개 전시는 ${rehearsal.shareMs}ms 안에 반영됐습니다. 첫 시연은 각각 ${first.broadcastMs}ms와 ${first.shareMs}ms였습니다.</p>
${trio('rehearsal/share')}
<h3>교사가 교실로 모으는 순간</h3>${trio('rehearsal/recall')}
${links([['첫 등교 기록',loc('classroom')+'/results.json'],['두 번째 등교 기록','rehearsal/results.json'],['세 창의 녹화 시각','rehearsal/share-live.json'],['장면별 시각','rehearsal/chapters.json'],['기본 네 활동 한 세션',activity+'/day.json']])}
</section>
<section id="design"><div class="number">02　학생과 동네의 모습</div><h2>눈빛부터 벽돌 한 장까지</h2><p>사진 위의 흰 선을 끌거나 선택한 뒤 좌우 방향키를 눌러 보세요. 왼쪽은 이전 모습, 오른쪽은 개선 후입니다. 얼굴, 귀, 손과 다리에 같은 살구색을 적용하고 앞머리의 흐름과 눈동자, 표정을 다듬었습니다. 건물의 재료에 따라 벽돌 줄눈과 창틀, 처마의 깊이도 달라집니다.</p>
<div class="pair">${pair('얼굴과 눈빛','avatar-polish','front')}${pair('시선과 표정','avatar-polish','expression')}${pair('아파트 현관과 창틀','town','apartment')}${pair('덕이도서관의 벽돌과 차양','town','library')}${pair('학교 외벽과 현관','town','school')}${pair('야당역의 재질과 간판','town','station')}${pair('가로수의 잎과 가지','town','oak')}${pair('바위의 결','town','stone')}</div>
${links([['동네 구도와 13쌍 비교','town/index.html'],['눈과 앞머리','avatar-polish/after/hero.png'],['외형 조합 검사','avatar-polish/outfits/measures.json'],['손과 소매의 간격','avatar-polish/greeting/clearance.json'],['에셋 목록','../public/catalog/index.json'],['자연물 사용 조건','../public/licenses/nature.txt'],['라이브러리와 글꼴','../public/licenses/libraries.txt']])}
${shots([['얼굴과 눈 카드','avatar-polish/after/cards'],['고정된 피부와 머리색 견본','avatar-polish/after/colors'],['정면과 옆모습','avatar-polish/after/sides'],['헤어 8종','avatar-polish/outfits/hair'],['착장과 장비','avatar-polish/outfits/apparel'],['가상 친구 24명','avatar-polish/outfits/friends']])}
<h3>옷을 바꿔 입어도 알아볼 수 있는 얼굴</h3>
<p>기본색은 <b>${face.complexion.tone.toUpperCase()}</b>입니다. 얼굴, 귀와 팔다리에 같은 색을 쓰고, 볼과 머리 아래는 빛의 방향과 표정에 맞춰 명암을 냅니다. 이전 피부 번호를 가진 학생증 12가지를 같은 유형의 기본색 학생증과 비교했습니다. 모두 같은 그림이었습니다.</p>
${shots([['눈매 선택과 정면','avatar/F02-eyes'],['옆에서 본 눈과 앞머리','avatar/F04-profile'],['기쁨 표정','avatar/F04-joy'],['착석과 옷자락','avatar/F05-chair'],['등 뒤 가방과 머리','avatar/F05-gear'],['터치로 돌린 모습','avatar/tablet-drag']])}
${links([['얼굴 편집 F01~F07','avatar/browser-results.json'],['장비와 깜빡임 측정',loc('unit')+'.txt'],['등교와 가방 반복 검사',loc('classroom')+'/results.json']])}
<h3>인사를 건네고, 내 기념사진 남기기</h3>
<p>자유 활동에서 G를 누르면 손을 흔들거나 감사와 응원을 보낼 수 있습니다. 학생증의 기념사진은 학교와 직접 발견한 풍경에서 찍습니다. 셔터를 누르고 사진을 저장해도 다른 학생이나 TV에는 전해지지 않습니다.</p>
<div class="pair video-list">${movie('교실에서 만난 두 학생　·　인사, 감사, 응원','greeting/hello',loc('greeting')+'/my-wave')}<figure>${image('기념사진으로 저장한 PNG 원본',loc('souvenir')+'/my-card')}</figure></div>
<div class="photo-tour"><b>같은 장소에서 만나는 사계절</b><small id="photo-counter" aria-live="polite">1 / 13</small><div><button type="button" data-place="-1" aria-label="이전 장소">←</button><select id="photo-site" aria-label="기념사진 장소">${places.map((name,i)=>`<option value="${i}">${name}</option>`).join('')}</select><button type="button" data-place="1" aria-label="다음 장소">→</button></div></div>
<div class="sights-row" id="photo-views">${lenses.map((t,i)=>image(t,album[0].frames[i])).join('')}</div>
${links([['인사의 실제 전달 범위',loc('greeting')+'/results.json'],['인물 사진 저장과 재입장',loc('souvenir')+'/results.json'],['13곳의 3D 촬영 검사','portrait/camera.json']])}
</section>
<section id="play"><div class="number">03　등교부터 돌아오기까지</div><h2>교실과 동네의 하루</h2>
<p>처음 등교하고 현관을 나서면 운동장으로 이어집니다. 정류장 단서와 교사의 안내를 보고 직접 움직입니다. 사진을 누르면 확대할 수 있고, 좌우 방향키로 다음 장면을 볼 수 있습니다.</p>
${shots([['기본 24석','rehearsal/class'],['현관으로 가는 복도','rehearsal/hall'],['운동장과 교문','rehearsal/yard'],['나비를 놓친 순간','rehearsal/net-miss'],['포충망을 휘두르기','rehearsal/net'],['관찰 카드','rehearsal/reward'],['접이식 자',activity+'/bridge'],['지우개와 잉크',activity+'/ink'],['박자 신호',activity+'/timing'],['돌진 예고',activity+'/charge-warning'],['옆으로 회피',activity+'/dodge'],['회전 비법',activity+'/spell']])}
<h3>전투와 학용품 모험</h3>
<p>공격은 J, 회피는 이동 방향과 K, 비법은 U입니다. 전투에서 주황색 공격 표시와 회피 시간을, 모험에서는 자와 지우개, 마지막 박자 신호를 확인할 수 있습니다. 영상은 모두 실제 브라우저에서 녹화한 무음 기록입니다.</p>
<div class="pair video-list">${movie('기본 전투 · 구깃이의 돌진을 피해 반격하기','clips/battle',activity+'/charge-warning')}${movie('학용품 모험 · 자를 펼치고 박자 맞추기','clips/quest',activity+'/bridge')}${movie('책장 올빼미 · 날갯짓을 피해 약점 찾기','arenas/owl',loc('arenas')+'/arena4-eye')}${movie('소리천 낚시 · 찌를 던지고 감았다 놓아 주기','river/sori-stream',loc('river')+'/reel')}</div>
${links([['기본 활동 영상의 주요 시각','clips/events.json'],['도전 다섯 곳의 전투 기록',loc('arenas')+'/results.json'],['낚시와 방류 기록',loc('river')+'/results.json'],['태블릿 터치 낚시',loc('river-touch')+'/results.json']])}
${shots([['통통 지우개가 뛰어오른 자리',loc('arenas')+'/arena1-leap'],['잉크 방울의 예고',loc('arenas')+'/arena2-ink'],['집게와 지우개의 협공',loc('arenas')+'/arena3-pincer'],['책장 올빼미의 날개',loc('arenas')+'/arena4-wing'],['두 번째 물결',loc('arenas')+'/arena5-charge'],['방해꾼 여섯 종류',loc('arenas')+'/records']])}
<h3>내 관찰 수첩과 친구의 작품</h3>
<p>두 종류의 나비와 네 종류의 물고기, 여섯 종류의 방해꾼을 돌려 보고 움직일 수 있습니다. 내 수첩의 자세한 기록은 나만 볼 수 있습니다. 전시관에는 직접 공유한 작품이 놓입니다.</p>
<div class="pair video-list">${movie('내가 만난 생물과 방해꾼','river/fieldbook',loc('river')+'/model-fish-koi')}${movie('두 창에서 본 새 엽서 도착','gallery/new-postcard',loc('gallery')+'/photo-wall')}</div>
${shots([['바늘에 닿은 순간',loc('river')+'/bite'],['관찰하고 놓아 주기',loc('river')+'/release'],['내 책상의 유리병',loc('river')+'/desk-picked'],['3D 관찰 수첩',loc('river')+'/motion-fish-koi'],['전시관 안내판',loc('gallery')+'/directory'],['학용품 모험 전시실',loc('gallery')+'/quest-room']])}
${links([['12종 모형 화면 검사','specimen/fit.json'],['전시관 120점 순환','gallery-art/cycle.json'],['친구의 작품 갱신',loc('gallery')+'/results.json'],['학급 책상 소품','miniature/chrome.json']])}
</section>
<section id="town"><div class="number">04　학교에서 우리 동네로</div><h2>표지와 풍경을 따라 찍은 엽서</h2>
${shots([['P0 운동장 모래 놀이터','town/P0'],...['P1','P2','P3','P4'].map(id=>[id+' 발견 사진',activity+'/record-'+id]),['철길과 소리천이 보이는 전체 지도','town/atlas'],...views.map(p=>[p.id+' '+p.name,loc('sights')+'/'+p.id+'-view']),['풍경 도장 모음',loc('sights')+'/book'],['일곱 정류장',loc('atlas')+'/districts-1366']])}
<aside>운정초 반경 900m 원과 만나는 공개 지도 자료에 건물과 건물 부분 ${outer.radius900.types.building}개, 차도 선 ${outer.radius900.types.road}개, 보행·자전거 등 경로 ${outer.radius900.types.path}개가 있습니다. 학교 남쪽은 보행 연결 근거가 부족해 게임 속 셔틀로 이동합니다. 출입구·건물 외관·실내·놀이기구·낚시 데크와 연결로 일부는 게임용으로 만들었습니다. 현장 통행이나 물가 출입 안내로 사용할 수 없습니다.</aside>
${links([['동네 답사 화면','town/index.html'],['지도 출처와 추정 구분','../mapping/README.md'],['900m 도형과 보행선','town/grid900.png'],['경로 870쌍 검사','town/walking900.json'],['선분 독립 대조','town/reference900.json']])}
<h3>지붕에 가려진 놀이기구가 보이도록</h3>
<p>학생이 남기는 탐험 엽서는 놀이기구를 가까이서 볼 수 있도록 장소마다 촬영 방향과 높이를 조정했습니다. 건물 위치와 탐험 지점은 그대로입니다. 아래는 엽서 카메라 구도를 비교한 장면입니다.</p>
<div class="pair">${compare('두 친구 놀이터','stamps/before/P1.jpg','stamps/after/P1.jpg')}${compare('하늘길 놀이터','stamps/before/P2.jpg','stamps/after/P2.jpg')}${compare('바람 놀이터','stamps/before/P3.jpg','stamps/after/P3.jpg')}${compare('오름 놀이터','stamps/before/P4.jpg','stamps/after/P4.jpg')}</div>
${links([['열한 곳의 봄 엽서','stamps/after.jpg'],['세로 화면에서 찍은 여름 엽서','stamps/summer.jpg'],['가을 엽서','stamps/autumn.jpg'],['겨울 엽서','stamps/winter.jpg'],['44회 촬영과 복원 검사','stamps/results.json']])}
<h3>선생님이 고른 계절</h3>
<div class="sights-row">${['spring','summer','autumn','winter'].map((m,i)=>image(['봄','여름','가을','겨울'][i],loc('seasons')+'/town-'+m)).join('')}</div>
<h3>두 문에서 꽃밭까지, 다시 내 책상으로</h3>
<p>첫 학생은 앞문, 24번 자리로 옮긴 학생은 뒷문을 사용했습니다. 꽃밭에서 직접 길을 따라 걸어 현관과 복도를 지나온 뒤 E로 내 책상을 열었습니다. 뒷문과 가까운 자리에서도 내 의자 옆에서는 책상을 먼저 선택합니다.</p>
${shots([['앞문으로 출발',loc('roundtrip')+'/s01-door'],['뒷문으로 출발',loc('roundtrip')+'/s06-door'],['24번 자리로 돌아와 연 책상',loc('roundtrip')+'/s06-desk-panel']])}
${links([['앞문·뒷문 왕복 기록',loc('roundtrip')+'/roundtrip.json'],['서버 재시작 후 재접속',loc('restart')+'/results.json'],['압축을 푼 실행본 검증','portable.json']])}
<h3>교사 관리와 교실 TV</h3>
<p>기본 시간표를 놓고 Chrome의 시험 시계에서 수업 시작과 끝, 쉬는 시간, 점심, 자정을 확인했습니다. 기기 시각은 바꾸지 않았습니다.</p>
${shots([['쉬는 시간과 다음 준비물',loc('tv-day')+'/rest'],['점심시간',loc('tv-day')+'/lunch'],['마지막 교시와 다음 등교일',loc('tv-day')+'/late']])}
${links([['시간표 15개 시각 확인',loc('tv-day')+'/results.json']])}
<h3>문을 같이 나선 친구와 한 점뿐인 나비 전시</h3>
<p>한별과 솔빛이 함께 문을 나서면 한 친구가 가려졌습니다. 같은 문 앞에서도 두 사람이 ${profile.corridor.meters.toFixed(2)}m 간격으로 설 수 있게 도착 위치를 나눴습니다. TV 전시판은 한 점을 넓게 담고, 네 점일 때도 제목을 모두 읽을 수 있게 바꿨습니다.</p>
<div class="pair">${compare('두 학생의 복도 도착 위치','profile/before-spacing/recall-a.png','profile/recall-a.png')}${compare('한 점일 때의 전시 제목','tv-art/before/exhibit-home.png','profile/exhibit-home.png')}</div>
<p>TV의 3D 모형 그림 12종은 제작할 때 756×654로 다시 그렸습니다. 파일 용량은 합쳐서 ${Math.round(print.added/1024)} KiB 늘었습니다. 교실 전시판에서는 한 번에 4점, 쉬는 시간에는 3점씩 보입니다.</p>
${shots([['교사 창의 긴 작품 이름','tv-art/teacher-single-long'],['전시 네 점과 달성 표시','tv-art/1920x1080-gallery-4'],['가로 태블릿 크기의 방송','tv-art/1024x768-ribbon-4-live']])}
<p>위 세 장은 길이와 개수를 조절한 시험용 공개 자료입니다. 실제 시계에서 첫 페이지는 ${time(wall.steps[0].visibleMs)}초 뒤 바뀌었습니다. 120점은 시험 시계를 움직이며 전시 30쪽과 쉬는 시간 40쪽에서 빠짐없이 확인했습니다. 새 공유가 없는 동안 각각 4분 30초와 6분에 한 바퀴를 돕니다.</p>
${links([['화면 조합과 전시 순환','tv-art/results.json'],['원본 모형 출력 검사','print/results.json'],['시연 학급 교사 창','profile/preview-home.png'],['다른 반의 빈 전시','profile/exhibit-other.png']])}
<p>모든 배치에서 의자 옆에 서서 E로 책상을 열고, 앉고 일어난 뒤 내 자리로 돌아갔습니다. 전체 ${seating.passed}자리 가운데 ${walk.passed}자리에서는 직접 걸어 나가 길 찾기로 제자리까지 돌아오는 조작도 확인했습니다.</p>
${links([['교실 배치 4종과 96자리',loc('seating')+'/results.json'],['12자리 도보 귀환','seating/walk/results.json'],['24번 자리에서 본 안내','seating/walk/pairs-24-student.png']])}
${shots([['자리 교환 미리보기','rehearsal/seat-preview'],['학생과 활동별 기록','rehearsal/log-detail'],['학생의 전시 선반',activity+'/shelf-3d'],['등교 전 TV','rehearsal/tv-home'],['실제 방송','rehearsal/tv-broadcast'],['수업 중 TV','rehearsal/lesson-reopened'],['공동 목표 달성',activity+'/complete-tv'],['TV 전시 모드',activity+'/tv-four'],['학생 두 명의 작품 순환',activity+'/tv-rotated']])}
</section>
<section id="checks"><div class="number">05　시연 검수</div><h2>확인한 조건과 현장에서 확인할 일</h2>
<div class="table"><table class="tests"><thead><tr><th>시험</th><th>결과</th><th>확인한 범위</th><th>근거</th></tr></thead><tbody>${rows.map(([label,result,detail,link])=>`<tr><td>${label}</td><td><span class="check ${result==='통과'?'':'wait'}">${result}</span></td><td>${detail}</td><td>${href('열기',link)}</td></tr>`).join('')}</tbody></table></div>
<h3>태블릿과 수업 복귀</h3>
${shots([['터치로 헤어 바꾸기',loc('tablet')+'/touch-hair'],['두 손가락 동시 입력',loc('tablet')+'/two-fingers'],['세로로 돌린 편집 화면',loc('recall')+'/notice-face-768x1024'],['모험 중 복귀 예고',loc('recall')+'/quest-recall-student'],['전투 중 복귀 예고',loc('recall')+'/battle-recall-student'],['마감 직전 엽서 귀환',loc('recall')+'/finish-late-home-student']])}
<h3>같은 학생을 두 창에서 열었을 때</h3>
<p>먼저 등교한 창에서만 학생을 조작합니다. 두 번째 창은 원래 창을 닫고 이어 하거나, 다른 가상 학생으로 들어갈 수 있습니다. 개인 책상에 올리는 키를 길게 눌러도 공개되지 않습니다.</p>
${shots([['같은 학생의 두 번째 창',loc('duplicate')+'/blocked'],['내 책상에만 놓은 작품',loc('duplicate')+'/private'],['직접 선택한 반 전시',loc('duplicate')+'/shared'],['세 번 전송에 실패한 뒤',loc('recovery')+'/pending'],['복구된 내 나비 관찰 카드',loc('recovery')+'/retry'],['관찰 세 번, 교사 기록 세 건',loc('recovery')+'/teacher']])}
${links([['창 두 개와 재접속',loc('duplicate')+'/duplicate.json'],['전송·응답 유실 시험',loc('recovery')+'/results.json'],['수업 복귀 직전의 전투','battle-end/results.json'],['교사·학생·TV 두 차례 점검','schoolday/results.json']])}
<p>처음에는 두 학생 창의 동선이 충돌했고 Enter를 길게 누르면 원하지 않는 공개로 이어질 수 있었습니다. 창별 조작 권한과 책상의 초점을 분리했습니다. 전투에서는 승리 순간에 먼저 완료를 전달하고 마무리 동작을 보여 줍니다.</p>
<h3>한 브라우저에서 여러 창을 열어도 방송이 닿을까?</h3>
<p>학급별로 공개 화면의 연결을 분리했습니다. 같은 반의 TV와 미리보기만 연결을 함께 쓰도록 바꾸자, 전송 시작 전 대기가 ${time(jam.stress.programSendMs)}초에서 ${profile.stress.programSendMs.toFixed(2)}밀리초로 줄었습니다. 일곱 탭에서 실시간 연결은 ${profile.stress.sevenSse}개였습니다. 먼저 연 TV를 닫자 다른 TV가 ${profile.stress.transferMs}밀리초 뒤에 연결을 이어받았습니다.</p>
<p>교사가 방송을 클릭한 시점부터 마지막 창의 안내 문구가 바뀔 때까지 세 번의 기록은 ${profile.latencies.map(r=>r.peak).join(' · ')}밀리초입니다. 실제 모니터의 표시 지연은 별도입니다.</p>
${links([['해결 전의 연결 대기','profile/before/results.json'],['수정 후 연결과 동선','profile/results.json'],['남은 TV의 새 방송','profile/remaining-tv.png']])}
</section>
<section id="perf"><div class="number">06　렌더링과 실행 비용</div><h2>한 컴퓨터에서 측정한 값</h2>
<p>Chrome ${perf.browser} · Radeon RX 6750 XT · 학생 1280×720, TV 1920×1080. 초당 프레임은 보이는 학생 창의 브라우저 프레임 간격으로 계산했습니다. 95백분위 수치는 프레임 100개 중 95개가 이 시간 안에 표시됐다는 뜻입니다.</p>
<div class="table"><table><thead><tr><th>장면</th><th>학생 수</th><th>평균 fps</th><th>95백분위</th><th>그리기</th><th>삼각형</th></tr></thead><tbody>${perf.metrics.map(m=>`<tr><td>${m.title}</td><td>${m.stats.actors}</td><td>${m.fps}</td><td>${m.p95Ms} ms</td><td>${m.stats.calls}회</td><td>${n(m.stats.triangles)}</td></tr>`).join('')}</tbody></table></div>
${shots([['24명 로컬 렌더',loc('perf')+'/crowd'],['4인 모둠',loc('perf')+'/crowd-groups'],['ㄷ자 배치',loc('perf')+'/crowd-u']])}
<aside>위의 24명은 학생 창 하나에 그린 가상 친구를 포함한 수입니다. CPU 감속만으로 실제 학교 기기의 GPU·발열·배터리 상태를 알 수 없습니다.</aside>
<h3>현관에서 운동장까지</h3>
<p>이 PC의 Chrome에서 CPU를 4배 느리게 한 두 시험판을 비교했습니다. 학생 창 1개와 가상 학생 23명이 있는 학급에서 E를 눌러 다음 구역을 조작하기까지 걸린 시간입니다. 교실에서 미리 동네를 준비하고, 쓰던 친구 모델과 실내를 다시 사용했습니다.</p>
<div class="table"><table><thead><tr><th>구간</th><th>이전</th><th>변경 후</th></tr></thead><tbody>${[['교실 → 복도','school'],['현관 → 운동장','firstOutdoor']].map(([title,key])=>`<tr><td>${title}</td><td>${loadTime(baseCPU,key)} ms</td><td>${loadTime(warmCPU,key)} ms</td></tr>`).join('')}</tbody></table></div>
<p>동일한 카메라로 찍은 두 시험판의 ${fixedShots.length}장, ${n(fixedShots.reduce((sum,p)=>sum+p.total,0))}픽셀에 차이가 없었습니다. 미리 준비할 시간이 없는 상황이나 다른 기기의 측정치는 달라질 수 있습니다.</p>
${links([['변경 전 지연','slow-device/full.json'],['변경 후 지연','slow-tuned/warm/full.json'],['같은 구도의 픽셀 검사','slow-tuned/views/pixels.json'],['측정 방법과 구간별 기록','slow-tuned/COMPARISON.md']])}
<h3>한 반 24명의 움직임을 동시에 보냈을 때</h3>
<p>조작하는 학생은 브라우저 창 ${load.studentBrowsers}개, 나머지 ${load.logical}명은 별도 통신 프로그램으로 참가시켰습니다. 교사·TV도 함께 열어 두었습니다. 교실 평균 ${load.metrics.classroom.fps}fps, 운동장 평균 ${load.metrics.yard.fps}fps였습니다. 가상 학생 ${load.logical}명이 위치를 총 ${n(load.metrics.net.posts)}회 전송했습니다. 각각 자신을 제외한 ${load.logical-1}명에게 전달된 위치 정보는 예상한 ${n(load.metrics.net.expected)}건과 일치했습니다. 수신 시간의 95백분위는 ${load.metrics.net.p95Ms}ms였습니다.</p>
${shots([['24명이 모두 모인 교실',loc('class24')+'/all-class'],['운동장에서 동시 이동',loc('class24')+'/running'],['교실로 복귀',loc('class24')+'/recall']])}
${links([['동시 접속과 위치 전달 기록',loc('class24')+'/results.json'],['동네 구역별 렌더 비용','town/speed.json']])}
<h3>늦게 등교하고, 수업 직전에 연결이 끊긴다면</h3>
<p>별도의 로컬 서버에서 Node.js 통신 참여자를 ${cohort.ramp.map(s=>s.count+'명').join(' → ')}으로 늘렸습니다. 늦게 들어온 ${cohort.firstPackets.late}명 중 ${cohort.firstPackets.withCard}명이 첫 응답에서 공개 엽서와 공지, 자리와 계절을 받았습니다. 4명의 연결을 끊어 2명씩 시차를 두고 다시 들어왔습니다.</p>
<p>복귀를 알린 뒤 ${(cohort.recall.actualMs/1000).toFixed(2)}초에 ${cohort.recall.returnedOnce}명 모두 한 번씩 돌아왔습니다. 남아 있는 활동은 ${cohort.recall.activityRemaining}건, 옆 반으로 잘못 간 사건은 ${cohort.adjacent.unwantedEvents}건입니다. 이 검사는 한 PC에서 통신만 재현했습니다.</p>
${links([['늦은 등교와 다시 들어온 학생','cohorts/README.md'],['통신 '+cohort.checks.length+'개 검사','cohorts/results.json']])}
<h3>학교 기기에서는 파일 하나로 확인하세요</h3>
<p>상위 폴더의 <b>학교기기_확장판_성능측정.html</b>만 복사해 Chrome에서 열고 ‘자동 측정’을 누르세요. 약 1분 동안 교실 5명·24명, 운동장과 동네 세 곳에서 실제 모델을 그립니다. 네트워크 없이 작동하고, 보고서는 저장을 눌러야 파일로 남습니다.</p>
<p>기기에서 받은 TXT는 <b>학교기기_측정결과_모아보기.html</b>을 열어 함께 읽을 수 있습니다. 같은 측정판·자리·계절·화면 크기끼리 묶습니다. 아래의 한 건은 이 PC 측정값이고, 24개와 오류 사례는 파일 처리를 시험하는 데 쓴 가상 자료입니다.</p>
${shots([['이 PC에서 측정한 한 건','devices/local-one'],['가상 입력 24건','devices/sim-24'],['가상 입력 중 잘못된 파일','devices/sim-invalid']])}
${links([['학교 기기 측정 열기','../../학교기기_확장판_성능측정.html'],['측정 결과 모아보기','../../학교기기_측정결과_모아보기.html'],['비교 조건과 한계','devices/README.md'],['결과 비교 '+devices.checks.length+'개 검사','devices/results.json']])}
${links([['장면별 안내','hardware/README.md'],['측정 화면','hardware/summary.png'],['저장 예시','hardware/sample.txt'],['오프라인 시험','hardware/results.json']])}
<p class="muted">확인한 빌드 ${build.hash} · 패키지 모듈 제외 본편 ${(build.bytes/1048576).toFixed(2)} MiB · Vite 번들 및 파일 교체 ${build.seconds}초</p>
${links([['렌더링 원자료',loc('perf')+'/results.json'],['빌드 기록','build.json'],['모델별 렌더 비용','../public/catalog/index.json']])}
</section>
<section id="notes"><div class="number">07　교사 체험 메모</div><h2>다시 해 보고 싶은 순간</h2><p>실명이나 개인 정보를 적지 마세요. 메모는 이 탭에서만 볼 수 있으며 창을 닫으면 사라집니다. 필요한 내용은 선택해서 복사하세요.</p>
<label>처음에 설명이 필요했던 조작이나 길<textarea rows="3" placeholder="예를 들어, 탐험 단서가 나타났을 때 어느 방향으로 갈지"></textarea></label>
<label>쉬는 시간에 다시 해 보고 싶은 활동과 이유<textarea rows="3"></textarea></label>
<label>교사 화면과 TV에서 보완할 점<textarea rows="3"></textarea></label><button id="copy">메모 모아서 선택</button><span id="tip" role="status"></span><textarea id="combined" hidden readonly rows="7" aria-label="모은 메모"></textarea>
</section>
</main><footer>그로잉스타즈 2 · 학교용 로컬 검토본　/　지도 © OpenStreetMap contributors · ODbL　/　경량 자연물 dogfooter · kArchive</footer>
<dialog id="viewer" aria-label="게임 화면 크게 보기"><img alt=""><footer><b></b><a href="" target="_blank">원본 열기</a><button type="button" class="move" aria-label="이전 사진" data-dir="-1">←</button><button type="button" class="move" aria-label="다음 사진" data-dir="1">→</button><button type="button" id="shut">닫기</button></footer></dialog>
<script>
{
const group=document.querySelector('#trio'),video=group.querySelector('video')
const track=group.querySelector('#film-track'),play=group.querySelector('#film-toggle'),out=group.querySelector('output')
const full=group.querySelector('#film-expand')
const stamp=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
function syncFilm(){
 const t=video.currentTime||0
 track.value=t
 out.value=stamp(t)+' / '+stamp(video.duration||Number(track.max))
 track.setAttribute('aria-valuetext',out.value)
 play.textContent=video.paused?'재생':'정지'
 for(const b of group.querySelectorAll('[data-at]'))b.setAttribute('aria-current',String(Math.abs(Number(b.dataset.at)-t)<.3))
}
function revealFilm(){
 if(document.fullscreenElement)return
 const r=group.getBoundingClientRect()
 if(r.height+82<=innerHeight&&(r.top<72||r.bottom>innerHeight))group.scrollIntoView({block:'start',behavior:'instant'})
}
function jump(t){
 video.pause()
 video.currentTime=t
 syncFilm();revealFilm()
}
for(const b of group.querySelectorAll('button[data-pane]'))b.onclick=()=>{
 group.dataset.pane=b.dataset.pane
 for(const a of group.querySelectorAll('button[data-pane]'))a.setAttribute('aria-pressed',String(a===b))
 video.controls=group.dataset.pane==='all'
 syncFilm();revealFilm()
}
for(const b of group.querySelectorAll('[data-at]'))b.onclick=()=>jump(Number(b.dataset.at))
for(const event of ['play','pause','timeupdate','seeked','loadedmetadata'])video.addEventListener(event,syncFilm)
play.onclick=()=>{if(video.paused)video.play().catch(syncFilm);else video.pause()}
track.oninput=()=>jump(Number(track.value))
if(!document.fullscreenEnabled)full.hidden=true
full.onclick=async()=>{
 try{
  if(document.fullscreenElement===group)await document.exitFullscreen()
  else await group.requestFullscreen()
 }catch{full.hidden=true}
}
document.addEventListener('fullscreenchange',()=>{full.textContent=document.fullscreenElement===group?'원래 크기':'전체 화면';revealFilm()})
syncFilm()
}
const pop=document.querySelector('#viewer')
const photos=${JSON.stringify(album)},site=document.querySelector('#photo-site')
const views=[...document.querySelectorAll('#photo-views .photo')]
function showPlace(index){
 const selected=(index+photos.length)%photos.length
 site.selectedIndex=selected
 const group=photos[selected]
 views.forEach((target,i)=>{
   const img=target.querySelector('img')
   target.dataset.full=group.frames[i]
   img.alt=group.label+' · '+target.querySelector('span').textContent
   img.src=group.frames[i]
 })
 document.querySelector('#photo-counter').textContent=(selected+1)+' / '+photos.length
}
site.onchange=()=>showPlace(site.selectedIndex)
for(const b of document.querySelectorAll('[data-place]'))b.onclick=()=>showPlace(site.selectedIndex+Number(b.dataset.place))
showPlace(0)
for(const input of document.querySelectorAll('.compare input'))input.oninput=()=>input.parentElement.style.setProperty('--cut',input.value+'%')
const list=Array.from(document.querySelectorAll('.photo'))
let current=0
function see(n){
 current=(n+list.length)%list.length
 const i=list[current].querySelector('img')
 pop.querySelector('img').src=i.src;pop.querySelector('img').alt=i.alt
 pop.querySelector('b').textContent=i.alt+'　'+(current+1)+' / '+list.length
 pop.querySelector('a').href=i.src
 if(!pop.open)pop.showModal()
}
list.forEach((b,i)=>b.onclick=()=>see(i))
for(const button of pop.querySelectorAll('[data-dir]'))button.onclick=()=>see(current+Number(button.dataset.dir))
pop.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();see(current+(e.key==='ArrowRight'?1:-1))}
})
pop.querySelector('#shut').onclick=()=>pop.close()
pop.addEventListener('click',e=>{if(e.target===pop)pop.close()})
document.querySelector('#copy').onclick=()=>{
 const all=[...document.querySelectorAll('label')].map(x=>x.firstChild.data+'\\n'+x.querySelector('textarea').value).join('\\n\\n')
 const out=document.querySelector('#combined');out.value=all;out.hidden=false;out.select()
 document.querySelector('#tip').textContent=' Ctrl+C를 누르면 복사됩니다.'
}
</script></body></html>`
assert.ok(!/\b(undefined|NaN)\b|\[object Object\]/.test(body),'표시 값이 비어 있습니다.')
for(const path of paths){
 const info=await stat(path);assert.ok(info.isFile()&&info.size>0,path)
}
await writeFile('index.html',body)
await writeFile('report-files.json',JSON.stringify([...paths].sort(),null,2)+'\n')
console.log('검수 자료',paths.size,'개 ·',full?'최종 검사':'1차 검사')
