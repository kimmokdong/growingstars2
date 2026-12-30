import type {Game} from '../game'
import type {FieldModule,FieldPlay} from './index'
import {action} from '../student-action.ts'
import {discoverySite} from './shared/discovery.ts'
import {schoolDay} from './shared/garden.ts'
import {species,type Bug} from './shared/bugs.ts'
import {nameError,names,pose,scene,type Tank} from './shared/terrarium.ts'
import type {observe} from './terrarium/observation.ts'
import type {Habitat} from './terrarium/subjects.ts'

const empty:Tank={list:[],feed:null,recent:null}

export function create(game:Game,field:FieldPlay):FieldModule{
 const {link,fx}=game
 let data=empty,dialog:HTMLDialogElement|undefined,view:ReturnType<typeof observe>|undefined
 let lastDraw=0,lastObserve=0,observing=false,pending=false
 const current=():Bug[]=>game.me.field?.bugs?.box??[]
 function close(){
  if(!dialog)return
  dialog.close()
  dialog.remove()
  dialog=undefined
  view?.dispose()
  view=undefined
  observing=pending=false
  game.observing=false
  game.paused=false
  game.controls.clear()
 }
 function open(html:string,label:string){
  close()
  game.controls.clear()
  game.paused=true
  const panel=dialog=document.createElement('dialog')
  panel.className='s-tank'
  panel.tabIndex=-1
  panel.setAttribute('aria-label',label)
  panel.innerHTML=html
  panel.oncancel=e=>{e.preventDefault();if(!panel.querySelector('[data-pick=close]:disabled'))close()}
  panel.onkeydown=e=>{
   e.stopPropagation()
   if(e.isComposing||e.keyCode===229)return
   if(e.key==='Escape'){e.preventDefault();if(view?.back())return;panel.querySelector<HTMLButtonElement>('[data-pick=close]')?.click()}
  }
  panel.onclick=e=>{
   if((e.target as Element).closest('[data-pick="close"]'))close()
  }
  document.body.append(panel)
  panel.showModal()
  return panel
 }
 const mySlot=()=>data.list.find(b=>b.id===game.me.field?.terrarium?.slot)
 function alreadyDonated(){
  const previous=mySlot()
  if(!previous||schoolDay(previous.at)!==schoolDay(link.now()))return false
  const text='오늘은 이미 기증했어요. 내일 내 자리를 바꿀 수 있어요.'
  if(view)view.say(text)
  else game.say(text)
  return true
 }
 function donate(bug:Bug){
  if(!game.playing||game.active||game.s.mode!=='free'||!current().some(b=>b.id===bug.id)){
   game.say('곤충통에서 기증할 친구를 골라 주세요.')
   return
  }
  if(alreadyDonated())return
  const previous=mySlot()
  const panel=open(`<form class="s-gift">
   <h2>${species[bug.species].name} · ${bug.mm}mm</h2>
   <p>한 사람에 한 자리, 하루에 한 번 기증해요.${previous?' 내 자리에 있던 '+species[previous.species].name+'는 내 곤충통으로 돌아와요.':' 내일부터 다른 곤충으로 바꿀 수 있어요.'}</p>
   <label>별명 <input autofocus maxlength="8" autocomplete="off" placeholder="한글, 영문, 숫자, 띄어쓰기"></label>
   <div class="s-tank-row">${action('auto','자동 이름','star')}<small>1~8글자</small></div>
   <p role="status"></p>
   <div class="s-tank-row">${action('close','취소','back','','type="button"')}<button class="s-choice s-major" type="submit">우리 반에 기증</button></div>
  </form>`,'우리 반에 기증')
  const input=panel.querySelector('input')!,form=panel.querySelector('form')!
  const status=panel.querySelector<HTMLElement>('[role=status]')!
  const auto=panel.querySelector<HTMLButtonElement>('[data-pick=auto]')!
  const submit=panel.querySelector<HTMLButtonElement>('[type=submit]')!
  const cancel=panel.querySelector<HTMLButtonElement>('[data-pick=close]')!
  let composing=false
  input.addEventListener('compositionstart',()=>{composing=true})
  input.addEventListener('compositionend',()=>{composing=false})
  input.onkeydown=e=>{if(e.key==='Enter'&&(composing||e.isComposing||e.keyCode===229))e.preventDefault()}
  input.oninput=()=>{status.textContent=''}
  auto.type='button'
  auto.onclick=()=>{
   input.value=names[Math.floor(Math.random()*names.length)]
   status.textContent=''
   input.focus()
   fx.play('select')
  }
  form.onsubmit=async e=>{
   e.preventDefault()
   if(composing||pending)return
   const name=input.value,id=bug.id
   status.textContent=nameError(name)
   if(status.textContent){input.focus();return}
   pending=input.readOnly=submit.disabled=auto.disabled=true
   status.textContent='별명을 확인하고 있어요.'
   const check=await field.act('donate-preview',{id,name})
   if(dialog!==panel||!link.connected||game.s.mode!=='free')return
   if(check.ok){
    cancel.disabled=true
    status.textContent='우리 반으로 보내고 있어요.'
   }
   const result=check.ok?await field.act('donate',{id,token:check.token}):check
   if(dialog!==panel)return
   if(result.ok){
    close()
    field.hud.clear()
    fx.play('star')
    game.say(result.replaced?'기증했어요! 먼저 있던 친구는 내 곤충통에 있어요.':'우리 반에 기증했어요!')
    return
   }
   pending=input.readOnly=submit.disabled=auto.disabled=cancel.disabled=false
   status.textContent=result.reason??'다시 기증해 주세요.'
   input.focus()
  }
 }
 async function feed(zone:string){
  const panel=dialog
  if(!panel||pending)return
  pending=true
  const result=await field.act('terrarium-feed',{zone})
  if(panel!==dialog)return
  pending=false
  view?.say(result.ok?'친구들이 먹이 쪽을 봐요.':result.reason??'먹이를 다시 골라 주세요.')
  fx.play(result.ok?'leaf':'select')
 }
 function gift(){
  if(alreadyDonated())return
  const list=current()
  if(list.length===1)donate(list[0])
  else if(list.length){
   const box=open('<div class="s-gift"><h2>기증할 친구를 골라요.</h2>'+list.map(b=>action(b.id,species[b.species].name+' · '+b.mm+'mm · '+species[b.species].patterns[b.pattern])).join('')+action('close','취소','back')+'</div>','기증할 친구')
   box.addEventListener('click',e=>{
    const id=(e.target as Element).closest('button')?.dataset.pick
    const bug=list.find(b=>b.id===id)
    if(bug)donate(bug)
   })
  }
 }
 function site(){
  if(!field.town)return
  const where=discoverySite(game.hero,game.zone,game.s.persistent||undefined,game.s.field?.bugs?.habitats)
  if(where&&game.s.enabled[where.water?'fish':'life'])return where
 }
 function use(kind:Habitat=site()?.water?'aquarium':'terrarium'){
  if(game.s.mode!=='free'){game.say('자유 활동 시간에 살펴봐요.');return}
  const {x,z,yaw}=game.hero
  const outside=game.zone==='town'
  void link.position({x,z,yaw,zone:game.zone,move:false})
  const label=kind==='aquarium'?'우리 반 수족관':'우리 반 테라리움'
  const panel=open('<div class="s-gift" role="status">'+label+' 준비 중…</div>',label)
  game.observing=true
  lastDraw=lastObserve=0
  fx.play('open')
  void import('./terrarium/observation.ts').then(({observe})=>{
   if(dialog!==panel)return
   const plants=game.s.persistent&&kind==='terrarium'?()=>{close();game.ui.flora?.()}:undefined
   view=observe(panel,kind,{gift,feed,outside,plants,discover:(name,begin)=>field.act('discover',{name,begin})})
   view.update(data,game.s)
   view.draw(link.now())
  }).catch(error=>{
   if(dialog!==panel)return
   console.error(error)
   close()
   game.say(label+'을 다시 열어 주세요.')
  })
 }
 function watch(t:number){
  const b=view?.watched,panel=dialog
  if(!b||!panel||observing||t-lastObserve<280)return
  const mode=scene(pose(b,t,data.feed).mode)
  if(!mode)return
  if(game.me.field?.bugs?.book[b.species]?.seen.includes(mode))return
  lastObserve=t
  observing=true
  void field.act('terrarium-observe',{id:b.id}).then(r=>{
   if(dialog!==panel)return
   observing=false
   if(b.id!==view?.watched?.id)return
   if(!r.seen)return
   view.say((r.seen==='rest'?'쉬는 모습':'먹이 먹는 모습')+'을 도감에 적었어요.')
   fx.play('stamp')
  })
 }
 return {
  use,donate,
  prompt(){
   const where=site()
   if(!where)return null
   return {text:where.water?'물속 생물 탐사':'곤충·식물 탐사',icon:'book',range:8,point:where.point,module:this}
  },
  sync(s){
   data=s.field?.terrarium??empty
   if(!s.me.online||s.mode!=='free'||s.me.activity||view&&s.me.zone!=='class'&&s.me.zone!=='town')close()
   view?.update(data,s)
  },
  frame(){
   const t=link.now()
   game.stage.school?.terrarium?.update(data,t)
   if(!dialog)return
   if(!link.connected){close();return}
   if(!view||t-lastDraw<15)return
   lastDraw=t
   view.draw(t)
   watch(t)
  },
  clear:close,dispose:close
 }
}
