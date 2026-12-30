import type {Game,Drive} from '../game.ts'
import type {FieldPlay} from './index.ts'
import type {Intent} from '../controls.ts'
import type {Student} from '../data.ts'
import type {Pose} from '../avatar/options.ts'
import {distance} from '../activities/life.ts'
import {clamp,disposeAll} from '../activities/art.ts'
import {insidePoly} from './shared/ground.ts'
import {TAG} from './shared/tag.ts'
import {boundary,Marks} from './tag/art.ts'
import {hud} from './tag/hud.ts'
import {clock,direction,nearest,pace,playing,remaining,seconds,title,type Live,type Located,type Mine,type Player,type Round} from './tag/state.ts'
import {TagView} from './tag/view.ts'

export function create(game:Game,field:FieldPlay){
 const {stage,hero,link,fx}=game
 const ui=hud()
 const now=()=>link.now()
 const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
 let round:Round={phase:'none'},mine:Mine={}
 let live:Live|undefined,at=0,snapshot=0,pausedAt=0
 let line:ReturnType<typeof boundary>|undefined,marks:Marks|undefined,view:TagView|undefined
 let target='',pending=false,wait=0,boost=0,stop=0,beat=-1
 let shown='',ignored='',event=0
 let x=0,z=0,drag=-1
 const poses=new Map<string,Pose>()
 const active=()=>game.s.mode==='free'&&round.phase!=='none'&&(!!mine.watching||game.zone==='tag'&&!!mine.joined)
 const playingHere=()=>active()&&!mine.watching&&round.phase==='play'
 const time=()=>pausedAt||now()
 const left=()=>remaining(round,time(),live,at)
 const status=()=>live?.players.find(p=>p.id===game.me.id)
 const own=():Mine=>{
  const p=status()
  if(!p||snapshot>at)return mine
  return {...mine,role:p.role??mine.role,state:p.state??mine.state,guardUntil:p.guard??0}
 }
 const locked=()=>active()&&(!!mine.watching||round.phase!=='invite'&&round.phase!=='play'||own().state==='ice'||stop>time())
 function point(id:string){
  if(id===game.me.id)return hero
  return stage.remotes.get(id)??stage.peers.get(id)?.avatar.root.position
 }
 function people(render=false){
  const list:Located[]=[]
  const me=own()
  const others=live?.players??[]
  for(const p of others){
   const here=mine.watching?p:render&&p.id!==game.me.id?stage.peers.get(p.id)?.avatar.root.position:point(p.id)
   if(!here||here.x===undefined||here.z===undefined)continue
   const data=p.id===game.me.id?{...p,role:me.role,state:me.state,guard:me.guardUntil}:p
   list.push({...data,x:here.x,z:here.z})
  }
  if(!mine.watching&&!list.some(p=>p.id===game.me.id)){
   list.push({id:game.me.id,name:game.me.name,role:me.role,state:me.state,guard:me.guardUntil,x:hero.x,z:hero.z})
  }
  return list
 }
 const tell=(text:string)=>game.say(text)
 async function send(type:string,data:Record<string,unknown>,fallback:string){
  const id=round.id,epoch=game.s.epoch
  const result=await field.act('tag-'+type,data)
  if(id!==round.id||epoch!==game.s.epoch)return
  if(!result.ok)tell(result.reason??fallback)
  return result
 }
 async function command(key:string){
  if(pending||!game.unlocked||game.active||game.zone==='puzzle'||game.s.mode!=='free')return
  const id=round.id
  pending=true
  if(key==='tag-join'&&round.phase==='invite'){
   const result=await send('join',{volunteer:ui.check.checked},'잠시 뒤 다시 참가해요.')
   if(result?.ok)fx.play('open')
  }else if(key==='tag-pass'){
   ignored=id??''
   ui.hide()
   const result=await send('pass',{},'다시 눌러 주세요.')
   if(!result?.ok&&id===round.id)ignored=''
  }else if(key==='tag-watch'||mine.watching){
   await send('watch',{on:!mine.watching},'잠시 뒤 다시 눌러 주세요.')
  }else if(key==='tag-leave'&&active()){
   release()
   await send('leave',{},'잠시 뒤 다시 나가요.')
  }
  if(id===round.id)pending=false
 }
 ui.volunteer.onchange=()=>{
  if(!active()||round.phase!=='invite')return
  void send('volunteer',{on:ui.volunteer.checked},'다시 골라 주세요.')
 }
 function release(){
  if(!target)return
  const to=target
  target=''
  if(hero.action==='tool')hero.stop()
  if(active()&&playing(round))void field.act('tag-rescue',{to,on:false})
 }
 function use(a:Intent){
  if(!playingHere())return
  const me=own(),t=time(),seeker=me.role==='seeker'
  if(seeker&&a!=='attack'||!seeker&&a!=='interact')return
  const cooldown=me.state==='ice'?me.callAt??0:me.cooldownUntil??0
  const remaining=Math.max(wait,cooldown)-t
  if(remaining>0){tell(seconds(remaining)+'초 뒤에 다시 해요.');return}
  if(seeker){
   // 손이 닿는 친구가 있으면 그쪽으로 몸을 돌려 손을 뻗어요.
   const friend=nearest(hero,people(),p=>p.id!==game.me.id&&p.state==='free'&&p.role==='runner'&&(p.guard??0)<=t)
   if(friend&&distance(hero,friend)<=TAG.reach)hero.yaw=Math.atan2(friend.x-hero.x,friend.z-hero.z)
   const {x,z,yaw}=hero
   wait=t+TAG.missMs
   hero.play('tool',.32)
   fx.play('swing')
   stage.sparks.burst({x:x+Math.sin(yaw)*.7,z:z+Math.cos(yaw)*.7},1,'gold',8,.45)
   void send('touch',{yaw,x,z},'친구에게 더 가까이 가요.').then(result=>{
    if(result?.hit&&playingHere())wait=Math.max(wait,t+TAG.hitMs)
   })
  }else if(me.state==='ice'){
   wait=t+TAG.callMs
   fx.play('signal')
   game.float('여기야!',hero,'#d3fcff',2.25)
   stage.sparks.burst(hero,1.4,'blue',12,.65)
   void send('call',{},'잠시 뒤 다시 불러요.').then(result=>{if(!result?.ok&&wait===t+TAG.callMs)wait=0})
  }else if(!target){
   const friend=nearest(hero,people(),p=>p.id!==game.me.id&&p.state==='ice'&&p.role==='runner')
   if(!friend||distance(hero,friend)>TAG.rescueReach){tell('얼음 친구에게 더 가까이 가요.');return}
   target=friend.id
   fx.play('select')
   hero.play('tool',.36)
   stage.sparks.burst(friend,.65,'blue',8,.55)
   void send('rescue',{to:target,on:true},'친구에게 가까이 가서 다시 눌러요.').then(result=>{
    if(!result?.ok&&target===friend.id)target=''
   })
  }
 }
 function feedback(){
  const last=round.last
  if(!last||last.at<=event)return
  event=last.at
  if(!playingHere()||time()-last.at>1000)return
  const saved=last.kind==='rescue',byMe=last.by===game.me.name
  const friend=people().find(p=>p.name===last.to)
  if(saved&&byMe)boost=last.at+1000
  if(saved&&target===friend?.id)target=''
  if(last.to===game.me.name||byMe)stop=time()+85
  if(last.to===game.me.name||byMe)fx.play(saved?'rescue':'ice')
  if(!friend)return
  stage.sparks.burst(friend,.85,saved?'blue':'paper',saved?28:15,.9)
  if(saved)stage.sparks.burst(friend,1.1,'gold',16,.75)
  game.float(saved?'땡! +1':'얼음!',friend,saved?'#fff294':'#ccfcff',2.28)
 }
 function clear(){
  target=''
  pending=false
  wait=stop=boost=event=at=pausedAt=0
  x=z=0
  drag=beat=-1
  poses.clear()
  if(line)disposeAll(line)
  line=undefined
  marks?.dispose()
  marks=undefined
  if(view){
   view.dispose()
   game.observing=false
   view=undefined
  }
  if(stage.tagPose===pose){
   stage.frameAnchor=undefined
   stage.tagPose=undefined
   stage.sparks.clear()
  }
  live=undefined
  mine={}
  round={phase:'none'}
  ui.hide()
 }
 function sync(s:Student,old?:Student){
  const next:Round=s.field?.tag??{phase:'none'}
  const me:Mine=s.me.field?.tag??{}
  const same=round.id===next.id&&round.phase!=='none'
  if(!same||s.mode!=='free'||mine.watching&&!me.watching||mine.joined&&!me.joined){
   if(view||line)field.hud.clear()
   clear()
   ui.check.checked=false
   ignored=''
  }
  if(s.mode!=='free'||next.phase==='none')return
  const previous=round.phase
  round=next
  mine=me
  if(round.phase==='invite')ui.volunteer.checked=!!me.volunteer
  snapshot=s.serverTime
  if(next.phase==='paused')pausedAt=pausedAt||s.serverTime
  else if(pausedAt){
   const delay=s.serverTime-pausedAt
   if(wait>pausedAt)wait+=delay
   if(boost>pausedAt)boost+=delay
   pausedAt=0
  }
  if(!active())return
  if(mine.watching&&round.arena){
   if(!view){
    game.ui.clear()
    game.observing=true
    view=new TagView(round.arena,now)
    document.querySelector('#s-tag')!.prepend(view.root)
   }
   view.update(s,round,live,at)
   return
  }
  if(round.arena&&!line){
   line=boundary(round.arena)
   stage.scene.add(line)
   marks=new Marks(stage.scene,ui.labels)
   stage.tagPose=pose
   game.roaming.dispose()
   game.courseField.root.visible=false
   stage.sparks.clear()
  }
  if(previous!==round.phase){
   if(round.phase==='ready'||round.phase==='result')game.controls?.clear()
   if(round.phase==='play'&&previous==='ready'){fx.play('arrival');game.float('출발!')}
   if(round.phase==='result')game.ui.clear()
  }
  if(old&&(old.me.field?.tag?.role!==mine.role||old.me.field?.tag?.state!==mine.state))wait=0
  if(mine.state==='ice')release()
  if(round.phase==='result'&&shown!==round.id){
   shown=round.id??''
   const score=mine.score
   field.card({key:'tag-'+shown,title:title(round),body:'우리 반 구출 '+(round.rescues??0)+'번 · 내가 구한 친구 '+(score?.rescues??0)+'번 · 함께 버틴 시간 '+clock(score?.ms??0)})
   if(round.winner!=='void'){
    fx.play('star')
    stage.sparks.burst(hero,1,'gold',32)
   }
  }
  feedback()
 }
 function receive(data:Live|null,t:number){
  if(!active()||t<at)return
  live=data??undefined
  at=t
  if(mine.watching)view?.update(game.s,round,live,at)
  if(own().state==='ice')release()
 }
 function pose(id:string,base:Pose){
  const p=live?.players.find(v=>v.id===id)
  const frozen=id===game.me.id?own().state==='ice':p?.state==='ice'
  const prev=poses.get(id)
  if(prev&&(frozen||round.phase==='paused'||round.phase==='result'))return prev
  if(id===game.me.id&&target&&playingHere())base={...base,action:'tool',phase:.48}
  if(id!==game.me.id&&live?.players.some(v=>v.rescue?.by===id))base={...base,action:'tool',phase:.48}
  base.tool=undefined
  base.armed=false
  poses.set(id,base)
  return base
 }
 function look(dx:number,dy:number){
  x=clamp(x+(dx+dy)*Math.SQRT1_2,-2.5,2.5)
  z=clamp(z+(dy-dx)*Math.SQRT1_2,-2.5,2.5)
 }
 function tick(dt:number,drive:Drive){
  if(!active()||mine.watching)return
  if(own().state==='ice'&&playingHere()){
   x=clamp(x+drive.x*dt*4,-2.5,2.5)
   z=clamp(z+drive.z*dt*4,-2.5,2.5)
   stage.frameAnchor={x:hero.x+x,z:hero.z+z,height:.8}
  }else if(stage.frameAnchor){
   stage.frameAnchor=undefined
   x=z=0
  }
 }
 function pointer(e:PointerEvent){
  if(!playingHere()||own().state!=='ice'||!game.unlocked)return
  if(e.type==='pointerdown'){
   drag=e.pointerId
   stage.canvas.setPointerCapture(drag)
  }else if(e.pointerId===drag){
   if(e.type==='pointermove')look(-e.movementX*.012,-e.movementY*.012)
   else drag=-1
  }
 }
 const events=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'] as const
 for(const e of events)stage.canvas?.addEventListener(e,pointer)
 function frame(){
  if(!active()){
   if(game.s.mode==='free'&&ignored!==round.id&&(round.phase==='invite'&&mine.invited||playing(round))){
    ui.invite(round,!game.unlocked||!!game.active||game.zone==='puzzle'||game.observing)
   }else ui.hide()
   return
  }
  const me=own(),t=time(),list=people(),leftMs=left()
  const runner=me.role==='runner'
  const near=runner&&list.some(p=>p.role==='seeker'&&distance(hero,p)<=6)
  const caller=runner&&list.find(p=>p.id!==game.me.id&&p.role==='runner'&&p.call&&t-p.call<3000&&p.call<=t)
  const bubble=caller?caller.name+' · 여기야! '+direction(hero,caller)+' '+Math.ceil(distance(hero,caller))+'m':''
  const cd=me.state==='ice'?me.callAt:me.cooldownUntil
  ui.show(round,me,list,t,leftMs,near,bubble,Math.max(wait,cd??0)-t)
  if(mine.watching)return
  if(line)line.visible=stage.active==='town'
  if(target){
   const p=list.find(v=>v.id===target)
   if(!game.controls.holding()||!game.unlocked||!p||p.state!=='ice'||me.state==='ice'||distance(hero,p)>TAG.rescueReach)release()
   else if(p.rescue)field.ring(p.rescue.progress,'땡!')
  }
  if(playingHere()&&leftMs>0&&leftMs<=30000){
   const count=Math.ceil(leftMs/500)
   if(beat!==count)fx.play('signal',count%2?.1:.28)
   beat=count
  }
 }
 function note(){
  if(!active()||mine.watching||round.phase==='result')return
  if(round.phase==='invite')return '시작할 때까지 놀이터에서 몸을 풀어요.'
  if(round.phase==='ready')return '준비해요!'
  if(round.phase==='paused')return '선생님이 잠시 멈췄어요.'
  const me=own()
  if(me.role==='seeker')return '친구 가까이에서 앞을 보고 터치해요.'
  if(me.state==='ice'){
   const friend=nearest(hero,people(),p=>p.id!==game.me.id&&p.role==='runner'&&p.state==='free'&&!p.away)
   if(!friend)return '화면을 끌거나 방향키로 둘러봐요.'
   const d=distance(hero,friend)
   return d<3?friend.name+'! 조금만 더 와요!':'가장 가까운 친구까지 '+Math.ceil(d)+'m · 방향키로 둘러봐요.'
  }
  if(boost>time())return '구출 성공! 더 빨리 달려요.'
  if((me.guardUntil??0)>time())return '별빛이 지켜 줘요!'
  return '얼음 친구 곁에서 땡!을 1초 꾹 눌러요.'
 }
 return {
  active,playingHere,command,sync,live:receive,frame,tick,note,clear,
  intent(a:Intent){if(!active())return false;use(a);return true},
  speed:()=>active()?pace(own(),boost>time()):undefined,
  lock:locked,
  ground:(x:number,z:number)=>!round.arena||insidePoly(round.arena.xy,x,z),
  after(){
   if(!active()||!marks||stage.active!=='town')return
   marks.draw(people(true),time(),p=>stage.screen(p.x,1.83,p.z),game.me.id,reduce(),playingHere())
  },
  inspect(){
   if(!active())return {phase:round.phase,joined:false}
   return {phase:round.phase,role:own().role,state:own().state,left:left(),players:people(),guardUntil:own().guardUntil,watching:!!mine.watching}
  },
  dispose(){
   clear()
   for(const e of events)stage.canvas?.removeEventListener(e,pointer)
   ui.dispose()
  }
 }
}
