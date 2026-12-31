// node test/one.mjs sound-play --stars · 임시 저장 학급과 임시 Chrome 프로필에서만 실행한다.
import {chromium} from 'playwright'
import {depart} from './driver.mjs'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {clipNames,clipFile,songFile,songs,variants} from '../src/sound.ts'

const base=process.env.GS2_URL
assert.ok(base&&new URL(base).hostname==='127.0.0.1'&&process.env.GS2_STARS_FILE)
const out='output/playwright/wiki-sound'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport:{width:1366,height:768}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('response',r=>{if(r.status()>=400&&r.url().includes('/sound/'))errors.push(r.url())})
p.setDefaultTimeout(25000)
await p.addInitScript(()=>{
 const connect=AudioNode.prototype.connect
 const meters=[]
 // 실제 재생을 시작한 반복 음원만 센다. 요청만 하고 취소한 파일은 제외한다.
 const bgm=new Map(),paths=new WeakMap()
 const read=Response.prototype.arrayBuffer,decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start
 Response.prototype.arrayBuffer=async function(...args){
  const bytes=await read.apply(this,args)
  if(this.url.includes('/sound/bgm/'))paths.set(bytes,new URL(this.url).pathname)
  return bytes
 }
 AudioContext.prototype.decodeAudioData=async function(bytes,...args){
  const path=paths.get(bytes),buffer=await decode.call(this,bytes,...args)
  if(path)paths.set(buffer,path)
  return buffer
 }
 AudioBufferSourceNode.prototype.start=function(...args){
  if(this.loop&&paths.has(this.buffer)){
   bgm.set(this,paths.get(this.buffer))
   this.addEventListener('ended',()=>bgm.delete(this),{once:true})
  }
  return start.apply(this,args)
 }
 window.musicTracks=()=>Array.from(bgm.values())
 AudioNode.prototype.connect=function(to,...args){
  if(to===this.context.destination&&this instanceof GainNode){
   const meter=this.context.createAnalyser()
   meter.fftSize=4096
   connect.call(this,meter)
   meters.push({meter,node:this})
  }
  return connect.call(this,to,...args)
 }
 window.outputLevels=()=>meters.map(({meter,node})=>{
  const data=new Float32Array(meter.fftSize)
  meter.getFloatTimeDomainData(data)
  return {gain:node.gain.value,rms:Math.sqrt(data.reduce((a,b)=>a+b*b,0)/data.length)}
 })
})
const check=()=>p.evaluate(()=>window.outputLevels())
async function track(name){
 const path=songFile(name)
 await p.waitForFunction(path=>{
  const playing=window.musicTracks()
  return playing.length===1&&playing[0]===path&&window.outputLevels()[1].rms>.0001
 },path)
 console.log('재생',path)
}
const pick=k=>p.locator('[data-pick="'+k+'"]:visible').first().click()
const menu=()=>p.keyboard.press('Escape')
const slider=k=>p.locator('input[data-volume='+k+']')
async function ready(){
 await pick('continue')
 await p.waitForFunction(()=>window.__gs2?.read().playing)
 await p.waitForFunction(()=>window.outputLevels().length===2)
}
const shot=name=>p.screenshot({path:out+'/'+name+'.jpg',quality:94})
try{
 await p.goto(base+'/student?room=stars&who=s01&qa=1')
 await ready()
 await p.waitForFunction(()=>window.outputLevels()[1].rms>.0001)
 await menu()
 await slider('music').waitFor()
 await p.waitForTimeout(480)
 await shot('audio')
 console.log('등교',await check())
 await slider('music').press('Home')
 await p.waitForTimeout(210)
 let [fx,music]=await check()
 assert.ok(fx.gain>0&&music.gain===0&&music.rms===0)
 await pick('music')
 await slider('music').press('ArrowRight')
 assert.equal(await slider('music').inputValue(),'46')
 await slider('effects').press('End')
 await slider('effects').press('ArrowLeft')
 assert.equal(await slider('effects').inputValue(),'99')
 await pick('sound')
 await p.waitForFunction(()=>window.outputLevels()[1].rms>.0001)
 await p.waitForTimeout(250)
 ;[fx,music]=await check()
 assert.ok(fx.gain===0&&fx.rms===0&&music.gain>0&&music.rms>0)
 console.log('효과음만 끄기',fx,music)
 await menu()
 await p.keyboard.press('b')
 await p.locator('#s-overlay').waitFor({state:'visible'})
 await p.waitForTimeout(160)
 ;[fx,music]=await check()
 assert.ok(fx.gain===0&&fx.rms===0&&music.rms>0,'효과음을 끈 상태에서 가방을 열면 배경음악만 들린다')
 await menu()
 await menu()
 await slider('effects').waitFor()
 assert.equal(await p.locator('.gs-audio [data-pick=sound]').getAttribute('aria-pressed'),'false')
 await p.setViewportSize({width:820,height:520})
 await p.waitForTimeout(450)
 await shot('audio-small')
 await p.setViewportSize({width:390,height:844})
 await p.waitForTimeout(450)
 await shot('audio-phone')
 assert.ok(await p.locator('.gs-audio').evaluate(v=>v.scrollWidth<=v.clientWidth+1))
 await p.setViewportSize({width:1366,height:768})
 await p.reload()
 await ready()
 await menu()
 assert.equal(await slider('music').inputValue(),'46')
 assert.equal(await slider('effects').inputValue(),'99')
 assert.equal(await p.locator('.gs-audio [data-pick=sound]').getAttribute('aria-pressed'),'false')
 await pick('music')
 await pick('sound')
 await p.waitForTimeout(210)
 ;[fx,music]=await check()
 assert.ok(fx.gain>.95&&music.gain===0&&music.rms===0)
 await slider('effects').press('Escape')
 await p.locator('#s-overlay').waitFor({state:'hidden'})
 await p.keyboard.press('b')
 await p.waitForFunction(()=>window.outputLevels()[0].rms>.0002)
 console.log('가방 소리만',await check())
 await menu()
 await menu()
 await pick('sound')
 await p.waitForTimeout(260)
 assert.ok((await check()).every(o=>o.rms===0&&o.gain===0))
 await pick('music')
 await pick('sound')
 await pick('close')
 await track('class')
 await p.locator('#s-campus:visible').click()
 await pick('school-plot')
 await track('nature')
 await pick('close')
 await track('class')
 await p.keyboard.press('m')
 await pick('paths')
 await track('play')
 await menu();await pick('cancel');await pick('end')
 await track('class')
 await p.locator('#s-campus:visible').click()
 await pick('go:garden')
 await depart(p)
 await track('walk')
 const mobile=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 mobile.on('pageerror',e=>errors.push(e.message))
 await mobile.goto(base+'/student?room=stars&who=s02&qa=1')
 await mobile.locator('[data-pick=continue]:visible').first().tap()
 await mobile.waitForFunction(()=>window.__gs2?.read().unlocked)
 await mobile.locator('[data-action=menu]:visible').first().tap()
 const channel=mobile.locator('.gs-audio [data-pick=music]')
 await channel.tap()
 const muted=mobile.locator('.gs-audio [data-pick=music][aria-pressed=false]')
 await muted.waitFor()
 const range=mobile.locator('[data-volume=effects]')
 const rect=await range.boundingBox()
 await mobile.touchscreen.tap(Math.round(rect.x+rect.width*.29),Math.round(rect.y+rect.height/2))
 assert.ok(Number(await range.inputValue())<40)
 assert.equal(await muted.count(),1)
 assert.ok(await mobile.locator('.gs-audio').evaluate(v=>v.scrollWidth<=v.clientWidth+1&&v.getBoundingClientRect().bottom<=innerHeight))
 await mobile.screenshot({path:out+'/touch.jpg',quality:94})
 await mobile.close()
 const t=await browser.newPage()
 await t.goto(base+'/teacher?room=stars&qa=1')
 await t.locator('#t-call').click()
 await p.bringToFront()
 await p.waitForFunction(()=>window.__gs2.read().mode==='recall')
 await p.waitForFunction(()=>!window.musicTracks().length&&window.outputLevels()[1].rms===0)
 await p.waitForFunction(()=>window.__gs2.read().mode==='free'&&window.__gs2.read().zone==='class',null,{timeout:30000})
 console.log('모이는 동안 배경음악 정지와 복귀 확인')
 const files=clipNames.flatMap(k=>Array.from({length:variants[k]??1},(_,i)=>clipFile(k,i))).concat(Object.keys(songs).map(songFile))
 const result=await p.evaluate(async list=>{
  const decoder=new OfflineAudioContext(2,1,48000)
  const buffer=[]
  for(const file of list){
   const r=await fetch(file)
   if(!r.ok||r.headers.get('content-type')!=='audio/mpeg')throw Error(file)
   const sound=await decoder.decodeAudioData(await r.arrayBuffer())
   if(sound.numberOfChannels!==2||sound.duration<.05)throw Error(file)
   buffer.push(sound.duration)
  }
  return buffer.length
 },files)
 assert.equal(result,45)
 assert.deepEqual(errors,[])
 console.log('재접속 후 설정, 두 채널 독립 조작, 모두 끄기, 모바일 화면, 45개 음원 디코딩 확인')
}catch(e){
 await shot('error').catch(()=>{})
 console.log('진단',await check().catch(()=>null),errors)
 throw e
}finally{await browser.close()}
