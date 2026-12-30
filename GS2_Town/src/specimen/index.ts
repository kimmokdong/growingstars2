import { WebGLRenderer } from 'three'
import { clamp,tau } from '../activities/art'
import { frameFor,specimen } from './models'
import { studio } from './studio'

export type SpecimenView={turn(direction:number):void;play():void;release(done:()=>void):void;dispose():void}
type Reader=()=>{key:string;frame:number;angle:number;pitch:number;action:number;running:boolean;calls:number;triangles:number;textures:number;geometries:number;serial:number}
const meters=new WeakMap<HTMLCanvasElement,Reader>()
export function specimenMeter(canvas:HTMLCanvasElement){return meters.get(canvas)?.()}

// 창을 바꿀 때마다 새 WebGL 문맥이 생기지 않도록 수첩 전용 장면 한 개를 공유한다.
// 프레임은 원본 모델과 관절 좌표에서 렌더링한 즉시 현재 페이지에 합성한다.
let surface:WebGLRenderer|undefined
let current:SpecimenView|undefined
let retiring=0, serial=0
function acquire() {
  window.clearTimeout(retiring)
  if(!surface){
    serial++
    surface=new WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'})
  }
  return surface
}
function release(view:WebGLRenderer) {
  view.renderLists.dispose()
  view.setSize(1,1,false)
  retiring=window.setTimeout(()=>{
    if(surface===view&&!current){
      surface=undefined
      view.dispose()
      view.forceContextLoss()
    }
  },400)
}
export function mountSpecimen(canvas:HTMLCanvasElement,key:string):SpecimenView {
  current?.dispose()
  const film=canvas.getContext('2d',{alpha:false})
  if(!film)throw new Error('관찰 수첩 화면을 준비할 수 없어요.')
  const actor=specimen(key)
  let renderer:WebGLRenderer
  try{renderer=acquire()}catch(error){actor.dispose();throw error}
  const {scene,camera,shade,turntable,dispose:destroy}=studio(actor)
  const saved={touch:canvas.style.touchAction,cursor:canvas.style.cursor,tab:canvas.getAttribute('tabindex'),label:canvas.getAttribute('aria-label')}
  canvas.style.touchAction='none'
  canvas.style.cursor='grab'
  if(saved.tab===null)canvas.tabIndex=0
  if(!saved.label)canvas.setAttribute('aria-label','관찰 모형. 좌우 방향키나 드래그로 돌리고, 스페이스로 움직임을 봐요.')
  let angle=actor.yaw, target=angle, tilt=actor.tilt
  let frame=0, time=.336, last=0, action=0, started=-10
  let raf=0, disposed=false, inside=true, attached=canvas.isConnected, visible=false
  let departing:(()=>void)|undefined
  const releaseBug=(done:()=>void)=>{
    departing=done
    play()
  }
  let grab:{x:number;y:number;id:number}|undefined
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const controller=new AbortController(),bindings={signal:controller.signal}
  const turn=(d:number)=>{
    if(disposed||!Number.isFinite(d)||d===0)return
    target+=Math.sign(d)*Math.PI/6
    if(motion.matches)angle=target
    resume()
  }
  const play=()=>{
    if(disposed)return
    started=time;resume()
  }
  function keypress(e:KeyboardEvent) {
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(e.key==='ArrowRight'||e.key==='ArrowLeft')turn(e.key==='ArrowRight'?1:-1)
    else if(e.code==='Space'||e.key==='Enter'){if(!e.repeat)play()}
    else if(e.key==='Home'){target=actor.yaw;angle=target;tilt=actor.tilt;resume()}
    else return
    e.preventDefault();e.stopPropagation()
  }
  canvas.addEventListener('keydown',keypress,bindings)
  canvas.addEventListener('pointerdown',e=>{
    if(grab||e.button!==0||!e.isPrimary)return
    e.preventDefault()
    canvas.focus({preventScroll:true})
    grab={id:e.pointerId,x:e.clientX,y:e.clientY}
    canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor='grabbing'
    target=angle
  },bindings)
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==grab?.id)return
    target+=(e.clientX-grab.x)*tau/Math.max(150,canvas.clientWidth)
    tilt=clamp(tilt+(e.clientY-grab.y)*1.296/Math.max(140,canvas.clientHeight),.103,actor.family==='book'?.49:1.153)
    angle=target
    grab.x=e.clientX;grab.y=e.clientY
    resume()
  },bindings)
  function drop(e?:PointerEvent){
    if(!grab||e&&grab.id!==e.pointerId)return
    const {id}=grab
    grab=undefined
    canvas.style.cursor='grab'
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
  }
  for(const name of ['pointercancel','lostpointercapture','pointerup'] as const)canvas.addEventListener(name,drop,bindings)
  function pause(){
    cancelAnimationFrame(raf);raf=0;last=0;drop()
  }
  function resume(){
    if(disposed||!inside||document.hidden||!visible)return
    if(!raf)raf=requestAnimationFrame(tick)
  }
  function resize() {
    if(disposed)return
    if(attached&&!canvas.isConnected){dispose();return}
    attached=canvas.isConnected
    const w=canvas.clientWidth,h=canvas.clientHeight
    visible=attached&&w>2&&h>2
    if(!visible){pause();return}
    const ratio=Math.min(Math.max(1.28,devicePixelRatio||1),1.8,Math.sqrt(340000/(w*h)))
    const px=Math.max(1,Math.round(w*ratio)),py=Math.max(1,Math.round(h*ratio))
    if(px!==canvas.width||py!==canvas.height){canvas.width=px;canvas.height=py}
    if(px!==renderer.domElement.width||py!==renderer.domElement.height)renderer.setSize(px,py,false)
    last=0;resume()
  }
  function tick(stamp:number) {
    raf=0
    if(disposed)return
    if(!canvas.isConnected){dispose();return}
    if(document.hidden||!inside||!visible){pause();return}
    const dt=last?Math.max(0,Math.min(.066,(stamp-last)*.001)):0
    const active=!!grab||Math.abs(target-angle)>.003||time-started<2.17
    if(last&&dt<(active?.014:.031)){resume();return}
    last=stamp
    time+=dt
    angle+=Math.abs(target-angle)<.002?target-angle:(target-angle)*(1-Math.exp(-dt*17.6))
    action=clamp((time-started)/2.14)
    if(action>=1)action=0
    actor.pose(motion.matches&&!action?.336:time,action)
    if(departing){
      const u=clamp((time-started)/.9)
      actor.root.position.x=u*.9
      actor.root.position.y+=key.startsWith('bug-butterfly')?u*.7:key.startsWith('bug-hopper')?.28*Math.abs(Math.sin(tau*u)):0
      if(u>=1||motion.matches){departing();return}
    }
    turntable.rotation.y=angle
    const aspect=canvas.width/canvas.height
    const {center,width,height}=frameFor(actor,tilt,action)
    const span=Math.max(height,width/aspect)
    camera.left=-span*aspect*.5;camera.right=-camera.left;camera.top=span*.5;camera.bottom=-camera.top
    camera.position.set(0,center+Math.sin(tilt)*5,Math.cos(tilt)*5)
    camera.lookAt(0,center,0)
    camera.updateProjectionMatrix()
    if(actor.leap)shade.material.opacity=.91-.5*clamp(actor.root.position.y/actor.leap)
    if(actor.family==='fish'||actor.family==='wing') {
      shade.rotation.z=angle
      shade.scale.set(.67,1,1)
    }
    if(!renderer.getContext().isContextLost()){
      renderer.render(scene,camera)
      film!.drawImage(renderer.domElement,0,0)
      frame++
    }
    if(!motion.matches||active)resume()
  }
  const sizes=new ResizeObserver(resize)
  const observer=new IntersectionObserver(entries=>{
    if(disposed)return
    if(attached&&!canvas.isConnected){dispose();return}
    inside=entries[entries.length-1].isIntersecting
    if(inside)resume();else pause()
  })
  sizes.observe(canvas);observer.observe(canvas)
  motion.addEventListener('change',resume,bindings)
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume(),bindings)
  window.addEventListener('pagehide',e=>e.persisted?pause():dispose(),bindings)
  window.addEventListener('pageshow',resume,bindings)
  window.addEventListener('resize',resize,bindings)
  function dispose(){
    if(disposed)return
    disposed=true
    pause()
    controller.abort()
    observer.disconnect();sizes.disconnect()
    meters.delete(canvas)
    destroy()
    film!.clearRect(0,0,canvas.width,canvas.height)
    canvas.style.cursor=saved.cursor;canvas.style.touchAction=saved.touch
    if(saved.tab===null)canvas.removeAttribute('tabindex')
    if(!saved.label)canvas.removeAttribute('aria-label')
    if(current===handle)current=undefined
    release(renderer)
  }
  const handle={turn,play,release:releaseBug,dispose}
  current=handle
  meters.set(canvas,()=>({key,serial,frame,angle,pitch:tilt,action,running:!!raf,
    calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
    textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries}))
  resize()
  // 동작 줄이기에서는 첫 프레임 뒤 멈춘다. 파일 도착 시 열린 모형만 다시 그린다.
  void actor.ready?.then(resume)
  return handle
}
