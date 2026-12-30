import {Group} from 'three'
import {Painted,disposeAll} from '../activities/art.ts'
import {riseAt} from '../town/terrain.ts'
import {starsRoom,at,brookDeck} from '../town/map.ts'
import {distance} from './shared/bugs.ts'
import {trails,nextStep,trailRange,trees,minuteText,trailRound,clawMarks,type OutingBook} from './shared/outings.ts'
import {closedPlace} from '../districtGuide.ts'
import type {Travel} from '../navigation'
import type {Game} from '../game'
import type {FieldModule,FieldPlay} from './index'

type Trail=typeof trails[number]
// 현재 읽을 수 있는 단서만 가까이에서 펼친다. 산책 중에는 머리 위 이름표를 띄우지 않는다.
function token(root:Group,t:Pick<Trail,'id'|'color'>){
 const node=new Group(),paint=new Painted()
 const color=t.color
 if(t.id==='paper'){
  for(const i of [-1,1]){
   paint.oval('#885022',.14*i,.025,.2*i,.111,.023,.18,0,.2*i)
   for(let j=-1;j<=1;j++)paint.oval('#b97b37',.14*i+j*.085,.028,.2*i+.2,.04,.02,.053)
  }
 }else if(t.id==='claw'){
  for(const i of [-1,1])paint.box('#ffbf4b',.14*i,.065,0,.12,.09,.72,0,.24*i)
 }else if(t.id==='ink'){
  paint.oval(color,0,.025,0,.29,.018,.21)
  for(let i=0;i<6;i++)paint.oval('#553779',Math.sin(i*2)*.34,.028,Math.cos(i*2)*.28,.065,.02,.05)
 }else if(t.id==='light'){
  for(const i of [-1,0,1])paint.oval(['#4285db','#ffcd4d','#e9634c'][i+1],.22*i,.08,.08*i*i,.11,.1,.16)
 }else{
  for(const i of [-1,1])paint.box('#fff7e3',i*.12,.15,0,.18,.042,.57,i*.39,i*.45)
 }
 paint.build(node)
 const gem=new Painted()
 gem.box(color,0,0,0,.255,.255,.255,.75,.785)
 gem.box('#fffdec',0,.27,0,.035,.16,.035).box('#fffdec',0,.27,0,.14,.036,.035)
 const signal=gem.build(node,true)
 root.add(node)
 return {node,signal}
}
export function create(game:Game,field:FieldPlay):FieldModule{
 if(!starsRoom)return {}
 const {stage,hero,link}=game,root=new Group()
 root.name='동네 흔적 수첩'
 stage.scene.add(root)
 const models=trails.map(t=>token(root,t))
 const marks=clawMarks.map(()=>token(root,{id:'claw',color:'#ffa32c'}))
 const restingPlaces=[['river',at('water')],['brook',brookDeck],['arena2',at('arena2')],['arena5',at('arena5')]] as const
 const modal=document.createElement('dialog')
 modal.className='outing-quiz'
 modal.setAttribute('aria-label','마지막 흔적 풀기')
 modal.onkeydown=e=>e.stopPropagation()
 document.body.append(modal)
 let busy=false,version=0
 const record=():OutingBook|undefined=>game.me.field?.outings
 const active=()=>field.town&&stage.active==='town'&&!game.paused&&game.unlocked
 const hunting=()=>field.tool==='weapon'&&game.s.enabled.battle&&game.s.field?.foes?.trackClip
 const index=(t:Trail)=>record()&&game.s.campus?nextStep(record()!,t.id,game.s.campus.day):-1
 function nearby(){
  if(!active()||busy||modal.open)return
  const b=record()
  if(!b)return
  if(hunting()){
   const mark=clawMarks.find(m=>!b.tracks?.includes(m.id)&&distance(hero,m)<=trailRange&&!closedPlace(game.s,m))
   if(mark)return {point:mark,key:mark.id,text:mark.name+' 조사',icon:'shield',claw:true}
  }
  if(game.s.enabled.life&&field.tool==='net'&&!(b.until.trees>link.now())){
   for(const h of trees(game.s.field?.bugs?.habitats??[])){
    const p={x:h.center[0],z:h.center[1]}
    if(!closedPlace(game.s,p)&&distance(hero,p)<2.55&&!(b.until['lure-'+h.id]>link.now())){
     return {point:p,key:h.id,text:'수액 젤 놓기',icon:'leaf'}
    }
   }
  }
  if(!game.s.enabled.explore)return
  for(const t of trails){
   const i=index(t),s=t.steps[i]
   if(s&&!closedPlace(game.s,s)&&distance(hero,s)<=trailRange){
    return {point:s,key:s.id,text:s.name+' 조사',icon:'compass',t:trailRound(t,b.trails[t.id]?.round),i}
   }
  }
 }
 async function send(q:NonNullable<ReturnType<typeof nearby>>,answer?:number){
  if(busy)return
  const v=version
  busy=true
  try{
   const {x,z,yaw}=hero
   await link.position({x,z,yaw,zone:'town',move:false,tool:field.tool})
   if(v!==version)return
   const result=q.t?await field.act('trail-read',{site:q.key,answer}):q.claw?await field.act('track-clip',{site:q.key}):await field.act('tree-lure',{home:q.key})
   if(v!==version)return
   if(!result.ok){game.say(result.reason??'다시 살펴봐요.');return}
   stage.sparks.burst(q.point,.56,'gold',14,.6)
   game.fx.play(result.done?'star':q.t||q.claw?'stamp':'leaf')
   if(q.claw){
    game.say(result.next?'숲 남쪽 가장자리에서 '+result.next+'도 찾아봐요.':'두 흔적이 이어졌어요! 숲 안쪽에서 클립 대장을 찾아요.')
    return
   }
   if(!q.t){
    game.say('수액 향이 퍼졌어요. 90초 안에 나무 둘레를 살펴봐요.')
    return
   }
   const {t,i}=q,next=t.steps[i+1]
   field.card({key:q.key+'-'+link.now(),title:result.done?t.prize+' 완성!':t.name+' · '+(i+1)+' / '+t.steps.length,
    body:result.done?'M → 풍경에서 내 기록을 볼 수 있어요.':t.steps[i].clue})
   if(game.nav.option===q.key||game.nav.option==='none'||game.nav.option==='life'){
    game.nav.set((next?.id??'none') as Travel)
   }
  }finally{if(v===version)busy=false}
 }
 function use(){
  const q=nearby()
  if(!q)return
  if(!q.t||q.i<q.t.steps.length-1){void send(q);return}
  const t=q.t
  game.controls.clear()
  modal.innerHTML='<small>동네 흔적 수첩　/　'+t.name+'</small><h2>'+t.steps[q.i].clue+'</h2>'+
   '<details><summary>모은 단서 다시 보기</summary>'+t.steps.slice(0,-1).map(s=>'<p>'+s.clue+'</p>').join('')+'</details>'
  for(const [i,label] of [...t.choices,'다음에 풀기'].entries()){
   const button=document.createElement('button')
   button.textContent=label
   button.onclick=()=>{modal.close();if(i<t.choices.length)void send(q,i)}
   modal.append(button)
  }
  modal.showModal()
 }
 function clear(){
  version++;busy=false;root.visible=false
  if(modal.open)modal.close()
 }
 return {
  use,clear,
  prompt(){
   const q=nearby()
   return q?{...q,module:this,range:game.nav.option===q.key?0:distance(hero,q.point)}:null
  },
  sync(s){if(s.me.activity||s.mode!=='free'||modal.open&&!s.enabled.explore)clear()},
  lock:()=>modal.open,
  note(){
   if(!active())return
   const b=record(),now=link.now()
   if(!b)return
   for(const [key,p] of restingPlaces){
    if(!(b.until[key]>now)||distance(hero,p)>=8)continue
    const wait=minuteText(b.until[key],now)
    if(key==='river'){
     const wave=game.s.enabled.explore&&game.s.campus&&nextStep(b,'light',game.s.campus.day)===0
     return '다음 어군까지 '+wait+' · '+(wave?'북쪽 잔물결을 찾아봐요.':'강변을 걸어 봐요.')
    }
    if(key==='brook')return '다음 어군까지 '+wait+' · 물가를 산책해요.'
    return '다음 무리까지 '+wait+' · 주변 흔적을 찾아봐요.'
   }
  },
  frame(){
   root.visible=active()
   if(!root.visible){if(modal.open)modal.close();return}
   function draw({node,signal}:ReturnType<typeof token>,p?:{x:number;z:number}){
    node.visible=!!p&&distance(hero,p)<16&&!closedPlace(game.s,p)
    if(!p||!node.visible)return
    node.position.set(p.x,riseAt(p.x,p.z)+.035,p.z)
    signal.position.y=.82+.095*Math.sin(stage.time*3)
    signal.rotation.y=stage.time*1.6
   }
   trails.forEach((t,n)=>draw(models[n],game.s.enabled.explore?t.steps[index(t)]:undefined))
   clawMarks.forEach((m,n)=>draw(marks[n],hunting()&&!record()?.tracks?.includes(m.id)?m:undefined))
  },
  dispose(){clear();modal.remove();disposeAll(root)}
 }
}
