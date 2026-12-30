import type {Game,Drive} from '../game.ts'
import type {Intent} from '../controls.ts'
import type {Student} from '../data.ts'
import type {FieldPlay} from './index.ts'
import {icon} from '../icons.ts'
import {itemArt,sticker,supplySticker} from '../student-art.ts'
import {garden} from './puzzle/garden.ts'
import {advance,at,change,directions,grid,height,inside,reason,remaining,safe,same,sections,step,tools,
 type Cell,type Piece,type Route,type Tool} from './shared/puzzle.ts'

const names={ruler:'자',pencil:'연필',eraser:'지우개'}
const toolImages={ruler:itemArt('ruler'),pencil:sticker('pencil'),eraser:supplySticker('eraser')}
const tips=['물길을 살펴보고 자를 놓아요.','턱 앞에 연필로 발판을 그려요.','빗금 벽 하나를 지워요.','두 길 중 하나를 골라 별 종까지 가요.']
const seconds=(s:number)=>Math.max(0,s).toFixed(1)+'초'
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const celebration=1600

export function create(game:Game,field:FieldPlay){
 const hud=document.createElement('div')
 hud.id='s-paths'
 hud.hidden=true
 hud.innerHTML=`
  <div class="paths-status"><div class="paths-track">${sections.map((_,i)=>'<b>'+(i+1)+'</b>').join('')}</div>
   <small></small><button data-path="reset">구간 다시 <kbd>R 꾹</kbd></button><button data-path="exit">나가기</button>
  </div>
  <div class="paths-tools">${tools.map((t,i)=>`<button data-action="tool${i+1}"><kbd>${i+1}</kbd>${toolImages[t]}${names[t]} <b></b></button>`).join('')}</div>
  <div class="paths-actions" hidden>
   <button data-path="rotate">${icon('revert')}회전 <kbd>R</kbd></button>
   <button data-path="cancel">취소 <kbd>Esc</kbd></button>
   <button data-action="attack">놓기 <kbd>J · E</kbd></button>
  </div>`
 document.querySelector('#s-hud')!.append(hud)
 const track=hud.querySelectorAll<HTMLElement>('.paths-track b')
 const inventory=hud.querySelectorAll<HTMLButtonElement>('.paths-tools button')
 const actions=hud.querySelector<HTMLElement>('.paths-actions')!
 const rotate=hud.querySelector<HTMLButtonElement>('[data-path=rotate]')!
 const put=hud.querySelector<HTMLButtonElement>('[data-action=attack]')!
 const clock=hud.querySelector('small')!
 const reset=hud.querySelector<HTMLButtonElement>('[data-path=reset]')!
 let view:ReturnType<typeof garden>|undefined
 let index=0,pieces:Piece[]=[],cursor:Piece|undefined
 let cell:Cell={x:0,z:0},pos=cell,last=cell,face=directions[0]
 let startTime=0,retries=0,used=0,route:Route='left'
 let repeat=0,held='',resetAt=0,age=1,freeze=0,erase=0,fall=0,finish=0
 let pending=false,problem='',until=0,aimed=false
 const now=()=>game.link.now()
 const time=()=>Math.max(0,(now()-startTime)/1000)
 const active=()=>game.zone==='puzzle'&&game.s.mode==='free'&&!!view
 const level=()=>height(index,pieces,cell)*.5
 const locked=()=>pending||!!(erase||fall||freeze||finish)
 const note=()=>{
  if(!active())return
  if(problem&&now()<until)return problem
  if(finish)return '별 종이 울렸어요!'
  if(fall)return '앗, 물에 빠졌어요!'
  if(erase)return '쓱쓱 문지르고 있어요.'
  if(resetAt)return '조금 더 누르면 이 구간을 다시 시작해요.'
  if(!cursor)return tips[index]
  if(!aimed)return '놓을 칸을 골라요.'
  if(at(pieces,cursor))return '다시 고르면 도구를 거둬요.'
  return reason(index,pieces,cursor)||'놓을 수 있어요. J나 E, 또는 그 칸을 한 번 더 눌러요.'
 }
 function tell(text:string){
  problem=text
  until=now()+1450
 }
 function draw(){
  if(!view)return
  view.update(pieces,cursor)
  actions.hidden=!cursor
  rotate.hidden=cursor?.tool!=='ruler'
  put.firstChild!.textContent=cursor&&at(pieces,cursor)?'거두기 ':'놓기 '
  inventory.forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(cursor?.tool===tools[i]))
   b.querySelector('b')!.textContent=String(remaining(index,pieces,tools[i]))
  })
  track.forEach((b,i)=>b.dataset.state=i===index?'here':i<index?'done':'next')
 }
 function stop(){
  cursor=undefined
  aimed=false
  held=''
  repeat=resetAt=erase=0
  problem=''
  reset.style.removeProperty('--hold')
  game.controls?.clear()
 }
 function warp(c:Cell){
  cell=pos=last=c
  const h=game.hero
  h.place(view!.position(c),-Math.PI*.75)
  h.y=level()
  game.stage.frameAnchor=view!.focus(c,h.y,false,game.stage.aspect)
  game.stage.refocus()
 }
 function enter(next:number){
  stop()
  index=next
  pieces=[]
  face=directions[0]
  fall=finish=0
  age=1
  if(view)view.section(index)
  warp(sections[index].start)
  draw()
  game.fx.play('arrival')
  game.stage.sparks.burst(game.hero,game.hero.y+.4,'gold',18,.68)
  game.float((index+1)+'구간',game.hero,'#fff6a0',game.hero.y+1.7)
  freeze=.13
 }
 game.stage.createPuzzle=()=>{
  view=garden(index,reduce(),game.stage.scene)
  hud.hidden=false
  enter(index)
  return view.scene
 }
 function sync(s:Student,old?:Student){
  if(s.me.zone!=='puzzle'||s.mode!=='free')return
  if(s.me.activity?.id!==old?.me.activity?.id){
   index=s.me.field?.puzzle?.last?3:0
   startTime=s.me.activity!.started
   retries=used=0
   route='left'
  }
  if(view)hud.hidden=false
 }
 async function start(lastOnly=false){
  if(pending||game.active||game.s.mode!=='free')return
  pending=true
  const {x,z,yaw}=game.hero
  const zone=game.zone,warp=game.me.warp
  game.controls.clear()
  game.busy=true
  await game.link.position({x,z,yaw,zone,move:false})
  game.busy=false
  if(game.zone!==zone||game.me.warp!==warp||game.active||game.s.mode!=='free'){pending=false;return}
  const data=lastOnly?{last:true,run:game.me.field?.puzzle?.record?.run}:{}
  const result=await field.act('puzzle-start',data)
  pending=false
  if(!result.ok)game.say(result.reason??'모험을 다시 열어 주세요.')
 }
 async function leave(){
  if(pending||!active())return
  pending=true
  finish=0
  view!.ring(0)
  stop()
  draw()
  const result=await field.act('puzzle-leave',{run:game.me.activity?.id})
  pending=false
  if(!result.ok)game.say(result.reason??'다시 눌러 주세요.')
 }
 function celebrate(){
  const h=game.hero
  finish=now()+celebration
  problem=''
  game.controls.clear()
  game.fx.play('star')
  game.stage.sparks.burst(view!.position(sections[3].end),level()+1.7,'gold',38)
  game.float('완주했어요!',h,'#ffed80',level()+2.6)
 }
 async function complete(){
  if(pending||!active())return
  pending=true
  const run=game.me.activity?.id
  const result=await field.act('puzzle-finish',{run,seconds:+time().toFixed(1),retries,tools:used,route})
  if(!active()||game.me.activity?.id!==run)return
  pending=false
  if(!result.ok){
   finish=0
   tell(result.reason??'종을 다시 눌러 주세요.')
   game.say(result.reason??'종을 다시 눌러 주세요.')
  }
 }
 function select(tool:Tool){
  const front=step(cell,face)
  const c=cursor??(inside(index,front)?front:cell)
  cursor={x:c.x,z:c.z,tool,across:tool==='ruler'&&(cursor?.across??true)}
  aimed=false
  problem=''
  held=''
  resetAt=0
  reset.style.removeProperty('--hold')
  game.fx.play('select')
  draw()
 }
 function turn(){
  if(cursor?.tool!=='ruler')return
  cursor={...cursor,across:!cursor.across}
  problem=''
  game.fx.play('select')
  draw()
 }
 function cancel(){
  stop()
  draw()
  game.fx.play('select')
 }
 function place(erased=false){
  if(!cursor)return
  aimed=true
  const p=cursor,old=at(pieces,p)
  const why=reason(index,pieces,p)
  if(why){
   tell(why)
   game.fx.play('signal')
   return
  }
  if(!old&&p.tool==='eraser'&&!erased){
   erase=.6
   problem=''
   game.hero.play('tool',.6)
   game.fx.play('pencil')
   return
  }
  pieces=change(index,pieces,p)
  if(!old)used++
  const target=view!.position(old??p)
  const y=Math.max(0,height(index,pieces,old??p)*.5)
  game.stage.sparks.burst(target,y+.14,old?'paper':p.tool==='eraser'?'dust':'gold',23,.72)
  game.float(old?'회수했어요!':p.tool==='eraser'?'말끔해요!':p.tool==='pencil'?'쓱쓱!':'철컥!',target,'#fff6a0',y+1)
  if(old||p.tool!=='eraser')game.fx.play(old?'pickup':p.tool==='pencil'?'pencil':'block')
  if(old&&at([old],cell))warp(last)
  if(!old&&at([p],last))last=sections[index].start
  age=0
  freeze=.11
  stop()
  draw()
 }
 function restart(){
  if(locked())return
  retries++
  enter(index)
  tell('이 구간을 다시 시작해요.')
 }
 function intent(a:Intent){
  if(!active())return false
  if(a==='cancel'){void leave();return true}
  if(locked())return true
  if(a==='menu'){
   if(!cursor)return false
   cancel()
  }
  if(a==='tool1'||a==='tool2'||a==='tool3')select(tools[Number(a[4])-1])
  if(a==='attack'||a==='interact'){
   if(cursor)place()
   else if(same(cell,sections[3].end)&&index===3)celebrate()
   else tell('아래에서 도구를 골라요.')
  }
  return true
 }
 function key(down:boolean){
  if(!active())return
  if(!down){resetAt=0;reset.style.removeProperty('--hold');return}
  if(locked())return
  if(cursor)turn()
  else resetAt=now()
 }
 hud.addEventListener('click',e=>{
  const button=(e.target as Element).closest<HTMLButtonElement>('[data-path]')
  if(!button||!active()||!game.unlocked)return
  if(button.dataset.path==='exit')void leave()
  if(locked())return
  if(button.dataset.path==='rotate')turn()
  if(button.dataset.path==='cancel')cancel()
  if(button.dataset.path==='reset')restart()
  button.blur()
 })
 // 칸을 직접 누르면 도구가 그 칸으로 가고, 고른 칸을 다시 누르면 놓는다.
 function pick(e:PointerEvent){
  if(!active()||!cursor||!view||locked()||!game.unlocked)return
  const box=game.stage.canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top
  let near:Cell|undefined,best=48
  for(const c of sections[index].cells){
   if(!inside(index,c))continue
   const p=view.position(c),q=game.stage.screen(p.x,Math.max(0,height(index,pieces,c)*.5),p.z)
   const d=Math.hypot(q.x-x,q.y-y)
   if(d<best){best=d;near=c}
  }
  if(!near)return
  if(same(near,cursor)){place();return}
  cursor={...cursor,...near}
  aimed=true
  problem=''
  draw()
  game.fx.play('select')
 }
 game.stage.canvas?.addEventListener('pointerdown',pick)
 function aim(d:Cell,dt:number){
  if(!cursor)return
  const dir=Math.abs(d.x)>Math.abs(d.z)?directions[d.x>0?1:3]:directions[d.z>0?0:2]
  const key=dir.x+','+dir.z
  if(key===held&&(repeat-=dt)>0)return
  repeat=key===held?.13:.31
  held=key
  const next=step(cursor,dir)
  if(!inside(index,next))return
  cursor={...cursor,...next}
  aimed=true
  problem=''
  draw()
  game.fx.play('select')
 }
 function move(dt:number,drive:Drive){
  const h=game.hero,d=grid(drive.x,drive.z)
  if(!drive.speed)held=''
  else if(cursor)aim(d,dt)
  else{
   face=Math.abs(d.x)>Math.abs(d.z)?directions[d.x>0?1:3]:directions[d.z>0?0:2]
   h.yaw=Math.atan2(drive.x,drive.z)
   const speed=dt*drive.speed*(drive.slow?1.38:5.32)
   const next=advance(index,pieces,{pos,cell},{x:d.x*speed,z:d.z*speed},drive.slow||drive.speed<.55)
   if(next.high)tell('두 단은 너무 높아요.')
   pos=next.pos
   cell=next.cell
   if(safe(index,pieces,cell))last=cell
   Object.assign(h,view!.position(pos))
   if(next.fall){
    fall=.78
    h.play('hurt',.4)
    game.fx.play('signal')
    game.controls.clear()
   }else if(cell.z===sections[index].end.z&&(index<3||cell.x===0)){
    if(index<3)enter(index+1)
    else celebrate()
   }
   if(index===3&&cell.z===7)route=cell.x<0?'left':'right'
  }
  h.y+= (level()-h.y)*(reduce()?1:1-Math.exp(-dt*17))
 }
 function tick(dt:number,drive:Drive){
  if(!active()||!view)return
  const h=game.hero
  clock.textContent=seconds(time())
  age+=dt
  view.animate(dt,age,erase)
  if(resetAt){
   const u=(now()-resetAt)/600
   reset.style.setProperty('--hold',Math.min(100,u*100)+'%')
   if(u>=1)restart()
  }
  if(freeze>0)freeze=Math.max(0,freeze-dt)
  else if(erase>0){
   const before=erase
   erase=Math.max(0,erase-dt)
   if(cursor&&Math.floor(before*12)!==Math.floor(erase*12)){
    game.stage.sparks.burst(view.position(cursor),height(index,[cursor],cursor)*.5+.82,'dust',6,.5)
   }
   if(!erase)place(true)
  }else if(fall){
   const before=fall
   fall=Math.max(0,fall-dt)
   if(before>.38&&fall<=.38){
    game.fx.play('splash')
    game.stage.sparks.burst(h,.12,'blue',25,.85)
    game.float('퐁당!',h,'#bdfaff',1)
   }
   if(fall<=.38)h.y=level()-(.38-fall)*3.8
   if(!fall){
    retries++
    warp(sections[index].start)
    tell('놓은 도구는 그대로예요.')
   }
  }else if(!finish&&!pending)move(dt,drive)
  const progress=finish?Math.min(1,1-(finish-now())/celebration):0
  view.ring(progress)
  game.stage.frameAnchor=view.focus(pos,level(),!!cursor,game.stage.aspect,progress)
  if(progress===1&&!pending)void complete()
 }
 function clear(){
  if(!view)return
  stop()
  pending=false
  fall=finish=freeze=0
  hud.hidden=true
  game.stage.frameAnchor=undefined
  game.stage.sparks.clear()
  view.ring(0)
  view.update(pieces)
  if(game.zone!=='puzzle')view=undefined
 }
 function inspect(){
  if(!active())return
  return {section:index+1,tools:Object.fromEntries(tools.map(t=>[t,remaining(index,pieces,t)])),mode:cursor?'place':'walk',
   cursor,placed:pieces,cell,height:level(),retries,seconds:time()}
 }
 return {sync,tick,lock:active,note,clear,dispose(){clear();hud.remove();game.stage.canvas?.removeEventListener('pointerdown',pick)},intent,start,key,inspect}
}
