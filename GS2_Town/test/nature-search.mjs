// node test/one.mjs nature-search --source 로 임시 학급에서만 실행한다.
import assert from 'node:assert/strict'
import {harness,quick,waitState,walk,captureBug,read} from './driver.mjs'
import {reach} from './routes.mjs'
import {wildPlants} from '../src/field/shared/plantTrail.ts'

assert.ok(process.env.GS2_ROOM==='test'&&/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.GS2_URL))
const h=await harness('nature-search',{hasTouch:true})
let p
try{
 p=await h.open('student')
 await quick(p)
 await reach(p,'life')
 await p.keyboard.press('2')
 await waitState(p,s=>s.tool==='net')
 await p.locator('.s-nature .bug:visible').first().waitFor()
 await h.shot(p,'insects',530)
 await p.setViewportSize({width:1024,height:768})
 await p.locator('[data-action=tool4]').tap()
 await waitState(p,s=>s.tool==='lens')
 const s=await h.state('student')
 const patch=s.field.bugs.plants.find(q=>q.kind===5)
 await walk(p,patch,.96)
 await waitState(p,s=>s.hero.speed===0)
 await h.shot(p,'plants',450)
 await p.locator('#s-field-actions [data-press=attack]').tap()
 await p.locator('.s-nature .focus:visible').waitFor()
 await h.shot(p,'focus',380)
 const card=p.locator('#s-field-card')
 await card.filter({hasText:'첫 발견'}).waitFor()
 const found=(await h.state('student')).me.field.terrarium.found
 assert.ok(found.includes(wildPlants[patch.kind].name))
 await h.shot(p,'record')
 await p.keyboard.press('4')
 await waitState(p,s=>s.tool==='weapon')
 await p.locator('.s-nature').waitFor({state:'hidden'})
 await captureBug(p,undefined,false)
 await h.shot(p,'catch')
 await p.locator('[data-pick^="donatebug:"]:visible').first().tap()
 const form=p.locator('dialog.s-tank form')
 await form.locator('input').fill('햇살이')
 await h.shot(p,'donate')
 await form.locator('button[type="submit"]').tap()
 await waitState(p,s=>s.box.length===0&&s.terrarium.list.length===1)
 assert.equal((await read(p)).terrarium.recent.name,'햇살이')
 await waitState(p,s=>s.unlocked&&!s.hero.armed&&s.hero.action==='idle')
 await p.keyboard.press('1')
 await waitState(p,s=>s.tool==='weapon')
 await reach(p,'fish')
 await p.keyboard.press('e')
 await waitState(p,s=>s.trial?.phase==='aim',11000)
 await p.locator('[data-bait="2"]').tap()
 await waitState(p,s=>s.trial?.bait==='옥수수')
 await h.shot(p,'bait')
 await p.keyboard.press('2')
 await waitState(p,s=>s.trial?.bait==='지렁이')
 await p.keyboard.press('e')
 const cast=await waitState(p,s=>s.trial?.phase==='cast')
 assert.ok(cast.trial.wait<2.1)
 assert.deepEqual(h.errors,[])
 console.log('돋보기, 도감, 잠자리채, 반 기증, 미끼 선택과 던지기 통과',found,cast.trial.bait)
}catch(e){
 if(p){await h.shot(p,'failure');const s=await read(p);console.log(s.hero,s.zone,s.nav,s.tool,s.prompt,s.trial)}
 throw e
}finally{await h.close()}
