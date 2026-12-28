import {harness,reset,quick,follow,depart,read,delay,waitState,btn,teacher} from './driver.mjs'
import assert from 'node:assert/strict'
const h=await harness('perf',{viewport:{width:1280,height:720}})
const metrics=[],hardware={},checks=[]
let p
async function sample(page,title,ms=5900){
 await page.bringToFront()
 await delay(820)
 const r=await page.evaluate(ms=>new Promise(resolve=>{
    const raw=[]
    let last=0,start=0
    function tick(t){
     if(!start)start=t
     if(last)raw.push(t-last)
     last=t
     if(t-start<ms){requestAnimationFrame(tick);return}
     const frames=raw.length,dt=t-start
     raw.sort((a,b)=>a-b)
     resolve({durationMs:Math.round(dt),frames,fps:+(frames*1000/dt).toFixed(2),medianMs:+raw[frames>>1].toFixed(2),
      p95Ms:+raw[Math.floor(frames*.95)].toFixed(2),p99Ms:+raw[Math.floor(frames*.99)].toFixed(2),
      slowFrames:raw.filter(x=>x>33.5).length,stats:window.__gs2.read().stats,
      ui:{w:innerWidth,h:innerHeight,visible:document.visibilityState,overflow:Math.max(document.body.scrollWidth-innerWidth,document.body.scrollHeight-innerHeight)},
      bytes:performance.getEntriesByType('resource').filter(r=>!r.name.includes('/api/')).reduce((sum,r)=>sum+r.transferSize,0)})
    }
    requestAnimationFrame(tick)
 }),ms)
 console.log(title,r.fps,r.p95Ms,r.stats.calls,r.stats.triangles,r.stats.actors)
 assert.equal(r.ui.overflow,0)
 assert.equal(r.ui.visible,'visible')
 metrics.push({title,...r})
 return r
}
try{
 let t=await h.open('teacher');await reset(t);await t.close()
 p=await h.open('student')
 await quick(p)
 Object.assign(hardware,await p.evaluate(()=>{
  const gl=document.querySelector('#s-world').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
  return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),logicalCores:navigator.hardwareConcurrency,ratio:devicePixelRatio,screen:screen.width+'×'+screen.height}
 }))
 await h.shot(p,'one',950)
 await sample(p,'학생 단독 교실')
 const v=await h.open('tv','',{viewport:{width:1920,height:1080}})
 t=await h.open('teacher')
 await h.shot(v,'tv-1920',610)
 await h.shot(t,'teacher-1280')
 await sample(p,'학생·교사·TV 교실')
 await depart(p)
 await h.shot(p,'outdoor')
 await sample(p,'학생·교사·TV 운동장')
 await p.keyboard.down('Space')
 await sample(p,'학생·교사·TV 교외 달리기',7740)
 await p.keyboard.up('Space')
 await p.close();await reset(t)
 p=await h.open('student','&crowd=1')
 await quick(p)
 const f=await sample(p,'24명 교실과 교사·TV')
 await h.shot(p,'crowd',133)
 assert.equal(f.stats.actors,24)
 assert.equal((await h.state()).count,5)
 checks.push('24개 3D 리그가 그려져도 접속 인원은 실제 세션의 5명 그대로')
 await t.locator('#t-layout').selectOption('groups');await h.shot(p,'crowd-groups',470)
 await t.locator('#t-layout').selectOption('u');await h.shot(p,'crowd-u',490)
 await t.locator('#t-layout').selectOption('pairs')
 const cdp=await p.context().newCDPSession(p)
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
 try{await sample(p,'24명과 교사·TV, 학생 CPU 4배 감속',7300)}finally{await cdp.send('Emulation.setCPUThrottlingRate',{rate:1})}
 await t.close();await v.close()
 await sample(p,'학생 단독 24명 교실')
 assert.equal(h.errors.length,0)
}finally{await h.save('results',{hardware,browser:h.browser.version(),checks,metrics,errors:h.errors});await h.close()}
