// 전체맵 시연 반에서만 카메라 위치, 실제 이동, 복귀와 시야별 렌더링 간격을 검사한다.
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838),out='evidence/map-pilot/'
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
const browser=await chromium.launch({headless:true,channel:'chrome'})
const viewport={width:1366,height:768},p=await browser.newPage({viewport})
const results={errors:[],viewport,frames:[],points:{}}
p.on('pageerror',e=>results.errors.push(e.message))
const snap=async name=>{
 await p.waitForTimeout(310)
 const state=await p.evaluate(()=>({
   x:pilot8.game.hero.x,z:pilot8.game.hero.z,flight:!!pilot8.game.flightFrame,
   view:document.querySelector('#gs-flight output').value
 }))
 results.points[name]=state
 await p.screenshot({path:out+'full-fly-'+name+'.jpg',quality:92})
 return state
}
const measure=async name=>{
 const sample=await p.evaluate(async()=>{
   const times=[],next=()=>new Promise(requestAnimationFrame)
   let prev=await next()
   for(let k=0;k<135;k++){const now=await next();times.push(now-prev);prev=now}
   const {calls,triangles}=pilot8.game.stage.renderer.info.render
   return {fps:+(1000*times.length/times.reduce((a,b)=>a+b,0)).toFixed(1),p95:+times.sort((a,b)=>a-b)[128].toFixed(2),
     over33:times.filter(t=>t>1000/30).length,calls,triangles}
 })
 results.frames.push({name,...sample})
}
const key=async(code,ms)=>{await p.keyboard.down(code);await p.waitForTimeout(ms);await p.keyboard.up(code)}
const jump=id=>p.locator('#gs-flight select').selectOption(id)
try{
 await p.goto(base+'/pilot8?play=sky&qa=1',{waitUntil:'domcontentloaded'})
 await p.waitForURL('**/student?**')
 await p.goto(p.url()+'&who=s09')
 await p.locator('[data-pick="continue"]:visible').first().click({timeout:13000})
 await p.waitForFunction(()=>window.pilot8&&pilot8.game.flightFrame,undefined,{timeout:60000})
 await p.waitForTimeout(500)
 const start=await snap('start')
 assert.ok(start.flight)
 await jump('split')
 const road=await snap('road')
 await p.keyboard.down('Shift');await key('KeyW',550);await p.keyboard.up('Shift')
 const move=await snap('move')
 assert.ok(Math.abs(parseInt(move.view.split(',')[1])-parseInt(road.view.split(',')[1]))>30)
 await p.locator('#gs-flight canvas').click({position:{x:130,y:32}})
 await p.locator('#gs-flight [data-top]').click()
 const map=await snap('map')
 assert.ok(map.view.endsWith('90°')&&map.view!==move.view)
 await p.mouse.move(545,410);await p.mouse.down();await p.mouse.move(660,343,{steps:6});await p.mouse.up()
 await p.mouse.wheel(0,-240);await key('KeyF',360);await key('KeyQ',320)
 assert.notEqual((await snap('drag')).view,map.view)
 await p.locator('#gs-flight [data-north]').click()
 await jump('shops')
 await p.waitForTimeout(600);await measure('야당역 상가')
 await p.keyboard.down('Shift');await p.keyboard.down('KeyA')
 await measure('고속 이동');await p.keyboard.up('KeyA');await p.keyboard.up('Shift')
 await jump('fire');await snap('fire')
 await jump('church');await snap('church')
 await jump('gate479402234');await snap('gate')
 await jump('shops')
 for(let i=0;i<5;i++)await p.locator('#gs-flight [data-minus]').click()
 await snap('wide');await measure('상가 최대 광각')
 await p.locator('#gs-flight [data-home]').click()
 await p.keyboard.press('Escape')
 const back=await snap('back')
 assert.ok(!back.flight)
 assert.ok(Object.values(results.points).every(p=>p.x===start.x&&p.z===start.z))
 await key('KeyS',450)
 const end=await snap('walk')
 assert.ok(Math.hypot(end.x-start.x,end.z-start.z)>.45)
 await p.locator('[data-pilot-bar] button',{hasText:'자유 카메라'}).click({timeout:5000})
 assert.ok((await snap('again')).flight)
 await p.locator('#gs-flight [data-exit]').click()
 assert.ok(!(await snap('resume')).flight)
 assert.deepEqual(results.errors,[])
 console.table(results.frames)
 console.log(start,back,end)
}finally{
 await writeFile(out+'flight.json',JSON.stringify(results,null,2))
 await browser.close()
}
