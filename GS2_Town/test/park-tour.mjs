// 실행 중인 로컬 시범판에서 자유 카메라와 실제 서버에 반영된 조경·보행면을 함께 확인한다.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {tour,tourGroups} from '../src/town/gardenTour.ts'
import {lakeTrail,lakeViews} from '../src/town/lakePlan.ts'
import {playSites,retiredPlay} from '../src/town/playSites.ts'
import {streetPlans} from '../src/town/estateDrive.ts'

const base='http://127.0.0.1:'+(process.env.GS2_PORT||5856)
const dir='evidence/map-pilot/parks/'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const report={views:[],errors:[]}
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 // 동시에 다른 화면을 수정할 때 촬영 중 새로고침되지 않도록 이 창의 개발용 갱신만 멈춘다.
 await page.routeWebSocket(url=>url.origin===base.replace('http:','ws:')&&url.searchParams.has('token'),()=>{})
 page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{
  if(m.type()!=='error')return
  const message=m.text().slice(0,280)
  if(/WebGL|shader|GL_INVALID/i.test(message))report.errors.push(message)
  console.error(message)
 })
 page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/api/pilot8'))report.props=r.postDataJSON().props.length})
 await page.goto(base+'/pilot8?play=envTourBridge-sky&who=s16&qa=1')
 await page.waitForURL('**/student?**')
 await page.locator('[data-pick="continue"]:visible').first().click()
 await page.waitForFunction(()=>window.pilot8,undefined,{timeout:80000})
 const panel=page.locator('#gs-flight')
 await panel.locator('[data-fold]').click()
 report.world=await page.evaluate(({stops,plans})=>{
   const d=pilot8.town.root.userData
   const blocked=Object.entries(stops).filter(([,v])=>!pilot8.town.walkable(v[1],v[2],.24)).map(([k])=>k)
   const conflicts=[]
   let probes=0
   for(const [i,{links}] of plans.entries())for(const [j,[a,b]] of links.entries()){
    const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.58)
    for(let k=0;k<=n;k++){
     const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n
     probes++
     if(!pilot8.town.walkable(x,z,1,true)){conflicts.push([i+1,j,+x.toFixed(2),+z.toFixed(2)]);break}
    }
   }
   // 수목·화단·수생식물의 근경과 원경 모두 실제 잎 좌표와 알파 재질을 검사한다.
   const cards={},rocks=new Set()
   pilot8.town.root.traverse(mesh=>{
    const kind=mesh.userData.garden||mesh.userData.flora
    if(mesh.isInstancedMesh&&!mesh.userData.far&&mesh.geometry.userData.roundedRock)rocks.add(kind||mesh.name)
    if(!kind||!mesh.isInstancedMesh)return
    const uv=mesh.geometry.getAttribute('groveUv')
    if(!uv||uv.count!==mesh.geometry.getAttribute('position').count||!mesh.material.alphaTest)return
    let leaves=0
    for(let i=0;i<uv.count;i++)if(uv.getY(i)<.5||uv.getX(i)>1&&uv.getY(i)<.75)leaves++
    cards[kind]??={}
    cards[kind][mesh.userData.far?'far':'near']=leaves
   })
   const labels=Array.from(document.querySelectorAll('#gs-flight > span'),p=>p.textContent)
   const lake=d.lakeGardens,deckBlocked=[]
   let deckProbes=0
   for(const line of lake.silver.walks)for(let j=1;j<line.length;j++){
    const [x,z]=line[j-1],dx=line[j][0]-x,dz=line[j][1]-z,n=Math.ceil(Math.hypot(dx,dz)*3)
    for(let i=0;i<=n;i++){
     deckProbes++
     const u=x+i*dx/n,v=z+i*dz/n
     if(!pilot8.town.walkable(u,v,.32))deckBlocked.push([u,v])
    }
   }
   return {lake,deckBlocked,deckProbes,playgrounds:d.playgrounds,labels,relocated:d.environment.relocated,cards,rocks:[...rocks],shadowTiles:d.shadowTiles,gardens:d.gardens,parkDoors:d.parkDoors,parking:d.parking,walks:d.courtyards,streets:d.streets,probes,conflicts,blocked,skipped:d.environment.skipped,stats:d.timings}
 },{stops:tour,plans:streetPlans})
 console.log('차로 장애물',report.world.conflicts.length,report.world.conflicts.slice(0,12))
 console.log('서버 충돌체',report.props,'조경 보류',report.world.skipped.length,'주제정원',Object.keys(report.world.gardens).length)
 console.log('도보 시작점 점검',report.world.blocked,'건물 연결',report.world.parkDoors.filter(d=>d.link).length)
 console.log('현관 미연결',report.world.walks.flatMap(c=>c.unlinked))
 const list=panel.locator('select')
 assert.equal(await list.inputValue(),'envTourBridge')
 await panel.locator('[data-next]').click()
 assert.equal(await list.inputValue(),'envTourWind')
 await page.keyboard.press('PageUp')
 assert.equal(await list.inputValue(),'envTourBridge')
 await panel.locator('[data-prev]').click()
 assert.equal(await list.inputValue(),tourGroups.at(-1)[1].at(-1))
 await page.keyboard.press('PageDown')
 assert.equal(await list.inputValue(),'envTourBridge')
 const keys=process.argv.slice(2)
 for(const key of keys.length?keys:Object.keys(tour)){
  await panel.locator('select').selectOption(key,{timeout:12000})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))))
  const stats=await page.evaluate(()=>{
   const {game,town}=pilot8
   const {x,z}=game.hero
   let proxies=0,plants=0,cars=0,imprints=0,stones=0
   town.root.traverseVisible(mesh=>{
    if(mesh.material?.name==='마을 · plantShade')imprints++
    if(!mesh.isInstancedMesh||!mesh.count)return
    if(mesh.userData.far)proxies+=mesh.count
    if(mesh.userData.garden||mesh.userData.flora)plants+=mesh.count
    if(mesh.name.startsWith('주차 차량'))cars+=mesh.count
    if(mesh.geometry.userData.roundedRock)stones+=mesh.count
   })
   const {inspection,detailStats}=town.root.userData
   return {inspection,proxies,plants,cars,stones,imprints,facades:detailStats?.().loaded,view:document.querySelector('#gs-flight output').textContent,student:[x,z],calls:game.stage.renderer.info.render.calls,canWalk:town.walkable(x,z,.24)}
  })
  assert.ok(stats.inspection&&stats.proxies===0,key+' 자유 카메라에 원경 대체 모델이 보임')
  if(key==='envDrive6')assert.ok(stats.plants>0&&stats.cars>0&&stats.imprints>0&&stats.facades>0,'단지의 정밀 모델 또는 그림자 누락')
  if(key==='envLeafStone')assert.ok(stats.stones>0&&stats.imprints>0,'조경석 또는 그림자 누락')
  report.views.push({key,...stats})
  await page.screenshot({path:dir+key+'.jpg',quality:90})
  console.log(key,stats.view,stats.calls)
 }
 await page.keyboard.press('Escape')
 assert.ok(await panel.isHidden())
 assert.equal(await page.evaluate(()=>pilot8.town.root.userData.inspection),false)
 assert.ok(report.world.shadowTiles>0&&report.world.rocks.length===5,'고정 그림자 또는 바위 표면 누락')
 assert.equal(report.props<=24500,true)
 const paired=['oak','birch','sapling','apple','cherry','bush','low','grass','ferns','white','pink','lemon','lilac',
  'pine','reed','lotus','rose','border','hydrangea','stone']
 for(const kind of paired){
  const counts=report.world.cards[kind]
  assert.ok(counts?.near&&counts.far,kind+' 근경 또는 원경 리프카드 누락')
 }
 for(const kind of ['bed','arch','light','shade','planter','pots','post'])
  assert.ok(report.world.cards[kind]?.near,kind+' 부속 식물 누락')
 console.log('호수공원 데크',report.world.lake.silver.length,'m',report.world.deckProbes,'지점 검사',report.world.deckBlocked.slice(0,5))
 assert.deepEqual(report.world.deckBlocked,[])
 assert.ok(report.world.lake.silver.platforms>=4&&report.world.lake.silver.beds.every(n=>n>500))
 assert.ok(report.world.lake.rose.count>400&&report.world.lake.butterfly.flowers>1500)
 assert.deepEqual(report.world.skipped,[])
 assert.equal(report.world.streets.length,12)
 assert.ok(report.world.streets.every(s=>s.entries>0&&s.cars>=25))
 assert.deepEqual(report.world.conflicts,[])
 assert.equal(report.world.walks.length,12)
 assert.deepEqual(report.world.playgrounds,playSites)
 for(const {name} of Object.values(playSites))assert.ok(report.world.labels.includes(name),name+' 위치 표시 누락')
 assert.ok(!report.world.walks[6].sites.some(([x,z,,j])=>j===1&&retiredPlay(x,z)),'철거한 자리에 자동 놀이터가 다시 생김')
 assert.ok(report.world.walks.every(c=>c.gardens>0&&c.parkingLinks>0&&c.linked===c.doors))
 assert.equal(Object.keys(report.world.gardens).length,18)
 assert.ok(Object.values(report.world.gardens).every(p=>p.link))
 assert.equal(report.world.parkDoors.length,8)
 assert.ok(report.world.parkDoors.every(p=>p.link))
 assert.ok(report.world.parking.estates.cars>=140&&report.world.parking.public.cars>=800)
 assert.deepEqual(report.world.blocked,[])
 assert.deepEqual(report.errors,[])
 assert.ok(report.views.every(v=>v.canWalk&&v.student[0]===report.views[0].student[0]&&v.student[1]===report.views[0].student[1]))
 if(!keys.length){
  // 자유 카메라 단독 이동과 학생을 옮기는 명시적인 걷기 전환을 구별한다.
  await page.locator('[data-pilot-bar] button').filter({hasText:'자유 카메라'}).click()
  await list.selectOption(lakeTrail[0][0])
  await panel.locator('[data-walk]').click()
  const book=page.locator('.lake-pass')
  await book.waitFor({state:'visible',timeout:5000})
  report.stamps=[]
  for(const [i,[id,name]] of lakeTrail.entries()){
   await book.locator('b').filter({hasText:name}).waitFor({state:'visible',timeout:4000})
   const [,x,z]=lakeViews[id]
   const distance=await page.evaluate(([x,z])=>Math.hypot(pilot8.game.hero.x-x,pilot8.game.hero.z-z),[x,z])
   assert.ok(distance<.4,name+' 도보 시작 위치가 밀림')
   if(i===2)await page.screenshot({path:dir+'lake-stamp.jpg',quality:90})
   await book.getByRole('button',{name:'도장 찍기'}).click({timeout:3000})
   report.stamps.push(name)
   if(i+1<lakeTrail.length)await book.locator('button').click({timeout:3000})
  }
  assert.equal(await book.locator('button').innerText(),'호수공원 산책 완료 ✓')
  const links=tourGroups.map(([label,ids])=>`<a href="#${ids[0]}">${label}</a>`).join('')
  const sections=tourGroups.map(([label,ids])=>{
   const cards=ids.map(k=>`<article><a href="${k}.jpg"><img loading="lazy" width="1280" height="720" src="${k}.jpg" alt="${tour[k][0]}"></a>
    <footer><b>${tour[k][0]}</b><a href="${base}/pilot8?play=${k}-sky" target="_blank" rel="noopener">카메라 ↗</a></footer></article>`)
   return `<section id="${ids[0]}"><h2>${label} <small>${ids.length}</small></h2><div>${cards.join('')}</div></section>`
  })
  writeFileSync(dir+'index.html',`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>운정 산책 지도 · 자유 카메라</title><style>
   body{font:16px/1.6 "Malgun Gothic",sans-serif;margin:0;background:#f4f4eb;color:#163e38}
   main{max-width:1480px;margin:auto;padding:3vw}h1{font-size:clamp(30px,4vw,54px);letter-spacing:-2px;margin:0}
   p{margin:.4em 0;color:#4d6659}h2{margin:2em 0 .6em}small{color:#438572}
   div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr));gap:20px}
   nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:1.3em}section{scroll-margin-top:1.5em}
   nav a{border:1px solid #bcd2c7;border-radius:18px;padding:6px 14px;background:white;text-decoration:none;font-weight:bold;font-size:14px}
   nav a:hover,nav a:focus{background:#1d5c4d;color:white}
   article{background:white;border-radius:16px;overflow:hidden;box-shadow:0 3px 14px #234d4015}
   img{display:block;width:100%;height:auto}a{color:#1c654e;text-underline-offset:4px}footer{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:14px}
   footer a{font-weight:bold;background:#dff0dd;border-radius:20px;padding:5px 12px;font-size:14px;white-space:nowrap;text-decoration:none}
   footer a:hover,footer a:focus{background:#1d5c4d;color:white}
  </style><main><h1>운정 산책 지도</h1><p>사진을 누르면 원본이 열립니다. 로컬 검수 서버를 켜고 카메라를 누르면 그 자리에서 둘러볼 수 있습니다.</p>
  <p>게임 속 조경과 시설 배치는 실제 현장과 다를 수 있습니다.</p><nav aria-label="검수 항목 바로가기">${links}</nav>${sections.join('')}</main></html>`)
 }
}finally{
 writeFileSync(dir+'report.json',JSON.stringify(report,null,2))
 await browser.close()
}
