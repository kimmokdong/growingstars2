// node test/one.mjs battle-end --source 또는 --stable [edge|retry|arena|regular]
// 독립 임시 서버에서 학생의 실제 이동과 공격, 교사의 정리 시간만 사용한다.
import assert from 'node:assert/strict'
import {base,room,harness,quick,read,teacher,waitState,delay,hold,screenDir} from './driver.mjs'
import {free} from './classroom.mjs'
import {reach} from './routes.mjs'
import {strikeInField,openBattleReceipt,clearBattle} from './battle.mjs'

const address=new URL(base)
assert.ok(process.env.GS2_URL&&room==='test'&&process.env.GS2_ROOM==='test'&&
  address.hostname==='127.0.0.1'&&address.protocol==='http:'&&+address.port>5500&&address.origin===base)
const builds=process.argv.filter(s=>s==='--source'||s==='--stable')
assert.equal(builds.length,1,'test/one.mjs battle-end --source 또는 --stable 로 독립 실행하세요.')
const health=await (await fetch(base+'/api/health')).json()
assert.ok(!health.dev&&health.app==='gs2-town'&&health.port===+address.port)
const requested=process.argv.slice(2).filter(s=>!s.startsWith('--'))
const cases=requested.length?requested:['edge','retry','regular','arena']
assert.ok(cases.every(k=>['edge','retry','arena','regular'].includes(k)))
const h=await harness('battle-end')
const report={at:new Date().toISOString(),build:builds[0],chrome:h.browser.version(),room,health,runs:[],errors:h.errors,passed:false}
let p,t,run
const shot=(name,tab=p)=>h.shot(tab,run.name+'-'+name,0)
const wait=(predicate,time=6500)=>waitState(p,predicate,time)
const press=key=>p.keyboard.press(key)
const finishLog=s=>s.logs.filter(q=>q.kind==='battle'&&q.student==='s01'&&q.text.includes('완료'))
const elapsed=start=>Date.now()-start

async function openBattle(site){
  if((await read(p)).mode!=='free')await free(t,0)
  await wait(s=>s.mode==='free'&&s.unlocked)
  await reach(p,site)
  // 같은 잔디밭에서 방금 승리했으면 새 개체가 나타난 뒤 버튼을 직접 누른다.
  const click=run.name==='regular'||run.name==='retry'
  const live=await strikeInField(p,site,click,(_,name)=>shot(name))
  run.opener={input:click?'click':'J',x:live.hero.x,z:live.hero.z,attacks:(live.trial??live.field.foes).attacks,anchor:live.field.anchor}
  const state=await h.state()
  run.id=state.pupils.find(s=>s.id==='s01').activity?.id
  run.before=finishLog(state).length
}

// 기본 전투는 남은 상대가 한 번의 공격으로 쓰러질 때 정리 시간을 시작한다.
async function strike(v,e,key){
  const release=await hold(p,screenDir(e.x-v.hero.x,e.z-v.hero.z))
  try{await press(key)}finally{await release()}
}

async function facing(){
  const gap=(x,y)=>Math.abs(Math.atan2(Math.sin(x-y),Math.cos(x-y)))
  const start=await wait(s=>s.hero.action==='idle'&&s.trial.elapsed>.43)
  const dist=e=>Math.hypot(e.x-start.hero.x,e.z-start.hero.z)
  const idx=start.trial.enemies.slice().sort((a,b)=>dist(a)-dist(b))[0].idx
  const foe=s=>s.trial.enemies[idx], distance=s=>Math.hypot(foe(s).x-s.hero.x,foe(s).z-s.hero.z)
  const heading=s=>Math.atan2(foe(s).x-s.hero.x,foe(s).z-s.hero.z)
  const turn=async(s,direction)=>hold(p,screenDir(direction*Math.sin(heading(s)),direction*Math.cos(heading(s))))
  // 진입 직후의 자동 보정이 끝나면 가까이 걸어간 뒤 등을 돌린다.
  // 이동 중 첫 공격과의 연속 입력 유효 시간이 지나야 독립된 한 타로 시험할 수 있다.
  const approach=await turn(start,1)
  try{await wait(s=>distance(s)<1.15&&s.trial.elapsed>.9,2500)}finally{await approach()}
  const away=await turn(await read(p),-1)
  try{await delay(48)}finally{await away()}
  const stopped=await read(p)
  assert.ok(distance(stopped)<1.99&&gap(stopped.hero.yaw,heading(stopped))>2.35)
  await press('j')
  const missed=await wait(s=>s.trial.misses===stopped.trial.misses+1,1200)
  const change=gap(missed.hero.yaw,stopped.hero.yaw)
  assert.ok(change<.001&&missed.trial.hits===stopped.trial.hits,'정지한 채 등 뒤 방해꾼을 자동으로 조준하지 않음')
  // 첫 타가 끝나기 전에 방향과 두 번째 공격을 함께 입력한다.
  const toward=await turn(missed,1)
  let combo
  try{
    await press('j')
    combo=await wait(s=>s.trial.combos===1&&s.hero.action==='attack',1100)
  }finally{await toward()}
  const direct=Math.round(heading(missed)/(Math.PI/4))*(Math.PI/4)
  const adjustment=gap(combo.hero.yaw,direct)
  assert.ok(adjustment<=.882,'두 번째 공격의 보정은 이동 방향 앞쪽으로 제한')
  const hit=await wait(s=>s.trial.hits>stopped.trial.hits,1300)
  assert.equal(hit.trial.attacks,stopped.trial.attacks+2)
  assert.ok(foe(hit).hp<foe(stopped).hp)
  run.facing={range:distance(stopped),rear:gap(stopped.hero.yaw,heading(stopped)),change,
    adjustment,misses:hit.trial.misses,hits:hit.trial.hits,combos:hit.trial.combos}
  await shot('manual-turn')
  console.log('정지 후 등 뒤 빗나감과 방향 전환 연속 공격',run.facing)
}
async function lastHit(q){
  run.remaining=q.trial.enemies.map(e=>e.hp)
  await press('Escape')
  await wait(s=>s.paused)
  await teacher(t,'recall')
  await wait(s=>s.mode==='recall')
  run.deadline=(await h.state()).returnAt
  await shot('recall')
  await delay(Math.max(0,run.deadline-Date.now()-540))
  await press('Escape')
  await press('u')
  run.input=Date.now()
}
async function fight(){
  const start=Date.now(),advanced=run.site!=='battle'
  while(elapsed(start)<108000){
    const q=await read(p),v=q.trial
    if(!v||v.won)break
    if(q.hero.action!=='idle'||v.losing){await delay(34);continue}
    const dist=e=>Math.hypot(q.hero.x-e.x,q.hero.z-e.z)
    const alive=v.enemies.filter(e=>e.hp>0)
    const e=alive.filter(e=>!advanced||e.vulnerable).sort((a,b)=>dist(a)-dist(b))[0]
    if(!e){await delay(36);continue}
    if(advanced&&v.skill<=0&&dist(e)<2.61){
      await press('u');await delay(350);continue
    }
    if(dist(e)>1.22){
      const release=await hold(p,screenDir(e.x-q.hero.x,e.z-q.hero.z))
      try{await delay(Math.min(264,Math.max(44,(dist(e)-.98)/3.66*1000)))}finally{await release()}
      continue
    }
    if(run.name==='edge'&&alive.every(a=>a.hp<=35)&&alive.every(a=>dist(a)<2.14)){
      if(alive.some(a=>a.phase==='rush'||a.phase==='signal'&&a.age>.51)){await delay(40);continue}
      await lastHit(q)
      break
    }
    await strike(q,e,'j')
    await delay(145)
  }
}

// 1. 응답만 늦춰 서버의 완료 시점과 화면 연출의 순서를 비교한다.
// 2. 별도 재시도 시험에서 처음 세 번은 응답이 도중에 끊긴 것으로 재현한다.
async function network(route){
  const request=route.request()
  if(run?.site==='battle'){
    if(!request.url().includes('/api/field')||request.postDataJSON().type!=='hit')return route.continue()
    const body=request.postDataJSON()
    if(!body.data.foes.length)return route.continue()
    const response=await route.fetch()
    const result=await response.json()
    const ended=result.enemies?.some(e=>body.data.foes.includes(e.id)&&!e.hp)
    run.attempts.push({id:body.id,ended})
    if(ended&&run.name==='retry'&&!run.cut){
      run.cut=true
      return route.fulfill({contentType:'application/json',body:'{'})
    }
    if(ended&&run.name==='edge')await delay(1200)
    return route.fulfill({response})
  }
  const body=request.postDataJSON()
  if(body.type!=='finish')return route.continue()
  const attempt={run:body.data.run,at:Date.now()}
  run.attempts.push(attempt)
  if(run.name==='retry'&&run.attempts.length<=3){
    attempt.cut=true
    return route.fulfill({contentType:'application/json',body:'{'})
  }
  if(run.name!=='edge')return route.continue()
  const response=await route.fetch()
  attempt.received=Date.now()
  await delay(1200)
  attempt.released=Date.now()
  return route.fulfill({response})
}
async function verify(){
  const win=await wait(q=>q.trial?.won,3500)
  run.seen=Date.now()
  run.effect=win.trial.victory
  const {elapsed,attacks,combos,misses,hits,skills,dodges,damage,retries}=win.trial
  run.combat={elapsed,attacks,combos,misses,hits,skills,dodges,damage,retries}
  assert.ok(run.effect>0&&run.effect<=(run.site==='battle'?.53:.83))
  assert.ok(win.trial.enemies.every(e=>!e.hp))
  await press('Escape')
  await press('j')
  await press('u')
  assert.ok(!(await read(p)).paused,'승리 연출 중 메뉴 입력 무시')
  await shot('win')
  if(run.name==='retry'){
    const retry=await wait(q=>q.unlocked&&q.activity==='battle'&&q.prompt==='기록 다시 보내기',6000)
    assert.equal(retry.trial.victory,0)
    assert.equal(retry.hero.move,0)
    assert.equal(run.attempts.length,3)
    assert.equal(finishLog(await h.state()).length,run.before)
    await shot('retry')
    await press('e')
  }
  if(run.name==='edge'){
    const returned=await wait(s=>s.zone==='class'&&s.mode==='lesson'&&!s.trial&&s.unlocked)
    assert.ok(returned.bag.includes('battle')&&!returned.hero.armed&&returned.hero.hp===100)
    await delay(1490)
    const final=await read(p)
    assert.ok(!final.paused&&final.unlocked&&final.zone==='class'&&final.prompt==='내 책상')
    await shot('home')
    await shot('logs',t)
  }else{
    const finished=await openBattleReceipt(p,(_,name)=>shot(name))
    assert.ok(!finished.hero.armed&&finished.hero.hp===100)
    if(run.site!=='battle')assert.equal(finished.battleLog[run.site]?.wins,1)
    await shot('reward')
    await press('Escape')
    await wait(s=>s.unlocked)
  }
  const log=finishLog(await h.state())
  assert.equal(log.length,run.before+1,'전투 완료 기록 한 건')
  run.saved=log[0].ts
  if(run.name==='edge'){
    run.marginMs=run.deadline-run.saved
    assert.ok(run.marginMs>0&&run.marginMs<530,'마지막 0.53초에 서버 기록')
    assert.ok(run.attempts[0].released>run.deadline,'클라이언트 응답은 복귀가 끝난 뒤')
  }
  assert.equal(run.attempts.length,run.name==='retry'?4:1)
  assert.ok(run.attempts.every(q=>q.run===run.id))
  assert.equal(await p.locator('.battle-cue,.book-battle,.paper-bar,.book-bar').count(),0)
  console.log('승리 기록 확인',run.name,JSON.stringify({ms:run.marginMs,attempts:run.attempts.length,effect:run.effect}))
}
try{
  t=await h.open('teacher')
  assert.equal((await h.state()).count,0,'새 검증 학급에서만 실행')
  p=await h.open('student')
  await quick(p)
  await p.route('**/api/event?*',network)
  await p.route('**/api/field?*',network)
  for(const name of cases){
    run={name,site:name==='arena'?'arena1':'battle',attempts:[]}
    report.runs.push(run)
    await openBattle(run.site)
    if(run.site==='arena1'){
      await facing()
      await fight()
      await verify()
    }else{
      const before=(await read(p)).field.foes.drops.star
      run.combat=await clearBattle(p,(_,name)=>shot(name))
      const won=await read(p)
      assert.ok(!won.activity&&!won.trial&&won.unlocked)
      assert.equal(won.field.foes.drops.star,before+1)
      assert.ok(won.bag.includes('battle'))
      assert.equal((await h.state()).doing.battle,0)
      if(name==='retry'){
        await wait(()=>run.attempts.filter(a=>a.ended).length>=2)
        const ids=run.attempts.filter(a=>a.ended).map(a=>a.id)
        assert.equal(new Set(ids).size,1)
        assert.equal((await read(p)).field.foes.drops.star,before+1)
      }
      if(name==='edge'){
        await teacher(t,'recall')
        await wait(s=>s.zone==='class'&&s.mode==='lesson',14000)
        assert.ok((await read(p)).bag.includes('battle'))
        assert.equal(await p.locator('.gs-foe:visible,#s-field-card:visible').count(),0)
      }
      await shot('reward')
    }
    await h.save('results',report)
  }
  assert.deepEqual(h.errors,[])
  report.passed=true
}catch(e){
  report.failure=String(e)
  if(p&&run){
    run.final=await read(p).catch(()=>null)
    await shot('failure').catch(()=>{})
  }
  throw e
}finally{
  await h.save('results',report)
  await h.close()
}
