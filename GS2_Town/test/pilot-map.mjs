// v2 실제 편집기 → 수정본 재수입 → 학생과 동일한 createTown 경로. 개인 브라우저 저장소는 사용하지 않는다.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile,readFile} from 'node:fs/promises'

const base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838),out='evidence/map-pilot/'
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
const browser=await chromium.launch({channel:'chrome',headless:true})
const ctx=await browser.newContext({viewport:{width:1440,height:900}})
const errors=[],summary={errors,chrome:browser.version()}
ctx.on('page',p=>{
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
})
const p=await ctx.newPage()
const snap=async name=>{await p.waitForTimeout(300);await p.screenshot({path:out+name+'.png'})}
async function scene(name){
 const packet=await p.evaluate(()=>{
  const packet=review.snapshot()
  localStorage.setItem('gs2.pilot8.game',JSON.stringify(packet))
  return packet
 })
 assert.ok(!/note|field|digs|shops|checked|source|address/.test(JSON.stringify(packet)))
 const page=await ctx.newPage()
 await page.goto(base+'/town/preview.html?room=test&pilot=8')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:30000})
 const results=await page.evaluate(async()=>{
  const {town}=view,{getData,inside}=await import('/src/town/map.ts')
  const {features}=await getData()
  const b=features.find(b=>b.id===642080908)
  const {resolveEdge}=await import('/src/town/pilot.ts')
  const frame=JSON.parse(localStorage.getItem('gs2.pilot8.game')).items.find(b=>b.id===642080908)
  const reversed=b?resolveEdge([...b.xy].reverse(),frame.front):-1
  const reject=b?resolveEdge(b.xy,{...frame.front,n:frame.front.n.map(x=>-x)}):-1
  const center=town.walkable(86,-74,.22)
  const routes=[]
  const start={x:29,z:-3}
  const test=(from,to)=>{
   const steps=town.route(from,to),route={from,to,steps,count:0,blocked:0,road:0,length:0}
   let p=from
   for(const q of steps){
    const n=Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/.05)
    route.length+=Math.hypot(q.x-p.x,q.z-p.z)
    for(let i=0;i<n;i++){
     const x=p.x+(q.x-p.x)*i/n,z=p.z+(q.z-p.z)*i/n
     route.count++
     if(!town.walkable(x,z,.22))route.blocked++
     if(town.roadAt(x,z))route.road++
    }
    p=q
   }
   route.miss=Math.hypot(to.x-p.x,to.z-p.z)
   routes.push(route)
  }
  if(b){
   const f=b.frontage.faces[0],a=b.xy[f.edge],d=b.xy[(f.edge+1)%b.xy.length]
   for(let i=0;i<f.stores.length;i++){
    const t=(i+.5)/f.stores.length
    const end={x:a[0]*t+d[0]*(1-t)+1.58,z:a[1]*t+d[1]*(1-t)}
    test(start,end);test(end,start)
   }
   for(const [x,z] of [[18.1,7.6],[109,-80.6],[132,-79.85],[110,-107]]){
    test(start,{x,z});test({x,z},start)
   }
  }else test({x:86,z:-55},{x:86,z:-87})
  const via=town.route({x:86,z:-55},{x:86,z:-87})
  let wallTests=0,pass=0
  for(const f of features.filter(g=>g.surveyed)){
   for(let x=f.bounds[0];x<f.bounds[2];x+=.4)for(let z=f.bounds[1];z<f.bounds[3];z+=.4){
    if(inside(f.xy,x,z)&&!f.holes?.some(h=>inside(h,x,z))){
     wallTests++
     if(town.walkable(x,z,.22))pass++
    }
   }
  }
  const samples=[]
  for(const [x,z] of [[106,-61],[107,-76.5],[98,-76],[91.93,-68],[94,-78],[81,-91],[100,-66],[99,-63]]){
   view.show({x,z})
   const lids=town.root.children.filter(m=>m.name.startsWith('옥상 · '))
   samples.push({x,z,ids:lids.map(m=>m.name),closed:lids.every(m=>!m.material.transparent&&m.material.depthWrite&&m.geometry.index.count>3)})
  }
  const buildings=features.filter(f=>f.surveyed).map(f=>({id:f.id,number:f.number,levels:f.levels,height:f.height,real:f.surveyed}))
  const draw=view.show({x:95,z:-80},26,48,45,true,2,{x:87,z:-74,streetCheck:true})
  return {buildings,server:town.root.userData.serverCheck,center,pass,wallTests,edgeOpen:town.walkable(91.66,-74),front:b?.frontage,first:b?.xy[0],routes,via,reversed,reject,samples,draw}
 })
 await page.screenshot({path:out+name+'.png'})
 await page.close()
 summary[name]=results
 console.log(name,results.center,results.wallTests,results.pass,results.routes.map(r=>[r.miss,r.blocked,r.road]))
 return results
}
try{
 await p.goto(base+'/pilot8')
 await p.waitForFunction(()=>window.document.querySelector('#mapQuery'))
 await snap('editor')
 const editor=await p.evaluate(()=>{
  if(badStore||Object.keys(edits).length!==Object.keys(review.diff.edits).length)throw Error('시범 수정본 초기화 실패')
  const initial=clone(edits)
  review.show.game=false
  edits={};commit();panel()
  return initial
 })
 await snap('plan-before')
 await p.evaluate(initial=>{edits=initial;commit();panel()},editor)
 await snap('plan-after')
 await p.evaluate(()=>{review.show.game=true;panel();paint()})
 await snap('plan-overlay')
 const baseTown=await scene('baseline8')
 const issue=await p.evaluate(()=>{
  // 8단지 상가의 우선순위, 표시명, 윤곽을 변경하고 필드의 미지 항목과 함께 보관한다.
  const b=byId.get(firstShop),shops=clone(b.shops)
  shops[1].choice='show'
  ;[shops[0],shops[1]]=[shops[1],shops[0]]
  shops[0].display='검수 가게'
  const xy=b.xy.map(([x,z])=>[x+.65,z])
  patch({shops,xy,front:review.remap({...b,front:0},xy),checked:'2026-12-28'})
  fieldEdits={schema:'gs2-field-1',unknownItem:{test:true}}
  store()
  return {simple:review.simple([[1,1],[2,2],[2,1],[1,2]]),front:review.remap({...b,front:0},b.xy.toReversed())}
 })
 assert.ok(!issue.simple&&issue.front!==0)
 await p.reload()
 await p.waitForFunction(()=>document.querySelector('#mapQuery'))
 await snap('editor-change')
 const changed=await scene('changed')
 const drop=p.waitForEvent('download')
 await p.evaluate(()=>download())
 const file=await drop
 const backup=await readFile(await file.path())
 assert.ok(JSON.parse(backup).field.unknownItem.test)
 await p.locator('[data-act="gone"]').click()
 assert.equal(await p.evaluate(()=>marked(byId.get(firstShop)).length),0)
 await snap('editor-removed')
 const removed=await scene('omitted')
 await p.locator('[data-act="gone"]').click()
 const future=JSON.parse(backup)
 future.nextVersion={retained:5}
 const target=await p.evaluate(()=>firstShop)
 future.edits[target].nextStyle='미래 설정'
 await p.locator('#file').setInputFiles({name:'검수.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(future))})
 await p.locator('[data-act="merge"]').click()
 const restored=await scene('restored')
 const saved=await p.evaluate(()=>pack(edits,fieldEdits))
 assert.equal(saved.nextVersion.retained,5)
 assert.equal(saved.edits[target].nextStyle,'미래 설정')
 summary.roundTrip=await p.evaluate(()=>[fieldEdits.unknownItem.test,byId.get(firstShop).checked])
 assert.deepEqual(summary.roundTrip,[true,'2026-12-28'])
 assert.deepEqual(restored.front,changed.front)
 assert.deepEqual(restored.first,changed.first)
 assert.equal(changed.front.faces[0].stores[0][0],'검수 가게')
 assert.equal(changed.front.faces[0].stores[1][0],'운정효태권도장')
 assert.ok(changed.first[0]>baseTown.first[0]+.6&&baseTown.edgeOpen&&!changed.edgeOpen)
 assert.ok(!baseTown.center&&removed.center&&removed.buildings.length===baseTown.buildings.length-1&&!restored.center)
 assert.ok(baseTown.reversed>=0&&baseTown.reject===-1)
 assert.ok(baseTown.routes.length===16)
 for(const r of [baseTown,changed,removed,restored]){
  assert.ok(r.server.ok&&r.server.center===r.center&&r.server.edge===r.edgeOpen)
  assert.ok(!r.pass&&r.wallTests>0)
  assert.ok(r.samples.every(s=>s.closed))
  assert.ok(r.routes.every(q=>q.miss<.01&&!q.blocked&&!q.road))
 }
 assert.deepEqual(errors,[])
 summary.passed=true
}finally{
 await writeFile(out+'integration.json',JSON.stringify(summary,null,2))
 await browser.close()
}
