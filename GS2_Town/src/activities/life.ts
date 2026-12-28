export interface Place{x:number;z:number}
export type Critter=Place&{kind:0|1;angle:number;landed:boolean;h:number;wing:number;home:Place;next:Place;phase:'rest'|'fly'|'startle';age:number;index:number;period:number}
export const distance=(a:Place,b:Place)=>Math.hypot(b.x-a.x,b.z-a.z)
export const heading=(a:Place,b:Place)=>Math.atan2(b.x-a.x,b.z-a.z)
export const difference=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export class Meadow{
 readonly flowers:Place[]
 bugs:Critter[]
 time=0
 caught:0|1|null=null
 constructor(center:Place){
  this.flowers=[[0,0],[1.55,-.8],[1.36,1.47],[-1.48,1.08],[-1.53,-1.24],[.22,-2.01],[-.12,2.03]].map(([dx,dz])=>({x:center.x+dx,z:center.z+dz}))
  this.bugs=([0,1]as const).map(kind=>{
    const index=kind?3:0,p=this.flowers[index]
    return {...p,index,kind,home:p,next:p,h:.35,angle:kind?1.65:-.72,wing:.38,age:0,landed:true,phase:'rest',period:kind?2.5:3.55}
  })
  this.fly(this.bugs[1],false)
 }
 private fly(b:Critter,fast:boolean){
  b.index=(b.index+(b.kind?3:2))%this.flowers.length
  if(this.bugs.some(q=>q!==b&&q.index===b.index))b.index=(b.index+1)%this.flowers.length
  b.home={x:b.x,z:b.z};b.next=this.flowers[b.index]
  b.landed=false;b.angle=heading(b,b.next);b.phase=fast?'startle':'fly';b.age=0;b.period=fast?1.13:b.kind?1.55:2.25
 }
 tick(dt:number,pos:Place,speed:number){
  this.time+=dt
  for(const b of this.bugs){
   b.age+=dt
   if(b.landed){
    if(b.age>b.period||(speed>2.65&&distance(pos,b)<1.58))this.fly(b,true)
   }else{
    const u=Math.min(1,b.age/b.period),t=u*u*(3-2*u),wave=Math.sin(u*Math.PI)
    const lateral=wave*(b.kind?.42*Math.sin(u*9):.63)
    b.x=b.home.x+(b.next.x-b.home.x)*t+Math.cos(b.angle)*lateral
    b.z=b.home.z+(b.next.z-b.home.z)*t-Math.sin(b.angle)*lateral
    b.h=.35+wave*((b.kind?.53:.82)+.10*Math.sin(4*Math.PI*t))
    if(u>=1){
      b.x=b.next.x;b.z=b.next.z;b.age=0;b.landed=true;b.period=b.kind?2.33:3.61;b.phase='rest';b.angle+=.76
    }
   }
   b.wing=b.landed?.27+.12*Math.sin(this.time*4.5):.35+.76*Math.abs(Math.sin(this.time*(b.kind?29:18)))
  }
 }
 closest(pos:Place,yaw:number){
  const score=(b:Critter)=>distance(pos,b)+Math.abs(difference(yaw,heading(pos,b)))*.34+(b.landed?0:.45)
  return score(this.bugs[0])<score(this.bugs[1])?this.bugs[0]:this.bugs[1]
 }
 attempt(pos:Place,yaw:number,speed:number){
  const b=this.closest(pos,yaw),d=distance(pos,b)
  const reason=d>1.68?'두 걸음만 더 가까이 가 보세요.':!b.landed?'꽃에 내려앉을 때를 기다려요.':speed>2.65?'살금살금 다가가 보세요.':d>.21&&Math.abs(difference(yaw,heading(pos,b)))>1.12?'곤충 쪽으로 몸을 돌려요.':''
  if(reason){if(d<1.78&&b.landed)this.fly(b,true);return {ok:false,reason,kind:b.kind}}
  this.caught=b.kind
  return {ok:true,reason:'',kind:b.kind}
 }
}
