import type {Region} from './ground.ts'
import type {Pair,Point} from '../../town/map.ts'

export const TAG={
 speed:4.7,chase:1.1,reach:1.55,angle:60,rescueReach:1.6,rescueMs:1000,
 guardMs:3000,missMs:700,hitMs:1200,callMs:5000,graceMs:10000,countMs:3000,
 resultMs:6000,min:4,max:24,perSeeker:6
}

export type TagPhase='none'|'invite'|'ready'|'play'|'paused'|'result'
export type TagRole='seeker'|'runner'
export type TagState='free'|'ice'
export type TagWinner='seekers'|'runners'|'void'
export type TagCounts={free:number;ice:number;seekers:number}
export type TagOpen={
 phase:TagPhase;id?:string;arena?:Region;minutes?:number;joined?:number;needed?:number
 endsAt?:number;startsAt?:number;left?:number;counts?:TagCounts;rescues?:number
 last?:{kind:'rescue'|'freeze';by?:string;to:string;at:number}
 winner?:TagWinner;reason?:string
}
export type TagMine={
 invited:boolean;joined:boolean;volunteer:boolean;role?:TagRole;state?:TagState
 guardUntil?:number;cooldownUntil?:number;callAt?:number;watching?:boolean
 score?:{rescues:number;ms:number};boostUntil?:number
}
export type TagPlayer={
 id:string;name:string;role:TagRole;state:TagState;guard?:number;call?:number;away?:boolean
 rescue?:{by:string;progress:number};x?:number;z?:number;yaw?:number;move?:boolean
}
export type TagLive={players:TagPlayer[];left:number}
export type TagPreview={
 ok:boolean;errors:{text:string}[];starts:Pair[];area:number;capacity:number;narrow:number
 blocked:Pair[];isolated:number;arena?:Region
}
export type TagDesk={
 players:{id:string;name:string;role?:TagRole;state:TagState;online:boolean}[]
 history:Record<string,number>;preview?:TagPreview
}

export const seekerCount=(n:number)=>Math.ceil(n/TAG.perSeeker)
export const tagSpeed=(role?:TagRole,boost=false)=>TAG.speed*(role==='seeker'?TAG.chase:boost?1.12:1)
export const rescueProgress=(start:number,now:number)=>Math.max(0,Math.min(1,(now-start)/TAG.rescueMs))

export function chooseSeekers(players:{id:string;volunteer:boolean}[],history:Record<string,number>,previous:Set<string>,count=seekerCount(players.length)){
 return [...players].sort((a,b)=>
  Number(previous.has(a.id))-Number(previous.has(b.id))||
  Number(b.volunteer)-Number(a.volunteer)||
  (history[a.id]??0)-(history[b.id]??0)
 ).slice(0,count).map(p=>p.id)
}

export function touchReason(from:Point,yaw:number,to:Point,clear:(a:Point,b:Point)=>boolean){
 const x=to.x-from.x,z=to.z-from.z,d=Math.hypot(x,z)
 if(d>TAG.reach)return '조금 더 가까이 가요.'
 if(x*Math.sin(yaw)+z*Math.cos(yaw)<d*Math.cos(TAG.angle*Math.PI/180)-1e-9)return '친구 쪽을 바라봐요.'
 if(!clear(from,to))return '벽이 있어요.'
}

export function tagWinner(counts:TagCounts,left:number,away=false):TagWinner|undefined{
 if(away||!counts.seekers)return
 if(!counts.free)return 'seekers'
 if(left<=0)return 'runners'
}
