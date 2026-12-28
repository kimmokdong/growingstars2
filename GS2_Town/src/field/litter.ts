import {riseAt} from '../town/terrain.ts'
import * as T from 'three'
import {clamp,disk,disposeAll,ring} from '../activities/art.ts'
import {distance} from '../activities/life.ts'
import {picture,icon} from '../icons.ts'
import type {Game} from '../game'
import type {FieldModule,FieldPlay,FieldPrompt} from './index'
import type {Bin} from './shared/ground'
import {bins,capacity,pickRange,binRange,type LitterState,type Loose,type Piece} from './shared/litter.ts'
import {model,station,item} from './litter-art.ts'

const center=(b:Bin)=>({x:b.center[0],z:b.center[1]})
const art=(kind:string)=>picture('litter-'+kind)
const nearest=<T extends {x:number;z:number}>(list:T[],p:{x:number;z:number})=>
 list.reduce<T|undefined>((a,b)=>!a||distance(p,b)<distance(p,a)?b:a,undefined)

export function guideToBin(game:Game){
 const {hero,stage,nav}=game
 const state:LitterState|undefined=game.s.field?.litter
 const choices=state?.bins.map(b=>{
  const {x,z}=center(b)
  const edges=[b.yaw,b.yaw+Math.PI,b.yaw+Math.PI/2,b.yaw-Math.PI/2].map(a=>
   ({x:x+Math.sin(a)*1.2,z:z+Math.cos(a)*1.2}))
  return nearest(edges.filter(p=>stage.town?.walkable(p.x,p.z,.22)&&!stage.ground?.blocked(p.x,p.z,.22)),hero)
 }).filter(p=>p!==undefined)??[]
 const point=nearest(choices,hero)
 if(!point){game.say('지금은 갈 수 있는 분리함이 없어요.');return}
 nav.set('none')
 nav.target={...point,key:'litter',label:'분리함',range:.3}
 game.fx.play('tap')
 game.say('길을 따라 분리함으로 가요.')
}

function panel(){
 const view=document.createElement('div')
 view.id='s-sort'
 view.hidden=true
 view.innerHTML=`<section role="dialog" aria-modal="true" aria-label="분리배출">
  <header><b>분리배출</b><span></span><button data-close>그만하기 <kbd>Esc</kbd></button></header>
  <div class="s-sort-item"></div>
  <strong role="status"></strong>
  <div class="s-sort-slots">${bins.map((b,i)=>`<button data-slot="${i}" style="--lid:${b.color}"><kbd>${i+1}</kbd>${art(b.id)}<span>${b.name}</span></button>`).join('')}</div>
  <small>← → 또는 1~5로 골라요 · E나 J로 던져요</small>
 </section>`
 document.querySelector('#s-hud')!.append(view)
 const slots=Array.from(view.querySelectorAll<HTMLButtonElement>('[data-slot]'))
 const display=view.querySelector<HTMLElement>('.s-sort-item')!
 const line=view.querySelector('strong')!
 const count=view.querySelector('header span')!
 return {view,slots,display,line,count}
}

type Station=ReturnType<typeof station>
type Flight={at:number;index:number;object:T.Mesh;bounce?:number;result?:{ok:boolean;wrong?:boolean;reason?:string;total?:number}}
type Sorting={station:Station;bag:Piece[];index:number;streak:number;flight?:Flight;finish?:number}
type Pickup={at:number;piece:Loose;object:T.Mesh;speed:number;count?:number}

export function create(game:Game,field:FieldPlay):FieldModule{
 const {stage,hero,fx,link}=game
 const root=new T.Group()
 const ground=new T.Group()
 root.add(ground)
 const stations=new Map<string,Station>()
 const objects=new Map<string,T.Group>()
 let state:LitterState|undefined
 let bag:Piece[]=[]
 let ui:ReturnType<typeof panel>|undefined
 let pickup:Pickup|undefined,sorting:Sorting|undefined
 let knock:{station:Station;index:number;at:number}|undefined
 let target:Loose|Station|undefined
 let focus:T.Mesh|undefined
 let full:HTMLButtonElement|undefined
 let revision:number|undefined
 function stopLid(){
  if(knock)knock.station.lid(knock.index,0)
  knock=undefined
 }

 function close(){
  if(!sorting)return
  stopLid()
  if(sorting.flight)disposeAll(sorting.flight.object)
  ui!.display.style.visibility=''
  sorting=undefined
  ui!.view.hidden=true
  window.removeEventListener('keydown',key,true)
  game.controls.clear()
 }
 function clear(){
  close()
  if(pickup)disposeAll(pickup.object)
  pickup=target=undefined
  root.visible=false
  if(full)full.hidden=true
 }
 function sync(){
  const next:LitterState|undefined=game.s.field?.litter
  if(!next){clear();state=undefined;return}
  bag=game.me.field?.litter?.bag??[]
  if(!field.town||!game.outdoors){clear();return}
  if(!root.parent){
   stage.scene.add(root)
   focus=ring(root,.46,.045,'#ffe067')
   full=document.createElement('button')
   full.id='s-clean-route'
   full.innerHTML=icon('bag')+' 가방이 가득 찼어요 · 분리함으로'
   full.onclick=()=>guideToBin(game)
   document.querySelector('.s-action-area')!.prepend(full)
  }
  if(!state||revision!==game.s.layoutRev){
   close()
   if(game.nav.target?.key==='litter')game.nav.reset()
   for(const s of stations.values())disposeAll(s.root)
   stations.clear()
   for(const b of next.bins)stations.set(b.id,station(root,b))
   revision=game.s.layoutRev
  }
  if(next!==state){
   for(const [id,o] of objects){
    if(next.visible.some(v=>v.id===id))continue
    disposeAll(o)
    objects.delete(id)
   }
   for(const p of next.visible){
    if(objects.has(p.id))continue
    const o=new T.Group()
    o.position.set(p.x,riseAt(p.x,p.z),p.z)
    o.rotation.y=Number(p.id.split('-').pop())*2.4
    ground.add(o)
    disk(o,.29,'#324a39',0,.012,0,.24).scale.y=.68
    const m=model(p.kind,o)
    m.rotation.z=p.kind==='paper'?.35:p.kind==='cup'?.52:1.28
    m.position.y=p.kind==='paper'?.16:p.kind==='cup'?.24:.19
    objects.set(p.id,o)
   }
  }
  state=next
 }

 function prompt():FieldPrompt|null{
  target=undefined
  if(!field.town||!state||sorting||pickup||hero.live)return null
  const bin=nearest([...stations.values()].map(s=>({...center(s.bin),s})),hero)
  if(bin&&distance(bin,hero)<=binRange){
   target=bin.s
   return {text:'분리배출 '+bag.length+'개',icon:'bag',point:center(bin.s.bin),range:distance(bin,hero),key:bin.s.bin.id,module}
  }
  const p=nearest(state.visible,hero)
  if(!p||distance(p,hero)>pickRange)return null
  target=p
  const text=bag.length>=capacity?'분리함으로':item(p.kind).name+' 줍기'
  return {text,icon:'bag',point:p,range:distance(p,hero),key:p.id,module}
 }

 async function pick(piece:Loose){
  if(bag.length>=capacity){guideToBin(game);return}
  const object=model(piece.kind,root)
  const move:Pickup={piece,object,at:link.now(),speed:hero.speed}
  pickup=move
  hero.pointAt(piece)
  hero.play('pick',.45)
  fx.play('tap')
  stage.sparks.burst(piece,.15,'paper',5,.37)
  const result=await field.act('litter-pick',{id:piece.id})
  if(pickup!==move)return
  if(result.ok){
   move.count=result.count
   return
  }
  disposeAll(object)
  pickup=undefined
  if(result.reason==='친구가 먼저 주웠어요!'){
   stage.sparks.burst(piece,.82,'gold',9,.6)
   stage.sparks.burst(piece,.82,'blue',6,.52)
   fx.play('signal')
  }
  game.say(result.reason??'다시 주워 주세요.')
 }
 function lift(move:Pickup,now:number){
  const {object,piece}=move
  const t=clamp((now-move.at)/450),u=clamp((t-.38)/.62)
  object.position.set(
   T.MathUtils.lerp(piece.x,hero.x-.32*Math.sin(hero.dir),u),
   .2+.78*u+.56*Math.sin(Math.PI*u),
   T.MathUtils.lerp(piece.z,hero.z-.32*Math.cos(hero.dir),u))
  object.position.y+=riseAt(object.position.x,object.position.z)
  object.rotation.z=(1-u)*1.1
  object.scale.setScalar(1-u*.89)
  if(t<1||!move.count)return
  disposeAll(object)
  pickup=undefined
  fx.play('catch')
  stage.sparks.burst(hero,1,'gold',9,.54)
  game.float('가방에 쏙! '+move.count+'/'+capacity)
 }

 function select(index:number){
  const s=sorting!
  s.index=(index+bins.length)%bins.length
  ui!.slots.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s.index)))
 }
 function show(){
  const s=sorting!,{display,line,count}=ui!
  const piece=s.bag[0]
  count.textContent='가방 '+s.bag.length+'개 · 우리 반 '+state!.total+'개'
  display.innerHTML=piece?art(piece.kind)+'<b>'+item(piece.kind).name+'</b>':icon('check')+'다 넣었어요!'
  line.textContent='어느 칸에 넣을까요?'
  select(s.index)
 }
 function open(st:Station){
  if(!bag.length){game.say('가방이 비었어요. 길에서 쓰레기를 주워요.');return}
  if(!ui){
   ui=panel()
   ui.view.onclick=e=>{
    const button=(e.target as Element).closest('button')
    if(!button||!sorting)return
    if(button.hasAttribute('data-close'))close()
    else if(!sorting.flight&&!sorting.finish){select(Number(button.dataset.slot));void toss()}
   }
  }
  sorting={station:st,bag:bag.slice(),index:0,streak:0}
  hero.pointAt(center(st.bin))
  game.controls.clear()
  if(game.nav.target?.key==='litter')game.nav.reset()
  window.addEventListener('keydown',key,true)
  ui.view.hidden=false
  show()
  ui.slots[0].focus({preventScroll:true})
  fx.play('open')
 }
 function key(e:KeyboardEvent){
  if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return
  e.preventDefault()
  e.stopImmediatePropagation()
  if(e.repeat)return
  if(e.code==='Escape'){close();return}
  const s=sorting!
  if(s.flight||s.finish)return
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')select(s.index+(e.code==='ArrowLeft'?-1:1))
  else if(/^(Digit|Numpad)[1-5]$/.test(e.code))select(Number(e.code.slice(-1))-1)
  else if(e.code==='KeyJ'||e.code==='KeyE'||e.code==='Enter'){void toss();return}
  else return
  ui!.slots[s.index].focus({preventScroll:true})
  fx.play('tap')
 }
 async function toss(){
  const s=sorting!,piece=s.bag[0],slot=bins[s.index]
  const flight:Flight={index:s.index,at:link.now(),object:model(piece.kind,root)}
  s.flight=flight
  ui!.display.style.visibility='hidden'
  ui!.line.textContent=slot.name+' 칸으로 던져요!'
  fx.play('swing')
  const result=await field.act('litter-sort',{id:piece.id,bin:s.station.bin.id,slot:slot.id})
  if(sorting!==s)return
  flight.result=result
  if(!result.ok&&!result.wrong){
   close()
   game.say(result.reason??'분리함 가까이에서 다시 던져요.')
  }
 }
 function fly(s:Sorting,f:Flight,now:number){
  const elapsed=now-f.at
  if(f.result?.wrong&&elapsed>=245)f.bounce??=now
  const back=f.bounce!==undefined
  const t=back?clamp(1-(now-f.bounce!)/220):clamp(elapsed/245)
  const end=s.station.mouth(f.index)
  f.object.position.set(hero.x,1.1+riseAt(hero.x,hero.z),hero.z).lerp(end,t)
  f.object.position.y+=Math.sin(Math.PI*t)*(back?.58:1.05)
  f.object.rotation.z=t*3
  if(elapsed<245||!f.result||back&&t>0)return
  disposeAll(f.object)
  s.flight=undefined
  ui!.display.style.visibility=''
  if(!f.result.ok){
   fx.play('impact')
   s.streak=0
   ui!.line.textContent=f.result.reason!
   return
  }
  s.streak++
  s.bag.shift()
  const done=!s.bag.length
  if(done)s.finish=now+1050
  fx.play(done&&s.streak>=3?'magic':'catch')
  stage.sparks.burst(end,1.04,'gold',done&&s.streak>=3?25:9,.7)
  show()
  ui!.count.textContent='가방 '+s.bag.length+'개 · 우리 반 '+f.result.total+'개'
  ui!.line.textContent=done&&s.streak>=3?s.streak+'개 연속 성공!':'쏙! 우리 반 +1'
  stopLid()
  knock={station:s.station,index:f.index,at:now}
 }
 const module:FieldModule={
  sync,clear,prompt,
  use(){
   if(!target||sorting||pickup||hero.live)return
   if('bin' in target)open(target)
   else void pick(target)
  },
  lock:()=>!!sorting,
  speed:()=>pickup&&hero.action==='pick'?Math.min(1.6,pickup.speed)*Math.pow(1-hero.phase,2):undefined,
  tick(dt,drive){
   if(pickup&&hero.action==='pick'&&!drive.speed&&pickup.speed>.1){
    drive.speed=1
    drive.x=Math.sin(hero.yaw)
    drive.z=Math.cos(hero.yaw)
   }
  },
  intent:()=>!!sorting||!!pickup,
  frame(){
   if(!field.town||!game.outdoors){if(root.visible)clear();return}
   if(!root.parent||state!==game.s.field?.litter)sync()
   if(!state||!root.parent)return
   root.visible=true
   const now=link.now()
   full!.hidden=bag.length<capacity||!!sorting||game.nav.target?.key==='litter'||!!target&&'bin' in target
   for(const [id,o] of objects)o.visible=distance(hero,o.position)<38&&pickup?.piece.id!==id
   const p=game.prompt?.module===module?target:undefined
   focus!.visible=!!p&&'kind' in p
   if(p&&'kind' in p)focus!.position.set(p.x,.024+riseAt(p.x,p.z),p.z)
   if(pickup)lift(pickup,now)
   if(knock){
    const phase=clamp((now-knock.at)/220)
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if(phase===1)stopLid()
    else knock.station.lid(knock.index,Math.sin(phase*Math.PI)*(reduced?.42:.85))
   }
   if(sorting?.flight)fly(sorting,sorting.flight,now)
   if(sorting?.finish&&now>=sorting.finish)close()
  },
  dispose(){
   clear()
   full?.remove()
   ui?.view.remove()
   disposeAll(root)
  }
 }
 return module
}
