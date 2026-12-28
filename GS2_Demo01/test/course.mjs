import {harness,reset,quick,follow,depart,choose,walk,btn,read,waitState,delay,press} from './driver.mjs'
import assert from 'node:assert/strict'
export async function runCourse(p,shot=undefined,practice=false){
 const snap=async name=>{if(shot)await shot(p,name,173)}
 const get=async()=> (await read(p)).trial
 const key=async()=>p.keyboard.press('e')
 const phase=async (x,ms=6000)=>waitState(p,s=>s.trial?.phase===x,ms)
 const target=async threshold=>walk(p,(await get()).target,threshold,5600)
 const first=await get()
 const started=Date.now()
 console.log('출발',first)
 await snap('start')
 await target(.24);await key();await phase('direction')
 if(practice){
  await press(p,'a',180)
  await key();await phase('retry');await snap('retry');await phase('direction')
 }
 for(let i=0;i<5;i++){
   await press(p,['w','d','w','a','w'][i],140)
   await key()
   await phase('opening')
   if(i===1)await snap('opening')
   await phase('crossing')
   if(i===1&&practice){
     await press(p,'a',450);await phase('retry');await phase('crossing')
   }
   await target(.22);await key()
   await phase(i===4?'findInk':'direction')
 }
 console.log('첫 신호',JSON.stringify(await get()))
 await snap('bridge')
 for(let i=0;i<3;i++){
  await target(.17);await key()
  await phase('scrub');await delay(300)
  for(let j=0;j<5;j++){
    const k=j%2?'d':'a'
    await press(p,k,143);await delay(144)
    if(i===0&&j===1)await snap('ink')
  }
  await phase(i===2?'waitBeat':'findInk')
 }
 console.log('두 번째 신호',JSON.stringify(await get()))
 await snap('erased')
 for(let i=0;i<3;i++){
  await phase('waitBeat')
  if(i===0)await walk(p,{x:33.0,z:65.74},.24,5200)
  await target(.22)
  if(i===0&&practice){
    await waitState(p,s=>s.trial.at<.23||s.trial.at>.76)
    await key();await phase('retry');await phase('waitBeat')
    await target(.28)
  }
  if(i===1)await snap('timing')
  const n=(await get()).needed
  for(let j=0;j<n;j++){
   await waitState(p,s=>s.trial.onBeat&&s.trial.at>.424&&s.trial.at<.535,6000)
   await key();await waitState(p,s=>s.trial.rhythm===j+1)
  }
  await phase('lighting')
  if(i===2)await snap('final')
 }
 await waitState(p,s=>s.bag.includes('quest')&&!s.activity&&s.paused)
 await snap('result')
 const seconds=(Date.now()-started)/1000
 console.log('모험 완주',seconds,'초')
 return seconds
}
if(import.meta.url===new URL('file:///'+process.argv[1].replace(/\\/g,'/')).href||process.argv[1].endsWith('course.mjs')){
const h=await harness('course')
let p
try{
 const t=await h.open('teacher')
 await reset(t)
 p=await h.open('student')
 await quick(p);await choose(p,'quest');await depart(p);await follow(p,47000)
 await p.keyboard.press('e');await btn(p,'begin:quest')
 await waitState(p,s=>s.trial?.phase==='approach')
 const seconds=await runCourse(p,h.shot,true)
 await btn(p,'close');await h.shot(p,'cleared')
 const last=await read(p)
 assert.equal(last.activity,undefined)
 await h.save('course',{seconds,last})
 console.log('비용',last.stats)
}catch(e){
 if(p){await h.shot(p,'failure');console.log('마지막 상태',JSON.stringify(await read(p)).slice(-1560))}
 throw e
}finally{await h.close()}
}
