import {riseAt} from '../town/terrain.ts'
import * as T from 'three'
import {Painted,clamp,disk,disposeAll,flat,mesh,ring,tau} from '../activities/art.ts'
import type {Game} from '../game'
import {itemArt} from '../student-art.ts'
import type {FieldModule,FieldPlay} from './index'
import {interval,signal,souvenirs,type Find,type Grade,type Signal} from './shared/finder.ts'

const name=(item:string)=>souvenirs.find(s=>s.id===item)!
const countText=(count:number)=>count===1?'새로 발견!':count===2?'두 번째':count+'번째'

function chest(grade:Grade){
 const root=new T.Group(),hinge=new T.Group()
 const rare=grade==='희귀',special=grade==='특별'
 const wood=rare?'#3c6292':special?'#e59529':'#b46a3b'
 const shade=rare?'#264469':special?'#a95822':'#71412c'
 const edge=rare?'#c9e1ee':special?'#ffeb72':'#e8ae5b'
 const box=new Painted(),lid=new Painted()
 box.box(shade,0,.18,0,.76,.36,.5).box(wood,0,.19,0,.79,.24,.52)
 box.box(edge,0,.36,0,.82,.045,.54).box(shade,0,.387,0,.71,.012,.44)
 for(const side of [-1,1]){
  const x=side*.28
  box.box(edge,x,.18,0,.066,.35,.55)
  box.box(shade,x,.033,0,.105,.066,.52)
  if(!rare)lid.box(edge,x,.106,.25,.067,.22,.55)
 }
 if(rare){
  for(const x of [-.31,0,.31]){
   const w=x?.07:.56
   lid.add(new T.CylinderGeometry(.26,.26,w,12,1,false,0,Math.PI),x?edge:wood,x,0,.25,0,0,Math.PI/2)
  }
 }else{
  lid.box(wood,0,.105,.25,.77,.2,.5)
  lid.box(edge,0,.027,.25,.82,.053,.54)
  for(const z of [.09,.25,.41])lid.box(special?'#ffcb47':'#d5894b',0,.21,z,.76,.028,.14)
 }
 box.box(edge,0,.28,.288,.18,.19,.052).box(shade,0,.27,.32,.055,.067,.019)
 if(special){
  const star=new T.Shape()
  for(let i=0;i<10;i++){
   const a=i*tau/10,r=i%2?.068:.132
   const x=Math.sin(a)*r,y=Math.cos(a)*r
   if(i)star.lineTo(x,y)
   else star.moveTo(x,y)
  }
  star.closePath()
  lid.add(new T.ExtrudeGeometry(star,{depth:.024,bevelEnabled:false}),'#fff9c6',0,.137,.53)
 }
 box.build(root)
 hinge.position.set(0,.385,-.25)
 root.add(hinge)
 lid.build(hinge)
 return {root,hinge}
}

function sweepPower(values:number[],side:number){
 const end=values[side<0?0:2]
 return clamp(.5+(end-values[1])*Math.abs(side)*24)
}

function sign(value:Signal,reference?:number){
 if(!value.band)return '아직 신호 없음'
 if(value.band===5)return '여기예요!'
 if(reference!==undefined){
  const delta=value.level-reference
  if(Math.abs(delta)>.35/40)return '방금 잰 곳보다 '+(delta>0?'강해요 ▲':'약해요 ▼')
  return '방금 잰 곳과 같아요'
 }
 return value.trend>0?'가까워져요 ▲':value.trend<0?'멀어져요 ▼':'그대로'
}

function display(stage:Game['stage']){
 const hud=document.querySelector('#s-hud')!
 const button=hud.querySelector<HTMLButtonElement>('[data-action=tool3]')!
 const meter=document.createElement('div'),prize=document.createElement('div')
 meter.id='s-signal'
 meter.hidden=prize.hidden=true
 meter.innerHTML='<div aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><b></b>'
 const bars=Array.from(meter.querySelectorAll('i')),label=meter.querySelector('b')!
 prize.className='s-treasure-pop'
 hud.append(meter,prize)
 const waves=new T.Group()
 stage.scene.add(waves)
 const ripples=[ring(waves,1,.07,'#b1fff1'),ring(waves,1,.04,'#fff4ac')]
 const scan=ring(waves,.45,.065,'#fff6b9')
 const light=mesh(new T.Group(),new T.PlaneGeometry(.096,.1),flat('#8ffde0'),0,.076,.14)
 light.rotation.x=-Math.PI/2
 return {meter,prize,button,bars,label,waves,ripples,scan,light}
}

export function create(game:Game,field:FieldPlay):FieldModule{
 const {stage,hero,fx,link}=game
 let view:ReturnType<typeof display>|undefined
 const listening=()=>hero.live&&hero.action==='tool'
 let value=signal(Infinity),reference:number|undefined
 let pulse=0,next=0,request=0
 let pending=false
 let reward:ReturnType<typeof reveal>|undefined
 const held=()=>field.town&&field.tool==='finder'
 const enabled=()=>held()&&game.s.enabled?.explore!==false
 const busy=()=>pending||!!reward

 function reveal(found:Find,count:number){
  const {prize}=view??=display(stage)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const item=name(found.item),special=found.grade==='특별'
  const box=chest(found.grade)
  const {x,z,yaw}=hero
  // 울타리나 나무를 피해 앞쪽부터 가까운 빈자리에 상자를 올린다.
  const spots=[0,.7,-.7,1.4,-1.4,2.1,-2.1,Math.PI].map(a=>({x:x+Math.sin(yaw+a)*.84,z:z+Math.cos(yaw+a)*.84}))
  const open=(p:{x:number;z:number})=>[[.36,0],[-.36,0],[0,.36],[0,-.36]].every(([a,b])=>stage.can(p.x+a,p.z+b))
  const point=spots.find(open)??spots[0]
  const root=new T.Group()
  root.position.set(point.x,riseAt(point.x,point.z),point.z)
  root.rotation.y=Math.atan2(stage.camera.position.x-point.x,stage.camera.position.z-point.z)
  root.add(box.root)
  stage.scene.add(root)
  disk(root,.54,'#463321',0,.036,0,.33)
  const beam=special?mesh(root,new T.CylinderGeometry(.42,.22,3.6,10),flat('#ffde72',.32),0,1.8,0):undefined
  if(beam)beam.visible=false
  prize.innerHTML=itemArt(item.id)
  let dust=1,opened=false
  const close=()=>{disposeAll(root);prize.hidden=true;reward=undefined}
  const frame=(now:number)=>{
   const t=(now-found.at)/1000
   if(t<1.1){
    if(t>=dust*.36&&dust<3){
     stage.sparks.burst(point,.12,'dust',10,.55)
     dust++
    }
    box.root.visible=false
    return
   }
   box.root.visible=true
   const jump=clamp((t-1.1)/.56)
   const open=clamp((t-2.16)/.27)
   box.root.position.y=reduced.matches?0:Math.abs(Math.sin(jump*tau))*(1-jump)*.86
   box.root.rotation.z=!reduced.matches&&t>1.66&&t<2.16?Math.sin((t-1.66)*50)*.06:0
   box.hinge.rotation.x=-open*1.95
   if(t<2.16)return
   if(!opened){
    opened=true
    if(beam)beam.visible=true
    fx.play(special||count===1?'star':'pickup')
    stage.sparks.burst(point,.56,'gold',special?40:22,.84)
    if(special)stage.sparks.burst(point,.68,'paper',36,1.15)
    game.float(countText(count),point,'#fff4ad',2.15)
    field.card({key:'finder-'+found.at,title:item.name+' · '+countText(count),body:found.grade+' · '+item.story,art:itemArt(item.id)})
   }
   const rise=clamp((t-2.17)/.48)
   const loc=stage.screen(point.x,.62+rise*.94,point.z)
   prize.hidden=!loc.inside
   prize.style.left=loc.x+'px'
   prize.style.top=loc.y+'px'
   prize.style.scale=String(.5+.5*rise)
   if(t>=3.65)close()
  }
  return {frame,close,until:found.at+2450}
 }

 async function dig(){
  if(busy()||!enabled()||hero.live)return
  if(value.band!==5){game.say('신호가 다섯 칸이 될 때까지 더 가까이 가요.');return}
  const id=++request
  pending=true
  hero.play('dig',1.1)
  fx.play('dig')
  stage.sparks.burst(hero,.18,'dust',10,.55)
  const result=await field.act('finder-dig',{})
  if(id!==request)return
  pending=false
  if(!result.ok){
   hero.stop()
   game.say(result.reason??'보물을 다시 찾아요.')
   return
  }
  reference=undefined
  value=signal(Infinity)
  reward=reveal(result.found,result.count)
 }

 function measure(){
  if(!enabled()){game.say('지금은 쉬는 활동이에요.');return}
  if(busy()||hero.live)return
  hero.play('tool',.42)
  reference=value.level
  fx.play('signal',reference)
  stage.sparks.burst(hero,1,'blue',8,.45)
 }

 function show(now:number){
  const {meter,bars,label,waves,ripples,scan,light}=view!
  const {band,level,sweep}=value
  const period=interval(level)*1000
  if(band&&now>=next){
   pulse=now
   next=now+period
   fx.play('signal',level)
  }
  const phase=clamp((now-pulse)/period)
  const side=Math.sin(now*tau/900)
  const strength=sweep?sweepPower(sweep,side):1
  const flash=1-phase
  light.material.color.set(band===5?'#ffde64':band?'#75ffe3':'#326972')
  light.material.color.multiplyScalar(.45+flash*strength)
  waves.position.set(hero.x,.018+riseAt(hero.x,hero.z),hero.z)
  waves.visible=band>0
  for(const [i,wave] of ripples.entries()){
   const t=clamp(phase*1.4-i*.38)
   wave.visible=!sweep&&band!==5&&t>0&&t<1
   wave.scale.setScalar(.48+t*(1.3+level*.48))
   wave.material.opacity=(1-t)*.95
  }
  scan.visible=!!sweep||band===5
  scan.position.set(sweep?side*.8*Math.SQRT1_2:0,.018,sweep?-side*.8*Math.SQRT1_2:0)
  scan.scale.setScalar(sweep?.82+strength*.38:1.48-phase*.88)
  scan.material.opacity=.38+strength*.62
  meter.style.setProperty('--power',String(.7+.3*strength*flash))
  bars.forEach((bar,i)=>bar.classList.toggle('lit',i<band))
  const text=listening()?'신호를 기억했어요':sign(value,reference)
  if(label.textContent!==text)label.textContent=text
 }

 function clear(){
  request++
  pending=false
  reward?.close()
  if(hero.action==='dig')hero.stop()
  value=signal(Infinity)
  reference=undefined
  next=pulse=0
  if(view){
   view.waves.visible=view.light.visible=false
   view.meter.hidden=true
   view.button.classList.remove('s-finder-hint')
  }
 }
 clear()
 const module:FieldModule={
  inspect:()=>({band:value.band,level:value.level,trend:value.trend,tool:field.tool}),
  live(data){value=data??signal(Infinity)},
  sync(s,old){
   const notice=s.me.field?.finder?.notice
   if(notice&&notice.at!==old?.me.field?.finder?.notice?.at&&link.now()-notice.at<5000){
    clear()
    game.say(notice.text)
   }
   if(s.enabled?.explore===false||s.me.activity)clear()
  },
  frame(){
   if(!view&&!field.town)return
   const {meter,waves,light,button}=view??=display(stage)
   const now=link.now()
   if(!field.town&&busy())clear()
   if(reward&&!game.paused)reward.frame(now)
   const active=enabled()&&!busy()
   meter.hidden=!active
   light.visible=active
   button.classList.toggle('s-finder-hint',field.town&&!held()&&game.s.enabled.explore&&value.band>0)
   if(active&&!game.paused)show(now)
   else waves.visible=false
  },
  after(avatar){
   if(!view?.light.visible)return
   const {light}=view
   const detector=avatar.root.getObjectByName('보물 탐지기')
   if(detector&&light.parent!==detector)detector.add(light)
  },
  prompt(){
   if(!enabled()||busy()||value.band<4)return null
   return {text:value.band===5?'보물 파기':'조금 더 가까이',icon:'star',range:value.band===5?-1:1,module}
  },
  use:dig,
  intent(a){
   if(!held())return false
   if(a==='attack'){measure();return true}
   return false
  },
  note(){
   if(!held())return
   if(!game.s.enabled.explore)return '지금은 쉬는 활동이에요.'
   if(pending||reward&&link.now()<reward.until)return '흙 속에 무엇이 있을까요?'
   return ''
  },
  lock(){return pending||!!reward&&link.now()<reward.until||held()&&listening()},
  clear,
  dispose(){
   clear()
   if(!view)return
   disposeAll(view.waves)
   disposeAll(view.light)
   view.meter.remove()
   view.prize.remove()
   view=undefined
  }
 }
 return module
}
