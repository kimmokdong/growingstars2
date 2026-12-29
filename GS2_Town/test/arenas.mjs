import {harness,quick,btn,read,reset,waitState,displayItem,hold,screenDir,delay} from './driver.mjs'
import {reach} from './routes.mjs'
import assert from 'node:assert/strict'
import {recordGame} from './capture.mjs'
import {checkModel} from './watch-model.mjs'
const film=process.argv.includes('--film')
let stopClip

const h=await harness('arenas')
const {open,shot,save,state}=h
const results=[],areas=process.argv.slice(2).filter(k=>/^arena[1-5]$/.test(k))
if(!areas.length)areas.push('arena1','arena2','arena3','arena4','arena5')
let p,t,tv

async function play(id){
 const mark=(name,time=95)=>shot(p,id+'-'+name,time)
 const arrived=await reach(p,id)
 assert.equal(arrived.point,id)
 if(id==='arena4'&&film)stopClip=await recordGame(p,h.out+'/owl')
 await mark('wild',640)
 const before=await read(p)
 assert.ok(before.field.roaming.length>0)
 await p.keyboard.press('j')
 const active=await waitState(p,q=>q.unlocked&&q.trial?.arena===id)
 assert.equal(active.paused,false);assert.equal(active.field.anchor,false)
 assert.equal(active.trial.inputs,1)
 assert.ok(Math.hypot(before.hero.x-active.hero.x,before.hero.z-active.hero.z)<.45)
 for(const m of before.field.roaming){
   const e=active.trial.enemies[m.idx]
   assert.equal(m.kind,e.kind)
   assert.ok(Math.hypot(e.x-m.x,e.z-m.z)<.38)
 }
 await mark('first-swing',89)
 const s=await state('teacher')
 assert.equal(s.pupils.find(b=>b.id==='s01').activity.site,id)
 assert.equal((await state('tv')).doing.battle,1)
 const patterns=new Set(),waves=new Set()
 const start=Date.now()
 let last,shotMagic=false,shotCombo=false,shotDodge=false
 const attempts={j:0,k:0,u:0}
 const press=async key=>{attempts[key]++;await p.keyboard.press(key)}
 while(Date.now()<start+182000){
   const q=await read(p)
   const h=q.hero,v=q.trial
   if(!v)break
   assert.equal(v.arena,id)
   last=v
   if(v.won){await mark('victory',185);break}
   if(v.losing||v.intermission){await delay(110);continue}
   const a=v.threat
   waves.add(v.wave)
   if(a&&a.timeLeft>.34&&!patterns.has(a.pattern)){
     patterns.add(a.pattern)
     await mark(a.pattern,88)
     continue
   }
   const dash=a&&a.impactIn<.247&&a.impactIn>.012&&v.dodge<=0&&(!a.shots.length||a.pattern==='pages')
   if(dash&&(h.action==='idle'||h.action==='attack'&&h.phase>.48)){
      await press('k')
      if(!shotDodge){shotDodge=true;await mark('dodge',112)}
      else await delay(192)
      continue
   }
   if(h.action!=='idle'){await delay(46);continue}
   const range=o=>Math.hypot(o.x-h.x,o.z-h.z)
   const enemy=v.enemies.filter(o=>o.active&&o.vulnerable).sort((x,y)=>range(x)-range(y))[0]
   if(!enemy){await delay(57);continue}
   if(v.skill<=0&&range(enemy)<2.71){
    await press('u')
    if(!shotMagic){shotMagic=true;await mark('magic',341)}
    else await delay(298)
   }else if(range(enemy)>1.38){
     const release=await hold(p,screenDir(enemy.x-h.x,enemy.z-h.z))
     try{await delay(Math.min(290,Math.max(78,(range(enemy)-1.16)/3.69*1000)))}finally{await release()}
     await delay(28)
   }else{
     // 정지 시 뒤의 몬스터를 자동으로 찾지 않는다. 학생이 공격할 방향을 함께 입력한다.
     const release=await hold(p,screenDir(enemy.x-h.x,enemy.z-h.z))
     try{await press('j');await delay(183);await press('j')}finally{await release()}
     if(!shotCombo){shotCombo=true;await mark('combo',432)}
     else await delay(319)
   }
 }
 await p.locator('#s-receipt').waitFor({timeout:8200})
 assert.equal((await read(p)).paused,false)
 await mark('field-receipt')
 await p.locator('#s-receipt').click()
 const after=await waitState(p,q=>q.paused&&q.bag.includes('battle')&&!q.trial&&q.battleLog[id],6500)
 const log=after.battleLog[id]
 assert.equal(log.wins,1)
 assert.ok(log.fastest>0)
 assert.equal(after.hero.armed,false)
 assert.equal(after.hero.hp,100)
 assert.equal(await p.locator('.book-battle,.book-bar').count(),0)
 assert.ok(last.combos>0&&last.skills>0)
 if(id==='arena5')assert.equal(waves.size,2)
 await mark('report',260)
 assert.equal(await p.locator('#s-overlay.s-reward').evaluate(panel=>{
   const toast=document.getElementById('toast')
   if(!toast||toast.hidden)return false
   const box=toast.getBoundingClientRect()
   return [...panel.querySelectorAll('button')].some(button=>{
     const b=button.getBoundingClientRect()
     return b.left<box.right&&b.right>box.left&&b.top<box.bottom&&b.bottom>box.top
   })
 }),false,'경험치 안내가 전투 결과 버튼을 가리지 않는다')
 if(stopClip){await delay(1100);await stopClip();stopClip=null}
 const report={id,attempts,seconds:log.fastest,damage:last.damage,flawless:log.clean,skills:last.skills,combos:last.combos,hits:last.hits,dodges:last.dodges,evades:last.evades,retries:last.retries,patterns:[...patterns],waves:[...waves]}
 results.push(report)
 await save('results',results)
 console.log(JSON.stringify(report))
}

try{
 t=await open('teacher')
 if(process.env.GS2_ROOM!=='stars')await reset(t)
 tv=await open('tv');p=await open('student')
 await quick(p)
 for(const id of areas){
  await play(id)
  if(id!==areas.at(-1)){await btn(p,'close');await waitState(p,q=>q.unlocked)}
 }
 const selected=await read(p)
 assert.equal(Object.keys(selected.battleLog).length,areas.length)
 assert.deepEqual(selected.bag,['battle'])
 await btn(p,'journal');await shot(p,'log')
 const keys=await p.locator('.fb-seen').evaluateAll(nodes=>nodes.map(b=>b.dataset.pick.split(':')[1]))
 if(areas.length===5)assert.equal(keys.length,5)
 for(const key of keys)await checkModel(p,key,shot)
 await btn(p,'hunts');await shot(p,'records')
 await btn(p,'close')
 await p.keyboard.press('b')
 await displayItem(p,'battle',shot);await btn(p,'share')
 await waitState(p,q=>q.shares===1)
 await shot(t,'teacher');await shot(tv,'tv')
 assert.equal((await state('tv')).shares[0].item,'battle')
 assert.doesNotMatch(JSON.stringify(await state('teacher')),/catchBook|battleLog|fastest|flawless/)
 assert.deepEqual(h.errors,[])
} catch(e){
 if(p){
   const last=await read(p).catch(()=>null)
   await save('interrupted',{areas,results,last})
   console.log(JSON.stringify(last).slice(0,1400))
   await shot(p,'issue').catch(()=>{})
 }
 throw e
}finally{if(stopClip)await stopClip();await h.close()}
