import {riseAt} from '../../town/terrain.ts'
import * as T from 'three'
import {createAvatar,defaultLook,type Pose} from '../../avatar/index.ts'
import {disposeAll,clamp} from '../../activities/art.ts'
import {deckHeight} from '../../town/railDeck.ts'
import type {Public,Seat} from '../../data.ts'
import type {Town} from '../../stage.ts'
import type {Region} from '../shared/ground.ts'
import {boundary,Marks} from './art.ts'
import {clock,counts,crowd,facing,framing,located,remaining,seconds,title,type Live,type Located,type Round} from './state.ts'

function flat(canvas:HTMLCanvasElement,arena:Region,players:Located[],now:number){
 const ctx=canvas.getContext('2d')!
 const w=canvas.width,h=canvas.height
 const xs=arena.xy.map(p=>p[0]),zs=arena.xy.map(p=>p[1])
 const x=(Math.max(...xs)+Math.min(...xs))/2,z=(Math.max(...zs)+Math.min(...zs))/2
 const scale=Math.min(w/(Math.max(...xs)-Math.min(...xs)+5),h/(Math.max(...zs)-Math.min(...zs)+5))
 const at=(a:number,b:number):[number,number]=>[w/2+(a-x)*scale,h/2+(b-z)*scale]
 ctx.fillStyle='#b7d9bf'
 ctx.fillRect(0,0,w,h)
 ctx.beginPath()
 for(const [a,b] of arena.xy)ctx.lineTo(...at(a,b))
 ctx.closePath()
 ctx.fillStyle='#65a786'
 ctx.fill()
 ctx.strokeStyle='white'
 ctx.lineWidth=4
 ctx.stroke()
 for(const p of players){
  const [u,v]=at(p.x,p.z),ice=p.state==='ice',seeker=p.role==='seeker'
  ctx.beginPath()
  ctx.arc(u,v,14,0,Math.PI*2)
  ctx.fillStyle=ice?'#d2f9ff':seeker?'#ff9969':'#fff4a0'
  ctx.fill()
  ctx.strokeStyle=(p.guard??0)>now?'#fff497':'#173c42'
  ctx.lineWidth=(p.guard??0)>now?5:2
  ctx.stroke()
  ctx.font='bold 16px sans-serif'
  ctx.textAlign='center'
  ctx.fillStyle='#183941'
  ctx.fillText(ice?'❄':seeker?'♛':'★',u,v+6)
 }
 return (p:Located)=>{
  const [x,y]=at(p.x,p.z)
  return {x,y:y-16,inside:true}
 }
}

function model(p:Located,seat?:Seat){
 const avatar=createAvatar(seat?.look??defaultLook(+p.id.slice(1)-1),{lite:true})
 return {avatar,pose:undefined as Pose|undefined,step:0}
}

class Camera{
 private scene=new T.Scene()
 private camera=new T.OrthographicCamera(-1,1,1,-1,.1,320)
 private people=new Map<string,ReturnType<typeof model>>()
 private marks:Marks
 private line:T.Group
 private renderer:T.WebGLRenderer
 private town?:Town
 private arena:Region
 private disposed=false
 private size=''
 private az=0
 private shot?:{x:number;z:number;height:number}
 private at=0
 constructor(canvas:HTMLCanvasElement,arena:Region,labels:HTMLElement){
  this.arena=arena
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  this.scene.background=new T.Color('#c4dfea')
  const sun=new T.DirectionalLight(0xfff0cf,1.82)
  sun.position.set(-4.75,14,6.9)
  this.line=boundary(arena)
  this.scene.add(new T.HemisphereLight(0xe8f4ff,0xc6cec9,1.92),sun,this.line)
  this.marks=new Marks(this.scene,labels)
 }
 async prepare(){
  const {createTown}=await import('../../town/index.ts')
  if(this.disposed)return
  const town=await createTown({foreground:()=>false})
  if(this.disposed){town.dispose();return}
  this.town=town
  this.scene.add(town.root)
 }
 draw(s:Public,players:Located[],now:number,reduce:boolean){
  const town=this.town,renderer=this.renderer,cam=this.camera
  if(!town)return false
  if(renderer.getContext().isContextLost())throw Error('동네를 그릴 수 없어요.')
  const canvas=renderer.domElement,w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return false
  if(this.size!==w+'x'+h){
   this.size=w+'x'+h
   renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
   renderer.setSize(w,h,false)
   this.az=facing(this.arena,w/h)
   const {x,z,width}=framing(this.arena,w/h,this.az)
   town.setRange(Math.max(1.2,width/12))
   town.tick(now/1000,{x,z})
   this.shot=undefined
  }
  const {x,z,el,az,height}=framing(crowd(this.arena,players),w/h,this.az)
  const dt=Math.min(.1,Math.max(0,now-this.at)/1000),k=this.shot&&!reduce?1-Math.exp(-dt*1.4):1
  this.at=now
  const f=this.shot??={x,z,height}
  f.x+=(x-f.x)*k
  f.z+=(z-f.z)*k
  f.height+=(height-f.height)*k
  const u=f.height*w/h/2,big=T.MathUtils.clamp(u/11,1,1.9)
  Object.assign(cam,{left:-u,right:u,top:f.height/2,bottom:-f.height/2})
  cam.position.set(f.x+90*Math.sin(az)*Math.cos(el),riseAt(f.x,f.z)+.85+90*Math.sin(el),f.z+90*Math.cos(az)*Math.cos(el))
  cam.lookAt(f.x,.85+riseAt(f.x,f.z),f.z)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  town.setSeason(s.season??'spring')
  for(const [id,m] of this.people){
   if(players.some(p=>p.id===id))continue
   m.avatar.root.removeFromParent()
   m.avatar.dispose()
   this.people.delete(id)
  }
  for(const p of players){
   let m=this.people.get(p.id)
   if(!m){
    m=model(p,s.seats.find(a=>a.id===p.id))
    this.people.set(p.id,m)
    this.scene.add(m.avatar.root)
   }
   const root=m.avatar.root
   if(p.state!=='ice'||!m.pose){
    m.step+=Math.hypot(root.position.x-p.x,root.position.z-p.z)/1.65
    m.pose={action:p.move?'run':'idle',time:now/1000,phase:m.step%1,move:p.move?1:0,combo:0}
    root.rotation.y=p.yaw??0
    m.avatar.pose(m.pose)
   }
   root.position.set(p.x,deckHeight(p.x,p.z)+riseAt(p.x,p.z),p.z)
   root.scale.setScalar(big)
  }
  this.marks.size=big
  const point=new T.Vector3()
  this.marks.draw(players,now,p=>{
   point.set(p.x,deckHeight(p.x,p.z)+riseAt(p.x,p.z)+1.79*big,p.z).project(cam)
   return {x:w*(1+point.x)/2,y:h*(1-point.y)/2,inside:true}
  },'',reduce)
  renderer.render(this.scene,cam)
  return true
 }
 dispose(){
  this.disposed=true
  this.town?.dispose()
  for(const m of this.people.values())m.avatar.dispose()
  this.marks.dispose()
  disposeAll(this.line)
  this.renderer.dispose()
 }
}

function rescueText(r:Round,now:number){
 const last=r.last
 if(!last||last.kind!=='rescue'||!last.by||now-last.at>5000)return ''
 const final=(name:string)=>(name.charCodeAt(name.length-1)-44032)%28!==0
 return last.by+(final(last.by)?'이가 ':'가 ')+last.to+(final(last.to)?'을':'를')+' 구했어요!'
}

// TV와 관전은 공개 위치만 사용해 같은 경기장을 그려요.
export class TagView{
 readonly root=document.createElement('section')
 private camera?:Camera
 private flatCanvas:HTMLCanvasElement
 private canvas:HTMLCanvasElement
 private labels:HTMLElement
 private flatMarks:Marks
 private frame=0
 private s?:Public
 private round?:Round
 private live?:Live
 private at=0
 private start=0
 private from:Located[]=[]
 private players:Located[]=[]
 private now:()=>number
 private reduce=matchMedia('(prefers-reduced-motion: reduce)')
 constructor(arena:Region,now:()=>number,flatOnly=false){
  this.now=now
  this.root.className='tag-view'
  this.root.innerHTML='<header><strong></strong><time></time><b></b></header><div class="tag-court"><canvas></canvas><canvas hidden></canvas><div></div><strong></strong></div><footer></footer>'
  const [flatCanvas,canvas]=this.root.querySelectorAll('canvas')
  this.flatCanvas=flatCanvas
  this.canvas=canvas
  this.labels=this.root.querySelector('.tag-court div')!
  this.flatMarks=new Marks(new T.Scene(),this.labels)
  if(!flatOnly){
   try{
    this.camera=new Camera(canvas,arena,this.labels)
    void this.camera.prepare().catch(()=>this.fallback())
   }catch{this.fallback()}
  }
 }
 private fallback(){
  this.camera?.dispose()
  this.camera=undefined
  this.canvas.hidden=true
  this.flatCanvas.hidden=false
 }
 update(s:Public,r:Round,live:Live|undefined,at:number){
  this.s=s
  this.round=r
  if(this.live!==live){
   this.from=this.players
   this.live=live
   this.at=at
   this.start=this.now()
  }
  if(!this.frame)this.draw()
 }
 private draw=()=>{
  this.frame=0
  const r=this.round!,s=this.s!,arena=r.arena
  if(!arena||!this.root.isConnected)return
  const now=this.now(),paused=r.phase==='paused'
  const time=paused?this.at||s.serverTime:now
  const live=this.live,players=r.phase==='invite'?[]:live?.players.filter(located)??[]
  const fraction=paused||this.reduce.matches?1:clamp((now-this.start)/175)
  this.players=players.map(p=>{
   const old=this.from.find(o=>o.id===p.id)
   const name=p.name??s.seats.find(q=>q.id===p.id)?.name
   if(!old||p.state==='ice'||Math.hypot(p.x-old.x,p.z-old.z)>2)return {...p,name}
   return {...p,name,x:old.x+(p.x-old.x)*fraction,z:old.z+(p.z-old.z)*fraction}
  })
  const n=counts(r,players)
  const invite=r.phase==='invite',result=r.phase==='result'
  const line=invite?'지금 모집 중 · '+arena.name+' · 참가 '+(r.joined??0)+'명':result?title(r):arena.name
  const timer=invite?(r.minutes??3)+'분':result?'':r.phase==='ready'?String(Math.max(1,seconds((r.startsAt??now)-now))):clock(remaining(r,now,live,this.at))
  const info=invite?'얼음땡':result?'우리 반이 '+(r.rescues??0)+'번 구했어요!':'자유 '+n.free+'명 · 얼음 '+n.ice+'명 · 구출 '+(r.rescues??0)+'번'
  const message=paused?'잠시 쉬어요.':r.phase==='ready'?'곧 시작해요!':result?title(r):''
  const text=[line,timer,info,message,invite?'학생 화면에서 참가해요.':rescueText(r,time)||(result?'':'술래 · '+this.players.filter(p=>p.role==='seeker').map(p=>p.name).join(', '))]
  const elements=this.root.querySelectorAll('header > *, .tag-court strong, footer')
  elements.forEach((el,i)=>{if(el.textContent!==text[i])el.textContent=text[i]})
  this.root.dataset.phase=r.phase
  let drawn=false
  if(this.camera){
   this.canvas.hidden=false
   try{drawn=this.camera.draw(s,this.players,time,this.reduce.matches)}catch{this.fallback()}
  }
  this.canvas.hidden=!drawn
  this.flatCanvas.hidden=drawn
  if(drawn)this.flatMarks.draw([],time,()=>({x:0,y:0,inside:false}))
  else{
   const c=this.flatCanvas,w=c.clientWidth,h=c.clientHeight
   if(w&&h){
    if(w!==c.width||h!==c.height){c.width=w;c.height=h}
    this.flatMarks.draw(this.players,time,flat(c,arena,this.players,time),'',true)
   }
  }
  this.frame=requestAnimationFrame(this.draw)
 }
 detach(){
  cancelAnimationFrame(this.frame)
  this.frame=0
  this.root.remove()
 }
 dispose(){
  this.detach()
  this.camera?.dispose()
  this.flatMarks.dispose()
 }
}
