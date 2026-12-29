// 두 가상 학생이 같은 차를 보는지, 실제 키 입력으로 대기·제동·교실 복귀가 되는지 확인한다.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const base='http://127.0.0.1:'+(process.env.GS2_PORT||5843),dir='evidence/map-pilot/traffic/'
mkdirSync(dir+'frames',{recursive:true})
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
const browser=await chromium.launch({headless:true,channel:'chrome'})
const viewport={width:1366,height:768},errors=[],proof={errors},frames=[]
async function open(start,who){
 const page=await browser.newPage({viewport})
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(base+'/pilot8?play='+start+'&qa=1&who='+who)
 await page.waitForURL('**/student?**')
 await page.locator('[data-pick="continue"]:visible').first().click()
 await page.waitForFunction(()=>window.pilot8,undefined,{timeout:65000})
 return page
}
try{
 const q=await open('trafficShops','s08'),p=await open('trafficGate-sky','s07')
 const shot=async name=>p.screenshot({path:dir+name+'.jpg',quality:92})
 const state=(page=p)=>page.evaluate(()=>{
  const {game,town}=pilot8,h=game.hero
  return {x:h.x,z:h.z,zone:game.zone,tip:game.roadTip,sit:game.me.sit,returnNo:game.me.returnNo,warp:game.me.warp,
    latest:game.me.latest,...town.traffic.state}
 })
 const wait=async(t,w=300,local=false)=>p.waitForFunction(([t,w,local])=>{
  const state=pilot8.town.traffic.state
  const ms=local?state.t:state.time%32000
  return ms>=t&&ms<t+w
 },[t,w,local],{timeout:40000})
 const session=await p.context().newCDPSession(p)
 session.on('Page.screencastFrame',({data,metadata,sessionId})=>{
   session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
   if(frames.length&&metadata.timestamp-frames.at(-1).at<.060)return
   const file='f'+frames.length+'.jpg'
   writeFileSync(dir+'frames/'+file,Buffer.from(data,'base64'))
   frames.push({file,at:metadata.timestamp})
 })
 const camera=key=>p.locator('#gs-flight select').selectOption(key)
 await camera('trafficJunction')
 await wait(2250,1800)
 await session.send('Page.startScreencast',{format:'jpeg',quality:88})
 await shot('junction')
 const both=await Promise.all([state(),state(q)])
 proof.clockSkewMs=Math.abs(both[0].time-both[1].time)
 assert.ok(proof.clockSkewMs<180)
 await wait(5100)
 await camera('trafficEntry');await p.waitForTimeout(480);await shot('entrance')
 await wait(8300)
 await camera('trafficShops');await p.waitForTimeout(540);await shot('shops')
 await wait(11500)
 await camera('trafficJunction');await p.waitForTimeout(900);await shot('east')
 await wait(15100)
 await camera('trafficGate');await p.waitForTimeout(580);await shot('school')
 await wait(17200)
 await p.keyboard.press('Escape')
 await p.keyboard.down('Space')
 await p.waitForTimeout(1300)
 proof.wait=await state();await shot('red')
 assert.ok(!proof.wait.walk&&proof.wait.x>63&&proof.wait.x<63.6)
 await wait(22250,190);await shot('green')
 await p.waitForTimeout(1650)
 await p.keyboard.up('Space')
 proof.arrive=await state();await shot('across')
 assert.ok(proof.arrive.x>70.9&&proof.arrive.zone==='town')
 await wait(26000)
 assert.ok(await p.evaluate(()=>pilot8.jump({x:62.5,z:-45})))
 // 한빛 산책로의 차량은 교문과 다른 시각에 움직인다.
 await wait(3400,120,true)
 await p.keyboard.down('d')
 await p.waitForTimeout(710)
 await p.keyboard.up('d')
 await p.waitForFunction(()=>pilot8.town.traffic.state.hold==='brake',undefined,{timeout:2100})
 await p.waitForTimeout(330)
 proof.brake=await state()
 const other=await state(q)
 assert.equal(proof.brake.hold,'brake')
 assert.equal(other.hold,'brake')
 assert.deepEqual(other.lanes,proof.brake.lanes)
 assert.deepEqual(Object.keys(other.lanes),['0'])
 const lanes=()=>p.evaluate(()=>pilot8.town.traffic.cars.filter(c=>c.line===0||c.line===1).map(c=>[c.line,c.slot,c.x,c.z]))
 const a=await lanes()
 await p.waitForTimeout(260)
 const b=await lanes()
 proof.separation=a.flatMap(([id,i,x,z])=>{
   const car=b.find(c=>c[0]===id&&c[1]===i)
   return car?[[id,Math.hypot(x-car[2],z-car[3])]]:[]
 })
 assert.ok(proof.separation.some(([i,d])=>i===0&&d===0))
 assert.ok(proof.separation.some(([i,d])=>i===1&&d>.1))
 await shot('brake')
 await p.keyboard.down('a');await p.waitForTimeout(720);await p.keyboard.up('a')
 await p.waitForTimeout(220)
 assert.equal((await state()).hold,'')
 await p.evaluate(()=>pilot8.jump({x:62.5,z:-45}))
 await wait(23000,1600)
 await wait(5700,120,true)
 await p.keyboard.down('d');await p.waitForTimeout(446);await shot('risk')
 await p.waitForTimeout(375);await p.keyboard.up('d')
 await p.waitForFunction(()=>pilot8.game.zone==='class',undefined,{timeout:4000})
 await p.waitForTimeout(1200)
 await shot('awake')
 await p.waitForTimeout(2100)
 proof.after=await state()
 assert.equal(proof.after.returnNo,proof.wait.returnNo+1)
 assert.equal(proof.after.warp,proof.wait.warp+1)
 assert.equal(proof.after.sit,true)
 assert.equal((await state(q)).zone,'town')
 await session.send('Page.stopScreencast')
 assert.deepEqual(errors,[])
 writeFileSync(dir+'frames/frames.txt',frames.map((f,i)=>'file '+f.file+'\nduration '+(frames[i+1]?frames[i+1].at-f.at:.4)).join('\n'))
 const ff=spawnSync('ffmpeg',['-loglevel','error','-y','-f','concat','-i',dir+'frames/frames.txt','-vf','fps=24,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','21','-movflags','+faststart',dir+'walk.mp4'],{windowsHide:true})
 assert.equal(ff.status,0,String(ff.stderr))
 console.log('신호 대기, 횡단, 급정지, 복귀 통과',frames.length,proof.clockSkewMs)
}finally{
 writeFileSync(dir+'play.json',JSON.stringify(proof,null,2))
 await browser.close()
}
