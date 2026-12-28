import type {Region} from '../shared/ground.ts'
import type {Point} from '../../town/map.ts'
import {distance} from '../../activities/life.ts'
import {TAG} from '../shared/tag.ts'

type Role='seeker'|'runner'
type Status='free'|'ice'
export type Player={
 id:string;name?:string;role?:Role;state?:Status;guard?:number;call?:number;away?:boolean
 rescue?:{by:string;progress:number}
 x?:number;z?:number;yaw?:number;move?:boolean
}
export type Round={
 phase:'none'|'invite'|'ready'|'play'|'paused'|'result'
 id?:string;arena?:Region;minutes?:number;joined?:number;needed?:number
 endsAt?:number;startsAt?:number;left?:number
 counts?:{free:number;ice:number;seekers:number};rescues?:number
 last?:{kind:'rescue'|'freeze';by?:string;to:string;at:number}
 winner?:'seekers'|'runners'|'void';reason?:string
}
export type Mine={
 invited?:boolean;joined?:boolean;volunteer?:boolean;role?:Role;state?:Status
 guardUntil?:number;cooldownUntil?:number;callAt?:number;watching?:boolean
 score?:{rescues:number;ms:number}
}
export type Live={players:Player[];left:number}
export type Located=Player & Point
export const located=(p:Player):p is Located=>Number.isFinite(p.x)&&Number.isFinite(p.z)
export const playing=(r:Round)=>r.phase==='ready'||r.phase==='play'||r.phase==='paused'
export const title=(r:Round)=>r.winner==='seekers'?'술래가 이겼어요!':r.winner==='runners'?'도망자가 이겼어요!':r.reason||'경기를 마쳤어요.'
export const seconds=(ms:number)=>Math.max(0,Math.ceil(ms/1000))
export function clock(ms:number){
 const n=seconds(ms)
 return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
}
export function remaining(r:Round,now:number,live?:Live,at=now){
 if(r.phase==='paused')return r.left??live?.left??0
 if(r.phase==='result'||r.phase==='none')return 0
 if(r.phase==='play')return Math.max(0,r.endsAt?r.endsAt-now:(live?.left??0)-Math.max(0,now-at))
 return (r.minutes??3)*60000
}
export function counts(r:Round,players:Player[]){
 if(r.counts)return r.counts
 const runners=players.filter(p=>p.role==='runner')
 const ice=runners.filter(p=>p.state==='ice').length
 return {free:runners.length-ice,ice,seekers:players.filter(p=>p.role==='seeker').length}
}
export function nearest(me:Point,players:Located[],test:(p:Located)=>boolean){
 let best:Located|undefined
 let d=Infinity
 for(const p of players){
  if(!test(p))continue
  const gap=distance(me,p)
  if(gap<d){best=p;d=gap}
 }
 return best
}
export function direction(from:Point,to:Point){
 const x=to.x-from.x,z=to.z-from.z
 const index=Math.round(Math.atan2(x+z,x-z)*4/Math.PI)
 return ['오른쪽','오른쪽 아래','아래','왼쪽 아래','왼쪽','왼쪽 위','위','오른쪽 위'][(index+8)%8]
}
export function pace(me:Mine,boost:boolean){
 return TAG.speed*(me.role==='seeker'?TAG.chase:boost?1.12:1)
}
export function ability(me:Mine){
 if(me.role==='seeker')return {text:'터치!',key:'J',icon:'wave'}
 if(me.state==='ice')return {text:'여기야!',key:'E',icon:'broadcast'}
 return {text:'땡!',key:'E',icon:'star'}
}

// 경기장 꼭짓점을 화면의 가로·세로 축에 투영해 긴 대각선도 한 화면에 담아요.
export function framing(arena:Region,aspect:number,az=Math.PI/4){
 const el=1.02,sin=Math.sin(az),cos=Math.cos(az)
 const right=arena.xy.map(([x,z])=>x*cos-z*sin)
 const depth=arena.xy.map(([x,z])=>x*sin+z*cos)
 const mid=(a:number[])=>(Math.min(...a)+Math.max(...a))/2
 const span=(a:number[])=>Math.max(...a)-Math.min(...a)
 const x=mid(depth)*sin+mid(right)*cos,z=mid(depth)*cos-mid(right)*sin
 const height=Math.max(10,(span(right)+5)/aspect,span(depth)*Math.sin(el)+5)
 return {x,z,az,el,height,width:height*aspect}
}

// 긴 경기장이 화면에 가로로 눕는 방향을 골라요. 게임과 같은 벽면이 보이는 남쪽~동쪽 안에서만 돌려요.
export function facing(arena:Region,aspect:number){
 return [45,30,60,15,75,0,90].map(a=>a*Math.PI/180)
  .reduce((best,az)=>framing(arena,aspect,az).height<framing(arena,aspect,best).height-.5?az:best)
}

// 선수들이 모인 곳으로 다가가되 너무 바짝 붙지는 않아요.
export function crowd(arena:Region,players:{x:number;z:number}[]):Region{
 if(!players.length)return arena
 const xs=players.map(p=>p.x),zs=players.map(p=>p.z)
 const span=(a:number[],least:number):[number,number]=>{
  const low=Math.min(...a)-3,high=Math.max(...a)+3,more=Math.max(0,least-(high-low))/2
  return [low-more,high+more]
 }
 const [x,X]=span(xs,14),[z,Z]=span(zs,14)
 return {...arena,xy:[[x,z],[X,z],[X,Z],[x,Z]]}
}

export class Broadcast{
 private result?:Round
 private until=0
 current(r:Round|undefined,now:number,free:boolean){
  if(!free||r&&r.phase!=='none'&&r.phase!=='result'){
   this.result=undefined
   this.until=0
  }
  if(!free)return
  if(r?.phase==='result'){
   if(!this.result||this.result.id!==r.id)this.until=now+8000
   this.result=r
  }
  if(this.result)return now<this.until?this.result:undefined
  if(r&&r.phase!=='none')return r
 }
}
