import { chromium } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { read, waitState, screenDir, hold, delay } from './driver.mjs'

// node test/encounter.mjs view|play|casual|ruler|touch|portrait|clean|retry|boss|switch|cover|cover-portrait [1 2 3 4 5]
// 전용 개발 페이지의 일반 키보드·터치 입력만 쓴다. QA 브리지로는 결과만 읽는다.
const base='http://127.0.0.1:5304'
const health=await (await fetch(base+'/api/health',{redirect:'error'})).json()
assert.equal(health.port,5304)
assert.ok(health.dev && health.app==='gs2-town')
const [mode='view',...ids]=process.argv.slice(2)
const destinations=ids.length ? ids.map(Number) : [1,2,3,4,5]
assert.ok(destinations.every(n=>n>0&&n<=5&&Number.isInteger(n)))
const dir=fileURLToPath(new URL('../evidence/encounters/',import.meta.url))
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']})
const tall=mode==='portrait'||mode==='cover-portrait'
const tablet=mode==='touch'||tall
const viewport=tall?{width:768,height:1024}:tablet?{width:1024,height:768}:{width:1366,height:768}
const p=await browser.newPage({viewport,hasTouch:tablet,reducedMotion:tall?'reduce':'no-preference'})
const report={health,version:browser.version(),mode,viewport,errors:[],warnings:[],sessions:[],screens:[],start:new Date()}
// 여러 기능을 병행 작업해도 이미 시작한 한 판은 같은 코드로 끝낸다.
// 전용 연습 페이지에서 개발 서버의 소스 갱신만 다음 접속으로 미룬다.
report.deferredUpdates=0
await p.routeWebSocket(/^ws:\/\/127\.0\.0\.1:\d+\/\?token=/,socket=>{
  const server=socket.connectToServer()
  server.onMessage(msg=>{
    if(typeof msg==='string' && /^\{"type":"(full-reload|update)"/.test(msg)){report.deferredUpdates++;return}
    socket.send(msg)
  })
})
p.on('console',c=>{
  if(c.type()==='error'){report.errors.push(c.text());console.error(c.text().slice(0,380))}
  if(c.type()==='warning'&&!report.warnings.includes(c.text()))report.warnings.push(c.text().slice(0,240))
})
p.on('pageerror',e=>{if(report.errors.length<15){report.errors.push(e.stack);console.error(e.stack)}})
p.on('response',r=>{if(r.status()>=400)console.warn(r.status(),r.url())})
const save=()=>writeFile(dir+mode+'-'+destinations.join('')+'.json',JSON.stringify(report,null,2))
let result
const capture=async(label,ms=0)=>{
  if(ms)await delay(ms)
  const name=mode+'-'+result.arena+'-'+label+'.png'
  await p.screenshot({path:dir+name,timeout:10000})
  report.screens.push(name)
}
const compact=s=>({hero:s.hero,trial:s.trial,stats:s.stats})
const show=async()=>{
  const first=await waitState(p,s=>s.trial?.elapsed>.22,6000)
  result.start=compact(first)
  await capture('start')
  const phase=await waitState(p,s=>s.trial?.enemies?.some(e=>e.phase==='signal'&&e.age>.32),8500)
  result.signal=compact(phase)
  await capture('signal')
  const rolling=await waitState(p,s=>s.trial?.enemies.some(e=>e.phase==='rush'&&e.progress>.26),4200)
  result.rush=compact(rolling)
  await capture('rush')
  const b=await read(p)
  console.log('예고',result.arena,phase.trial.threat.pattern,b.trial.enemies.map(e=>e.kind),b.stats.calls,b.stats.triangles)
}
const touch=tablet ? await p.context().newCDPSession(p) : null
async function press(key) {
  if (!tablet) return p.keyboard.press(key)
  const id={j:'attack',k:'dodge',u:'skill'}[key]
  const b=await p.locator('#s-'+id).boundingBox()
  assert.ok(b)
  await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
}
async function approach(dx,dz,ms) {
  if(!tablet) {
    const up=await hold(p,screenDir(dx,dz))
    await delay(ms)
    return up()
  }
  const b=await p.locator('#s-stick').boundingBox()
  assert.ok(b)
  const at={x:b.x+b.width/2,y:b.y+b.height/2,id:14}
  const unit=b.width*.36/(Math.hypot(dx,dz)*Math.SQRT2)
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[at]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...at,x:at.x+(dx-dz)*unit,y:at.y+(dx+dz)*unit}]})
  await delay(ms)
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
}
// 반복 입력은 키보드, 지도 활동과 분리된 연습 페이지에서도 플레이어와 같은 방식으로만 보낸다.
async function play() {
  const start=Date.now()
  const patterns=new Set(), waves=new Set()
  result.hits=[]
  result.keys={j:0,k:0,u:0}
  result.start=compact(await read(p))
  let slash=false,spell=false,captured=false,bonus=false,last,damage=0,epoch=0
  if (mode==='retry') {
    const fail=await waitState(p,s=>s.trial?.losing,85000)
    result.failed=compact(fail)
    await capture('again',130)
    const restart=await waitState(p,s=>s.trial?.retries===1)
    result.restarted=compact(restart)
    assert.equal(restart.hero.hp,100)
    assert.equal(restart.trial.damage,0)
    assert.equal(restart.trial.shots.length,0)
    assert.equal(restart.trial.skill,0)
  }
  const s=await waitState(p,q=>q.trial?.threat?.timeLeft>.36,8000)
  await capture('first')
  const first=s.trial.threat
  if(first.pattern==='leap') {
    await waitState(p,q=>q.trial?.threat?.impactIn<.21,3200)
    await press('k');result.keys.k++
    await capture('dodge',98)
    await delay(285)
  }
  while(Date.now()-start<170000) {
    const q=await read(p)
    if (!q.trial) break
    const t=q.trial, h=q.hero
    assert.equal(t.arena,result.arena)
    if (t.won) {
      result.outcome=compact(q)
      await capture('victory',130)
      break
    }
    if (t.losing||t.intermission) {
      if (t.intermission&&!result.break) {
        result.break=compact(q)
        await capture('intermission')
      }
      await delay(84)
      continue
    }
    if(t.retries!==epoch){damage=0;epoch=t.retries}
    if (t.damage>damage) result.hits.push({time:t.elapsed,hp:h.hp,enemy:last?.threat?.pattern})
    damage=t.damage
    last=t
    const threat=t.threat
    if (threat&&!patterns.has(threat.pattern) && threat.timeLeft>.28) {
      patterns.add(threat.pattern)
      await capture(threat.pattern)
    }
    if (mode==='boss' && threat?.pattern==='eye' && !result.storm) {
      result.storm=compact(await waitState(p,state=>state.trial?.enemies[0].phase==='rush'&&state.trial.enemies[0].progress>.29,3600))
      await capture('storm')
      continue
    }
    if (mode==='boss' && threat?.pattern==='whorl' && !result.spiral) {
      result.spiral=compact(await waitState(p,state=>state.trial?.shots.length>3,3600))
      await capture('spiral')
      continue
    }
    waves.add(t.wave)
    // 착지 1초 전부터 새 공격을 멈춘다. 회피만 정확히 눌러 무피격 결과를 비교한다.
    if (mode==='clean' && threat?.pattern==='leap' && threat.impactIn<1.07) {
      if (t.dodge<=0 && threat.impactIn<.25 && threat.impactIn>.01) {
        result.keys.k++
        await press('k')
      }
      await delay(33)
      continue
    }
    if (h.action!=='idle'&&!(h.action==='attack'&&h.phase>.48&&threat)) {await delay(76);continue}
    const dist=e=>Math.hypot(h.x-e.x,h.z-e.z)
    const sorted=t.enemies.filter(e=>e.active&&e.vulnerable).sort((a,b)=>dist(a)-dist(b))
    const target=sorted[0]
    if (!target){await delay(79);continue}
    if(t.evades&&!bonus){bonus=true;result.evade=compact(q)}
    const dodge=t.dodge<=0 && threat && !threat.shots.length && threat.impactIn<.24&&threat.impactIn>.045
    if (dodge && mode!=='casual') {
      result.keys.k++
      await press('k')
      await delay(315)
      continue
    }
    if(h.action!=='idle'){await delay(70);continue}
    if(t.skill<=0&&dist(target)<2.77){
      result.keys.u++
      await press('u')
      if(!spell){
        spell=true
        await capture('skill',368)
        result.spell=compact(await read(p))
      }else await delay(240)
      continue
    }
    if (dist(target)>1.39) {
      await approach(target.x-h.x,target.z-h.z,Math.min(307,Math.max(79,1000*(dist(target)-1.15)/3.69)))
      await delay(41)
      continue
    }
    // 방금 착지한 상대가 학생의 뒤로 넘어갔을 수도 있다. 키보드와 스틱 모두 먼저 방향을 맞춘다.
    if(dist(target)>.001)await approach(target.x-h.x,target.z-h.z,46)
    result.keys.j++
    await press('j')
    if (!slash) {slash=true;await capture('attack',148)}
    else await delay(179)
    result.keys.j++
    await press('j')
    if (!captured) {
      captured=true
      await delay(446)
      await capture('combo')
      result.combo=compact(await read(p))
    } else await delay(mode==='casual'?994:436)
  }
  const end=await waitState(p,q=>q.paused&&q.bag.includes('battle')&&!q.trial,5000)
  assert.ok(!end.hero.armed)
  assert.equal(await p.locator('.book-battle,.book-bar').count(),0)
  result.wallMs=Date.now()-start
  result.text=await p.locator('#s-panel').innerText()
  result.patterns=[...patterns]
  result.waves=[...waves]
  result.after=compact(end)
  assert.ok(result.outcome)
  if (result.arena==='arena5') assert.equal(waves.size,2)
  await capture('result',175)
  const t=result.outcome.trial
  assert.ok(t.combos>0 && t.skills>0)
  if (mode==='retry') assert.ok(t.retries>0)
  if (mode==='boss') assert.ok(result.storm&&result.spiral)
  if (mode==='clean') {
    assert.equal(t.damage,0)
    assert.ok(t.flawless && t.evades>0)
    assert.match(result.text,/한 번도 맞지 않았어요/)
  }
  console.log('완료',result.arena,JSON.stringify({seconds:t.elapsed,damage:t.damage,skills:t.skills,swings:t.attacks,combos:t.combos,evades:t.evades,retries:t.retries,patterns:result.patterns}))
}
// 발사 중 일시정지, 장비 교체, 전투가 진행 중일 때 이웃 무대로 전환하는 과정을 연속 확인한다.
async function transitions() {
  const initial=await waitState(p,s=>s.trial?.threat?.timeLeft>.37)
  result.start=compact(initial)
  await p.keyboard.press('Escape')
  const paused=await waitState(p,s=>s.paused)
  await delay(520)
  const still=await read(p)
  assert.deepEqual(still.trial,paused.trial)
  await capture('paused')
  await p.keyboard.press('Escape')
  await waitState(p,s=>s.unlocked)
  const hasFlight=initial.trial.threat.shots.length>0
  const active=await waitState(p,s=>hasFlight?s.trial?.shots?.length>0:s.trial?.enemies?.some(e=>e.phase==='rush'),4500)
  result.active=compact(active)
  await capture(hasFlight?'projectile':'moving')
  await p.locator('#s-profile').click()
  const after=await waitState(p,s=>s.look.weapon!==initial.look.weapon && s.trial?.elapsed<1,3000)
  assert.ok(after.hero.armed)
  assert.equal(after.hero.hp,100)
  assert.equal(after.trial.shots.length,0)
  assert.equal(after.trial.threat,null)
  assert.equal(await p.locator('.book-bar').count(),initial.trial.enemies.length)
  assert.equal(await p.locator('.book-battle').count(),1)
  assert.equal(await p.locator('.book-points').count(),0)
  result.swapped=compact(after)
  result.weapons=[initial.look.weapon,after.look.weapon]
  const from=await read(p)
  const release=await hold(p,['ArrowDown'])
  await delay(1110)
  await release()
  const end=await read(p)
  const d=Math.hypot(end.hero.x-end.trial.center.x,end.hero.z-end.trial.center.z)
  assert.ok(Math.hypot(end.hero.x-from.hero.x,end.hero.z-from.hero.z)>1)
  assert.ok(d<=4.84)
  result.edge=compact(end)
  await capture('edge')
  console.log('중단·재시작',result.arena,hasFlight?'발사 중':'공격 중',result.weapons,'중앙에서',d.toFixed(2),'m')
}
async function cover() {
  await p.goto(base+'/src/encounters/preview.html?qa=1&arena=arena4&cover',{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.__cover,undefined,{timeout:30000})
  for(const id of await p.evaluate(()=>window.__cover.scenes)){
    result={arena:id}
    if(['eye','center','edges','charge'].includes(id)){
      await p.evaluate(id=>window.__cover.check(id,'before'),id)
      await capture('before')
    }
    const data=await p.evaluate(id=>window.__cover.check(id,'after'),id)
    await capture('after')
    report.sessions.push(data)
    console.log(data.id,data.pixels,Math.round(100*data.heroRetained.before),'→',Math.round(100*data.heroRetained.after),data.before.calls,data.after.calls,data.barOverlap?'체력 막대 겹침':'')
  }
  await p.evaluate(()=>window.__cover.dispose())
  for(const data of report.sessions){
    assert.deepEqual(data.after,data.before)
    assert.ok(data.pixels>600)
    assert.ok(!data.barOverlap)
    assert.ok(data.heroRetained.after>.93)
    assert.ok(data.heroRetained.after>=data.heroRetained.before-.01)
  }
}
async function run() {
  const url=base+'/src/encounters/preview.html?qa=1&arena=arena'+destinations[0]+'&weapon='+(mode==='ruler'?1:0)
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.__gs2?.read().trial,undefined,{timeout:30000})
  for(const [index,n] of destinations.entries()) {
    result={arena:'arena'+n}
    report.sessions.push(result)
    if(index)await p.keyboard.press('Digit'+n)
    await waitState(p,s=>s.trial?.arena===result.arena && s.unlocked,5000)
    if(mode==='view')await show()
    else if(mode==='switch')await transitions()
    else if(['play','ruler','retry','touch','portrait','casual','clean','boss'].includes(mode)) await play()
    else throw Error('확인할 항목을 지정해 주세요.')
    await save()
  }
}
try {
  if(mode==='cover'||mode==='cover-portrait')await cover()
  else await run()
  assert.equal(report.errors.length,0)
}catch(e){
  report.error=e.stack;process.exitCode=1
  console.error(e.stack)
  if (!result) result={arena:'startup'}
  await capture('failure').catch(()=>{})
  report.last=await read(p).catch(()=>null)
}finally{
  report.end=new Date()
  await save()
  await browser.close()
}
