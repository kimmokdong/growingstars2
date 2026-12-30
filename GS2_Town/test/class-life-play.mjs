// 가상 학생의 기증·전시 명령을 저장한 뒤 관찰자는 게임 안의 길 안내로 두 곳에 들어간다.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {StarsRoom} from '../server/stars.mjs'
import {give} from '../server/field/bugs.mjs'
import {species} from '../src/field/shared/bugs.ts'
import {names} from '../src/field/shared/terrarium.ts'
import {fishCards} from '../src/field/shared/wildCards.ts'

const dir=await mkdtemp(join(tmpdir(),'gs2-habitat-')),file=join(dir,'class.json')
const now=Date.now()-120000
const room=new StarsRoom(file,now)
const full=process.argv.includes('--full')
const movie=process.argv.includes('--video')
const insects=['butterfly','butterfly','hopper','stag','ff-242c1dd3','ff-ed5b0587','ff-27c5c17d','ff-3630fcff','ff-64e742a4','ff-95c3db9b','ff-9b46e546','ff-a2b49d21']
const fish=['koi','silver','silver','silver','sunny','loach','goldfish','neon','neon','puffer','tang','clown']
if(full){
 insects.push(...Object.keys(species).filter(id=>!insects.includes(id)).slice(0,24-insects.length))
 fish.push(...fishCards.map(c=>c[0]).filter(id=>!fish.includes(id)).slice(0,24-fish.length))
}
let serial=0
for(const [i,id] of insects.entries()){
 const p=room.s.pupils[i],time=now+i*600
 const request=(type,data)=>({type,data,id:'sample-'+ ++serial,epoch:room.s.epoch})
 const event=(type,data={})=>room.command('student',p.id,request(type,data),time)
 const act=(type,data)=>room.fieldAct(p.id,request(type,data),time)
 event('join')
 const b={id:'garden-'+i,species:id,pattern:i%4,habit:i%4,mm:Math.round(species[id].mm),place:species[id].place,at:now}
 assert.ok(give(p,b))
 p.bag.push('fish');p.samples.fish.push(fish[i])
 // 마지막 학생은 친구가 관찰을 시작한 후에 기증하고 공유한다.
 if(i===insects.length-1)continue
 const draft=act('donate-preview',{id:b.id,name:names[i]})
 assert.ok(draft.ok)
 assert.ok(act('donate',{id:b.id,token:draft.token}).ok)
 event('display',{item:'fish',variant:fish[i]})
 event('share',{item:'fish'})
}
room.save()
const server=spawn(process.execPath,['server/main.mjs'],{windowsHide:true,env:{...process.env,GS2_STARS_FILE:file,GS2_PORT:'0'}})
let h,p,stream
try{
 server.stderr.pipe(process.stderr)
 process.env.GS2_URL=await new Promise((ok,no)=>{
  server.stdout.on('data',data=>{
   const url=String(data).match(/http:\/\/127\.0\.0\.1:\d+/)
   if(url)ok(url[0])
  })
  server.once('exit',()=>no(Error('서버 중단')))
 })
 process.env.GS2_ROOM='stars'
 const {harness,quick,choose,follow}=await import('./driver.mjs')
 h=await harness(full?'class-life-full':'class-life')
 p=await h.open('student','who=s01')
 p.setDefaultTimeout(27000)
 const shot=async(name,delay=500)=>{
  await p.waitForTimeout(delay)
  await p.screenshot({path:h.out+'/'+name+'.jpg',quality:93})
 }
 const video=async(name,ms)=>{
  if(!movie)return
  const data=await p.locator('dialog.bio canvas').first().evaluate(async(canvas,ms)=>{
   const stream=canvas.captureStream(30),chunks=[]
   const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:9200000})
   const stopped=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=reject})
   recorder.ondataavailable=e=>chunks.push(e.data)
   recorder.start()
   await new Promise(resolve=>setTimeout(resolve,ms))
   recorder.stop()
   await stopped
   stream.getTracks().forEach(track=>track.stop())
   const reader=new FileReader()
   return await new Promise(resolve=>{
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.readAsDataURL(new Blob(chunks))
   })
  },ms)
  await writeFile(h.out+'/'+name+'.webm',Buffer.from(data,'base64'))
 }
 await quick(p)
 const i=insects.length-1,base=process.env.GS2_URL
 const query='?as=student&room=stars&who='+room.s.pupils[i].id+'&pane=later'
 stream=await fetch(base+'/api/stream'+query)
 assert.ok(stream.ok)
 const {epoch}=await fetch(base+'/api/state'+query).then(r=>r.json())
 const send=async(type,data={})=>{
  const url=base+'/api/'+(type.startsWith('donate')?'field':'event')+query+'&receipt=1'
  const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json',origin:base},
   body:JSON.stringify({type,data,epoch,id:'later-'+ ++serial})})
  const result=await response.json()
  assert.ok(response.ok&&result.ok!==false,JSON.stringify(result))
  return result
 }
 await send('join')
 for(const kind of ['terrarium','aquarium']){
  const water=kind==='aquarium'
  await choose(p,kind)
  await follow(p,60000)
  await p.keyboard.press('e')
  const panel=p.locator('dialog.bio')
  const button=key=>panel.locator('[data-pick="'+key+'"]')
  await panel.locator('.bio-class').click({timeout:55000})
  await p.locator('dialog.bio[data-models=ready][data-community=true]').waitFor({timeout:90000})
  const list=panel.locator('.bio-pick select')
  assert.equal(await list.locator('option').count(),i)
  await list.selectOption({index:1})
  const selected=await list.inputValue()
  if(water){
   await send('display',{item:'fish',variant:fish[i]})
   await send('share',{item:'fish'})
  }else{
   const id='garden-'+i
   const draft=await send('donate-preview',{id,name:names[i]})
   await send('donate',{id,token:draft.token})
  }
  await list.locator('option').nth(i).waitFor({state:'attached'})
  await p.locator('dialog.bio[data-models=ready][data-mode=follow]').waitFor()
  assert.equal(await list.inputValue(),selected,'새로 합류할 때 기존 따라보기를 유지한다')
  await button('home').click()
  const options=await list.locator('option').evaluateAll(opts=>opts.map(o=>[o.value,o.label]))
  assert.equal(options.length,insects.length)
  assert.equal(new Set(options.map(o=>o[0])).size,insects.length)
  console.log(kind,options.length,options.slice(0,4))
  await shot(kind,2600)
  await shot(kind+'-later',1800)
  await video(kind+'-wide',6400)
  await button('tour').click()
  await p.locator('dialog.bio[data-mode=tour]').waitFor()
  await shot(kind+'-tour',1800)
  await video(kind+'-tour',5200)
  await button('home').click()
  const targets=water?[1,2,6,10,5]:[0,1,3,8,5,2]
  for(const index of targets){
   await list.selectOption({index})
   await p.locator('dialog.bio[data-mode=follow]').waitFor()
   await shot(kind+'-'+index,1000)
   if(index===(water?2:0))await video(kind+'-close',5300)
   if(index===(water?5:8))await video(kind+'-macro',5400)
   assert.ok(await panel.locator('.bio-state').innerText())
   console.log(index,await panel.getAttribute('data-species'),await panel.locator('.bio-state').innerText())
  }
  if(!water){
   await list.selectOption({label:names[0]})
   await button('food').click();await button('food:flowers').click()
   await panel.locator('.bio-state').filter({hasText:'먹이를 먹는 중'}).waitFor()
   await shot('feeding')
   await p.waitForFunction(()=>window.__gs2.read().terrarium.feed)
   await p.waitForTimeout(1900)
   const state=await fetch(process.env.GS2_URL+'/api/state?room=stars&as=student&who=s01').then(r=>r.json())
   assert.ok(state.me.field.bugs.book.butterfly.seen.includes('feed'))
   await button('food').click()
  }
  await button('home').click()
  await p.setViewportSize({width:390,height:800})
  await shot(kind+'-mobile')
  await p.setViewportSize({width:1366,height:768})
  await button('book').click()
  await panel.locator('.bio-pages [data-species="'+(water?'koi':'ff-e821b058')+'"]').click()
  await p.locator('dialog.bio[data-community=false][data-models=ready]').waitFor({timeout:45000})
  await button('places').click()
  await panel.locator('.bio-class').click()
  await p.locator('dialog.bio[data-community=true][data-models=ready]').waitFor({timeout:90000})
  assert.equal(await list.locator('option').count(),insects.length)
  await button('close').click()
  await panel.waitFor({state:'detached'})
 }
 assert.deepEqual(h.errors,[])
 console.log('기증 곤충 · 공유 물고기 · 개체 선택 · 먹이 기록 · 도감 왕복 통과')
}catch(e){
 if(p&&!p.isClosed())await h.shot(p,'error')
 throw e
}finally{
 await stream?.body?.cancel()
 await h?.close()
 if(server.exitCode===null){const stopped=once(server,'exit');server.kill();await stopped}
 await rm(dir,{recursive:true,force:true})
}
