// 실행 중인 시범판에서 자유 카메라 순회 후 GPU 버퍼 잔류와 정지 상태를 확인한다.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const base='http://127.0.0.1:'+(process.env.GS2_PORT||5856)
const browser=await chromium.launch({channel:'chrome',headless:true})
const stops=['envDrive6','envDrive1','envDrive2','envDrive9','envDrive11','envDrive12','envTourWind',
 'envHouseCraft','envCarEast','envCarWest','envHouseCloud','envTourBridge']
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 await page.routeWebSocket(url=>url.origin===base.replace('http:','ws:')&&url.searchParams.has('token'),()=>{})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.on('console',message=>{
  if(/GL_INVALID|WebGL: INVALID|WebGL.*CONTEXT_LOST|shader error/i.test(message.text()))errors.push(message.text())
 })
 await page.goto(base+'/pilot8?play=envTourBridge-sky&room=traffic&who=s23&qa=1')
 await page.waitForURL('**/student?**')
 await page.locator('[data-pick="continue"]:visible').first().click()
 await page.waitForFunction(()=>window.pilot8?.town.root.userData.inspection,undefined,{timeout:90000})
 const measure=async key=>{
  if(key)await page.locator('#gs-flight select').selectOption(key)
  const stats=await page.evaluate(async()=>{
   for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)
   const {town,game}=pilot8
   const {memory,render}=game.stage.renderer.info
   let plants=0,proxies=0
   town.root.traverseVisible(mesh=>{
    if(!mesh.isInstancedMesh||!mesh.count)return
    if(mesh.userData.garden||mesh.userData.flora)plants+=mesh.count
    if(mesh.userData.far)proxies+=mesh.count
   })
   return {...memory,frame:render.frame,plants,proxies}
  })
  assert.equal(stats.proxies,0,(key??'정지 중')+' 원경 대체 모델 검출')
  return stats
 }
 const start=await measure('envTourBridge')
 assert.ok(start.plants>0)
 console.log('시작',start)
 for(let i=1;i<=2;i++){
  for(const stop of stops.slice(0,-1))await measure(stop)
  const end=await measure('envTourBridge')
  console.log(i+'회 순회 후',end)
  assert.equal(end.plants,start.plants,'복귀 시 원본 식재 수가 달라짐')
  // 최근 구역 전용 버퍼 128개와 순회 중 최초로 사용한 공용 모델을 허용한다.
  assert.ok(end.geometries<=start.geometries+320,'화면 밖 지오메트리가 계속 누적됨')
 }
 const idle=await measure()
 let last=idle.frame
 for(let i=1;i<=3;i++){
  await page.waitForTimeout(5000)
  const current=await measure()
  console.log('정지 '+i*5+'초',current)
  assert.ok(current.frame>last,'정지 중 렌더링 중단')
  last=current.frame
  assert.equal(current.plants,idle.plants)
  assert.ok(current.geometries<=idle.geometries+16,'정지 중 지오메트리 누적')
  assert.ok(current.textures<=idle.textures+4,'정지 중 텍스처 누적')
 }
 await page.keyboard.press('Escape')
 await page.waitForFunction(()=>!pilot8.town.root.userData.inspection)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
