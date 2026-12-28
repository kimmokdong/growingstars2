import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
export const base=process.env.GS2_URL||'http://127.0.0.1:5303'
export const room=process.env.GS2_ROOM||'test'
export const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
export async function harness(folder='walk',options={}){
 const out=process.env.GS2_EVIDENCE||'evidence/'+folder
 await mkdir(out,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
 const errors=[],warnings=[],calls=[]
 const open=async (name,params='',opts={})=>{
  const p=await browser.newPage({viewport:{width:1366,height:768},...options,...opts})
  p.setDefaultTimeout(7200)
  p.on('pageerror',e=>{errors.push(name+' '+e.stack);console.warn(e.message)})
  p.on('console',m=>{
   if(m.type()==='error'){errors.push(name+' '+m.text());console.warn(name,m.text().slice(0,170))}
   else if(m.type()==='warning'&&!warnings.includes(m.text()))warnings.push(m.text().slice(0,290))
  })
  p.on('response',r=>{if(r.status()>=400)console.log('응답 오류',r.status(),r.url())})
  p.on('request',r=>{if(r.url().includes('/api/event')){const {type,data}=r.postDataJSON();calls.push({time:Date.now(),name,type,data:{...data,photo:data.photo?.length}})}})
  const dest=new URL('/'+name+'?qa=1&room='+room,base)
  for(const [key,value] of new URLSearchParams(params))dest.searchParams.set(key,value)
  const url=dest.toString()
  await p.goto(url,{waitUntil:'domcontentloaded'})
  if(name==='student')await p.waitForFunction(()=>!!window.__gs2,{},{timeout:15000})
  else if(name==='teacher'||name==='tv')await p.locator(name==='teacher'?'#t-seats':'#v-main').waitFor()
  return p
 }
 const shot=async(p,name,time=125)=>{
  if(time)await p.waitForTimeout(time)
  await p.screenshot({path:out+'/'+name+'.png',timeout:12000})
 }
 const read=p=>p.evaluate(()=>window.__gs2.read())
 const state=async(as='teacher',rm=room,student='s01')=>(await fetch(base+'/api/state?as='+as+'&room='+rm+'&who='+student)).json()
 const save=(name,d)=>writeFile(out+'/'+name+'.json',JSON.stringify(d,null,2))
 const close=async ()=>{
   await save('browser',{errors,warnings,calls})
   await browser.close()
   if(errors.length)console.log('오류',errors.slice(0,3))
 }
 return {open,shot,read,state,save,errors,warnings,calls,close,out,browser}
}
export const btn=(p,key)=>p.locator('[data-pick="'+key+'"]:visible').first().click()
export const teacher=(p,key)=>p.locator('[data-do="'+key+'"]:visible').first().click()
export const submit=p=>p.locator('#t-submit').click()
export async function reset(p){
 await teacher(p,'reset')
 await p.locator('[name=ok]').check();await submit(p)
 await p.locator('#t-dialog').waitFor({state:'hidden'})
}
export const read=p=>p.evaluate(()=>window.__gs2.read())
export async function waitState(p,pred,ms=5000){
 const end=Date.now()+ms
 let s
 do{
  s=await read(p)
  if(pred(s))return s
  await p.waitForTimeout(55)
 }while(Date.now()<end)
 throw Error('학생 상태 대기 초과 '+String(pred)+' '+JSON.stringify(s).slice(0,1600))
}
export async function quick(p){
 await btn(p,'continue')
 return waitState(p,s=>s.unlocked&&s.playing)
}
export async function follow(p,timeout=30000){
 const before=Date.now()
 const initial=await read(p)
 await p.keyboard.down('Space')
 let s
 try{
  // 선언한 경로가 활성화되기 전에 화면이 한 프레임도 그려지지 않은 상태를 도착으로 처리하지 않는다.
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  await p.waitForTimeout(110)
  s=await waitState(p,q=>q.unlocked&&!q.path.length,timeout)
 }finally{await p.keyboard.up('Space')}
 console.log('이동',initial.zone,'→',s.zone,'도착',s.prompt,((Date.now()-before)/1000).toFixed(2)+'s',s.hero.x.toFixed(2),s.hero.z.toFixed(2))
 return s
}
export async function depart(p,shot){
 const started=Date.now()
 const route=await follow(p,11000)
 assert.equal(route.spot?.kind,'door')
 await p.keyboard.press('e');await waitState(p,s=>s.zone==='hall'&&s.unlocked)
 if(shot)await shot(p,'hall')
 const next=await follow(p,10500)
 assert.equal(next.spot?.kind,'yard')
 await p.keyboard.press('e')
 await waitState(p,s=>s.zone==='yard'&&s.unlocked,18000)
 if(shot)await shot(p,'yard',390)
 return Date.now()-started
}
export async function choose(p,goal){
 await p.keyboard.press('m')
 await btn(p,'go:'+goal)
 await waitState(p,s=>s.unlocked&&s.nav===goal)
}
export async function press(p,key,duration=100){
 await p.keyboard.down(key)
 await p.waitForTimeout(duration)
 await p.keyboard.up(key)
}
export function screenDir(dx,dz){
 return [['d'],['d','s'],['s'],['s','a'],['a'],['a','w'],['w'],['w','d']][(Math.round(Math.atan2(dx+dz,dx-dz)*4/Math.PI)+8)%8]
}
export async function hold(p,ks){
 for(const k of ks)await p.keyboard.down(k)
 return async()=>{for(const k of ks)await p.keyboard.up(k)}
}
export async function walk(p,point,threshold=.34,timeout=8500,slow=false){
 const start=Date.now()
 let keys='',release=async()=>{},s
 try{
  while(Date.now()-start<timeout){
   s=await read(p)
   const h=s.hero,d=Math.hypot(point.x-h.x,point.z-h.z)
   if(d<=threshold)return s
   const dir=screenDir(point.x-h.x,point.z-h.z)
   if(slow||d<1)dir.push('Shift')
   if(dir.join()!==keys){await release();keys=dir.join();release=await hold(p,dir)}
   await delay(35)
  }
  throw Error('도보 지점 접근 실패 '+JSON.stringify({point,hero:s.hero}))
 }finally{await release()}
}
export async function captureBug(p,shot,miss=true){
 // 네트워크 대기 도중에는 다음 나비를 향해 움직이거나 E를 다시 누르지 않는다.
 // 현장에서 성공하면 안내창을 띄우지 않으므로, 새 E 입력은 다음 관찰의 시작이다.
 if(!(await read(p)).activity)await p.keyboard.press('e')
 const start=await waitState(p,s=>s.activity==='life'&&s.unlocked)
 if(shot)await shot(p,'life')
 let attempts=0
 const settle=async()=>{
   await p.waitForTimeout(780)
   return waitState(p,s=>s.activity!=='life'||(s.unlocked&&!s.retrying&&s.hero.action!=='gather'&&s.prompt!=='관찰 중'),9500)
 }
 if(start.hero.action==='gather'){
   if(shot)await shot(p,'net',294)
   await settle()
 }else if(miss){
   await p.keyboard.press('e')
   if(shot)await shot(p,'net-miss',323)
   await settle()
 }
 for(;attempts<16;attempts++){
   const s=await read(p)
   if(s.activity!=='life')break
   const d=b=>Math.hypot(b.x-s.hero.x,b.z-s.hero.z)
   const b=s.meadow.filter(u=>u.landed).sort((a,b)=>(a.age/a.period)*1.75+d(a)-(b.age/b.period)*1.75-d(b))[0]
   if(!b){await delay(160);continue}
   const dx=b.x-s.hero.x,dz=b.z-s.hero.z
   const ks=screenDir(dx,dz)
   const up=await hold(p,ks)
   try{await waitState(p,q=>q.activity!=='life'||Math.hypot(b.x-q.hero.x,b.z-q.hero.z)<1.21,3000)}catch{}
   await up()
   await p.waitForTimeout(45)
   const ready=await read(p)
   if(ready.activity!=='life')break
   if(!ready.unlocked||ready.prompt==='관찰 중'||ready.hero.action==='gather'){await settle();continue}
   await p.keyboard.press('e')
   if(shot)await shot(p,'net',294)
   await settle()
 }
 await p.locator('#s-receipt').waitFor({timeout:6500})
 assert.equal((await read(p)).paused,false)
 if(shot)await shot(p,'field-receipt')
 await p.keyboard.press('r')
 await waitState(p,s=>s.bag.includes('life')&&!s.activity&&s.paused,5000)
 if(shot)await shot(p,'reward')
 return attempts
}
export async function displayItem(p,key='life',shot){
 await btn(p,'home')
 await waitState(p,s=>s.zone==='class'&&s.unlocked&&s.prompt==='내 책상')
 await p.keyboard.press('e')
 await btn(p,'put:'+key)
 await waitState(p,s=>s.display===key)
 if(shot)await shot(p,'desk')
}
