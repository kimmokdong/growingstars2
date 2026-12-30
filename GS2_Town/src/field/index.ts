import type {Avatar,Tool} from '../avatar/options.ts'
import type {Intent} from '../controls.ts'
import type {Student} from '../data.ts'
import type {Bug} from './shared/bugs.ts'
import type {Drive,Game,Prompt} from '../game.ts'
import {FieldHUD,type FieldCard} from './hud.ts'
import {selectedTool,tools} from './motion.ts'
import {request} from './request.ts'
import {Targets,type FieldPrompt} from './targets.ts'
import * as foes from './foes.ts'
import * as bugs from './bugs.ts'
import * as litter from './litter.ts'
import * as finder from './finder.ts'
import * as terrarium from './terrarium.ts'
import * as puzzle from './puzzle.ts'
import * as tag from './tag.ts'
import * as neighborhood from './neighborhood.ts'
import * as outings from './outings.ts'

export type {FieldPrompt,FieldCard}
export interface FieldModule{
 combat?():boolean
 donate?(bug:Bug):void
 inspect?():unknown
 live?(data:any,t:number):void
 sync?(s:Student,old?:Student):void
 frame?(dt:number):void
 tick?(dt:number,drive:Drive):void
 prompt?():FieldPrompt|null
 use?(habitat?:'terrarium'|'aquarium'):void
 intent?(a:Intent,drive:Drive):boolean
 speed?():number|undefined
 lock?():boolean
 note?():string|undefined
 after?(avatar:Avatar):void
 clear?():void
 dispose?():void
}

const registry={foes,bugs,outings,litter,finder,terrarium,puzzle,tag,neighborhood}
type ModuleName=keyof typeof registry

export class FieldPlay{
 readonly hud=new FieldHUD()
 readonly targets=new Targets()
 readonly modules:Record<ModuleName,FieldModule> & {puzzle:ReturnType<typeof puzzle.create>;tag:ReturnType<typeof tag.create>;neighborhood:ReturnType<typeof neighborhood.create>}
 private order:FieldModule[]
 private saving=Promise.resolve()
 private pending=0
 private confirmed:Tool='weapon'
 tool:Tool='weapon'

 readonly game:Game
 constructor(game:Game){
  this.game=game
  this.modules=Object.fromEntries(Object.entries(registry).map(([key,mod])=>[key,mod.create(game,this)])) as typeof this.modules
  this.order=Object.values(this.modules)
  game.link.onField=data=>{
   for(const key of Object.keys(this.modules) as ModuleName[]){
    if(Object.hasOwn(data,key))this.modules[key].live?.(data[key],data.t)
   }
  }
 }
 get town(){
  const g=this.game
  return g.playing&&g.zone==='town'&&g.s.mode==='free'&&!g.active
 }
 get equipped():Tool|undefined{
  return this.game.active==='battle'?'weapon':this.town?this.tool:undefined
 }
 act(type:string,data:Record<string,unknown>){
  if((type==='swing'||type==='focus-plant'||type==='tree-lure'||type==='track-clip')&&this.pending){
   const epoch=this.game.s.epoch
   return this.saving.then(()=>epoch===this.game.s.epoch?request(this.game.link,type,data):{ok:false,reason:'도구를 다시 사용해 봐요.'})
  }
  return request(this.game.link,type,data)
 }
 card(value:FieldCard){this.hud.card(value)}
 ring(value:number,label:string){this.hud.ring(value,label)}
 sync(s:Student,old?:Student){
  if(old&&(old.epoch!==s.epoch||old.me.returnNo!==s.me.returnNo||old.me.zone!==s.me.zone||s.mode!==old.mode))this.clear()
  if(old&&old.epoch!==s.epoch){
   this.pending=0
   this.saving=Promise.resolve()
  }
  if(!this.pending){
   this.confirmed=selectedTool(s.me.field?.tool)
   this.tool=this.confirmed
  }
  for(const m of this.order)m.sync?.(s,old)
  this.refresh()
 }
 refresh(){
  const g=this.game
  if(g.controls&&(!this.town||this.tool!=='net'))g.controls.slow=false
  g.hero.tool=this.equipped
  this.hud.update(this.town,this.tool,!!g.controls?.slow)
  if(g.active){this.targets.clear();this.hud.next(false)}
 }
 select(next:Tool){
  const g=this.game
  if(!g.playing||g.active||g.s.mode!=='free'||g.busy||g.sending)return
  if(g.hero.live&&g.hero.action!=='happy'){g.say('동작이 끝나면 도구를 바꿔요.');return}
  const tool=this.tool===next?'weapon':next
  if(tool===this.tool)return
  this.tool=tool
  this.refresh()
  g.fx.play('select')
  if(this.town)g.stage.sparks.burst(g.hero,1,'gold',7,.5)
  const epoch=g.s.epoch
  this.pending++
  // 빠르게 바꿔도 마지막으로 고른 도구가 서버에 마지막으로 도착한다.
  this.saving=this.saving.then(async()=>{
   if(epoch!==g.s.epoch)return
   const result=await this.act('tool',{tool})
   if(epoch!==g.s.epoch)return
   if(result.ok)this.confirmed=tool
   if(--this.pending)return
   if(!result.ok){
    this.tool=this.confirmed
    this.refresh()
    g.say(result.reason??'도구를 바꾸지 못했어요.')
   }
  })
 }
 target(choices:Prompt[],step=0){
  for(const m of this.order){
   const p=m.prompt?.()
   if(p)choices.push(p)
  }
  const selected=this.targets.choose(this.game.hero,choices,step)
  this.hud.next(this.targets.count>1)
  return selected
 }
 intent(a:Intent,drive:Drive){
  const g=this.game
  if(this.modules.tag.active())return this.modules.tag.intent(a)
  if(this.town){
   if(a==='tool1'||a==='tool2'||a==='tool3'||a==='tool4'){
    this.select(tools[Number(a.slice(4))-1])
    return true
   }
   if(a==='slow'&&this.tool==='net'){
    g.controls.slow=!g.controls.slow
    this.refresh()
    g.fx.play('select')
    return true
   }
  }
  if(a==='interact'||g.s.mode!=='free')return false
  for(const m of this.order)if(m.intent?.(a,drive))return true
  if(!this.town||this.tool==='weapon')return false
  if(a==='attack'&&!g.hero.live){
   const net=this.tool==='net'
   g.hero.play(net?'gather':'tool',net?.7:.42)
   g.fx.play(net?'net':'signal')
   g.stage.sparks.burst(g.hero,1,net?'leaf':'blue',10,.55)
   if(!net)g.float('신호 확인!',g.hero,'#cbffff')
  }
  return a==='attack'||a==='skill'||a==='dodge'||a==='skill2'
 }
 frame(dt:number){
  for(const m of this.order)m.frame?.(dt)
  this.hud.frame(!!this.game.controls?.holding())
 }
 tick(dt:number,drive:Drive){for(const m of this.order)m.tick?.(dt,drive)}
 after(avatar:Avatar){for(const m of this.order)m.after?.(avatar)}
 lock(){return this.order.some(m=>m.lock?.())}
 speed(){
  for(const m of this.order){
   const speed=m.speed?.()
   if(speed!==undefined)return speed
  }
 }
 note(){
  for(const m of this.order){
   const note=m.note?.()
   if(note)return note
  }
 }
 clear(){
  this.targets.clear()
  this.hud.clear()
  if(this.game.controls)this.game.controls.slow=false
  for(const m of this.order)m.clear?.()
 }
 dispose(){
  this.game.link.onField=undefined
  for(const m of this.order)m.dispose?.()
  this.hud.dispose()
 }
}
