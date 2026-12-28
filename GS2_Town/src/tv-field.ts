import type {Public} from './data.ts'
import {tagScreen} from './tv-tag.ts'

export interface FieldScreen{
 key:string
 rank:number
 active(s:Public,now:number):boolean
 mount(el:HTMLElement):void
 update(s:Public,live:Record<string,any>,now:number):void
 unmount():void
}

export const screens:FieldScreen[]=[tagScreen]

export class TVField{
 private current?:FieldScreen
 private live:Record<string,any>={}
 private epoch=''
 private el:HTMLElement
 private main:HTMLElement
 private now?:()=>number
 constructor(el:HTMLElement,main:HTMLElement,now?:()=>number){
  this.el=el
  this.main=main
  this.now=now
 }
 update(s:Public,data?:Record<string,any>){
  if(this.epoch!==s.epoch){
   this.dispose()
   this.epoch=s.epoch
  }
  if(data)Object.assign(this.live,data)
   const now=this.now?.()??s.serverTime
   const allowed=s.mode==='free'&&s.program!=='lesson'&&!s.broadcast
   const candidates=screens.filter(screen=>screen.key==='tag'||s.program==='auto'||screen.key===s.program)
   const active=candidates.filter(screen=>screen.active(s,now))
   const next=allowed?active.sort((a,b)=>b.rank-a.rank)[0]:undefined
  if(next!==this.current){
   this.current?.unmount()
   this.el.replaceChildren()
   this.current=next
   this.el.hidden=!next
   this.main.hidden=!!next
   next?.mount(this.el)
  }
  next?.update(s,this.live,now)
 }
 dispose(){
  this.current?.unmount()
  tagScreen.dispose()
  this.current=undefined
  this.el.replaceChildren()
  this.main.hidden=false
  this.el.hidden=true
  this.live={}
 }
}
