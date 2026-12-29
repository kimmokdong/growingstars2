import {riseAt} from '../../town/terrain.ts'
import * as T from 'three'
import {Painted,clamp,disposeAll,flat,mesh,ring,tau} from '../../activities/art'
import {paperTrouble,Ribbon,StarWave,telegraph} from '../../activities/fx'
import {makeCreature} from '../../creatures'
import {byId} from '../../data'
import type {Game} from '../../game'
import type {Avatar} from '../../avatar'
import {distance,fraction,laneRadius,position,restTime,spinRadius,type Foe,type Plan,type Reward} from '../shared/foes'
import './scene.css'

function star(p:Painted,y:number,z:number,size:number){
 const shape=new T.Shape()
 for(let i=0;i<10;i++){
  const a=i*tau/10,r=i%2?size*.51:size
  const x=Math.sin(a)*r,v=Math.cos(a)*r
  if(i)shape.lineTo(x,v)
  else shape.moveTo(x,v)
 }
 shape.closePath()
 return p.add(new T.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:false}),'#fff698',0,y,z)
}
function captain(){
 const body=makeCreature('clip')
 const head=body.root.getObjectByName('집게 등딱지')??body.root
 const crown=new Painted().rod('#e88b29',0,.313,0,.195,.077,0,0,.23)
 crown.rod('#ffcc42',0,.38,0,.22,.098,0,0,.25)
 for(let i=0;i<6;i++){
  const a=i*tau/6,x=Math.sin(a)*.203,z=Math.cos(a)*.203
  crown.rod('#ffdb60',x,.478,z,.062,.149,0,0,.014).oval('#fff496',x,.559,z,.038,.038,.038)
 }
 star(crown,.39,.203,.112).build(head)
 return body
}

function warning(root:T.Group){
 const lane=telegraph(root)
 const wave=new T.Group()
 root.add(wave)
 const geo=new T.BufferGeometry()
 const vertices=new T.BufferAttribute(new Float32Array(98*3),3)
 geo.setAttribute('position',vertices)
 geo.setIndex(Array.from({length:96},(_,i)=>[0,i+1,i+2]).flat())
 const floor=mesh(wave,geo,flat('#f45638',.4),0,.072,0)
 const edge=new T.LineLoop(new T.BufferGeometry(),new T.LineBasicMaterial({color:'#fff29b'}))
 edge.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(96*3),3))
 wave.add(edge)
 const pulse=edge.clone()
 wave.add(pulse)
 floor.frustumCulled=edge.frustumCulled=pulse.frustumCulled=false
 floor.renderOrder=4
 edge.renderOrder=pulse.renderOrder=6
 let last:Plan|undefined
 return (p:Plan|undefined,now:number)=>{
  lane.root.visible=!!p&&!p.rim&&now<p.at+p.warning+p.duration
  wave.visible=!!p?.rim&&now<p.at+p.warning+160
  if(!p)return
  const beat=fraction((now-p.at)/p.warning)
  if(!p.rim){
   lane.show(p.start,p.yaw,p.length)
   lane.root.scale.x=p.radius/laneRadius
   lane.tick(beat)
   return
  }
  if(last?.at!==p.at){
   wave.position.set(p.start.x,riseAt(p.start.x,p.start.z),p.start.z)
   const outline=edge.geometry.getAttribute('position')
   p.rim.forEach((q,i)=>{
    const x=q.x-p.start.x,z=q.z-p.start.z
    vertices.setXYZ(i+1,x,0,z)
    outline.setXYZ(i,x,.086,z)
   })
   vertices.setXYZ(97,vertices.getX(1),0,vertices.getZ(1))
   vertices.needsUpdate=outline.needsUpdate=true
   last=p
  }
  pulse.scale.setScalar(beat)
  floor.material.opacity=.23+beat*.32
 }
}

function actor(root:T.Group,e:Foe){
 const clip=e.kind==='clip',paper=clip?undefined:paperTrouble(),boss=clip?captain():undefined
 const model=(paper??boss!).root
 root.add(model)
 const warn=warning(root)
 const bar=document.createElement('div')
 bar.className='paper-bar gs-foe'
 bar.innerHTML=(clip?'<b>클립 대장</b>':'')+'<span><i></i></span>'
 const fill=bar.querySelector('i')!
 const flag=document.createElement('b')
 flag.className='gs-threat'
 flag.textContent='!'
 flag.setAttribute('aria-label','방해꾼이 나를 노려요.')
 byId('s-hud').append(bar,flag)
 let prev=e,flash=0
 return {
  hit(now:number){flash=now},
  draw(g:Game,q:Foe,now:number,reduced:boolean){
   const age=now-q.at,active=!!q.target,dead=!q.hp
   const rush=q.plan&&!q.plan.rim&&now>=q.plan.at+q.plan.warning
   const phase=rush?'rush':q.phase
   const pos=rush?position(q.plan!,now):q
   const visible=distance(g.hero,pos)<35&&(!dead||age<400)
   model.visible=visible
   bar.hidden=flag.hidden=true
   warn(visible?q.plan:undefined,now)
   if(!visible){prev=q;return}
   const t=now/1000,hit=clamp(1-(now-flash)/150)
   const walk=['patrol','approach','circle'].includes(phase)
   const state=phase==='shock'?'signal':phase==='defeated'?'defeat':phase==='alert'?'approach':
    phase==='rush'||phase==='signal'||phase==='rest'?phase:walk?'approach':'watch'
   const beat=rush?fraction((now-q.plan!.at-q.plan!.warning)/q.plan!.duration):
    fraction(age/(q.plan?q.plan.warning:phase==='rest'?restTime(q.kind):dead?400:450))
   const pop=fraction((now-q.spawn)/440)
   const step=phase==='alert'?Math.abs(Math.sin(beat*tau))*.13:0
   const scale=clip?1.35:1
   model.position.set(pos.x,riseAt(pos.x,pos.z)+step+Math.sin(pop*Math.PI)*.45,pos.z)
   model.scale.setScalar(scale*(.05+.95*pop))
   model.rotation.y=q.yaw+(phase==='watch'||phase==='puzzle'?Math.sin(t*5)*.27:0)
   model.rotation.z=phase==='puzzle'?.22*Math.sin(beat*Math.PI):0
   const speed=walk||phase==='alert'?1.35:0
   if(paper)paper.pose({phase:state==='defeat'?'defeated':state,beat,hit,time:t,hp:q.hp,speed})
   if(boss){
    boss.pose({phase:state,progress:beat,hit,time:t,speed})
    if(phase==='shock')model.rotation.x=-.27*beat
    else model.rotation.x=0
   }
   if(reduced)model.rotation.z=0
   if(phase==='puzzle'&&prev.phase!==phase)g.float('갸웃',pos,'#fffceb')
   prev=q
   const s=g.stage.screen(pos.x,clip?2.07:1.42,pos.z)
   if(!s.inside&&q.target===g.me.id){
    const {clientWidth:w,clientHeight:h}=g.stage.canvas
    const x=s.x-w/2,y=s.y-h/2
    const k=Math.min((w/2-32)/Math.abs(x),(h/2-96)/Math.abs(y))
    flag.hidden=false
    flag.style.transform='translate(-50%,-50%) translate('+Math.round(w/2+x*k)+'px,'+Math.round(h/2+y*k)+'px)'
   }
   if(!dead&&s.inside&&(active||q.hp<q.max)){
    bar.hidden=false
    bar.dataset.danger=String(!!q.plan)
    bar.style.transform='translate(-50%,-100%) translate('+Math.round(s.x)+'px,'+Math.round(s.y)+'px)'
    fill.style.width=100*q.hp/q.max+'%'
   }
  },
  hide(){model.visible=false;warn(undefined,0);bar.hidden=flag.hidden=true},
  dispose(){boss?.dispose();bar.remove();flag.remove()}
 }
}

function prize(root:T.Group,r:Reward){
 const p=new Painted()
 if(r.kind==='paper')star(p,0,0,.21).oval('#ffc644',0,0,.019,.094,.094,.025)
 else{
  for(const x of [-.085,.085])p.rod('#d0f6ff',x,0,0,.024,.31)
  p.rod('#8ec8f0',0,.142,0,.026,.17,Math.PI/2)
  p.rod('#477fc2',0,-.142,0,.026,.17,Math.PI/2)
  p.rod('#7aaff0',0,-.024,.035,.021,.25)
  star(p,.092,.029,.082)
 }
 const obj=p.build(root,true)
 return {obj,r}
}

export function scene(g:Game){
 const root=new T.Group(),ribbon=new Ribbon(),wave=new StarWave()
 const glint=star(new Painted(),0,0,.108).build(root,true)
 const actors=new Map<string,ReturnType<typeof actor>>()
 const drops:ReturnType<typeof prize>[]=[]
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
 root.name='숲속 방해꾼'
 g.stage.scene.add(root)
 root.add(ribbon.root,wave.root)
 const h=g.hero
 return {
  hit(id:string,now:number){actors.get(id)?.hit(now)},
  reward(r:Reward){drops.push(prize(root,r))},
  draw(enemies:Foe[],now:number,boost:boolean,avatar:Avatar){
   root.visible=true
   for(const [id,a] of actors)if(!enemies.some(e=>e.id===id))a.hide()
   for(const e of enemies){
    if(!actors.has(e.id))actors.set(e.id,actor(root,e))
    actors.get(e.id)!.draw(g,e,now,reduced)
   }
   const spell=h.action==='skill'
   wave.root.visible=spell
   if(spell)wave.tick(h,h.phase,spinRadius)
   const use=h.action==='attack'&&h.phase>=.183&&h.phase<.609||spell&&h.phase>.104&&h.phase<.88||h.action==='pierce'
   ribbon.sample(now/1000,h,use?avatar.tip:undefined,g.stage.currentLook?.weapon===1,spell)
   glint.visible=boost&&!!avatar.tip
   if(glint.visible){
    avatar.tip!.getWorldPosition(glint.position)
    glint.quaternion.copy(g.stage.camera.quaternion)
    glint.scale.setScalar(1+.28*Math.sin(now*.016))
   }
   for(let i=drops.length-1;i>=0;i--){
    const {obj,r}=drops[i],u=fraction((now-r.at)/800)
    const t=fraction((u-.24)/.76)**2
    obj.position.set(r.x+(h.x-r.x)*t,.62+Math.sin(u*Math.PI)*1.24+t*.37,r.z+(h.z-r.z)*t)
    obj.position.y+=riseAt(obj.position.x,obj.position.z)
    obj.rotation.y=now*.009
    if(u===1){
     disposeAll(obj)
     drops.splice(i,1)
     g.stage.sparks.burst(h,.92,'gold',12,.47)
     g.float(r.kind==='paper'?'종이별 조각 +1':'반짝 클립 +1',h)
    }
   }
  },
  hide(){
   root.visible=false
   ribbon.clear()
   for(const a of actors.values())a.hide()
   for(const d of drops)disposeAll(d.obj)
   drops.length=0
  },
  dispose(){
   for(const a of actors.values())a.dispose()
   disposeAll(root)
  }
 }
}
