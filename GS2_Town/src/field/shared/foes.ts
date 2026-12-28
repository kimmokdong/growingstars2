import {insidePoly} from './ground.ts'
import type {Pair,Point} from '../../town/map.ts'

export type Kind='paper'|'clip'
export type Phase='patrol'|'watch'|'alert'|'approach'|'circle'|'signal'|'rush'|'breath'|'shock'|'rest'|'puzzle'|'defeated'
export type Move='attack'|'skill'|'pierce'
export type Plan={
 at:number;start:Point;end:Point;yaw:number;length:number;radius:number
 warning:number;duration:number;damage:number;rim?:Point[]
}
export type Foe=Point & {
 id:string;kind:Kind;hp:number;max:number;phase:Phase;at:number;yaw:number
 target?:string;plan?:Plan;spawn:number;rev:number;ready?:number
}
export type Contact={id:string;at:number;damage:number;evade:boolean;foe:string}
export type Hit={id:number;at:number;foe:string;who:string;damage:number;move:Move;combo:number}
export type Reward=Point & {id:string;at:number;kind:Kind}
export type Live={enemies:Foe[];hits:Hit[];contacts:Contact[];rewards:Reward[];boost:number;safe:number}
export const timing={first:401,second:448,hit:.367,dodge:358,immune:348,dodgeWait:810,skill:818,skillWait:5200,pierce:500,pierceWait:6500}
export const spinRadius=2.78
export const laneRadius=.645
export const rocketLength=3.4
export const rocketHalf=.55
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export const heading=(a:Point,b:Point)=>Math.atan2(b.x-a.x,b.z-a.z)
export const turn=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export const point=({x,z}:Point)=>({x,z})
export const along=(p:Point,yaw:number,d:number)=>({x:p.x+Math.sin(yaw)*d,z:p.z+Math.cos(yaw)*d})
export const fraction=(t:number)=>Math.max(0,Math.min(1,t))
export const restTime=(kind:Kind)=>kind==='clip'?1700:1000
export const baseDamage=(move:Move,combo:number)=>move==='skill'?35:move==='pierce'?30:combo?32:23

// 벽을 만나는 순간 끝점을 고정해 돌진과 연필 로켓이 같은 길을 따라가요.
export function reach(p:Point,yaw:number,limit:number,open:(q:Point)=>boolean){
 let length=0
 const steps=Math.ceil(limit/.08)
 for(let i=1;i<=steps;i++){
  const d=limit*i/steps
  if(!open(along(p,yaw,d)))break
  length=d
 }
 return length
}

export function plan(kind:Kind,origin:Point,yaw:number,at:number,xy:Pair[],walkable:(x:number,z:number,r:number)=>boolean,shock=false):Plan{
 const start=point(origin),clip=kind==='clip'
 const open=(p:Point,r=.22)=>insidePoly(p,xy)&&walkable(p.x,p.z,r)
 if(shock){
  // 막힌 방향만 잘라 낸 부채꼴의 꼭짓점을 그대로 화면과 판정에 써요.
  const rim:Point[]=[]
  for(let i=0;i<96;i++){
   const dir=i*Math.PI/48
   const d=reach(start,dir,3.1,p=>open(p,.04))
   rim.push(along(start,dir,d))
  }
  return {at,start,end:start,yaw,length:0,radius:3.1,warning:950,duration:0,damage:24,rim}
 }
 const side=yaw+Math.PI/2
 const fits=(p:Point,r:number)=>open(p,.42)&&open(along(p,side,r),.04)&&open(along(p,side,-r),.04)
 let radius=laneRadius
 while(radius>.01&&!fits(start,radius))radius=Math.max(0,radius-.025)
 const length=reach(start,yaw,clip?6.5:5,p=>fits(p,radius))
 return {at,start,end:along(start,yaw,length),yaw,length,radius,warning:clip?850:700,duration:length/7.6*1000,damage:clip?20:16}
}

export function travel(p:Plan,now:number){
 return Math.min(p.length,Math.max(0,(now-p.at-p.warning)*.0076))
}
export function position(p:Plan,now:number){
 return along(p.start,p.yaw,travel(p,now))
}
export function contains(p:Plan,q:Point,from=0,to=p.length){
 const dx=q.x-p.start.x,dz=q.z-p.start.z
 if(p.rim){
  if(dx*dx+dz*dz>p.radius*p.radius)return false
  if(!dx&&!dz)return true
  const n=p.rim.length
  const i=Math.floor((Math.atan2(dx,dz)/(Math.PI*2)+1)*n)%n
  const a=p.rim[i],b=p.rim[(i+1)%n]
  if(a.x===b.x&&a.z===b.z)return false
  return (b.x-a.x)*(q.z-a.z)-(b.z-a.z)*(q.x-a.x)<=1e-9
 }
 const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
 const d=dx*s+dz*c
 return d>=from-1e-8&&d<=to+1e-8&&Math.abs(dx*c-dz*s)<=p.radius+1e-8
}

export function strikes(move:Move,origin:Point,yaw:number,q:Point,length=rocketLength,extra=0){
 const d=distance(origin,q)
 if(move==='skill')return d<=spinRadius+extra
 if(move==='attack')return d<=1.535+extra&&(d<=.49+extra||Math.abs(turn(yaw,heading(origin,q)))<=1.083+.2*extra)
 const dx=q.x-origin.x,dz=q.z-origin.z
 const s=Math.sin(yaw),c=Math.cos(yaw)
 const forward=dx*s+dz*c
 return forward>=-extra-1e-8&&forward<=length+extra+1e-8&&Math.abs(dx*c-dz*s)<=rocketHalf+extra+1e-8
}
