// 실제 학생판의 점선 경계, 도로, 물가, 메뉴 및 렌더링을 검사한다. 서버는 로컬 시연 반만 허용한다.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838),out='evidence/map-pilot/'
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
const browser=await chromium.launch({headless:true,channel:'chrome'})
const viewport={width:1366,height:768},p=await browser.newPage({viewport}),errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
const fish=process.argv.includes('--fish')
try{
 await p.goto(base+'/pilot8?play='+(fish?'school':'brook')+'&qa=1',{waitUntil:'domcontentloaded'})
 await p.waitForURL('**/student?**')
 if(process.env.GS2_QA)await p.goto(p.url()+'&who='+process.env.GS2_QA)
 await p.locator('[data-pick="continue"]:visible').first().click({timeout:15000})
 await p.waitForFunction(()=>window.pilot8,undefined,{timeout:45000})
 await p.waitForTimeout(900)
 if(fish)await fishing()
 else if(process.argv.includes('--compare'))await compare()
 else await district()
 assert.deepEqual(errors,[])
}finally{await browser.close()}

async function district(){
 const r=await p.evaluate(async()=>{
  const {game,town,stops}=pilot8
  const {inside,getData,brookDeck}=await import('/src/town/map.ts')
  const {features,boundary}=await getData()
  const buildings=features.filter(f=>f.layer==='building'&&inside(boundary,(f.bounds[0]+f.bounds[2])/2,(f.bounds[1]+f.bounds[3])/2))
  const apt=buildings.filter(f=>f.kind==='apartments')
  const stores=buildings.filter(b=>b.plaza||b.id===642080908)
  const signs=stores.map(b=>({id:b.id,name:b.plaza?.title||b.name,levels:b.levels,labels:b.plaza?
    [b.plaza,...(b.plaza.sides||[])].flatMap(f=>[...f.shops.map(p=>p[0]),...(b.levels>1?f.upstairs:[])]):b.frontage.faces[0].stores.map(p=>p[0])}))
  const gl=game.stage.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  const probes=[
   ['7단지 안길',18,-98,true,false],['8단지 안길',90,-96,true,false],['8단지 골목',124,-150,true,false],
   ['한빛로와 안길 교차점',68,-96,false,true],['와석순환로',-27,-172,false,true],
   ['지정 횡단보도',67,-31.97,true,false],['새 데크',brookDeck.x,brookDeck.z,true,false],
   ['소리천 데크',584.6,-133,true,false],['실개천',114,brookDeck.z,false,false],
   ['815동 내부',110,-66,false,false],['점선 바깥',0,-2000,false,false]
  ].map(([name,x,z,walk,road])=>({name,x,z,walk,road,ok:town.walkable(x,z)===walk&&town.roadAt(x,z)===road}))
  const routes=[]
  for(const key of ['brook','8','station','shops','cinema','mart','lake','fountain','park']){
   const home=stops.school[1],goal=stops[key][1]
   for(const [a,b] of [[home,goal],[goal,home]]){
    const t=performance.now(),path=town.route(a,b)
    let prev=a,blocked=0,traffic=0,distance=0
    for(const q of path){
     const dist=Math.hypot(q.x-prev.x,q.z-prev.z)
     distance+=dist
     for(let j=0;j<=dist;j+=.08){
      const x=prev.x+(q.x-prev.x)*j/(dist||1),z=prev.z+(q.z-prev.z)*j/(dist||1)
      if(!town.walkable(x,z,.2))blocked++
      if(town.roadAt(x,z))traffic++
     }
     prev=q
    }
    routes.push({key,out:a===home,count:path.length,elapsed:Math.round(performance.now()-t),distance:Math.round(distance),blocked,traffic,miss:Math.hypot(prev.x-b.x,prev.z-b.z)})
   }
  }
  return {boundary:boundary.length,buildings:buildings.length,apartments:apt.length,
    bad:apt.filter(f=>f.levels!==5||f.height!==13.5).length+stores.filter(f=>f.levels>5).length,
    misclassified:apt.filter(f=>!f.number||/오피스텔/.test(f.number)).map(f=>f.id),
    shops:stores.length,labels:signs.flatMap(f=>f.labels).length,signs,
    alleys:features.filter(f=>f.kind==='alley'&&inside(boundary,...f.xy[0])).length,probes,routes,
    gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'미확인'}
 })
 const frames=[]
 for(const k of ['8','front','back','station','shops','cinema','mart','lake','fountain','park','school','brook']){
  await p.evaluate(k=>pilot8.jump(pilot8.stops[k][1]),k)
  await p.waitForTimeout(620)
  if(k!=='brook')await p.screenshot({path:out+'full-'+k+'.jpg',quality:92})
  const sample=await p.evaluate(async k=>{
   const {town,game}=pilot8,times=[]
   const frame=()=>new Promise(requestAnimationFrame)
   let prev=await frame()
   for(let i=0;i<180;i++){const t=await frame();times.push(t-prev);prev=t}
   const {calls,triangles}=game.stage.stats
   return {k,x:game.hero.x,z:game.hero.z,silhouette:town.silhouette.active,calls,triangles,
     fps:Math.round(10000*times.length/times.reduce((a,b)=>a+b,0))/10,
     p95:+times.sort((a,b)=>a-b)[170].toFixed(2),over33:times.filter(t=>t>1000/30).length}
  },k)
  frames.push(sample)
 }
 await writeFile(out+'full-results.json',JSON.stringify({...r,browser:browser.version(),viewport,frames,errors},null,2))
 console.table(r.routes);console.table(frames)
 assert.ok(!r.signs.some(b=>b.labels.some(label=>/혼술|업소명없음|마약혼밥|태닝|저스트탠/.test(label))))
 assert.deepEqual(r.misclassified,[])
 assert.ok(!r.bad&&r.probes.every(q=>q.ok),JSON.stringify(r.probes.filter(q=>!q.ok)))
 assert.ok(!frames[1].silhouette&&frames[2].silhouette)
 assert.ok(r.routes.every(q=>!q.blocked&&!q.traffic&&q.miss<.01))
}

// 같은 48도 카메라와 같은 좌표에서 기존 지도와 확장 지도를 비교한다.
async function compare(){
 await p.keyboard.press('m')
 await p.locator('[data-pick="districts"]:visible').first().click()
 await p.waitForTimeout(500)
 await p.screenshot({path:out+'full-atlas.jpg',quality:92})
 for(const variant of ['original','8']){
  await p.goto(base+'/town/preview.html?room=test&pilot='+variant)
  await p.waitForFunction(()=>window.frame,undefined,{timeout:40000})
  for(const [name,x,z,span,u,v] of [
    ['street',93,-74,23,87,-74],['whole',110,-72,65,114,-86],['market',526,-564,28,518,-570]
  ]){
   await p.evaluate(([x,z,span,u,v])=>view.show({x,z},span,48,45,true,2,{x:u,z:v,streetCheck:span<32}),[x,z,span,u,v])
   await p.waitForTimeout(350)
   await p.screenshot({path:out+'full-'+name+'-'+variant+'.jpg',quality:94})
  }
 }
}

async function fishing(){
 const read=()=>p.evaluate(()=>__gs2.read())
 const shot=k=>p.screenshot({path:out+'full-'+k+'.jpg',quality:92})
 console.log('start',await p.evaluate(()=>[pilot8.game.nav.target,pilot8.game.nav.path.length]))
 const start=Date.now()
 const result={route:[],fish:[]}
 await p.keyboard.down('Space')
 try{
 while(Date.now()-start<65000){
 const q=await read(),{x,z}=q.hero
 result.route.push([Date.now()-start,x,z,q.point])
 if(Math.hypot(x-111.2,z+187.7)<.7)break
 if(result.route.length%10===0)console.log('go',x,z)
 if(result.route.length===24)await shot("alley")
 await p.waitForTimeout(480)
 }
 }finally{await p.keyboard.up('Space')}
 assert.ok(Math.hypot(result.route.at(-1)[1]-111.2,result.route.at(-1)[2]+187.7)<.7)
 await p.waitForTimeout(500);await shot('brook');console.log('arrive',result.route.at(-1))
 const phase=async(name,age=0)=>{await p.waitForFunction(([name,age])=>{const t=__gs2.read().trial;return t?.phase===name&&t.age>=age},[name,age],{timeout:9000});result.fish.push(name)}
 const press=()=>p.keyboard.press('e')
 await press();await phase('aim');await shot('fish')
 await p.locator('[data-pool="0"]').click();await press();await phase("wait",.39);await shot('cast')
 await phase("bite");await press();await phase('reel')
 let held=false,t=Date.now()
 try{
 while(Date.now()-t<22000){
  const s=(await read()).trial
  if(s.phase==='watch')break
  if(s.phase!=='reel')throw Error(s.phase)
  const need=!s.resist&&s.tension<.83
  if(held!==need){if(need)await p.keyboard.down('e');else await p.keyboard.up('e');held=need}
  await p.waitForTimeout(58)
 }
 }finally{await p.keyboard.up('e')}
 await phase("watch",1.6);await shot('catch');await press();await phase("release",.22);await shot("release")
 await p.waitForFunction(()=>{const s=__gs2.read();return !s.activity&&s.bag.includes('fish')},{},{timeout:7500})
 result.book=(await read()).catchBook
 console.log('finish',result.fish,result.book)
 await writeFile(out+'full-fishing.json',JSON.stringify(result,null,2))
}
