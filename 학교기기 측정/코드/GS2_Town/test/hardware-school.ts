import {Game,type Drive,type Trial} from '../src/game'
import type {Stage} from '../src/stage'
import type {Position,Student} from '../src/data'
import {encounter} from '../src/encounters'
import {scene as forest} from '../src/field/foes/scene'
import {create as server} from '../server/field/foes.mjs'
import {clawMarks} from '../src/field/shared/outings'
import type {Habitat,Layout} from '../src/field/shared/ground'
import {heading,distance,position as rush,type Foe} from '../src/field/shared/foes'
import {advance,sites,type Segment,type Species} from '../src/field/shared/bugs'
import {plantSpots} from '../src/field/shared/plantTrail'
import {started} from '../src/field/motion'

type Point={x:number;z:number}
declare const __BATTLE__:Layout['battle']
type Enemy=Point & {hp:number;y:number;active:boolean}
const kinds:Species[]=['butterfly','butterfly','ff-4119ac29','ff-20a41658']

export function create(stage:Stage,base:Student,remote:Position[]){
 const {hero}=stage
 const clock=stage.trafficClock
 const link={state:{...base,layoutRev:undefined} as Student,now:stage.serverNow,position:()=>{},get traffic(){return clock()}}
 const game=new Game(link as unknown as Game['link'],stage,{play:()=>{}} as unknown as Game['fx'],{sound:()=>{}} as unknown as Game['ui'])
 const bugs=game.field.modules.bugs
 const home=base.field!.bugs!.habitats.find((h:Habitat)=>h.id==='flowers') as Habitat
 const flowers=sites(home)
 const neighbors=stage.town!.root.getObjectByName('운정 이웃들')!
 let trial:Trial|undefined,art:ReturnType<typeof forest>|undefined
 let list:Segment[]=[],enemies:Foe[]=[],next=0,forestTime=0
 let tick:(dt:number)=>void,after:(()=>void)|undefined
 let last='',moving=false
 const canvas=stage.canvas

 function clear(){
  trial?.dispose();trial=undefined
  game.roaming.dispose()
  art?.dispose();art=undefined
  bugs.clear?.()
  game.playing=false
  game.field.tool='weapon'
  hero.tool=undefined
  hero.stop()
  stage.sparks.clear()
  for(const p of remote){delete p.act;delete p.tool}
  list=[];enemies=[];next=forestTime=0;after=undefined
  last='';moving=false
  delete canvas.dataset.activity
  delete canvas.dataset.phases
  delete canvas.dataset.attacks
  delete canvas.dataset.skills
 }

 function insects(){
  game.field.tool=hero.tool='net'
  const data={...base,field:{...base.field,bugs:{habitats:[home],plants:plantSpots(home)}}}
  bugs.sync!(data)
  list=kinds.map((species,i)=>({
   id:'bug'+i,habitat:home.id,species,mm:[42,46,110,33][i],habit:i,seed:12345+i*7919,
   mode:'fly',from:flowers[i+1],to:flowers[i+5],t0:link.now(),dur:2400+i*300
  }))
  let turn=0
  tick=()=>{
   const now=link.now()
   list=list.map(b=>{
    while(now>=b.t0+b.dur)b=advance(b,now,[],flowers,()=>true)
    return b
   })
   bugs.live!(list,now)
   bugs.frame!(0)
   if(now>=next){
    const i=turn++%4
    if(i===0)hero.play('gather',.7)
    else remote[i].act=started('gather',now,0)
    next+=800
   }
  }
  next=link.now()
  for(let i=1;i<4;i++)remote[i].tool='net'
 }

 function arena(center:Point){
  trial=encounter(game,'arena1',center)
  const fight=trial
  tick=dt=>{
   const data=fight.data as {enemies:Enemy[];skills:number;attacks:number}
   const e=data.enemies[0]
   const d=distance(hero,e)
   const yaw=heading(hero,distance(hero,center)>1.65?center:e)
   const input:Drive={x:Math.sin(yaw),z:Math.cos(yaw),speed:d>1.25?1:0,slow:false,follow:false}
   if(hero.hp<30)hero.hp=100
   if(!hero.live&&d<2&&stage.time>=next){
    fight.key(fight.cooldown===0?'skill':'attack',input)
    next=stage.time+.85
   }
   fight.tick(dt,input)
   if(!fight.lock&&input.speed){
    hero.yaw=yaw
    stage.move(input.x*dt*3.4,input.z*dt*3.4,fight.ground)
   }
   canvas.dataset.attacks=String(data.attacks)
   canvas.dataset.skills=String(data.skills)
  }
  after=()=>fight.after!(stage.avatar)
 }

 function woods(){
  art=forest(game)
  const view=art
  const players=remote.slice(0,4).map((p,i)=>({
   id:base.seats[i].id,online:true,zone:'town',position:{x:p.x,z:p.z,yaw:p.yaw},
   field:{tool:'weapon',outings:{tracks:clawMarks.map(m=>m.id)}}
  }))
  const world={revision:0,boundary:true,walkable:stage.town!.walkable}
  const room={s:{mode:'free',enabled:{battle:true},pupils:players},closedDistrict:(p:Point)=>stage.ground!.closedAt(p.x,p.z,.26)}
  let now=0
  const sim=server({world,room,layout:()=>({battle:__BATTLE__,closedDistricts:base.closedDistricts}),now:()=>now,random:()=>.5})
  enemies=sim.live(players[0]).enemies
  // 각자 처음 만난 상대를 공격하고 모임 자리까지 걸어온다. 상대 위치는 서버만 갱신한다.
  for(const [i,p] of players.entries()){
   const e=enemies[i]
   p.position={x:e.x,z:e.z+1.1,yaw:Math.PI}
   sim.act.hit(p,{move:'attack',foes:[e.id],yaw:p.position.yaw},now)
  }
  const chase=6000
  for(;now<chase;now+=40){
   for(const [i,p] of players.entries()){
    const q=p.position,d=distance(q,remote[i])
    if(!d)continue
    const u=Math.min(1,.16/d)
    const x=q.x+(remote[i].x-q.x)*u,z=q.z+(remote[i].z-q.z)*u
    if(!world.walkable(x,z,.26)||room.closedDistrict({x,z}))throw Error('새암 숲에서 이동할 자리를 찾을 수 없어요.')
    q.x=x;q.z=z
   }
   sim.tick(now,.04)
  }
  enemies=sim.live(players[0]).enemies
  forestTime=now
  const phases=new Set<string>()
  hero.armed=true
  for(let i=1;i<4;i++)remote[i].tool='weapon'
  // 고정 간격으로 서버의 공격 예고, 돌진, 충격 고리를 진행한다.
  tick=()=>{
   const end=chase+stage.time*1000
   while(now<=end){
    const i=Math.floor((now-chase)/800)%4
    const p=players[i],e=enemies[i]
    if((now-chase)%800===0){
     p.position.yaw=heading(p.position,e)
     if(i===0){
      hero.pointAt(e)
      hero.play('attack',.4)
     }else{
      remote[i].yaw=p.position.yaw
      remote[i].act=started('attack',link.now(),0)
     }
    }
    if((now-chase)%800===200){
     const hit=sim.act.hit(p,{move:'attack',foes:[e.id],yaw:p.position.yaw},now)
     if('hits' in hit&&hit.hits.length){
      view.hit(e.id,now)
      stage.sparks.burst(e,.55,'hit',15,.72)
     }
    }
    sim.tick(now,.04)
    enemies=sim.live(players[0]).enemies
    now+=40
   }
   forestTime=end
   for(const e of enemies)phases.add(e.phase)
   canvas.dataset.phases=[...phases].join(',')
  }
  after=()=>view.draw(enemies,forestTime,false,stage.avatar)
 }

 function start(id:string,center:Point){
  game.playing=true
  link.state={...base,me:{...base.me,zone:'town',sit:false},mode:'free'}
  if(id==='insects')insects()
  if(id==='battle')arena(center)
  if(id==='foes')woods()
 }
 function count(){
  const inside=(p:Point,h:number)=>stage.screen(p.x,h,p.z).inside
  const town=stage.active==='town'
  const people=town?neighbors.children.filter(o=>o.visible&&inside(o.position,.86)).length:0
  const cars=town?stage.town!.traffic!.cars.filter(c=>inside(c,.7+c.y)).length:0
  const insects=list.length?(bugs.inspect!() as (Point & {h:number})[]).filter(b=>inside(b,b.h)):[]
  const foes=trial?(trial.data.enemies as Enemy[]).filter(e=>e.active&&inside(e,.75+e.y)):
   enemies.map(e=>e.plan&&!e.plan.rim?rush(e.plan,forestTime):e).filter(e=>inside(e,.75))
  const positions=[...insects,...foes].map(p=>p.x+','+p.z).join('/')
  if(last&&positions&&positions!==last)moving=true
  last=positions
  if(positions)canvas.dataset.activity=String(moving)
  return [people,cars,insects.length,foes.length]
 }
 return {start,clear,count,frame:(dt:number)=>tick(dt),after:()=>after?.()}
}
