import {harness,quick,reset,choose,depart,delay,btn,waitState,follow,room} from './driver.mjs'
import {clearBattle} from './battle.mjs'
import {runCourse} from './course.mjs'
import {recordGame} from './capture.mjs'
import assert from 'node:assert/strict'
assert.equal(room,'test')
const h=await harness('clips',{viewport:{width:1280,height:720}})
const t=await h.open('teacher')
const summary=[]
try{
 for(const type of (process.argv.slice(2).length?process.argv.slice(2):['battle','quest'])){
  assert.ok(type==='battle'||type==='quest')
  await reset(t)
  const p=await h.open('student')
  await quick(p);await choose(p,type);await depart(p)
  await follow(p,55000)
  const stop=await recordGame(p,h.out+'/'+type)
  const shots=[]
  const mark=async(page,id,d)=>{await delay(d);shots.push({id,time:Date.now()})}
  let play
  try{
    await delay(590)
    await p.keyboard.press(type==='battle'?'j':'e')
    await waitState(p,s=>s.unlocked&&(type==='battle'?s.field.foes.attacks>0:s.activity===type&&s.trial))
    if(type==='battle'){
       const info=await clearBattle(p,mark)
       assert.ok(info.hits&&info.dodges&&info.skills)
       play={hits:info.hits,dodges:info.dodges,skills:info.skills,combo:info.combos,attacks:info.attacks}
    }else play={seconds:await runCourse(p,mark,false)}
    await delay(1840)
  }finally{
    const saved=await stop()
    summary.push({type,...saved,play,marks:shots.map(q=>({id:q.id,at:+((q.time-saved.start)/1000).toFixed(2)}))})
    await p.close()
  }
 }
 assert.deepEqual(h.errors,[])
}finally{
 await reset(t);await h.save('events',summary);await h.close()
}
