import type {Game,Drive} from '../game'
import type {FieldModule,FieldPlay} from './index'
import type {Intent} from '../controls'
import type {Student} from '../data'
import type {Pair,Point} from '../town/map'
import {insidePoly} from './shared/ground.ts'
import {tracked,minuteText} from './shared/outings.ts'
import {along,baseDamage,distance,fraction,heading,point,position,reach,rocketLength,strikes,timing,turn,type Foe,type Live,type Move,type Reward} from './shared/foes.ts'
import type {scene} from './foes/scene'

const run=()=>({attacks:0,combos:0,skills:0,dodges:0,evades:0,hits:0,misses:0,damage:0,received:0})
const keys=['attack','dodge','skill','skill2']
const labels={skill:'별빛 소용돌이',pierce:'연필 로켓'}

export function create(g:Game,field:FieldPlay):FieldModule{
 const h=g.hero,stage=g.stage,now=()=>g.link.now()
 let art:ReturnType<typeof scene>|undefined
 let loading=false,disposed=false
 let enemies:Foe[]=[],xy:Pair[]=[]
 let start=0,last=0,boost=0,immune=0,down=0,restoring=false
 let stats=run(),best=Infinity
 let stop=0,first=-Infinity,queued=false,checked=false,dodge:number|undefined
 let from:Point={x:0,z:0},length=0
 let cue='',until=0,signals=0,openings=0
 let lastLive=0,latest=0,lastHit=0
 const wait={dodge:0,skill:0,pierce:0}
 const seen=new Map<string,number>()
 const predicted=new Map<string,{hp:number;rev:number;at:number}>()
 const buttons:Record<string,HTMLElement>={}
 const enabled=()=>field.town&&g.s.enabled?.battle
 const armed=()=>enabled()&&field.tool==='weapon'
 const inside=()=>xy.length>2&&insidePoly(h,xy)
 const engaged=()=>enemies.some(e=>e.target===g.me.id)
 const combat=()=>enabled()&&(engaged()||start>0)
 let entered=false
 const near=()=>inside()||enemies.some(e=>distance(e,h)<=18)
 const left=(key:keyof typeof wait)=>Math.max(0,(wait[key]-now())/1000)
 const liveFoes=()=>enemies.map(e=>{
  const guess=predicted.get(e.id)
  const pos=e.plan&&!e.plan.rim?position(e.plan,now()):e
  return {...e,x:pos.x,z:pos.z,hp:guess?.hp??e.hp}
 })
 function tell(text:string,time=1300){
  cue=text
  until=now()+time
 }
 function startFight(t:number){
  if(!start){
   start=t
   stats.received=stats.evades=stats.damage=0
  }
  last=t
 }
 function finish(r:Reward){
  const time=Math.max(0,r.at-(start||r.at))/1000
  best=Math.min(best,stats.received)
  const title=stats.received?'잘했어요!':'이번엔 한 번도 안 맞았어요!'
  const body='맞은 횟수 '+stats.received+'번 · 회피 성공 '+stats.evades+'번\n'+time.toFixed(1)+'초 · 최고 기록 '+best+'번'
  field.card({title,body,key:r.id,art:'<span class="gs-foe-result">★</span>'})
  art?.reward(r)
  g.fx.play('star')
  g.stage.sparks.burst(r,.68,'paper',24,.86)
  start=0
 }
 function receive(data:Live,t:number){
  if(t<lastLive)return
  lastLive=t
  const time=now()
  for(const e of data.enemies){
   const old=enemies.find(q=>q.id===e.id)
   if(old&&old.rev>e.rev)continue
   const guess=predicted.get(e.id)
   if(guess&&guess.rev<e.rev)predicted.delete(e.id)
   if(enabled()&&e.target===g.me.id){
    if(e.phase==='signal'&&old?.phase!==e.phase){
     if(signals++<3)tell('옆으로 비켜요')
     g.fx.play('signal')
    }
    if(e.phase==='shock'&&old?.phase!==e.phase){
     if(signals++<3)tell('고리 밖으로 나가요')
     g.fx.play('signal')
    }
    if(e.phase==='rest'&&old?.phase!==e.phase&&openings++<3)tell('지금이에요!')
   }
   if(old&&e.spawn!==old.spawn&&enabled()&&distance(e,h)<20)stage.sparks.burst(e,.16,'dust',10,.58)
  }
  enemies=data.enemies.map(e=>{
   const old=enemies.find(q=>q.id===e.id)
   return old&&old.rev>e.rev?old:e
  })
  if(!enabled())return
  if(engaged())startFight(t)
  if(data.safe>time)immune=Math.max(immune,data.safe)
  for(const event of data.contacts){
   if(seen.has(event.id)||event.at<latest||time-event.at>1500)continue
   seen.set(event.id,event.at)
   startFight(event.at)
   if(event.evade){
    stats.evades++
    boost=event.at+2200
    wait.skill-=1000
    wait.pierce-=1000
    g.fx.play('star')
    g.float('회피 성공!',h,'#a4fff6')
    stage.sparks.burst(h,.68,'blue',15,.64)
   }else if(event.at>=immune&&!down){
    h.hp=Math.max(0,h.hp-event.damage)
    stats.received++
    stats.damage+=event.damage
    immune=event.at+1100
    g.fx.play('hurt')
    g.float('−'+event.damage,h,'#ffb297')
    stage.sparks.burst(h,.63,'paper',12,.78)
    stage.bounce(.076)
    queued=false
    dodge=undefined
    if(h.action!=='skill'||!h.hp)h.play('hurt',.27)
    if(!h.hp){
     down=time+1400
     h.stop()
     g.float('잠깐 쉬어요',h,'#fff')
    }
   }
  }
  for(const hit of data.hits){
   if(hit.id<=lastHit)continue
   lastHit=hit.id
   if(hit.who===g.me.id||time-hit.at>650)continue
   const e=enemies.find(q=>q.id===hit.foe)
   if(!e||distance(h,e)>25)continue
   art?.hit(e.id,time)
   const marker=document.createElement('span')
   marker.className='s-pop gs-friend-hit'
   marker.textContent=String(hit.damage)
   const pos=stage.screen(e.x,1.05,e.z)
   if(!pos.inside)continue
   marker.style.left=pos.x+'px'
   marker.style.top=pos.y+'px'
   document.getElementById('s-world-text')!.append(marker)
   setTimeout(()=>marker.remove(),940)
  }
  for(const r of data.rewards){
   if(seen.has(r.id)||time-r.at>1800||r.at<latest)continue
   seen.set(r.id,r.at)
   finish(r)
  }
  for(const [id,at] of seen)if(time-at>4000)seen.delete(id)
 }
 function sync(s:Student,old?:Student){
  if(old&&s.epoch!==old.epoch){
   enemies=[]
   signals=openings=lastLive=lastHit=latest=0
   best=Infinity
   seen.clear()
  }
  const initial=s.field?.foes
  if(initial){
   xy=initial.xy
   if(!enemies.length)enemies=initial.trackClip&&!tracked(s.me.field?.outings)?initial.enemies.filter((e:Foe)=>e.kind!=='clip'):initial.enemies
  }
  if(old&&s.me.warp!==old.me.warp&&down){
   h.hp=100
   down=0
   restoring=false
   immune=now()+3000
   g.fx.play('open')
  }
  if(old?.enabled.battle&&!s.enabled.battle||old?.me.activity!==s.me.activity&&s.me.activity)clear()
 }
 function aim(drive:Drive){return drive.speed>.27?Math.atan2(drive.x,drive.z):h.yaw}
 function swing(drive:Drive,second:boolean){
  let yaw=aim(drive),best=Infinity
  for(const e of liveFoes()){
   const d=distance(h,e),angle=heading(h,e),diff=Math.abs(turn(angle,yaw))
   if(!e.hp||d>1.99||diff>.881||d+diff*.4>=best)continue
   best=d+diff*.4
   yaw=angle
  }
  h.yaw=h.dir=yaw
  first=second?-Infinity:now()
  stats.attacks++
  if(second)stats.combos++
  checked=queued=false
  h.play('attack',(second?timing.second:timing.first)/1000,second?1:0)
  g.fx.play('swing')
 }
 function evade(yaw:number){
  h.yaw=h.dir=yaw
  dodge=undefined
  queued=false
  first=-Infinity
  wait.dodge=now()+timing.dodgeWait
  stats.dodges++
  h.play('dodge',timing.dodge/1000)
  g.fx.play('dodge')
  stage.sparks.burst(h,.1,'dust',9,.48)
 }
 function intent(a:Intent,drive:Drive){
  if(!armed()||!keys.includes(a)||g.prompt?.item==='battle')return false
  if(down||h.action==='hurt')return true
  if(a==='attack'){
   if(!h.live)swing(drive,now()-first<815)
   else if(h.action==='attack'&&!h.combo)queued=true
  }else if(a==='dodge'&&left('dodge')<=0&&(!h.live||h.action==='attack')){
   const yaw=aim(drive)
   if(h.action==='attack'&&(!checked||h.phase<=.5))dodge??=yaw
   else evade(yaw)
  }else if((a==='skill'||a==='skill2')&&!h.live){
   const move=a==='skill'?'skill':'pierce'
   if(left(move)>0){tell('조금만 기다려요.');return true}
   wait[move]=now()+(move==='skill'?timing.skillWait:timing.pierceWait)
   stats.skills++
   checked=queued=false
   first=-Infinity
   h.yaw=h.dir=aim(drive)
   from=point(h)
   length=move==='pierce'?reach(from,h.yaw,rocketLength,q=>stage.can(q.x,q.z)):0
   h.play(move,timing[move]/1000)
   g.fx.play(move==='skill'?'magic':'swing')
   stage.sparks.burst(h,.54,move==='skill'?'blue':'gold',23)
   tell(labels[move],850)
  }
  return true
 }
 function strike(move:Move){
  const time=now(),combo=h.combo,origin=move==='pierce'?from:h
  const targets=inside()?liveFoes().filter(e=>e.hp>0&&strikes(move,origin,h.yaw,e,length)):[]
  const ids=targets.map(e=>e.id)
  const damage=baseDamage(move,combo)+(boost>time?12:0)
  if(!ids.length){
   stats.misses++
   if(move==='attack'&&near())g.float('빗나갔어요',h,'#e8ecfb',1.25)
   if(inside())void field.act('hit',{move,foes:[],yaw:h.yaw,combo})
   return
  }
  startFight(time)
  boost=0
  stats.hits+=ids.length
  const heavy=move!=='attack'||combo===1
  if(move!=='pierce')stop=heavy?.065:.041
  stage.bounce(heavy?.076:.048)
  g.fx.play('impact')
  for(const e of targets){
   const amount=Math.round(damage*(e.phase==='rest'?1.35:1))
   predicted.set(e.id,{hp:Math.max(0,e.hp-amount),rev:e.rev,at:time})
   art?.hit(e.id,time)
   stage.sparks.burst(e,.55,'hit',15,.72)
   g.float(String(amount),e,heavy?'#ffe068':'#fffdeb',1.015)
  }
  const spawn=Object.fromEntries(targets.map(e=>[e.id,e.spawn]))
  const epoch=g.s.epoch
  void field.act('hit',{move,foes:ids,yaw:h.yaw,combo,spawn,...(move==='pierce'?{from}:{})}).then(result=>{
   if(epoch!==g.s.epoch)return
   for(const id of ids)if(predicted.get(id)?.at===time)predicted.delete(id)
   if(result.enemies)enemies=enemies.map(e=>{
    const next=result.enemies.find((q:Foe)=>q.id===e.id)
    return next&&next.rev>e.rev?next:e
   })
  })
 }
 function tick(dt:number,drive:Drive){
  if(!enabled())return
  const time=now()
  if(down){
   if(time>=down&&!restoring){
    restoring=true
    void field.act('down',{}).then(result=>{
     if(!down)return
     if(result.ok)immune=result.safe
     else{
      restoring=false
      down=now()+500
     }
    })
   }
   return
  }
  if(!engaged()&&time-last>4000){
   start=0
   h.hp=Math.min(100,h.hp+dt*30)
  }
  if(stop>0){
   stop=Math.max(0,stop-dt)
   if(h.live)h.elapsed=Math.max(0,h.elapsed-dt)
   return
  }
  if(!h.live&&queued)swing(drive,true)
  if(h.action==='dodge'){
   const step=(.29+.715*(1-Math.cos(h.phase*Math.PI*2)))*dt*7.23
   stage.move(Math.sin(h.yaw)*step,Math.cos(h.yaw)*step)
  }else if(h.action==='attack'){
   if(h.phase<timing.hit)stage.move(Math.sin(h.yaw)*dt*1.064,Math.cos(h.yaw)*dt*1.064)
   if(!checked&&h.phase>=timing.hit){checked=true;strike('attack')}
   if(dodge!==undefined&&h.phase>.5)evade(dodge)
  }else if(h.action==='skill'&&!checked&&h.phase>=timing.hit){
   checked=true
   strike('skill')
  }else if(h.action==='pierce'){
   const d=length*fraction((h.phase-.12)/.64)
   Object.assign(h,along(from,h.yaw,d))
   if(!checked&&h.phase>=timing.hit){checked=true;strike('pierce')}
  }
 }
 // 연습 지도에서만 무기를 자동 장착한다. 운정에서는 산책·채집을 이어 간다.
 function ready(){
  const now=enabled()&&inside()
  if(!g.s.persistent&&now&&!entered&&field.tool!=='weapon'){
   if(h.live||g.busy)return
   field.select('weapon')
   g.say('전투터예요! 학용품 무기를 들었어요.')
  }
  entered=now
 }
 function frame(){
  if(!g.s.enabled)return
  ready()
  if(enabled()&&!art&&!loading){
   loading=true
   void import('./foes/scene.ts').then(m=>{if(!disposed)art=m.scene(g)})
  }
  if(!enabled())art?.hide()
  if(!buttons.skill)for(const key of keys)buttons[key]=document.getElementById('s-'+key)!
  const arena=g.active==='battle'||g.prompt?.item==='battle'
  const full=armed()&&(near()||combat())
  buttons.skill.hidden=!full&&!arena
  buttons.skill2.hidden=!full||arena
  if(arena)return
  for(const [key,move] of [['dodge','dodge'],['skill','skill'],['skill2','pierce']] as const){
   const cd=left(move),badge=buttons[key].querySelector('i')!
   badge.hidden=cd<=0
   if(cd>0)badge.textContent=cd.toFixed(1)
  }
 }
 function clear(){
  art?.hide()
  if(h.hp<100&&!g.active)h.hp=100
  if(!g.active&&(keys.includes(h.action)||h.action==='pierce'||h.action==='hurt'))h.stop()
  queued=checked=restoring=false
  dodge=undefined
  first=-Infinity
  start=last=boost=immune=down=stop=until=0
  wait.dodge=wait.skill=wait.pierce=0
  predicted.clear()
  stats=run()
  if(g.s.enabled)latest=now()
 }
 const inspect=()=>({
  hp:h.hp,skill:left('skill'),pierce:left('pierce'),dodge:left('dodge'),immune:Math.max(0,(immune-now())/1000),
  bonus:Math.max(0,(boost-now())/1000),losing:!!down,combat:combat(),elapsed:start?(now()-start)/1000:0,
  ...stats,enemies:liveFoes().map(e=>({...e,age:(now()-e.at)/1000})),...g.s.me.field?.foes
 })
 if(g.s.field?.foes)sync(g.s)
 if(g.link.fieldLive?.foes)receive(g.link.fieldLive.foes,g.link.fieldLive.t)
 function forestTip(){
  if(!g.s.persistent||!armed()||!inside()||combat())return
  const book=g.me.field?.outings
  if(g.s.field?.foes?.trackClip&&!tracked(book))return 'J로 구깃이 사냥 · 남쪽 숲 가장자리에서 집게 자국 두 곳을 찾아요. '+(book?.tracks?.length??0)+'/2'
  const clip=enemies.find(e=>e.kind==='clip')
  if(clip?.ready&&clip.ready>now())return '클립 대장이 숲으로 돌아오기까지 '+minuteText(clip.ready,now())
  return enemies.some(e=>e.hp)?'먼저 공격한 상대만 맞서요 · J 공격 · K 회피':'숲이 조용해요. 새암 숲터에서 수액 나무를 찾아봐요.'
 }
 return {sync,live:receive,inspect,frame,tick,intent,combat,
  lock:()=>!!down||!!stop||enabled()&&h.live&&['attack','skill','pierce','dodge','hurt'].includes(h.action),
  note:()=>down?'잠깐 쉬어요':enabled()&&until>now()?cue:forestTip(),
  after:avatar=>{if(enabled())art?.draw(enemies,now(),boost>now()&&armed(),avatar)},
  clear,dispose(){disposed=true;art?.dispose()}
 }
}
