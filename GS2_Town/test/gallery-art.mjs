import { mkdir,writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

// 5304번의 독립 미리보기만 사용한다. 학급이나 서버 자료와 관계없는 가상 전시다.
const base='http://127.0.0.1:5304'
const health=await (await fetch(base+'/api/health',{redirect:'error'})).json()
assert.ok(health.port===5304&&health.dev&&health.app==='gs2-town')
const dir=fileURLToPath(new URL('../evidence/gallery-art/',import.meta.url))
await mkdir(dir,{recursive:true})
const mode=process.argv[2]||'look'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']})
const p=await browser.newPage({viewport:{width:1366,height:768}})
const data={mode,version:browser.version(),health,screens:{},errors:[],warnings:[],updates:0,started:new Date()}
await p.routeWebSocket(/^ws:\/\/127\.0\.0\.1:\d+\/\?token=/,socket=>{
  const server=socket.connectToServer()
  server.onMessage(msg=>{
    if(typeof msg==='string' && /^\{"type":"(full-reload|update)"/.test(msg)){data.updates++;return}
    socket.send(msg)
  })
})
p.on('pageerror',e=>{console.error(e.stack);data.errors.push(e.stack)})
p.on('console',m=>{
  if(m.type()==='error'){console.error(m.text().slice(0,540));data.errors.push(m.text())}
  if(m.type()==='warning'&&!data.warnings.includes(m.text()))data.warnings.push(m.text())
})
const invoke=(fn,value)=>p.evaluate(([fn,value])=>window.__gallery[fn](value),[fn,value])
const stats=()=>invoke('snapshot')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const frame=async(name,key)=>{
  if(key!==undefined) await p.keyboard.press('Digit'+key)
  await sleep(320)
  const state=data.screens[name]=await stats()
  await p.screenshot({path:dir+mode+'-'+name+'.png'})
  console.log(name,state.filter,state.view,state.calls,state.triangles,state.textures)
  assert.equal(state.error,0);assert.equal(state.lost,false)
}
try {
  await p.goto(base+'/src/gallery/preview.html?qa=1'+(mode==='hud'?'&hud':''),{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.__gallery?.snapshot().frames>14,undefined,{timeout:40000})
  if(mode==='cycle'){
    await frame('room',0)
    await frame('shelf',3)
    await invoke('show','empty');await frame('empty',1)
    const blank=await invoke('sample')
    await invoke('seek',3000)
    await sleep(120)
    await invoke('show','crowd');await frame('first')
    const first=await invoke('sample')
    await invoke('seek',3009);await frame('second')
    const second=await invoke('sample')
    await invoke('seek',3049);await frame('wrap')
    const wrap=await invoke('sample')
    await p.evaluate(()=>{const f=window.__gallery.show;f('full');f('empty')})
    await frame('withdrawn')
    const withdrawn=await invoke('sample')
    assert.equal(blank.length,80*56*4)
    // 하드웨어·소프트웨어 글자 가장자리의 반올림 차이는 8비트 채널 평균으로 비교한다.
    const diff=(a,b)=>a.reduce((n,c,i)=>n+Math.abs(c-b[i]),0)/a.length
    data.wallDifference={first:diff(first,blank),page:diff(second,first),loop:diff(first,wrap),removed:diff(blank,withdrawn)}
    assert.ok(data.wallDifference.first>10&&data.wallDifference.page>5)
    assert.ok(data.wallDifference.loop<1&&data.wallDifference.removed<1)
    data.assets=await p.evaluate(async()=>{
      const {galleryAssets}=await import('/src/gallery/catalog.ts')
      return galleryAssets.map(asset=>{
        const root=asset.create()
        const a={id:asset.id,nodes:0,source:asset.source,after:0}
        root.traverse(o=>a.nodes+=Number(!!o.isMesh))
        root.userData.assetDispose()
        root.userData.assetDispose()
        a.after=root.children.length
        return a
      })
    })
    assert.equal(data.assets.length,6)
    assert.ok(data.assets.every(a=>a.nodes>0&&!a.after&&a.source))
    assert.equal(data.errors.length,0)
  } else if (mode==='stress'||mode==='recheck') {
    const rate=async(filter)=>{
      await invoke('show',filter);await sleep(320)
      await invoke('reset')
      await sleep(3200)
      const val=await stats()
      console.log(filter,val.calls,val.triangles,val.fps,val.geo,val.textures)
      return val
    }
    data.samples=[await rate('full'),await rate('crowd'),await rate('empty')]
    data.cycles=[]
    await invoke('show','none');await sleep(200)
    const start=await stats()
    data.base=start
    const now=s=>[s.geo,s.textures]
    for(let i=0;i<4;i++){
      const group=[]
      for(const filter of ['empty','full','legacy','crowd','empty','none']){
        await invoke('show',filter)
        if(filter==='crowd') {
          await p.evaluate(()=>{for(let i=0;i<24;i++)window.__gallery.show('crowd')})
          await invoke('seek',17.2)
        }
        await sleep(215)
        const value=await stats();group.push(value)
        assert.equal(value.error,0);assert.equal(value.lost,false)
        if(filter==='none') assert.deepEqual(now(value),now(start))
      }
      assert.deepEqual(now(group[0]),now(group[4]))
      console.log('재입장',i+1,group.map(s=>s.geo+'/'+s.textures).join(' '))
      data.cycles.push(group)
    }
    assert.equal(data.errors.length,0)
  }else{
  await frame('room',0)
  await frame('entry',7)
  await frame('aisle',8)
  await frame('behind',9)
  for(const [i,name] of ['explore','fish','battle','quest','life','exit'].entries())await frame(name,i+1)
  await p.keyboard.press('e')
  await frame('empty',0)
  await frame('empty-fish',2)
  await frame('empty-battle',3)
  await invoke('show','legacy');await frame('legacy',8)
  await invoke('show','crowd');await frame('crowd',5)
  await p.setViewportSize({width:768,height:1024})
  await frame('tablet',7);await frame('tablet-fish',2)
  assert.equal(data.errors.length,0)
  }
} catch(error){
  data.error=error.stack;console.error(error.stack);process.exitCode=1
  await p.screenshot({path:dir+mode+'-failed.png'}).catch(()=>{})
} finally {
  data.ended=new Date()
  await writeFile(dir+mode+'.json',JSON.stringify(data,null,2))
  await browser.close()
}
