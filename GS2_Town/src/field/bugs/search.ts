import type {Game} from '../../game.ts'
import type {FieldPlay} from '../index.ts'
import {at,brookDeck} from '../../town/map.ts'
import {screenSide} from '../../town/compass.ts'
import {icon} from '../../icons.ts'
import {distance,position,species,type Segment,type Point} from '../shared/bugs.ts'
import {canFocus,wildPlants,type PlantSpot} from '../shared/plantTrail.ts'
import {discoveryTime} from '../shared/discovery.ts'
import {habitatGroup,minuteText,trees,plantKey} from '../shared/outings.ts'

type Shot={spot:PlantSpot;start:number;origin:Point;sent:boolean}

// 화면에 보이는 대상을 강조한다. 포획 판정은 확대 전의 월드 좌표를 그대로 쓴다.
export function search(game:Game,field:FieldPlay){
 const {hero,stage,link,fx}=game
 const layer=document.createElement('div')
 layer.className='s-nature'
 layer.setAttribute('aria-hidden','true')
 document.querySelector('#s-hud')!.prepend(layer)
 const marks:HTMLElement[]=[]
 let used=0,shot:Shot|undefined,tip='',close=false
 let spots:PlantSpot[]=[]
 const found=():string[]=>(game.s.persistent?game.me.field?.terrarium?.study?.field:game.me.field?.terrarium?.found)??[]
 const recorded=(s:PlantSpot)=>found().includes(wildPlants[s.kind].name)
 const nextBloom=(s:PlantSpot):number=>game.me.field?.outings?.until?.[plantKey(s.home)]??0
 function mark(q:Point,height:number,style:string,label='',progress=0){
  const v=stage.screen(q.x,height,q.z)
  if(!v.inside)return
  if(!marks[used]){
   const el=document.createElement('div')
   layer.append(el);marks.push(el)
  }
  const el=marks[used++]
  el.hidden=false
  if(el.className!==style)el.className=style
  el.style.transform='translate('+Math.round(v.x)+'px,'+Math.round(v.y)+'px)'
  if(el.dataset.name!==label)el.dataset.name=label
  if(style==='focus')el.style.setProperty('--arc',Math.round(progress*360)+'deg')
 }
 function nearest<T extends Point>(list:T[]){
  return list.reduce<T|undefined>((a,b)=>!a||distance(b,hero)<distance(a,hero)?b:a,undefined)
 }
 function choose(){
  const now=link.now()
  const near=spots.filter(s=>canFocus(hero,s)&&(recorded(s)||nextBloom(s)<=now))
  return nearest(near.filter(s=>!recorded(s)))??nearest(near)
 }
 function direction(q:Point){
  return screenSide(q.x-hero.x,q.z-hero.z,stage.viewDirection)+' '+Math.ceil(distance(q,hero))+' m'
 }
 function clear(){
  layer.hidden=true
  shot=undefined;tip='';close=false
 }
 function show(spot:PlantSpot,already:boolean){
  const plant=wildPlants[spot.kind]
  const clue=spot.kind<3?'메뚜기의 착지 위치가 보여요.':'나비가 앉을 꽃이 보여요.'
  field.card({key:'plant-'+spot.home+'-'+spot.index+'-'+link.now(),title:plant.name+(already?' · 다시 관찰':' · 첫 발견'),
   body:plant.hint+'\n잠자리채를 들면 '+clue,art:icon('leaf'),plant:true})
  fx.play(already?'select':'star')
  stage.sparks.burst(spot,plant.h,'leaf',14,.6)
  game.float(already?'다시 관찰':'도감에 기록!',hero,'#d8ffba')
 }
 async function focus(){
  if(shot)return
  if(!game.s.enabled.life)return game.say('지금은 생물 탐사가 쉬는 시간이에요.')
  const spot=choose()
  if(!spot)return game.say('빛나는 식물에 조금 더 가까이 가요.')
  if(hero.speed>.1)return game.say('잠깐 멈춘 뒤 관찰해요.')
  hero.pointAt(spot)
  if(recorded(spot))return show(spot,true)
  const {x,z,yaw}=hero
  const current:Shot={spot,start:Infinity,origin:{x,z},sent:false}
  shot=current
  await link.position({x,z,yaw,zone:'town',move:false,tool:'lens'})
  if(shot!==current)return
  const result=await field.act('focus-plant',{home:spot.home,index:spot.index,begin:true})
  if(shot!==current)return
  if(!result.ok||result.already){
   shot=undefined
   if(result.already)show(spot,true)
   else game.say(result.reason??'다시 관찰해요.')
   return
  }
  current.start=performance.now()
  fx.play('camera')
 }
 async function finish(current:Shot){
  current.sent=true
  const {home,index}=current.spot
  const result=await field.act('focus-plant',{home,index,begin:false})
  if(shot!==current)return
  shot=undefined
  if(result.ok)show(current.spot,!!result.already)
  else game.say(result.reason??'초점을 다시 맞춰요.')
 }
 function flora(now:number){
  if(shot&&!shot.sent&&(hero.speed>.1||distance(hero,shot.origin)>.18)){
   shot=undefined;game.say('움직여서 초점이 풀렸어요.')
  }
  const selected=shot?.spot??choose()
  const fresh=spots.filter(s=>!recorded(s))
  const next=nearest(fresh.filter(s=>nextBloom(s)<=now))
  const resting=nearest(fresh.filter(s=>nextBloom(s)>now&&distance(hero,s)<18))
  const progress=shot?Math.max(0,(performance.now()-shot.start)/discoveryTime):0
  for(const s of spots){
   if(distance(hero,s)>8)continue
   const plant=wildPlants[s.kind],done=recorded(s),pick=s===selected
   if(!done&&nextBloom(s)>now)continue
   mark(s,plant.h*.82,pick&&shot?'focus':pick?'ready':done?'known':'plant',
    pick?(shot?Math.min(100,Math.floor(progress*100))+'%':(done?'✓ ':'')+plant.name):done?'✓':'',progress)
  }
  if(shot&&!shot.sent&&progress>=1)void finish(shot)
  const count=new Set(spots.map(s=>s.kind)).size
  const total=new Set(spots.filter(recorded).map(s=>s.kind)).size
  tip='식물 탐색 '+total+'/'+count+' · '+(shot?'초점 맞추는 중… 잠깐 멈춰요.':
   selected&&!recorded(selected)?'J 또는 관찰하기를 눌러요.':
   resting?'다음 꽃과 풀은 '+minuteText(nextBloom(resting),now)+'에 보여요. '+(next?'다른 지역 '+direction(next):'J로 다시 관찰해요.'):
   next?'새 식물은 '+direction(next):fresh.length?'꽃과 풀이 자라는 중이에요. 잠자리채를 들어 봐요.':count?'모두 발견했어요! J로 다시 관찰해요.':'열린 꽃밭이나 풀밭이 없어요.')
  return !!selected
 }
 function insects(list:Segment[],now:number,aim?:Segment){
  // 가까운 한 마리의 다음 착지점만 표시한다. 도감에서 발견한 식물도 인정한다.
  let near:Segment|undefined,point:Point|undefined
  for(const b of list){
   if(b.mode==='hidden'||b.mode==='hide')continue
   const q=position(b,now)
   const d=distance(q,hero)
   if(!point||d<distance(point,hero)){near=b;point=q}
   if(d<8)mark(q,q.h,aim===b?'ready':'bug',aim===b?'지금!':d<5&&near===b?species[b.species].name:'')
  }
  if(!aim&&near&&point&&distance(point,hero)<6&&distance(point,near.to)>1){
   const flower=species[near.species].motion==='fly'&&near.mode==='fly'
   const grass=species[near.species].motion==='jump'&&near.mode==='jump'
   if((flower||grass)&&wildPlants.some((p,i)=>(i<3)===grass&&found().includes(p.name))){
    mark(near.to,.08,'landing',flower?'다음 꽃':'착지')
   }
  }
  tip='곤충 탐색 · '
  if(aim)tip+=species[aim.species].name+' · 지금 J 또는 휘두르기를 눌러요!'
  else if(!point||!near){
   const timers=game.me.field?.outings?.until
   const homes=game.s.field?.bugs?.habitats??[]
   const tree=trees(homes).find(h=>Math.hypot(hero.x-h.center[0],hero.z-h.center[1])<12)
   const home=tree??homes.find((h:{center:number[]})=>Math.hypot(hero.x-h.center[0],hero.z-h.center[1])<25)
   const bank=distance(hero,at('water'))<6||distance(hero,brookDeck)<6
   const until=bank?timers?.waterside:home&&timers?.[habitatGroup(home.id)]
   if(until>now)tip+='곤충이 '+minuteText(until,now)+'에 돌아와요. '+(tree?'시비길 꽃밭도 살펴봐요.':'다른 서식지를 찾아봐요.')
   else if(bank)tip+='데크 끝 물가에서 다음 곤충이 나타날 때까지 기다려요.'
   else if(tree)tip+=timers?.['lure-'+tree.id]>now?'나무 뒤쪽도 살펴봐요.':'참나무에 다가가 E로 수액 젤을 놓아요.'
   else if(timers)tip+='꽃밭이나 풀밭을 찾아요. M에서 새암 수액 나무로 갈 수도 있어요.'
   else tip+='곤충이 돌아올 때까지 잠깐 기다려요.'
  }
  else if(distance(point,hero)>3)tip+=species[near.species].name+' '+direction(point)
  else tip+=species[near.species].name+' · '+species[near.species].note
  return !!aim
 }
 function frame(list:Segment[],now:number,aim?:Segment){
  if(!field.town||!game.s.enabled.life||game.paused||stage.active!=='town'||(field.tool!=='lens'&&field.tool!=='net')){
   if(!layer.hidden)clear()
   return
  }
  layer.hidden=false;used=0
  const ready=field.tool==='lens'?flora(now):insects(list,now,aim)
  if(field.tool!=='lens')shot=undefined
  if(ready&&!close)fx.play('signal',.28)
  close=ready
  for(let i=used;i<marks.length;i++)marks[i].hidden=true
 }
 return {frame,focus,clear,note:()=>tip,dispose:()=>{clear();layer.remove()},
  setSpots(next:PlantSpot[]){spots=next;shot=undefined}}
}
