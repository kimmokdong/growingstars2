import {riseAt} from '../town/terrain.ts'
import {CircleGeometry,Group,RingGeometry} from 'three'
import {disposeAll,flat,mesh} from '../activities/art.ts'
import type {Game} from '../game'
import type {FieldModule,FieldPlay} from './index'
import {createBug} from './bugs/model.ts'
import {plants} from './bugs/plants.ts'
import {bugArt,bugChoices} from './bugs/view.ts'
import {aimAt,capacity,contact,distance,habits,mouth,position,recovery,species,type Bug,type Segment} from './shared/bugs.ts'
import type {Habitat} from './shared/ground.ts'

type Catch={bug:Bug;previous:number;first:boolean;fresh:boolean;patterns:number}
function marker(root:Group){
 const arc=1.1,start=Math.PI/2-arc/2
 const floor=mesh(root,new CircleGeometry(1.68,32,start,arc),flat('#ffe58a',.19))
 const edge=mesh(root,new RingGeometry(1.65,1.68,32,1,start,arc),flat('#fff6c5',.77))
 const ready=mesh(root,new RingGeometry(1.57,1.68,32,1,start,arc),flat('#ffcc37'))
 for(const part of [floor,edge,ready])part.rotation.x=-Math.PI/2
 return {edge,ready}
}

export function create(game:Game,field:FieldPlay):FieldModule{
 const {stage,hero,link,fx}=game
 const root=new Group(),fan=new Group()
 const {edge,ready}=marker(fan)
 const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 const models=new Map<string,ReturnType<typeof createBug>>()
 const tips=new Map<string,number>()
 let list:Segment[]=[],homes:Habitat[]=[],plantsInView:ReturnType<typeof plants>[]=[]
 let swing=-Infinity,hold=0,show:ReturnType<typeof createBug>|undefined
 let seen=0
 root.visible=false
 stage.scene.add(root)
 root.add(fan)
 function clear(){
  root.visible=false
  list=[]
  for(const model of models.values())model.dispose()
  models.clear()
  show?.dispose();show=undefined
  swing=-Infinity;hold=0
  tips.clear()
 }
 function failed(reason:string){
  const n=tips.get(reason)??0
  if(n>=3)return
  tips.set(reason,n+1)
  game.say(reason)
 }
 function success({bug,previous,first,fresh,patterns}:Catch){
  const info=species[bug.species],size=bug.mm+'mm'
  const record=previous?'이번 '+size+' · 내 최고 '+previous+'mm'+(bug.mm>previous?' → 새 기록!':''):'첫 발견 · '+size
  const title=info.name+' · '+info.patterns[bug.pattern]+(fresh?' · 무늬 '+patterns+'/4':'')
  const body=[record,habits[bug.habit]+' · '+bug.place,first?info.note:''].filter(Boolean).join('\n')
  field.card({key:bug.id,bug,title,body,art:bugArt(bug),actions:bugChoices(bug,!!field.modules.terrarium.donate)})
  fx.play('catch')
  const tip=mouth(hero)
  stage.sparks.burst(tip,1,'gold',22,.78)
  game.float(bug.mm>previous&&previous?'새 기록! '+size:size,tip)
  show?.dispose()
  show=createBug(bug.species,bug.pattern,bug.mm)
  show.root.scale.multiplyScalar(.68)
  root.add(show.root)
  hold=link.now()+70
 }
 function send(){
  const at=link.now()
  if(hero.live||at-swing<recovery)return
  if(game.me.field?.bugs?.box.length>=capacity)return failed('곤충통이 가득 찼어요. 가방에서 친구를 놓아줘요.')
  if(!game.s.enabled.life)return failed('지금은 곤충들이 쉬고 있어요.')
  swing=at
  const {x,z,yaw}=hero
  hero.play('gather',.7)
  fx.play('swing')
  stage.sparks.burst(mouth(hero),.8,'leaf',5,.35)
  void field.act('swing',{x,z,yaw,at}).then(result=>{
   if(swing===at&&!result.ok)failed(result.reason??'한 번 더 휘둘러 봐요.')
  })
 }
 function inspect(){
  const now=link.now()
  return list.map(b=>({...b,...position(b,now),hit:aimAt([b],hero,now+contact)!==undefined}))
 }
 return {
  inspect,
  sync(s,old){
   const next=s.field?.bugs?.habitats??[]
   if(JSON.stringify(homes)!==JSON.stringify(next)){
    for(const p of plantsInView)p.dispose()
    homes=next
    plantsInView=homes.map(h=>plants(h,()=>stage.town?.oak))
    for(const p of plantsInView)root.add(p.root)
   }
   const last=s.me.field?.bugs?.last
   if(old?.me.field?.bugs?.last?.bug&&!last)field.hud.clear()
   if(old?.me.activity?.id!==s.me.activity?.id&&s.me.activity)clear()
   if(!old||!last||last.swing===seen||last.swing!==swing)return
   seen=last.swing
   if(last.ok)success(last)
   else failed(last.reason)
  },
  live(data){list=data??[]},
  intent(a){
   if(!field.town||field.tool!=='net'||a!=='attack')return false
   send()
   return true
  },
  note(){
   if(!field.town||field.tool==='finder'||!game.s.enabled.life||!homes.some(h=>Math.hypot(hero.x-h.center[0],hero.z-h.center[1])<h.r+3))return
   if(field.tool!=='net')return '잠자리채를 들어요. 숫자 2나 채 버튼을 눌러요.'
   if(game.me.field?.bugs?.box.length>=capacity)return '곤충통이 가득 찼어요. 가방에서 친구를 놓아줘요.'
   if(ready.visible)return '지금이에요! J나 휘두르기 버튼을 눌러요.'
   const b=list.find(b=>distance(position(b,link.now()),hero)<3)
   if(b?.species==='hopper')return '메뚜기가 바라보는 쪽에서 기다려요.'
   if(b?.species==='stag')return '살금살금 걸어서 같은 쪽에서 잡아요.'
   return '다음 꽃 옆에서 기다려요. 꽃이 살짝 흔들려요.'
  },
  frame(){
   root.visible=game.zone==='town'&&stage.active==='town'
   if(!root.visible)return
   const now=link.now()
   for(const p of plantsInView)p.frame(hero,list,now,still)
   for(const [id,model] of models)if(!list.some(b=>b.id===id)){
    model.dispose();models.delete(id)
   }
   for(const b of list){
    const p=position(b,now)
    let model=models.get(b.id)
    if(!model){
     model=createBug(b.species,b.pattern,b.mm)
     root.add(model.root)
     models.set(b.id,model)
    }
    model.root.visible=distance(hero,p)<20
    if(!model.root.visible)continue
    model.root.position.set(p.x,p.h+riseAt(p.x,p.z),p.z)
    model.root.rotation.set(b.tree?-Math.PI/2:0,p.yaw,0,'YXZ')
    model.pose({t:now/1000,mode:p.mode,phase:p.phase})
   }
   fan.visible=field.town&&field.tool==='net'&&game.s.enabled.life
   if(fan.visible){
    fan.position.set(hero.x,.063+riseAt(hero.x,hero.z),hero.z)
    fan.rotation.y=hero.yaw
    ready.visible=!!aimAt(list,hero,now+contact)
    edge.visible=!ready.visible
   }else ready.visible=false
   if(now<hold&&hero.action==='gather')hero.elapsed=.2
   if(show&&now>Math.max(hold+220,swing+recovery)){show.dispose();show=undefined}
  },
  after(avatar){
   if(!show||!avatar.net)return
   const now=link.now()
   show.pose({t:now/1000,mode:'fly'})
   if(show.root.parent!==avatar.net)avatar.net.add(show.root)
   show.root.position.set(0,.075,.876)
  },
  clear,
  dispose(){clear();disposeAll(root)}
 }
}
