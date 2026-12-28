import * as T from 'three'
import {light,modelLibrary} from './load.js'
import {classroom,landscape,nature} from './world.js'
import {clamp} from './textures.js'
const $=id=>document.getElementById(id)
const each=(selector,fn)=>document.querySelectorAll(selector).forEach(fn)
const game=$('game'),ui=$('ui'),format=n=>n.toLocaleString('ko-KR')
const views={
 bank:[-7.18,.31,1],trail:[-9.58,-.89,1.22],study:[-7.61,-2.11,2.12],
 school:[-.78,-1.19,1],class:[1.23,.82,1]
}
async function init(){
 const lib=modelLibrary(window.GS2_MODELS)
 const renderer=new T.WebGLRenderer({canvas:game,alpha:false,antialias:true,powerPreference:'high-performance'})
 renderer.setClearColor(0xabc87d)
 renderer.outputColorSpace=T.SRGBColorSpace
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,82)
 const phi=48*Math.PI/180,a=Math.PI/4
 const direction=new T.Vector3(Math.sin(a)*Math.cos(phi),Math.sin(phi),Math.cos(a)*Math.cos(phi)).multiplyScalar(32)
 const target=new T.Vector3(),sun=light(scene)
 // 고정 광원에서 재질을 전환할 때 한 번만 그림자 지도를 계산한다.
 sun.castShadow=true;sun.position.set(-7.35,15,7.61);sun.target.position.set(-3.8,0,.71)
 sun.shadow.mapSize.set(1536,1536)
 Object.assign(sun.shadow.camera,{left:-16.65,right:16.65,top:16.65,bottom:-16.65,near:.1,far:43})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00028;sun.shadow.normalBias=.023;sun.shadow.radius=1.25;sun.shadow.intensity=.83
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFShadowMap
 const land=landscape(scene),set=nature(scene,lib,land.groups),kids=classroom(scene)
 let view='',mode='',zoom=1,span=8.5,busy=false,ready=false,frozen=false,photo=false,low=false
 let frames=0,prev=performance.now(),time=.643,last=prev,metrics={},result={},camDirty=true
 let testing=false,cancelled=false
 const keys=new Set(),votes=new Map()
 function camera(){
   const aspect=innerWidth/innerHeight
   span=Math.max(8.5,Math.min(15.2,13.87/aspect))/zoom
   cam.left=-span*aspect/2;cam.right=-cam.left;cam.top=span*.61;cam.bottom=cam.top-span
   cam.position.copy(target).add(direction);cam.lookAt(target)
   cam.updateProjectionMatrix();cam.updateMatrixWorld()
   metrics=set.position(cam)
   land.cull(cam)
   $('zoom').textContent=Math.round(zoom*100)+'%'
   camDirty=false
 }
 function resize(){
   renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1,Math.sqrt(2304000/(innerWidth*innerHeight)))*(low?.75:1))
   renderer.setSize(innerWidth,innerHeight,false);camDirty=true;camera()
   $('power').textContent=low?'해상도 75% · 기본 전환':'해상도 100% · 절전 전환'
 }
 function look(next){
   if(!(next in views))return
   const [x,z,k]=views[next];view=next
   target.set(x,.018,z);zoom=k
   if(view==='class'){
     const aspect=innerWidth/innerHeight
     zoom=Math.min(1,aspect*Math.max(8.5,Math.min(15.2,13.87/aspect))/9.25)
   }
   kids.populate(view==='class')
   each('[data-view]',b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)))
   camera()
 }
 function frame(){
   if(camDirty)camera()
   land.stream(time)
   const people=kids.tick(time,cam)
   renderer.render(scene,cam)
   const info=renderer.info.render
   result={mode,view,zoom,low,cards:metrics.leaf,nature:metrics.tri,groupCalls:metrics.calls,trees:metrics.tree,stones:metrics.stone,people,triangles:info.triangles,calls:info.calls,width:game.width,height:game.height}
 }
 function meter(){
   if(!result.people&&result.people!==0)return
   const content={tris:format(result.triangles),calls:result.calls,pupils:result.people+'명',part:format(result.nature),instances:result.trees+' · '+result.stones,leaves:format(result.cards)+'장',res:game.width+' × '+game.height+'  ·  고정 그림자'}
   for(const [id,t] of Object.entries(content))$(id).textContent=t
 }
 async function change(next){
   if(!['d','raw','plain'].includes(next))return
   if(mode===next&&!busy)return
   busy=true
   each('[data-mode]',b=>b.setAttribute('aria-pressed',String(b.dataset.mode===next)))
   if(!await set.change(next))return
   mode=next
   set.position(cam,true)
   land.cull(cam,true)
   renderer.shadowMap.needsUpdate=true
   renderer.render(scene,cam)
   camera();frame();meter();busy=false;frames=0;prev=performance.now()
 }
 function move(u,v){
   const s=1/Math.sqrt(2);v/=Math.sin(phi)
   target.x=clamp(target.x+(u+v)*s,-12.5,7.75)
   target.z=clamp(target.z+(v-u)*s,-5.78,7.63)
   camDirty=true
 }
 function scale(z){zoom=clamp(z,.78,3.25);camDirty=true}
 function showStats(on){
   $('stats').hidden=!on;$('meter').setAttribute('aria-pressed',String(on));meter()
 }
 function hide(on){ui.hidden=photo=on;$('restore').hidden=!on}
 // 실제 기기에서는 외부 서비스 없이 같은 시점을 순서와 역순으로 반복한다.
 async function compare(){
   if(testing){cancelled=true;return}
   if(busy||!ready)return
   const original={mode,view,target:target.clone(),zoom,time,low,width:innerWidth,height:innerHeight}
   const label=$('summary'),start=$('compare')
   const names={raw:'원본',plain:'경량',d:'경량 + 리프 카드'}
   const buckets={raw:[],plain:[],d:[]}
   const order=['raw','plain','d','d','plain','raw']
   const tick=()=>new Promise(r=>requestAnimationFrame(r))
   testing=true;cancelled=false;frozen=true;keys.clear();votes.clear()
   ui.classList.add('testing');$('power').disabled=true;start.textContent='측정 중단'
   const locked=[...ui.children].filter(e=>e.id!=='stats')
   locked.forEach(e=>e.inert=true)
   const title=game.width+'×'+game.height
   const mismatch=()=>cancelled||document.hidden||innerWidth!==original.width||innerHeight!==original.height
   try{
     look('class')
     for(let pass=0;pass<order.length;pass++){
       if(mismatch())break
       const kind=order[pass]
       label.textContent=(pass+1)+' / '+order.length+'　'+names[kind]+' 측정 중\n화면 크기와 탭을 유지하세요.'
       $('fps').textContent='준비 중'
       await change(kind)
       time=.72;frame();meter()
       if(result.people!==24){cancelled=true;break}
       let startTime=await tick(),prevTime=startTime
       while(!mismatch()&&prevTime-startTime<310){
          time+=1/60;frame();prevTime=await tick()
       }
       if(mismatch())break
       startTime=prevTime
       let n=0
       while(!mismatch()&&prevTime-startTime<1340){
         time+=1/60;frame()
         const now=await tick()
         if(now>prevTime){buckets[kind].push(now-prevTime);n++}
         prevTime=now
         if(n%15===0&&n)$('fps').textContent=(n*1000/(now-startTime)).toFixed(0)+' FPS'
       }
     }
     if(mismatch()||Object.values(buckets).some(arr=>arr.length===0))label.textContent='측정을 중단했습니다.'
     else{
       const rows=Object.entries(buckets).map(([key,series])=>{
          const sorted=[...series].sort((a,b)=>a-b),fps=1000*series.length/series.reduce((a,b)=>a+b,0)
          const p95=sorted[Math.ceil(sorted.length*.95)-1]
          return names[key]+'　'+fps.toFixed(1)+' / '+p95.toFixed(1)
       })
       label.textContent='학생 24명 · '+title+'\n평균 FPS / 상위 5% 경계(ms)\n'+rows.join('\n')
     }
   }finally{
     look(original.view);zoom=original.zoom;target.copy(original.target);time=original.time
     await change(original.mode);camera();frame();meter()
     frozen=false;testing=false;frames=0;last=prev=performance.now()
     locked.forEach(e=>e.inert=false)
     start.textContent='학생 24명 자동 비교';$('power').disabled=false;ui.classList.remove('testing')
   }
 }
 document.addEventListener('visibilitychange',()=>{if(testing&&document.hidden)cancelled=true})
 function animate(now){
   requestAnimationFrame(animate)
   const dt=Math.min(.05,(now-last)/1000);last=now
   if(!ready||busy||frozen||document.hidden)return
   const val=(a,b)=>keys.has(a)||keys.has(b)?1:0
   const x=val('ArrowRight','KeyD')-val('ArrowLeft','KeyA'),z=val('ArrowDown','KeyS')-val('ArrowUp','KeyW')
   if(x||z){const d=dt*5.3/zoom/Math.hypot(x,z);move(x*d,z*d)}
   time+=dt
   frame();frames++
   if(now-prev>600){
     $('fps').textContent=(frames*1000/(now-prev)).toFixed(0)+' FPS';frames=0;prev=now
     if(!$('stats').hidden)meter()
   }
 }
 function fail(e){$('busy').hidden=false;$('busy').textContent='모델을 불러오지 못했습니다. '+e.message;console.error(e)}
 function clickmode(m){change(m).catch(fail)}
 each('[data-mode]',b=>b.onclick=()=>clickmode(b.dataset.mode))
 each('[data-view]',b=>b.onclick=()=>look(b.dataset.view))
 $('meter').onclick=()=>showStats($('stats').hidden)
 $('power').onclick=()=>{if(!testing){low=!low;resize();frame();meter()}}
 $('compare').onclick=()=>compare().catch(fail)
 $('photo').onclick=()=>hide(true);$('restore').onclick=()=>hide(false)
 $('reset').onclick=()=>look(view);$('in').onclick=()=>scale(zoom*1.17);$('out').onclick=()=>scale(zoom/1.17)
 window.onresize=resize
 window.onkeydown=e=>{
  if(testing){if(e.code==='Escape')cancelled=true;return}
  if(e.metaKey||e.ctrlKey||e.altKey)return
  const k=e.code
  if(k.startsWith('Arrow'))e.preventDefault()
  keys.add(k)
  if(e.repeat)return
  const modeKey={Digit1:'raw',Digit2:'plain',Digit3:'d'}[k]
  if(modeKey)clickmode(modeKey)
  if(k==='KeyF')showStats($('stats').hidden)
  if(k==='KeyH'||k==='Escape'&&photo)hide(!photo)
  if(k==='KeyR')look(view)
  if(k==='KeyL'){low=!low;resize()}
  if(k==='Equal'||k==='NumpadAdd')scale(zoom*1.17)
  if(k==='Minus'||k==='NumpadSubtract')scale(zoom/1.17)
 }
 window.onkeyup=e=>keys.delete(e.code);window.onblur=()=>{keys.clear();votes.clear()}
 game.addEventListener('wheel',e=>{e.preventDefault();if(!testing)scale(zoom*Math.exp(-e.deltaY*.0011))},{passive:false})
 function gap(){const [a,b]=[...votes.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 let travel=0
 game.onpointerdown=e=>{
   if(testing)return
   if(!votes.size)travel=0
   votes.set(e.pointerId,{x:e.clientX,y:e.clientY});game.setPointerCapture(e.pointerId)
 }
 game.onpointermove=e=>{
   if(!votes.has(e.pointerId))return
   const p=votes.get(e.pointerId),dx=e.clientX-p.x,dy=e.clientY-p.y
   const d=votes.size===2?gap():0
   p.x=e.clientX;p.y=e.clientY;travel+=Math.hypot(dx,dy)
   if(votes.size===1)move(-dx*span/innerHeight,-dy*span/innerHeight)
   else if(d>1)scale(zoom*gap()/d)
 }
 game.onpointerup=e=>{votes.delete(e.pointerId);if(travel<5&&photo)hide(false)}
 game.onlostpointercapture=game.onpointercancel=e=>votes.delete(e.pointerId)
 hide(false);resize();look(Object.hasOwn(views,location.hash.slice(1))?location.hash.slice(1):'bank');await change('d')
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
 window.art={
   renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
   snapshot:()=>({...result,busy,photo,focus:[target.x,target.z],stats:!$('stats').hidden}),hide,showStats,
   async set({view:v,mode:m,low:l=false,staticImage=true,clean=true,clock=.77}={}){
     frozen=staticImage;time=clock
     if(l!==low){low=l;resize()}
     if(v)look(v);if(m)await change(m);hide(clean);frame();meter()
     return result
   },
   draw(dt=1/60){time+=dt;frame();return result},
   profile(){
     const items=[]
     const prev=[]
     scene.traverse(o=>{
       if(!o.isMesh)return
       prev.push([o,o.onBeforeRender])
       o.onBeforeRender=()=>items.push([o.name||o.parent.name||'-',Math.round(((o.geometry.index?.count??o.geometry.attributes.position.count)/3)*(o.isInstancedMesh?o.count:1))])
     })
     frame()
     prev.forEach(([o,f])=>o.onBeforeRender=f)
     return items.sort((a,b)=>b[1]-a[1])
   },
   finish(){gl.finish()},
   run(){frozen=false}
 }
 ready=true;$('busy').hidden=true;last=prev=performance.now();requestAnimationFrame(animate)
}
init().catch(err=>{$('busy').textContent='장면 로드 오류 · '+err.message;console.error(err)})
