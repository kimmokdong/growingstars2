import type {Game} from '../game'
import type {FieldModule,FieldPlay} from './index'
import {action} from '../student-action.ts'
import {clamp} from '../activities/art.ts'
import {habits,species,type Bug} from './shared/bugs.ts'
import {cooldown,food,nameError,names,pose,scene,type Friend,type Tank} from './shared/terrarium.ts'
import {createView} from './terrarium/view.ts'

const empty:Tank={list:[],feed:null,recent:null}

export function create(game:Game,field:FieldPlay):FieldModule{
 const {link,fx}=game
 let data=empty,dialog:HTMLDialogElement|undefined,view:ReturnType<typeof createView>|undefined
 let selected:Friend|undefined,following=false,angle=0,zoom=1
 let lastDraw=0,lastObserve=0,observing=false,pending=false
 const current=():Bug[]=>game.me.field?.bugs?.box??[]
 function close(){
  if(!dialog)return
  dialog.close()
  dialog.remove()
  dialog=undefined
  view?.dispose()
  view=undefined
  selected=undefined
  following=observing=pending=false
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
   if(e.key==='Escape'){e.preventDefault();panel.querySelector<HTMLButtonElement>('[data-pick=close]')?.click()}
  }
  panel.onclick=e=>{
   if((e.target as Element).closest('[data-pick="close"]'))close()
  }
  document.body.append(panel)
  panel.showModal()
  return panel
 }
 function donate(bug:Bug){
  if(!game.playing||game.active||game.s.mode!=='free'||!current().some(b=>b.id===bug.id)){
   game.say('곤충통에서 기증할 친구를 골라 주세요.')
   return
  }
  const panel=open(`<form class="s-gift">
   <h2>${species[bug.species].name} · ${bug.mm}mm</h2>
   <p>기증하면 우리 반 모두의 친구가 돼요.</p>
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
   fx.play('tap')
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
    fx.play('catch')
    game.say('우리 반에 기증했어요!')
    return
   }
   pending=input.readOnly=submit.disabled=auto.disabled=cancel.disabled=false
   status.textContent=result.reason??'다시 기증해 주세요.'
   input.focus()
  }
 }
 function choose(id?:string){
  const next=data.list.find(b=>b.id===id)??data.list[0]
  if(next?.id!==selected?.id){
   lastObserve=0
   observing=false
  }
  selected=next
  if(!view||!dialog)return
  const info=dialog.querySelector<HTMLElement>('.s-tank-info')!
  const pick=dialog.querySelector('select')!
  const follow=dialog.querySelector<HTMLButtonElement>('[data-pick=follow]')!
  pick.value=next?.id??''
  follow.setAttribute('aria-pressed',String(following))
  follow.querySelector('span')!.textContent=following?'따라보기 끝내기 F':'따라보기 F'
  info.hidden=!next
  if(!next)return
  info.querySelector('h2')!.textContent=next.name
  info.querySelector('b')!.textContent='기증 '+next.giver+' · '+species[next.species].name+' · '+next.mm+'mm'
  info.querySelector('p')!.textContent=habits[next.habit]
 }
 function update(){
  if(!view||!dialog)return
  const pick=dialog.querySelector('select')!
  const list=dialog.querySelector<HTMLElement>('.s-tank-list')!
  const gift=dialog.querySelector<HTMLButtonElement>('[data-pick=gift]')!
  gift.disabled=!current().length
  list.hidden=!data.list.length
  dialog.querySelector<HTMLElement>('.s-tank-empty')!.hidden=!!data.list.length
  const labels=data.list.map(b=>b.name+' · '+species[b.species].name+' · '+b.giver)
  if(pick.length!==labels.length||labels.some((label,i)=>pick.options[i].text!==label||pick.options[i].value!==data.list[i].id))
   pick.replaceChildren(...data.list.map((b,i)=>new Option(labels[i],b.id)))
  choose(selected?.id??data.recent?.id)
 }
 function move(key:string){
  if(key==='left'||key==='right')angle=clamp(angle+(key==='left'?-.18:.18),-1.28,1.28)
  if(key==='in'||key==='out')zoom=clamp(zoom*(key==='in'?1.15:1/1.15),.8,2.4)
  if(key==='follow'&&selected){following=!following;zoom=1;choose(selected.id)}
  if((key==='prev'||key==='next')&&selected){
   const i=data.list.findIndex(b=>b.id===selected?.id)
   choose(data.list[(i+(key==='prev'?-1:1)+data.list.length)%data.list.length].id)
  }
  fx.play('tap')
 }
 function drag(canvas:HTMLCanvasElement){
  const points=new Map<number,PointerEvent>()
  const span=()=>{
   const [a,b]=points.values()
   return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  }
  canvas.onpointerdown=e=>{
   if(points.size===2)return
   canvas.setPointerCapture(e.pointerId)
   points.set(e.pointerId,e)
  }
  canvas.onpointermove=e=>{
   const old=points.get(e.pointerId)
   if(!old)return
   const before=points.size===2?span():0
   points.set(e.pointerId,e)
   if(before)zoom=clamp(zoom*span()/before,.8,2.4)
   else angle=clamp(angle+(e.clientX-old.clientX)*.007,-1.28,1.28)
  }
  canvas.onlostpointercapture=e=>points.delete(e.pointerId)
 }
 async function feed(zone:string){
  const panel=dialog
  if(!panel||pending)return
  pending=true
  const result=await field.act('terrarium-feed',{zone})
  if(panel!==dialog)return
  pending=false
  const status=panel.querySelector<HTMLElement>('[role=status]')!
  status.textContent=result.ok?'친구들이 먹이 쪽을 봐요.':result.reason??'먹이를 다시 골라 주세요.'
  fx.play(result.ok?'magic':'tap')
 }
 function use(){
  if(game.s.mode!=='free'){game.say('자유 활동 시간에 살펴봐요.');return}
  const {x,z,yaw}=game.hero
  void link.position({x,z,yaw,zone:'class',move:false})
  const panel=open(`<div class="s-tank-scene"><canvas aria-label="우리 반 유리장"></canvas>
   <div class="s-tank-row">${action('left','←')}${action('right','→')}${action('in','확대 ↑')}${action('out','축소 ↓')}</div></div>
   <aside>
    <div class="s-tank-row"><h3>우리 반 유리장</h3>${action('close','닫기 Esc','close')}</div>
    <div class="s-tank-empty">첫 친구를 기다려요.</div>
    <div class="s-tank-list"><select aria-label="관찰할 친구"></select>
     <div class="s-tank-info"><h2></h2><b></b><p></p></div>
     <div class="s-tank-row">${action('prev','이전 Q')}${action('follow','따라보기 F')}${action('next','다음 R')}</div>
     <div class="s-tank-food"><b>관찰 먹이 놓기</b><span></span>
      <div class="s-tank-row">${Object.entries(food).map(([key,name])=>action('food:'+key,name)).join('')}</div>
     </div>
    </div>
    <p role="status"></p>
    ${action('gift','우리 반에 기증','flower','s-major')}
   </aside>`,'우리 반 유리장')
  const canvas=panel.querySelector('canvas')!
  try{view=createView(canvas)}catch{
   close()
   game.say('유리장을 다시 열어 주세요.')
   return
  }
  angle=0;zoom=1;lastDraw=0
  drag(canvas)
  const pick=panel.querySelector('select')!
  pick.onchange=()=>choose(pick.value)
  update()
  panel.querySelector<HTMLButtonElement>('[data-pick=close]')!.focus()
  panel.addEventListener('click',e=>{
   const key=(e.target as Element).closest<HTMLButtonElement>('button')?.dataset.pick
   if(!key||key==='close')return
   if(key==='gift'){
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
   }else if(key.startsWith('food:'))void feed(key.slice(5))
   else move(key)
  })
  const keys:Record<string,string>={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'in',ArrowDown:'out',KeyQ:'prev',KeyR:'next',KeyF:'follow'}
  panel.addEventListener('keydown',e=>{
   if(e.target===pick&&e.code.startsWith('Arrow'))return
   const key=keys[e.code]
   if(!key)return
   e.preventDefault()
   if(!e.repeat||key!=='follow')move(key)
  })
  fx.play('open')
 }
 function watch(t:number){
  const b=selected,panel=dialog
  if(!following||!b||!panel||observing||t-lastObserve<280)return
  const mode=scene(pose(b,t,data.feed).mode)
  if(!mode)return
  if(game.me.field?.bugs?.book[b.species]?.seen.includes(mode))return
  lastObserve=t
  observing=true
  void field.act('terrarium-observe',{id:b.id}).then(r=>{
   if(dialog!==panel||b.id!==selected?.id)return
   observing=false
   if(!r.seen)return
   panel.querySelector<HTMLElement>('[role=status]')!.textContent=(r.seen==='rest'?'쉬는 모습':'먹이 먹는 모습')+'을 도감에 적었어요.'
   fx.play('catch')
  })
 }
 return {
  use,donate,
  sync(s){
   data=s.field?.terrarium??empty
   if(!s.me.online||s.mode!=='free'||s.me.activity)close()
   update()
  },
  frame(){
   const t=link.now()
   game.stage.school?.terrarium?.update(data,t)
   if(!dialog)return
   if(!link.connected){close();return}
   if(!view||t-lastDraw<32)return
   lastDraw=t
   view.draw(data,t,selected,following,angle,zoom)
   const remaining=data.feed?Math.ceil((data.feed.at+cooldown-t)/1000):0
   const foodBox=dialog.querySelector<HTMLElement>('.s-tank-food')!
   const time=foodBox.querySelector('span')!
   const text=remaining>0?' · '+remaining+'초 뒤에 놓아요.':''
   if(time.textContent!==text){
    time.textContent=text
    // 누른 단추가 쉬는 동안에도 단축키를 받도록 초점을 창에 돌려준다.
    if(remaining>0&&foodBox.contains(document.activeElement))dialog.focus()
    foodBox.querySelectorAll('button').forEach(b=>b.disabled=remaining>0)
   }
   watch(t)
  },
  clear:close,dispose:close
 }
}
