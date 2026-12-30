import {sticker} from '../student-art.ts'
import {distance} from '../activities/life.ts'
import {bed,classGarden} from '../town/classGarden.ts'
import {neighbors,resident,shiftAt,wateringCan,type Neighbor,type Shift} from '../town/neighbors.ts'
import {garden,gardenNames,steps,type Campus} from './shared/garden.ts'
import {lakeSpots} from '../town/lakePlan.ts'
import {cardIds,finishedSites,type LakeCard} from './shared/lakeCards.ts'
import type {Point} from '../town/map.ts'
import type {Season} from '../data.ts'
import type {Game} from '../game.ts'
import type {FieldModule,FieldPlay} from './index.ts'

const pathStart=neighbors[0]
const bySeason:Record<Season,string>={
 spring:'봄바람이 씨앗을 깨우고 있어.',
 summer:'햇볕이 뜨거워서 흙이 금세 말라.',
 autumn:'낙엽 아래 흙은 아직 촉촉해.',
 winter:'겨울엔 뿌리 쪽에 조금만 주자.'
}
const times:Record<Shift,string>={
 morning:'아침 이슬이 반짝이네.',
 day:'해가 높이 떴네.',
 evening:'정원에 작은 불이 켜졌어.'
}
function dialogue(n:Neighbor,shift:Shift,season:Season,c:Campus,tended:boolean,level:number,cards?:LakeCard[]){
 if(n.id==='post'&&cards){
  const sites=finishedSites(cards)
  if(sites===6)return '열여덟 장을 전부 모았구나! 책상 꾸미기에서 별빛 우체통을 꺼내 봐.'
  if(!cards.length)return '호수공원에서 도장을 찍고 엽서 버튼을 눌러 봐. 그림 속에 작은 발견이 세 개씩 숨어 있어!'
  const last=lakeSpots.find(p=>cards[0].id.startsWith(p.id+'-'))
  if(last&&cards.filter(c=>c.id.startsWith(last.id+'-')).length<3)return last.name+'에서 온 엽서를 봤어. 한 곳에서 세 장을 모으면 책상에 놓을 선물이 열려!'
  if(sites>=3)return '노을 풍차를 책상에 올려 봐. 여섯 곳을 다 채우면 내 작은 우체통도 선물할게.'
  return '물방울 고래가 도착했어! 내 책상 꾸미기에서 만나 봐. 다음엔 어디로 산책을 갈 거야?'
 }
 if(n.id==='post')return {
  morning:'학교에 아침 소식을 전하러 왔어. 산책길 꽃밭에서 봄이를 만나 봐!',
  day:'교문 옆 분리함 봤어? 길에서 주운 종이를 골라 넣으면 정원이 자라.',
  evening:'오늘의 마지막 배달이야. 내 책상에 돌아가서 하루 기록도 남겨 봐.'
 }[shift]
 if(n.id==='guide')return {
  morning:'풀잎 사이가 들썩이지? 천천히 걸어야 메뚜기가 멀리 뛰지 않아.',
  day:'참나무 줄기도 눈여겨봐. 사슴벌레는 더듬이를 먼저 움직여.',
  evening:'교실 유리장에 먹이를 놓고 친구가 기증한 곤충을 관찰해 봐.'
 }[shift]
 if(!tended)return (c.stage===0?times[shift]:bySeason[season])+' 같이 물을 줄래?'
 const hint=[
  '흙 아래에서 뿌리가 자라고 있어. 분리배출로도 힘을 보탤 수 있단다.',
  '새싹 두 잎이 보이지? 친구와 함께 유리장을 돌봐도 꽃이 펴.',
  '꽃이 활짝 피었어! 나비가 놀러 오기까지 얼마 안 남았네.',
  '나비가 돌아왔어. 정원 바람개비 곁을 잘 살펴봐!'
 ][c.stage]
 return level>1?'오늘도 고마워! '+hint:hint
}

// 교실 모달이나 최근 채집 결과를 덮어쓰지 않는 현장 대화.
type Speech={n:Neighbor;line:string;until:number;growth?:Pick<Campus,'points'|'stage'> & {message:string}}
function caption(dismiss:()=>void){
 const host=globalThis.document?.getElementById?.('s-world-text')
 if(!host)return
 const el=document.createElement('div'),name=document.createElement('b'),message=document.createElement('span')
 const close=document.createElement('button'),meter=document.createElement('div')
 el.className='garden-chat';el.hidden=true
 el.setAttribute('role','status')
 el.dataset.scene=''
 close.type='button';close.addEventListener('click',dismiss)
 meter.className='garden-growth'
 el.append(name,message,meter,close);host.append(el)
 let last:Speech|undefined
 return {
  show(title:string,speech:Speech|undefined,inviting:boolean,watering:boolean,x:number,y:number){
   if(name.textContent!==title)name.textContent=title
   if(speech!==last){
    last=speech
    message.textContent=speech?.growth?.message??speech?.line??''
    el.dataset.speaker=speech?.n.id??''
    el.dataset.scene=speech?.growth?'reward':speech?inviting?'invite':'talk':''
    close.hidden=watering
    close.textContent=speech?.growth?'동네로':inviting?'다음에':'대화 닫기'
    meter.replaceChildren()
    if(speech?.growth){
     const {points,stage}=speech.growth,next=steps[stage+1]
     const cells=next?Array.from({length:next-steps[stage]},(_,i)=>
      `<i class="${i<points-steps[stage]?'filled':''}"></i>`).join(''):''
     meter.innerHTML=`${sticker('water')}<em>오늘 물 주기 완료!</em><strong>우리 반 정원</strong>
      <div>${gardenNames[stage]}${cells}${next?gardenNames[stage+1]:'완성!'}</div>`
    }
   }
   if(!speech){
    const pad=Math.min(innerWidth*.34,93)
    x=Math.round(Math.max(pad,Math.min(innerWidth-pad,x)))
    y=Math.round(Math.max(74,y))
    el.style.transform='translate(-50%,-100%) translate('+x+'px,'+y+'px)'
   }else if(el.style.transform)el.style.transform=''
   el.hidden=false
  },
  hide(){el.hidden=true},
  dispose(){el.remove()}
 }
}

type Local={n:Neighbor;model?:ReturnType<typeof resident>;open?:boolean;path?:boolean}
const watering=1.21
export function create(game:Game,field:FieldPlay):FieldModule & {replay(id:string):void}{
 const {stage,hero,link,fx}=game
 const locals:Local[]=neighbors.map(n=>({n}))
 const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 const bubble=caption(()=>{if(!elapsed&&!pending){speech=undefined;inviting=false;bubble?.hide()}})
 let plants:ReturnType<typeof classGarden>|undefined,can:ReturnType<typeof wateringCan>|undefined
 let speech:Speech|undefined
 let inviting=false,elapsed=0,pending=false,version=0
 let layout:number|undefined
 const available=()=>field.town&&stage.active==='town'&&!stage.frameAnchor&&!!game.s.campus
 const close=()=>distance(hero,garden)<=garden.radius
 const safe=(p:Point,r:number)=>!!stage.town?.walkable(p.x,p.z,r)&&!stage.ground?.blocked(p.x,p.z,r)
 function check(place:Local){
  const n=place.n,{from,to}=n
  place.open=safe(from,.35)
  if(n===pathStart)place.open=place.open&&safe(bed,.8)&&safe(garden,.23)
  place.path=place.open
  if(!place.open)return
  const steps=Math.ceil(distance(from,to)/.35)
  for(let i=1;i<=steps;i++){
   const p={x:from.x+(to.x-from.x)*i/steps,z:from.z+(to.z-from.z)*i/steps}
   if(!safe(p,.35)){place.path=false;break}
  }
 }
 function clear(){
  if(elapsed&&hero.action==='tool')hero.stop()
  if(elapsed)hero.tool=field.equipped
  speech=undefined;inviting=false;pending=false;elapsed=0;version++
  stage.outlook=undefined
  if(can)can.root.visible=false
  if(plants)plants.root.visible=false
  for(const l of locals){l.model?.hide();l.open=undefined}
  bubble?.hide()
 }
 function nearest(){
  if(!available())return
  for(const place of locals){
   const {model,n}=place
   if(!model?.root.visible)continue
   if(n===pathStart&&!game.s.enabled.life)continue
   if(n===pathStart&&close()||distance(hero,model.pos)<2.15)return place
  }
 }
 function say(n:Neighbor,line:string,seconds=5,growth?:Speech['growth']){
  speech={n,line,until:link.now()+seconds*1000,growth}
 }
 function byLake(){
  if(!game.s.persistent||!available()||!game.s.enabled.explore||hero.z> -1070)return
  return lakeSpots.find(spot=>distance(hero,spot)<=spot.radius)
 }
 function look(spot:typeof lakeSpots[number]){
  hero.pointAt(spot.view)
  stage.outlook={...spot.view,at:stage.time,from:{x:hero.x,z:hero.z}}
 }
 async function observe(spot:typeof lakeSpots[number]){
  const request=version
  const revisit=game.me.journal?.walks?.includes(spot.id)
  pending=true
  const ok=await link.send('lake-visit',{site:spot.id})
  if(request!==version)return
  pending=false
  const walks=game.me.journal?.walks
  if(!ok||!walks?.includes(spot.id)||byLake()!==spot)return
  look(spot)
  const count=walks.length+' / '+lakeSpots.length
  fx.play(!revisit&&walks.length===lakeSpots.length?'star':'stamp')
  stage.sparks.burst(hero,1,'leaf',16,.54)
  game.float(revisit?'오늘의 호수 산책':walks.length===lakeSpots.length?'산책 수첩 완성!':'산책 도장 '+count)
  field.card({key:'lake-'+spot.id,title:spot.name+' · '+count,body:spot.question})
 }
 function use(){
  if(pending||!game.unlocked||hero.live)return
  const spot=byLake()
  if(spot){
   const j=game.me.journal
   if(j?.walks?.includes(spot.id)&&j.stamps.includes('lake')){
    if(game.ui?.lake)game.ui.lake(spot.id)
    else look(spot)
   }
   else void observe(spot)
   return
  }
  const place=nearest(),c=game.s.campus,j=game.me.journal
  if(!place||!c||!j||elapsed)return
  const {n,model}=place
  if(n===pathStart&&!close()){
   fx.play('select')
   say(n,'바람개비 옆 꽃밭으로 한 걸음 더 와 봐!')
   return
  }
  if(n===pathStart&&inviting&&!j.tended&&speech&&link.now()<speech.until){
   inviting=false
   hero.pointAt(bed)
   hero.tool=undefined
   hero.play('tool',watering)
   elapsed=.001
   say(n,'뿌리까지 촉촉하게!',2)
   return
  }
  if(model)hero.pointAt(model.pos)
  fx.play('select')
  inviting=n===pathStart&&!j.tended
  say(n,dialogue(n,shiftAt(link.now()),game.s.season,c,j.tended,j.level,game.s.persistent?(j.cards??[]):undefined),inviting?12:6)
 }
 async function finish(){
  const request=version
  pending=true
  const ok=await link.send('tend')
  if(request!==version)return
  pending=false
  const c=game.s.campus
  if(!available()||!c||!close()||!game.s.enabled.life)return
  if(!ok){speech=undefined;return}
  const stageName=gardenNames[c.stage],next=steps[c.stage+1]
  const message=next?'우리 반 '+c.points+'점 · '+gardenNames[c.stage+1]+'까지 '+(next-c.points)+'점':'우리 반이 나비 정원을 완성했어!'
  say(pathStart,'오늘 물 주기 완료! '+message,5,{stage:c.stage,points:c.points,message})
  stage.sparks.burst(bed,.32,'leaf',16,.54)
  fx.play('star')
  if(field.tool==='weapon')field.card({key:'tend-'+c.day,title:stageName+' · 물 주기 완료',body:message,art:sticker('water')})
 }
 function frame(dt:number){
  if(!available()||!stage.town){
   if(speech||plants?.root.visible||locals.some(l=>l.model?.root.visible))clear()
   return
  }
  const now=link.now(),shift=shiftAt(now),c=game.s.campus!
  const season=game.s.season
  if(speech&&(now>=speech.until||nearest()?.n!==speech.n||inviting&&!close())){
   speech=undefined;inviting=false
  }
  const changed=layout!==game.s.layoutRev
  layout=game.s.layoutRev
  for(const l of locals){
   const {n}=l
   if(changed)l.open=undefined
   if(distance(hero,n.from)>16+distance(n.from,n.to)){l.model?.hide();continue}
   if(l.open===undefined)check(l)
   if(!l.open){l.model?.hide();continue}
   l.model??=resident(stage.scene,n)
   l.model.update(dt,now,shift,hero,speech?.n===n,still,!!l.path)
   if(distance(l.model.pos,hero)>15)l.model.hide()
  }
  if(locals[0].model?.root.visible){
   if(plants&&plants.season!==season){plants.dispose();plants=undefined}
   plants??=classGarden(stage.scene,season)
   plants.root.visible=true
   plants.update(dt,now,shift,c.stage,!!game.me.journal?.tended,field.tool==='net',still)
  }else if(plants)plants.root.visible=false
  const who=speech?locals.find(l=>l.n===speech!.n):nearest()
  if(!who?.model?.root.visible||game.paused||game.editor||!game.unlocked||!speech&&field.tool!=='weapon'){
   bubble?.hide()
   return
  }
  const p=who.model.pos
  const at=stage.screen(p.x,2.03,p.z)
  if(!at.inside){bubble?.hide();return}
  const extra=!speech&&who.n===pathStart?' · '+gardenNames[c.stage]:''
  bubble?.show(who.n.name+extra,speech,inviting,elapsed>0||pending,at.x,at.y)
 }
 return {
  frame,use,clear,
  replay(id:string){
   const spot=byLake()
   if(spot&&spot.id===id)look(spot)
  },
  prompt(){
   if(!game.me.journal||pending||elapsed||hero.live)return null
   const spot=byLake()
   if(spot){
    const known=game.me.journal.walks?.includes(spot.id)&&game.me.journal.stamps.includes('lake')
    const full=known&&cardIds.filter(id=>id.startsWith(spot.id+'-')).every(id=>game.me.journal?.cards?.some(c=>c.id===id))
    return {module:this,key:spot.id,icon:known?'album':'book',text:known?(full?'엽서 다시 보기':'그림엽서 만들기'):spot.name+' 관찰',point:spot,range:distance(spot,hero)}
   }
   const l=nearest()
   if(!l||!l.model)return null
   const ready=l.n===pathStart&&close()&&inviting&&!game.me.journal.tended
   const point=l.n===pathStart&&close()?garden:l.model.pos
   // 같은 꽃밭에 도착하더라도 곤충 관찰을 골랐다면 탐사를 먼저 제안한다.
   // Tab으로 봄이와 대화를 시작한 뒤에는 물 주기를 이어갈 수 있다.
   const observing=l.n===pathStart&&close()&&game.s.persistent&&game.nav?.target?.key==='life'
   return {module:this,key:l.n.id,icon:ready?'flower':'wave',text:ready?'정원에 물 주기':l.n.name+(l.n.id==='post'?'과 대화':'와 대화'),
    point,range:distance(point,hero)+(ready?-5:observing?12:.7)}
  },
  tick(dt){
   if(!elapsed)return
   if(!available()||!close()||!game.s.enabled.life||!locals[0].open||hero.action!=='tool'&&elapsed<watering-.08){clear();return}
   hero.tool=undefined
   if(elapsed<.27&&elapsed+dt>=.27)fx.play('water')
   elapsed+=dt
   if(elapsed>=watering){
    elapsed=0
    hero.tool=field.equipped
    if(can)can.root.visible=false
    void finish()
   }
  },
  after(avatar){
   if(!elapsed)return
   can??=wateringCan(stage.scene)
   can.pour(avatar,hero.yaw,elapsed/watering,bed)
  },
  lock:()=>elapsed>0,
  inspect:()=>({
   outlook:stage.outlook?stage.time-stage.outlook.at:null,
   residents:locals.flatMap(l=>l.model?.root.visible?[{id:l.n.id,x:l.model.pos.x,z:l.model.pos.z,walking:l.model.walking}]:[]),
   garden:plants?.root.visible?game.s.campus?.stage:undefined,inviting,watering:elapsed>0,pending,line:speech?.line
  }),
  dispose(){
   clear();bubble?.dispose()
   for(const l of locals)l.model?.dispose()
   can?.dispose();plants?.dispose()
  }
 }
}
