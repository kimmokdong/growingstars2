import {harness,btn,teacher,quick,read,waitState,walk,reset,choose,follow,captureBug,displayItem} from './driver.mjs'
import {reach} from './routes.mjs'
import assert from 'node:assert/strict'
import {recordGame} from './capture.mjs'
import {checkModel} from './watch-model.mjs'
const film=process.argv.includes('--film')
let stopClip
const h=await harness('gallery')
const {open,shot,state,save}=h
const results={seen:[],camera:[],origin:[],shares:[]}
let p,b,t
const enter=async(p,origin='class')=>{
 if(origin==='class'){
   await choose(p,'shelf')
   const seat=await follow(p,13000)
   assert.equal(seat.spot?.kind,'shelf')
   await p.keyboard.press('e')
   await p.locator('[data-pick=visit]').waitFor()
 }
 await btn(p,'visit')
 const q=await waitState(p,q=>q.unlocked&&q.zone==='gallery'&&!q.paused,10000)
 assert.equal(q.origin,origin)
 results.origin.push(origin)
 return q
}
const next=async(p,k)=>{
 await p.keyboard.press('m')
 if(k==='explore')await shot(p,'directory')
 await btn(p,'go:'+k)
 await waitState(p,q=>q.unlocked&&q.station===k&&q.goal?.key===k)
 await follow(p,9000)
 const s=await waitState(p,q=>q.unlocked&&q.prompt&&!q.path.length)
 const dist=Math.hypot(s.hero.x-s.goal.x,s.hero.z-s.goal.z)
 assert.ok(dist<.21)
 await p.keyboard.press('e')
 if(k==='exit'){
   const end=await waitState(p,q=>q.zone===s.origin&&q.unlocked)
   results.seen.push({k,dist,from:s.origin,returned:end.zone})
   return
 }
 const q=await waitState(p,q=>q.paused&&q.lens===k)
 results.seen.push({k,dist,prompt:q.prompt,n:q.shares})
}
try{
 t=await open('teacher')
 await reset(t)
 const tv=await open('tv')
 p=await open('student')
 b=await open('student','who=s06',{viewport:{width:1024,height:768},hasTouch:true})
 await Promise.all([quick(p),quick(b)])
 // 두 실제 화면에서 같은 시간에 서로 다른 기념품을 얻는다.
 const tasks=[
  (async()=>{
    await reach(p,'life')
    await captureBug(p,null,false)
    await btn(p,'journal')
    const seen=p.locator('.fb-seen')
    assert.equal(await seen.count(),1)
    await checkModel(p,(await seen.getAttribute('data-pick')).split(':')[1],shot)
    await btn(p,'close')
    await p.keyboard.press('b')
    await displayItem(p,'life',shot)
    assert.equal((await state('tv')).shares.length,0)
    await btn(p,'share');await waitState(p,q=>q.shares===1);await btn(p,'close')
    await enter(p)
    await shot(p,'first',460)
    await next(p,'life')
    await shot(p,'life',550)
    await btn(p,'close')
    await next(p,'explore')
    await shot(p,'empty',400)
  })(),
  (async()=>{
    await reach(b,'P9')
    const q=await waitState(b,v=>v.trail&&!v.path.length)
    await walk(b,q.trail,1.14,8600)
    await waitState(b,v=>v.point==='P9')
    await b.keyboard.press('e')
   await b.locator('#s-receipt').waitFor({timeout:10000})
   assert.equal((await b.evaluate(()=>window.__gs2.read())).paused,false)
   await b.keyboard.press('r')
    await waitState(b,v=>v.photos.includes('P9')&&v.paused,8500)
    await shot(b,'stamp')
  })()
 ]
 const done=await Promise.allSettled(tasks)
 if(done.some(r=>r.status==='rejected'))throw done.find(r=>r.status==='rejected').reason
 await enter(b,'town')
 await waitState(p,q=>q.peers.some(k=>k.id==='s06'))
 await shot(b,'pair',610)
 await next(b,'exit')
 const here=await waitState(b,q=>q.zone==='town'&&q.prompt==='도서관 앞')
 assert.ok(Math.hypot(here.hero.x-37,here.hero.z-583)<2.8)
 await b.keyboard.press('e')
 await shot(b,'library')
 await btn(b,'close')
 await b.keyboard.press('Home')
 await waitState(b,q=>q.zone==='class'&&q.prompt==='내 책상')
  if(film){stopClip=await recordGame(p,h.out+'/new-postcard');await p.waitForTimeout(1350)}
 await b.keyboard.press('e')
 await btn(b,'put:explore:P9')
 await waitState(b,q=>q.display==='explore')
 await btn(b,'share')
 await waitState(p,q=>q.lens==='explore'&&q.shares===2)
 await shot(p,'photo-wall',700)
  if(stopClip){await p.waitForTimeout(2490);await stopClip();stopClip=null}
 assert.ok((await p.locator('#s-panel').innerText()).includes('덕이도서관'))
 const pub=await state('tv')
 assert.equal(pub.shares[1].photo,(await state('student',undefined,'s06')).me.photos.P9)
 assert.ok(pub.shares.every(r=>!('owner'in r)&&!('samples'in r)))
 results.shares=pub.shares.map(({photo,...r})=>({...r,bytes:photo?.length}))
 await shot(tv,'on-tv')
 await shot(t,'on-teacher')
 await btn(p,'close')
 for(const id of ['fish','battle','quest','life']){
   await next(p,id)
   await shot(p,id+'-room',370)
   if(id==='life'||id==='quest'){
     for(const [w,height] of [[768,1024],[844,390],[1024,768],[1366,768]]){
       await p.setViewportSize({width:w,height})
       await shot(p,id+'-'+w,240)
       const err=await p.evaluate(()=>{const e=document.querySelector('#s-panel .s-body');return e.scrollWidth-e.clientWidth})
       assert.ok(err<=2);results.camera.push({id,w,err})
     }
   }
   await btn(p,'close')
 }
 await next(p,'exit')
 await shot(p,'returned')
 await enter(p)
 await next(p,'life')
 await teacher(t,'recall')
 await waitState(p,q=>q.mode==='recall'&&!q.paused)
 await shot(p,'recall',350)
 const restored=await waitState(p,q=>q.zone==='class'&&q.mode==='lesson'&&!q.paused,14500)
 assert.equal(restored.shares,2)
 assert.equal((await read(b)).zone,'class')
 await shot(p,'lesson',360)
 results.recall=true
 await save('results',results)
 console.log(results)
 assert.deepEqual(h.errors,[])
}catch(e){
 if(p)await shot(p,'issue')
 if(b)await shot(b,'issue-b')
 await save('stopped',{results,p:p&&await read(p),b:b&&await read(b)})
 throw e
}finally{if(stopClip)await stopClip();await h.close()}
