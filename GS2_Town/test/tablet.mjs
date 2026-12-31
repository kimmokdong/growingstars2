import {harness,reset,read,waitState,delay,teacher} from './driver.mjs'
import {editorReady,part,ed,pick} from './classroom.mjs'
import {distance,mouth} from '../src/field/shared/bugs.ts'
import assert from 'node:assert/strict'
const h=await harness('tablet',{viewport:{width:1024,height:768},hasTouch:true,isMobile:true,deviceScaleFactor:1})
let p,t,cdp
const checks=[],errors=h.errors
function mark(ok,name){assert.ok(ok,name);checks.push(name);console.log('✓',name)}
const tap=selector=>p.locator(selector+':visible').first().tap()
const button=key=>tap('[data-pick="'+key+'"]')
const pos=async selector=>{
 const b=await p.locator(selector).boundingBox()
 return {x:b.x+b.width*.5,y:b.y+b.height*.5,w:b.width}
}
const touch=(type,ps)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:ps.map(({x,y},i)=>({x,y,id:i+1,force:.62,radiusX:5,radiusY:5}))})
const end=()=>touch('touchEnd',[])
async function follow(ms=17000){
 await waitState(p,s=>s.unlocked&&s.path.length)
 const pt=await pos('#s-follow')
 await touch('touchStart',[pt])
 try{await waitState(p,s=>s.unlocked&&!s.path.length,ms)}finally{await end()}
 await delay(120)
}
async function outside(){
 await follow()
 await tap('#s-interact')
 await waitState(p,s=>s.zone==='hall'&&s.unlocked)
 await follow()
 await tap('#s-interact')
 await waitState(p,s=>s.zone==='yard'&&s.unlocked,15000)
}
async function stick(dx,dz){
 const o=await pos('#s-stick')
 const r=.39*o.w/Math.max(.001,Math.hypot(dx,dz))
 const q={x:o.x+(dx-dz)*.707107*r,y:o.y+(dx+dz)*.707107*r}
 await touch('touchStart',[o]);await touch('touchMove',[q])
 return q
}
async function catchNet(){
 const start=await waitState(p,s=>s.zone==='town'&&s.unlocked&&s.bugs.some(b=>b.species==='butterfly'))
 await tap('#s-tools [data-action=tool2]')
 await waitState(p,s=>s.tool==='net')
 await tap('#s-field-actions [data-action=slow]')
 await h.shot(p,'touch-life',308)
 const deadline=Date.now()+28000
 let swings=0
 while(Date.now()<deadline){
  const {hero,bugs,box}=await read(p)
  if(box.length>start.box.length)break
  const butterflies=bugs.filter(b=>b.species==='butterfly')
  const overlap=bugs.some(b=>b.hit&&b.species!=='butterfly')
  if(butterflies.some(b=>b.hit)&&!overlap&&hero.action!=='gather'){
   await tap('#s-field-actions [data-press=attack]:has-text("휘두르기")')
   if(++swings===1)await h.shot(p,'touch-swing',334)
   await delay(760)
   continue
  }
  const b=butterflies.filter(b=>b.mode==='rest'||b.mode==='fly')
   .sort((a,b)=>distance(hero,a.to)-distance(hero,b.to))[0]
  if(!b){await delay(80);continue}
  // 다음 꽃에 채가 닿는 자리에서 기다리고, 너무 가까우면 한 걸음 물러나요.
  const d=distance(hero,b.to)
  if(d>1.05&&distance(mouth(hero),b.to)<.35){await delay(75);continue}
  const dir=d<1.05?-1:1
  await stick(dir*(b.to.x-hero.x),dir*(b.to.z-hero.z))
  try{await delay(d>1.6?140:65)}finally{await end()}
 }
 const caught=await waitState(p,s=>s.box.length===start.box.length+1&&s.bag.includes('life'))
 assert.ok(swings>0)
 assert.equal(caught.paused,false)
 assert.equal(caught.box.at(-1).species,'butterfly')
 await tap('#s-field-card')
 await waitState(p,s=>s.paused&&s.bag.includes('life'))
 await p.locator('#s-panel [data-pick="bug:'+caught.box.at(-1).id+'"]').waitFor()
}
try{
 t=await h.open('teacher','',{hasTouch:false,isMobile:false,viewport:{width:1280,height:720}})
 await reset(t);p=await h.open('student')
 cdp=await p.context().newCDPSession(p)
 await button('first');await button('setup');await editorReady(p)
 await part(p,'hair').tap();await pick(p,4).tap()
 await h.shot(p,'touch-hair',610)
 const q=p.locator('.gsav-area'),old=await q.getAttribute('data-facing')
 await touch('touchStart',[{x:157,y:310}])
 for(let i=1;i<=12;i++)await touch('touchMove',[{x:157+i*13,y:310}])
 await end()
 await h.shot(p,'touch-turn',360)
 mark(old!==(await q.getAttribute('data-facing')),'터치로 헤어 선택과 드래그 회전')
 await ed(p,'next').tap();await part(p,'bag').waitFor()
 await part(p,'weapon').tap();await pick(p,2).tap()
 await ed(p,'next').tap()
 await p.getByRole('button',{name:'교실 둘러보기'}).tap()
 const ready=await waitState(p,s=>s.playing&&s.unlocked)
 mark(ready.look.hair===4&&ready.look.weapon===2&&ready.look.skin===1,'편집 결과와 보관 상태')
 await h.shot(p,'touch-class',420)
 await stick(1,1);await delay(338)
 await p.setViewportSize({width:768,height:1024})
 await delay(400);await end().catch(()=>{})
 const a=await read(p);await delay(230);const b=await read(p)
 mark(a.hero.speed===0&&Math.hypot(a.hero.x-b.hero.x,a.hero.z-b.hero.z)<.02,'태블릿 회전 시 스틱 해제')
 await h.shot(p,'portrait')
 await p.setViewportSize({width:1024,height:768});await delay(160)
 await tap('#s-home');await waitState(p,s=>s.unlocked&&s.prompt==='내 책상')
 await outside()
 await h.shot(p,'touch-yard')
 await follow(27000);await catchNet()
 await h.shot(p,'touch-reward',270)
 await button('home');await waitState(p,s=>s.zone==='class'&&s.unlocked)
 await tap('#s-interact');await button('put:life');await button('share')
 await waitState(p,s=>s.shares===1)
 const notice=p.locator('#toast:visible').filter({hasText:'우리 반 전시대'})
 await notice.waitFor()
 mark(await notice.evaluate(el=>el.getBoundingClientRect().height<innerHeight/4),'책상 공유 알림이 화면 높이의 4분의 1보다 작게 표시됨')
 await h.shot(p,'touch-desk',330)
 await button('close')
 mark(true,'터치만으로 교실·복도·운동장·꽃밭·채집·귀환·전시 공유')
 await tap('[data-action=map]');await h.shot(p,'touch-map',350);await button('go:battle')
 await outside()
 await follow(52000)
 if((await read(p)).tool!=='weapon')await tap('#s-tools [data-action=tool1]')
 await waitState(p,s=>s.unlocked&&s.tool==='weapon'&&!s.activity&&s.field.foes.enemies.length===4)
 await tap('#s-attack')
 await waitState(p,s=>s.field.foes.attacks===1)
 const m=await stick(1,-1)
 const y=await waitState(p,s=>s.hero.move>.1&&s.hero.speed>0,2200)
 await touch('touchStart',[m,await pos('#s-dodge')])
 // 인코딩이 끝날 때까지 기다리면 짧은 회피 동작이 이미 끝날 수 있다.
 const dodge=await waitState(p,s=>s.field.foes.dodges===1&&s.hero.action==='dodge',1700)
 const shot=h.shot(p,'two-fingers',44)
 await delay(91);await end()
 const landing=await waitState(p,s=>s.hero.action!=='dodge',1800)
 await shot
 const dx=landing.hero.x-y.hero.x,dz=landing.hero.z-y.hero.z
 mark(y.hero.move>.1&&dodge.field.foes.dodges===1&&dodge.hero.action==='dodge','두 손가락 이동 중 방향 회피')
 mark(dz<-.55&&dx>.55&&Math.abs(dx+dz)<.34,'스틱의 오른쪽 입력으로 회피 거리와 방향 일치')
 await delay(395)
 await tap('#s-skill')
 const magic=await waitState(p,s=>s.field.foes.skills===1&&s.field.foes.skill>0,1800)
 mark(magic.field.foes.skills===1,'비법 한 번만 발동하고 재사용 대기 시작')
 await h.save('touch-motion',{before:y.hero,during:dodge.hero,after:landing.hero,dx,dz,magic:magic.hero})
 await h.shot(p,'touch-spell',342)
 await teacher(t,'recall')
 await h.shot(p,'touch-recall',440)
 await waitState(p,s=>s.mode==='lesson'&&s.zone==='class',14000)
 const f=await read(p)
 mark(!f.hero.armed&&!f.activity&&f.hero.hp===100&&f.bag.includes('life'),'전투 중 수업 복귀, 임시 연필 해제와 소장품 유지')
 await h.shot(p,'touch-returned')
 mark(!h.errors.length,'모의 태블릿 브라우저 오류 없음')
}catch(e){
 if(p){await h.shot(p,'failure');console.log('현재',JSON.stringify(await read(p)).slice(0,1280))}
 throw e
}finally{
 await h.save('device',{device:'Chrome 에뮬레이션',resolution:'1024x768, 768x1024',checks,errors})
 await h.close()
}
