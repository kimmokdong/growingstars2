import type {FieldScreen} from './tv-field.ts'
import {Broadcast,type Round} from './field/tag/state.ts'
import {TagView} from './field/tag/view.ts'

let broadcast=new Broadcast()
let round:Round|undefined
let view:TagView|undefined
let parent:HTMLElement|undefined
let id:string|undefined
let time=0
let opened=0

export const tagScreen:FieldScreen & {dispose():void}={
 key:'tag',rank:1000,
 active(s,now){
  if(round?.id!==s.field?.tag?.id&&s.field?.tag?.phase!=='none')opened=s.serverTime
  round=broadcast.current(s.field?.tag,now,s.mode==='free'&&s.program!=='lesson')
  if(view&&(!round||id!==round.id)){
   view.dispose()
   view=undefined
  }
  return !!round?.arena
 },
 mount(el){parent=el},
 update(s,live,now){
  if(!round?.arena||!parent)return
  time=now
  if(!view){
   id=round.id
   view=new TagView(round.arena,()=>time,new URLSearchParams(location.search).has('flat'))
  }
  if(view.root.parentElement!==parent)parent.append(view.root)
  view.update(s,round,live.t>=opened?live.tag:undefined,live.t)
 },
 unmount(){
  view?.detach()
  parent=undefined
 },
 dispose(){
  view?.dispose()
  view=undefined
  parent=undefined
  round=undefined
  broadcast=new Broadcast()
 }
}
