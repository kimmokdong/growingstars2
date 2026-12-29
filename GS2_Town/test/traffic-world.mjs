// 실제 학생 화면에서 교통 체험 → 공원과 아파트로 이동하고 넓은 시야에서도 중간 지점을 기록한다.
import {chromium} from 'playwright'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {entryIslands} from '../src/town/estateDrive.ts'

const base='http://127.0.0.1:'+(process.env.GS2_PORT||5844),dir='evidence/map-pilot/district/'
const {estates,zones}=JSON.parse(readFileSync(new URL('../src/town/environment.json',import.meta.url),'utf8'))
const gates=Object.keys(zones).filter(k=>k==='envEntry'||/^envBlock.+In$/.test(k))
const tiles=estates.flatMap(e=>e.lots.filter(([kind])=>kind==='entry').map(q=>q.slice(1)))
for(const [x,z,w,d] of entryIslands)tiles.push([x,z,w/2,d/2])
assert.equal(gates.length,12)
mkdirSync(dir,{recursive:true})
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
const browser=await chromium.launch({channel:'chrome',headless:true})
const report={views:[],errors:[]}
try{
 const p=await browser.newPage({viewport:{width:1366,height:768}})
 // 검수 자료를 저장할 때 Vite의 자동 새로고침만 차단한다. 게임의 학급 통신은 그대로 둔다.
 await p.routeWebSocket(url=>url.origin===base.replace('http:','ws:')&&url.searchParams.has('token'),()=>{})
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('request',r=>{
  if(!r.url().includes('/api/pilot8')||r.method()!=='POST')return
  report.bytes=r.postDataBuffer().length
  report.props=r.postDataJSON().props.length
 })
 await p.goto(base+'/pilot8?play=trafficGate&who=s07&qa=1')
 await p.waitForURL('**/student?**')
 await p.locator('[data-pick="continue"]:visible').first().click()
 await p.waitForFunction(()=>window.pilot8,undefined,{timeout:75000})
 await p.getByRole('button',{name:'자유 카메라',exact:true}).click()
 await p.locator('#gs-flight [data-fold]').click()
 const view=async (key,measure=false)=>{
  await p.waitForTimeout(470)
  const v=await p.evaluate(async ({ms,tiles})=>{
    const {town,game}=pilot8,a=town.root.userData,r=game.stage.renderer
    const dt=[],start=performance.now()
    let prev=start,n=r.info.render.frame
    while(prev-start<ms){
     const t=await new Promise(resolve=>requestAnimationFrame(resolve))
     if(r.info.render.frame===n)continue
     n=r.info.render.frame
     dt.push(t-prev);prev=t
    }
    // ‘산책’ 묶음에는 의자와 조명도 있고, 단지 정문의 실제 나무·꽃은 다른 묶음에 있다.
    const plant=['rose','pine','hydrangea','reed','border','lotus']
    const foliage=town.root.children.filter(q=>q.visible&&q.isInstancedMesh&&(q.userData.flora||plant.includes(q.userData.garden))).reduce((s,q)=>s+q.count,0)
    const stray=[]
    town.root.traverseVisible(mesh=>{
     if(!mesh.isInstancedMesh)return
     const {name}=mesh
     if(name!=='풀잎'&&name!=='들꽃'&&!name.startsWith('운정 지피식물')&&mesh.userData.flora!=='grass')return
     const m=mesh.instanceMatrix.array
     for(let i=0;i<mesh.count;i++){
      const x=m[i*16+12],z=m[i*16+14]
      if(tiles.some(([cx,cz,w,d])=>Math.abs(x-cx)<w&&Math.abs(z-cz)<d))stray.push([name,x,z])
     }
    })
    const groundVisible=town.root.getObjectByName('계절에 따라 달라지는 발밑')?.visible
    return {location:document.querySelector('#gs-flight output').textContent,traffic:town.traffic.cars.length,groundVisible,
     tracks:a.lakeTracks,total:a.environment.total,skipped:a.environment.skipped.length,excluded:a.environment.skipped,yards:a.yards,foliage,stray,
     triangles:r.info.render.triangles,calls:r.info.render.calls,
     fps:ms?+(dt.length*1000/(prev-start)).toFixed(1):null}
  },{ms:measure?2100:0,tiles})
  report.views.push({key,...v})
  await p.screenshot({path:dir+'new-'+key+'.jpg',quality:92})
  console.log(key,v.foliage,v.traffic,v.fps)
 }
 const go=k=>p.locator('#gs-flight select').selectOption(k)
 // 8단지 정문은 이전 카메라의 배율을 유지한다. 가까운 상가에서 옮겨 와야 발밑까지 보인다.
 for(const key of ['trafficJunction','trafficSouth','lake','envParkBridge','envParkRink','envParkIsland','envParkMeadow','envParkGrove',...gates.filter(k=>k!=='envEntry'),'envBlock7Bike','envBlock5','envBlockHaesol','envBlockHighpark','envArcade','envEntry','envRose']){
  await go(key)
  await view(key,['envBlock7In','envParkIsland','trafficSouth'].includes(key))
 }
 await p.locator('#gs-flight [data-north]').click()
 await p.keyboard.down('Minus');await p.waitForTimeout(2090);await p.keyboard.up('Minus')
 await view('wide',true)
 await p.keyboard.down('Shift')
 for(const [i,key] of ['a','w','w','d'].entries()){
  await p.keyboard.down(key);await p.waitForTimeout(364);await p.keyboard.up(key)
  await view('tour'+i)
 }
 await p.keyboard.up('Shift')
 await p.keyboard.press('Escape')
 await p.waitForTimeout(470)
 report.returned=await p.evaluate(()=>[pilot8.game.hero.x,pilot8.game.hero.z,pilot8.game.zone,document.querySelector('#gs-flight').hidden])
 assert.equal(report.returned[2],'town')
 assert.ok(report.returned[3])
 assert.equal(report.views[0].skipped,0)
 assert.equal(report.views[0].tracks,2)
 assert.ok(report.views[0].traffic&&report.views[1].traffic)
 assert.ok(report.views.every(v=>v.foliage>0))
 assert.ok(gates.every(key=>report.views.find(v=>v.key===key)?.groundVisible),'정문 근거리 식재가 표시되지 않음')
 assert.deepEqual(report.views.flatMap(v=>v.stray),[],'단지 정문 포장 위에 풀이 남음')
 assert.deepEqual(report.errors,[])
}finally{
 writeFileSync(dir+'walk.json',JSON.stringify(report,null,2))
 await browser.close()
}
