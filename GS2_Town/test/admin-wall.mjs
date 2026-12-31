// node test/one.mjs admin-wall --stars 로 두 임시 학급의 교실 벽을 비교한다.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright'
import {fixture,pupils} from './online-fixture.mjs'

const local=process.env.GS2_URL
assert.ok(process.env.GS2_ROOM==='stars'&&/^http:\/\/127\.0\.0\.1:\d+$/.test(local)&&
 resolve(process.env.GS2_STARS_FILE).startsWith(resolve(tmpdir())+sep))
const f=await fixture()
let browser
try{
 const {password}=await f.enroll(pupils.slice(0,1))
 browser=await chromium.launch({channel:'chrome',headless:true})
 await mkdir('evidence/admin',{recursive:true})
 for(const online of [false,true]){
  const p=await browser.newPage({ignoreHTTPSErrors:true,viewport:{width:1366,height:768}})
  await p.addInitScript(()=>{
   const labels=new WeakMap(),draw=CanvasRenderingContext2D.prototype.fillText
   CanvasRenderingContext2D.prototype.fillText=function(...args){
    const sheet=this.canvas
    if(sheet.width===420&&sheet.height===510){
     if(!labels.has(sheet))labels.set(sheet,[])
     labels.get(sheet).push(args[0])
    }
    return draw.apply(this,args)
   }
   window.__THREE_DEVTOOLS__=new EventTarget()
   window.__THREE_DEVTOOLS__.addEventListener('observe',({detail})=>{
    if(!detail.isScene)return
    detail.onAfterRender=(renderer,scene,camera)=>{
     if(renderer.domElement.id==='v-room')window.wall={renderer,scene,camera,labels}
    }
   })
  })
  await p.goto(online?f.origin+'/tv':local+'/tv?room=stars')
  if(online){
   await p.fill('[name=password]',password)
   await p.keyboard.press('Enter')
  }
  await p.waitForFunction(()=>window.wall?.scene.getObjectByName('우리 반 교실'))
  const {name,words,position,dimensions,texture,triangles,calls,image}=await p.evaluate(()=>{
   const {renderer,scene,camera,labels}=window.wall
   const board=scene.getObjectByName('동네 산책 안내')??scene.getObjectByName('예시 시간표')
   const {width,height}=board.geometry.parameters,sheet=board.material.map.image
   // 실제 TV 장면에서 카메라만 벽 가까이 옮긴다.
   const close=camera.clone()
   Object.assign(close,{left:-1.6,right:1.6,top:1,bottom:-1})
   close.position.set(3.1,1.9,-2.2)
   close.lookAt(board.position)
   close.updateProjectionMatrix()
   renderer.setSize(1440,900,false)
   board.visible=false
   renderer.render(scene,close)
   const without=renderer.info.render.calls
   board.visible=true
   renderer.render(scene,close)
   return {name:board.name,words:labels.get(sheet),position:board.position.toArray(),dimensions:[width,height],
    texture:[sheet.width,sheet.height],triangles:board.geometry.index.count/3,calls:renderer.info.render.calls-without,
    image:renderer.domElement.toDataURL()}
  })
  assert.deepEqual(position,[2.572,1.598,-5.48])
  assert.deepEqual(dimensions,[1.016,1.235])
  assert.deepEqual(texture,[420,510])
  assert.equal(triangles,2)
  assert.equal(calls,1)
  if(online){
   assert.equal(name,'동네 산책 안내')
   assert.deepEqual(words,[name,'운정초 운동장','새암공원','소리천','호수공원'])
  }else{
   assert.equal(name,'예시 시간표')
   assert.equal(words[0],'우리 반 시간표')
   assert.equal(words.length,36)
   assert.equal(words.filter((_,i)=>i%7===1).join(''),'월화수목금')
   for(const subject of ['국어','수학','과학','음악','미술','체육'])assert.equal(words.filter(w=>w===subject).length,5)
  }
  await writeFile('evidence/admin/wall-'+(online?'online':'local')+'.png',Buffer.from(image.split(',')[1],'base64'))
  console.log(name,words.length+'개 표기 · 위치와 액자 크기 · 420×510 질감 · 삼각형 2개 · 그리기 1회 통과')
  await p.close()
 }
}finally{
 await browser?.close()
 await f.close()
}
