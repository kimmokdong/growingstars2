import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, WebGLRenderer } from 'three'
import { createAvatar } from './model.ts'
import { sunlight } from './portrait.ts'
import { studioLight } from './finish.ts'
import { classroom, chair, shadow } from './set.ts'
import type { Avatar, Expression, Look } from './options.ts'

export type Motion='idle'|'walk'|'run'|'sit'|'attack'
type Step='face'|'outfit'

function build(){
  const renderer=new WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'})
  renderer.setClearColor(0xfbfae7)
  const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.018,14)
  const seat=chair(),base=shadow()
  // 창가도 실시간 3D 장면이다. 근접 촬영에서 뒤에 놓인 물건만 살짝 흐리게 한다.
  const windowView=new Scene(),target=new WebGLRenderTarget(1,1)
  windowView.add(classroom())
  const soft=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{picture:{value:target.texture},pixel:{value:new Vector2()}},
    vertexShader:`
      varying vec2 q;
      void main(){q=uv;gl_Position=vec4(position.xy,1.,1.);}
    `,
    fragmentShader:`
      varying vec2 q;
      uniform vec2 pixel;
      uniform sampler2D picture;
      void main(){
        vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
        vec3 c=texture2D(picture,q).rgb*.25;
        c+=(texture2D(picture,q-dx).rgb+texture2D(picture,q+dx).rgb
          +texture2D(picture,q-dy).rgb+texture2D(picture,q+dy).rgb)*.125;
        c+=(texture2D(picture,q-dx-dy).rgb+texture2D(picture,q+dx-dy).rgb
          +texture2D(picture,q-dx+dy).rgb+texture2D(picture,q+dx+dy).rgb)*.0625;
        float glow=smoothstep(.229,1.4,q.y-q.x*.548);
        float beams=sin(17.*q.x-6.*q.y+.61)*.5+.5;
        gl_FragColor=vec4(mix(c,vec3(1.,.96,.812),.046+glow*(.113+.236*beams)),1.);
        #include <colorspace_fragment>
      }
    `
  }))
  soft.renderOrder=-90
  soft.frustumCulled=false
  scene.add(soft,seat,base)
  sunlight(scene)
  return {renderer,scene,camera,seat,base,target,windowView,soft,light:studioLight()}
}

// 편집기마다 별도 WebGL 컨텍스트를 만들지 않는다. 빈 무대는 한 개만 유지한다.
let room:ReturnType<typeof build>|undefined
let release:(()=>void)|undefined
export function stageStats(){
  if(!room)return null
  const info=room.renderer.info
  return {geometry:info.memory.geometries,textures:info.memory.textures,calls:info.render.calls,
    students:room.scene.children.filter(c=>c.type==='Group').length}
}

export function openStage(host:HTMLElement,area:HTMLElement,initial:Look,step:Step){
  release?.()
  room??=build()
  const {renderer,scene,camera,seat,base,target:background,windowView,soft,light}=room
  const canvas=renderer.domElement
  canvas.setAttribute('aria-hidden','true')
  host.append(canvas)
  let look=initial,student:Avatar=createAvatar(look,{studio:true})
  scene.add(student.root)
  let action:Motion='idle', expression:Expression='neutral'
  let yaw=0,turn=0,start=performance.now(),poseStart=start
  let span=0,focus=0,pitch=0
  let lastView=''
  let width=1,height=1,aw=1,ah=1,xc=0,yc=0
  let frame=0,last=0,disposed=false
  let target=step
  let pointer:number|undefined,origin=0,prevYaw=0
  const events=new AbortController()
  const listen={signal:events.signal}
  const observer=new ResizeObserver(resize)
  observer.observe(host)
  observer.observe(area)
  area.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointer!==undefined)return
    area.setPointerCapture(e.pointerId)
    pointer=e.pointerId
    turn=yaw
    prevYaw=yaw
    origin=e.clientX
    area.classList.add('gsav-grabbing')
  },listen)
  area.addEventListener('pointermove',e=>{
    if(pointer!==e.pointerId)return
    turn=prevYaw+(e.clientX-origin)*Math.PI*2/Math.max(280,aw*.879)
    yaw=turn
  },listen)
  function stopDrag(e?:PointerEvent){
    if(pointer===undefined||e&&e.pointerId!==pointer)return
    const id=pointer
    pointer=undefined
    area.classList.remove('gsav-grabbing')
    if(area.hasPointerCapture(id))area.releasePointerCapture(id)
  }
  area.addEventListener('lostpointercapture',stopDrag,listen)
  area.addEventListener('pointerup',stopDrag,listen)
  area.addEventListener('pointercancel',stopDrag,listen)
  window.addEventListener('blur',()=>stopDrag(),listen)

  function resize(){
    const box=host.getBoundingClientRect(),visible=area.getBoundingClientRect()
    width=Math.max(1,box.width);height=Math.max(1,box.height)
    aw=Math.max(1,visible.width);ah=Math.max(1,visible.height)
    xc=visible.left-box.left+aw*.5
    yc=visible.top-box.top+ah*.5
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.323),1.5,Math.sqrt(2100000/(width*height))))
    renderer.setSize(width,height,false)
    background.setSize(Math.ceil(width*.465),Math.ceil(height*.465))
    span=0
  }

  function render(now:number,dt:number) {
    const seconds=(now-start)*.001, elapsed=(now-poseStart)*.001
    const face=target==='face'
    const move=action==='walk'||action==='run'
    const attack=action==='attack'
    const length=action==='run'?.521:action==='walk'?.827:1.09
    const cycle=elapsed/length
    const phase=cycle%1
    const resting=attack&&phase>.52
    const active=!face && !resting?action:'idle'
    student.pose({action:active,time:seconds,move:move?1:0,combo:Math.floor(cycle)%2,
      phase:active==='idle'?0:attack?phase/.52:phase,armed:!face&&look.weapon!==2,
      expression:face?expression:undefined})
    yaw+=(turn-yaw)*(1-Math.exp(-dt*14))
    if(Math.abs(turn-yaw)<.0008)yaw=turn
    student.root.rotation.y=yaw
    seat.visible=active==='sit'
    seat.rotation.y=yaw
    // 얼굴 확대 구도에서는 바닥이 보이지 않아 접촉 그림자도 그릴 필요가 없다.
    base.visible=!face
    base.scale.setScalar(seat.visible?1.428:1)
    const wide=look.hair===4||look.hair===5
    // 옆과 뒤에서는 포니테일 끝과 후드 사이까지 보인다.
    const tailView=look.hair===4?Math.min(1,1-Math.cos(yaw)):0
    const faceWidth=look.hair===6?.738:.537+(wide?.24:.039)*Math.abs(Math.sin(yaw))
    const hat=look.top===8||look.top===10||look.top===11
    const faceSpan=Math.max(look.hair===8||hat?.688:[10,14,15].includes(look.hair)?.592:.548,
      .548+.141*tailView,faceWidth*ah/aw)
    const outfitSpan=Math.max(hat?1.721:1.658,(attack?2.535:look.weapon!==2?1.79:1.117)*ah/aw)
    const h=face?faceSpan:outfitSpan
    const blend=!span||attack&&span<h?1:1-Math.exp(-dt*12)
    span+=(h-span)*blend
    focus+=((face?1.203-.051*tailView:.717)-focus)*blend
    pitch+=((face?.036:.144)-pitch)*blend
    const bias=wide&&face?-.069*Math.sin(yaw):0
    const m=span/ah
    // 모델 중심을 왼쪽 여백이나 태블릿 상단에 맞추되 오른쪽 패널 아래까지 창가가 이어진다.
    camera.left=-xc*m+bias;camera.right=(width-xc)*m+bias
    camera.top=yc*m;camera.bottom=-(height-yc)*m
    camera.position.set(0,focus+4*Math.sin(pitch),4*Math.cos(pitch))
    camera.rotation.x=-pitch
    camera.updateProjectionMatrix()
    area.dataset.facing=String(Math.round(yaw*180/Math.PI))
    const view=[width,height,xc,yc,span,focus,pitch,bias].map(x=>x.toFixed(4)).join(':')
    if(lastView!==view){
      // 카메라가 멈춘 동안만 같은 픽셀을 다시 쓴다. 화면 전환과 회전 중에는 다시 렌더한다.
      lastView=view
      renderer.setRenderTarget(background)
      renderer.render(windowView,camera)
      renderer.setRenderTarget(null)
      const radius=face?3.11:1.71
      soft.material.uniforms.pixel.value.set(radius/width,radius/height)
    }
    light.draw(renderer,scene,camera,student.root)
  }

  function loop(now:number){
    if(disposed)return
    frame=requestAnimationFrame(loop)
    const dt=Math.min(.1,(now-last)*.001)
    if(document.hidden||dt<.024)return
    last=now
    render(now,dt)
  }
  resize()
  render(start,0)
  frame=requestAnimationFrame(loop)

  function dispose(){
    if(disposed)return
    disposed=true
    stopDrag()
    cancelAnimationFrame(frame)
    events.abort()
    observer.disconnect()
    student.dispose()
    renderer.renderLists.dispose()
    canvas.remove()
    if(release===dispose)release=undefined
  }
  release=dispose
  return {
    dispose,
    wear(next:Look){
      const fresh=createAvatar(next,{studio:true})
      student.dispose()
      student=fresh
      look=next
      scene.add(student.root)
      render(performance.now(),0)
    },
    step(next:Step){
      if(next===target)return
      target=next
      action='idle'
      turn=0
      expression='neutral'
    },
    expression(next:Expression){expression=next},
    motion(next:Motion){action=next;poseStart=performance.now()},
    rotate(dir:number){stopDrag();turn+=dir*Math.PI/4},
    face(rear=false){
      stopDrag()
      const goal=rear?Math.PI:0
      turn=yaw+Math.atan2(Math.sin(goal-yaw),Math.cos(goal-yaw))
    },
  }
}
