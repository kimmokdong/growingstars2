// node test/shops-load.mjs
// 수업용 오프라인 측정기에서 상가 앞을 왕복한다. CPU 감속은 학교 기기의 GPU·네트워크를 재현하지 않는다.
import {chromium} from 'playwright'
import {writeFile,readFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const target=new URL('../evidence/renewal/devices/학교기기_한빛마을_성능측정.html',import.meta.url)
const folder=new URL('../evidence/renewal/hardware/',import.meta.url)
const viewport={width:1366,height:768}
const build=JSON.parse(await readFile(new URL('../dist/release.json',import.meta.url))).hash
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport,offline:true})
const session=await p.context().newCDPSession(p)
const result={build,chrome:browser.version(),viewport,rows:[],errors:[],outbound:[],passed:false}
p.on('pageerror',e=>result.errors.push(e.message))
p.on('request',r=>{if(!/^(file:|blob:|data:)/.test(r.url()))result.outbound.push(r.url())})
p.on('console',m=>{if(m.type()==='error')result.errors.push(m.text().slice(0,140))})
p.on('websocket',s=>result.outbound.push(s.url()))
try{
 await p.goto(target.href)
 await p.locator('#start:enabled').waitFor({timeout:51000})
 result.revision=await p.locator('meta[name=app-revision]').getAttribute('content')
 await p.selectOption('#season','spring')
 for(const cpu of [1,4]){
   await session.send('Emulation.setCPUThrottlingRate',{rate:cpu})
   for(const scene of ['eight','paper']){
     await p.selectOption('#preview',scene)
     await p.waitForFunction(id=>document.querySelector('#number').dataset.scene===id&&
       document.querySelector('#rate').textContent!=='―'&&document.querySelector('#note').textContent.includes('화면 안 24명'),scene)
     await p.waitForTimeout(1300)
     const record=await p.evaluate(()=>new Promise((resolve,reject)=>{
       const frame=document.querySelector('#stage'),rate=document.querySelector('#rate'),note=document.querySelector('#note')
       const deltas=[],reads=[],sizes=new Set()
       let start,prev,next=0
       function step(t){
         if(document.hidden||document.querySelector('#panel').open)return reject(Error('시험 화면 비활성'))
         start??=t
         if(prev!=null&&t>prev)deltas.push(t-prev)
         prev=t
         if(t-start>=next){
           next+=350
           const found=note.textContent.match(/화면 안 (\d+)명/)
           reads.push([Math.round(t-start),Number(rate.textContent),Number(found?.[1])])
           sizes.add(frame.width+'×'+frame.height)
         }
         if(t-start<20000){requestAnimationFrame(step);return}
         const sorted=[...deltas].sort((a,b)=>a-b)
         const pct=q=>+sorted[Math.floor(sorted.length*q)].toFixed(2)
         const span=t-start
         resolve({frames:deltas.length,ms:Math.round(span),fps:+(1000*deltas.length/span).toFixed(2),p95:pct(.95),
           p99:pct(.99),slow:deltas.filter(v=>v>33.5).length,shown:Math.min(...reads.map(q=>q[2])),sizes:[...sizes],reads})
       }
       requestAnimationFrame(step)
     }))
     result.rows.push({scene,cpu,...record})
     console.log(scene,cpu,record.fps+'fps',record.p95+'ms',record.shown+'명',record.sizes)
     assert.ok(record.ms>=20000&&record.frames>0&&record.shown===24&&record.reads.every(r=>r[1]>0))
   }
 }
 assert.equal(result.rows.length,4)
 assert.deepEqual(result.errors,[])
 assert.deepEqual(result.outbound,[])
 result.passed=true
}finally{
 await session.send('Emulation.setCPUThrottlingRate',{rate:1}).catch(()=>{})
 await browser.close()
 await writeFile(new URL('stores.json',folder),JSON.stringify(result,null,2)+'\n')
}
