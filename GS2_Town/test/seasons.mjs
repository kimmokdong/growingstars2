import {harness,quick,teacher,read,reset,follow,waitState,choose} from './driver.mjs'
import assert from 'node:assert/strict'

const h=await harness('seasons')
const {open,state,shot,save}=h
let p
const result=[]
try {
 const t=await open('teacher')
 await reset(t)
 const tv=await open('tv')
 p=await open('student')
 await quick(p)
 await teacher(t,'settings')
 await shot(t,'menu')
 const cycle=async(scene)=>{
   const {hero:{x,z},zone}=await read(p)
   for(const season of ['spring','summer','autumn','winter','spring']){
     const b=t.locator('[data-do="season"][data-val="'+season+'"]')
     await b.click()
     await waitState(p,q=>q.season===season)
     await t.waitForFunction(season=>document.querySelector('[data-val="'+season+'"]').getAttribute('aria-pressed')==='true',season)
     await p.waitForTimeout(380)
     const q=await read(p)
     assert.equal(q.zone,zone)
     assert.equal(q.hero.x,x)
     assert.equal(q.hero.z,z)
     assert.equal((await state('tv')).season,season)
     assert.equal((await state('teacher','demo')).season,'spring','독립 학급에는 적용하지 않는다')
     const key=scene+'-'+season,back=result.some(a=>a.key===key)
     await shot(p,key+(back?'-return':''),70)
     if(scene==='class'&&!back)await shot(tv,'tv-'+season)
     const {triangles,calls,textures}=q.stats
     result.push({scene,key,season,zone,x,z,triangles,calls,textures})
   }
   console.log(scene,result.filter(q=>q.scene===scene).map(q=>[q.season,q.triangles,q.calls,q.textures]))
 }
 await cycle('class')
 await choose(p,'life')
 await follow(p);await p.keyboard.press('e');await waitState(p,q=>q.zone==='hall'&&q.unlocked)
 await cycle('hall')
 await follow(p);await p.keyboard.press('e');await waitState(p,q=>q.zone==='yard'&&q.unlocked,25000)
 await cycle('yard')
 await choose(p,'life')
 await follow(p,36000)
 await waitState(p,q=>q.zone==='town'&&q.unlocked&&q.bugs.some(b=>b.species==='butterfly'))
 await cycle('town')
 await save('results',result)
 assert.equal(h.errors.length,0)
} catch(e){
 if(p)await shot(p,'interrupted')
 await save('stopped',result)
 throw e
} finally{await h.close()}
