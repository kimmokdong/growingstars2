import {discoveries} from './town/playSites'
import {environmentPilot,brookDeck,fullTown,inPlayArea,drawMap,landmarks,isSouth,trailEnd,type Landmark,type Point} from './town/map'
import {quarterView} from './town/compass'
import {distance,heading} from './activities/life'
import type {SchoolSpot} from './school'
import type {Item,Student,Zone} from './data'
import {activities} from './data'
import {hatch} from './field/closed'
import type {Area} from './field/shared/ground'
export type Geometry={walkable:(x:number,z:number,r?:number)=>boolean}
export type RouteTo=Point&{label:string;key:string;range:number}
export type Travel=Item|`P${number}`|`arena${number}`|`bus${number}`|'entrance'|'shelf'|'board'|'desk'|'exit'|'none'
export const place=(id:string)=>landmarks.find(p=>p.id===id)!
export const stops=landmarks.filter(p=>p.id.startsWith('bus'))
export const badges=landmarks.filter(p=>p.id.startsWith('arena'))
export const forActivity=(option:string):Item|undefined=>option.startsWith('arena')?'battle':option.startsWith('P')?'explore':
 ['life','quest','battle','explore','fish'].includes(option)?option as Item:undefined
export function nearestBus(p:Point){
 const list=stops.filter(b=>inPlayArea(b)&&isSouth(b)===isSouth(p))
 return list.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b)
}
export const outside=(zone:Zone)=>zone==='yard'||zone==='town'
export const explorePlaces=landmarks.filter(p=>p.id.startsWith('P')&&p.id!=='P0')
export const observationNotes:Record<string,string>={P1:'동물 흔들기구가 나란히 선 곳',P2:'파란 바닥 위의 공중 놀이길',P3:'민트색 바닥과 그네가 있는 곳',P4:'그물로 만든 오름대가 있는 곳'}
if(environmentPilot)for(const [id,,,,hint] of discoveries)observationNotes[id]=hint
// 마지막 굽이에서 거리를 빼면 그네 뒤나 울타리 쪽에서 길이 끊긴다.
const eq=(a:Point,b:Point)=>distance(a,b)<.025
function line(s:Geometry,a:Point,b:Point,r=.204){
 const n=Math.ceil(distance(a,b)/.067)
 for(let i=1;i<=n;i++)if(!s.walkable(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,r))return false
 return true
}
// 교실·복도에서만 쓰는 짧은 길 찾기. 의자를 당기거나 자리를 바꾸면 현재 배치에서 다시 찾는다.
export function indoorRoute(s:Geometry,start:Point,goal:Point):Point[]{
 if(line(s,start,goal))return [goal]
 const step=.12,span=133,n=span*span
 const center=(n-1)/2
 const prev=new Int32Array(n).fill(-1),dist=new Float32Array(n).fill(Infinity)
 const point=(i:number)=>({x:(i%span-66)*step,z:(Math.floor(i/span)-66)*step})
 let origin=center+Math.round(start.x/step)+span*Math.round(start.z/step)
 let closest=Infinity
 for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
  const i=center+Math.round(start.x/step)+span*Math.round(start.z/step)+x+z*span
  const pos=point(i),d=distance(start,pos)
  if(d<closest&&s.walkable(pos.x,pos.z,.20)&&line(s,start,pos,.195)){closest=d;origin=i}
 }
 const q=[origin];prev[origin]=origin;dist[origin]=0
 let best=origin,score=Infinity
 const offsets=[-1,1,-span,span,-span-1,-span+1,span-1,span+1]
 for(let j=0;j<q.length;j++){
  const i=q[j],p=point(i),d=distance(p,goal)
  if(d<score){score=d;best=i}
  if(d<.14)break
  for(const offset of offsets){
   const k=i+offset
   if(k<0||k>=n||prev[k]!==-1)continue
   const h=point(k)
   if(!s.walkable(h.x,h.z,.2)){prev[k]=-2;continue}
   if(!s.walkable((p.x+h.x)*.5,(p.z+h.z)*.5,.2))continue
   prev[k]=i;dist[k]=dist[i]+1;q.push(k)
  }
 }
 const path:Point[]=[]
 for(let i=best;i!==origin;i=prev[i])path.push(point(i))
 path.reverse()
 if(line(s,point(best),goal,.2))path.push(goal)
 const simple:Point[]=[]
 let from=start
 for(let i=0;i<path.length;){
  let far=i
  for(let j=i+1;j<path.length;j++)if(line(s,from,path[j],.205))far=j
  simple.push(path[far]);from=path[far];i=far+1
 }
 return simple
}
export function nearestSpot(spots:SchoolSpot[],p:Point,yaw:number,mine:number){
 let best:SchoolSpot|undefined,low=Infinity
 for(const s of spots){
  const r=distance(p,s)
  if(r>s.range)continue
  const front=Math.cos(heading(p,s)-yaw)
  const rank=r/s.range-.18*front-(s.kind==='desk'?s.index===mine?.33:0:.38)
  if(rank<low){low=rank;best=s}
 }
 return best
}
export class Navigator{
 path:Point[]=[]
 target:RouteTo|null=null
 option:Travel='life'
 chosen=''
 private oldStart:Point={x:0,z:0}
 private lastTime=-1
 private key=''
 private probe=''
 private stuck=0
 private reach:Point={x:0,z:0}
 private avoided=''
 set(option:Travel){
  this.onFoot=false;this.busTo=undefined;this.busFrom=undefined
  this.option=option;this.chosen='';this.probe='';this.avoided=''
  this.reset()
 }
 reset(){this.key='';this.target=null;this.path=[];this.lastTime=-1;this.stuck=0}
 indoor(zone:Zone,spots:SchoolSpot[],p:Point,seat:Point,s:Student):RouteTo|null{
  let action=this.option
  if(s.mode==='recall')action='desk'
  if(action==='none')return null
  if(zone==='class'&&s.mode==='lesson'&&!['shelf','desk','board'].includes(action))action='board'
  const goal=(a:SchoolSpot,label:string,key:string,dest:Point=a)=>({x:dest.x,z:dest.z,label,key,range:.265})
  if(zone==='class'){
   if(action==='desk'||action==='entrance')return {...seat,label:'내 책상',key:'desk',range:.17}
   if(action==='shelf'||action==='board'){
    const spot=spots.find(s=>s.kind===action)!
    return goal(spot,spot.label,action,{x:spot.x+(action==='shelf'?.7:0),z:spot.z+(action==='board'?.85:0)})
   }
  }
  if(zone==='hall'&&!['shelf','board','desk','entrance'].includes(action)){
   const spot=spots.find(s=>s.kind==='yard')!
   return goal(spot,'학교 현관','yard',spot.spawn)
  }
  const doors=spots.filter(s=>s.kind==='door')
  if(!doors.length)return null
  const preferred=this.chosen||String(doors.sort((a,b)=>distance(a,p)-distance(b,p))[0].index)
  this.chosen=preferred
  const dest=doors.find(s=>String(s.index)===preferred)??doors[0]
  return goal(dest,zone==='class'?'복도 문':'우리 교실로','door'+dest.index,dest.spawn)
 }
 busFrom?:Landmark
 busTo?:Landmark
 onFoot=false
 get canWalk(){
  return !!this.busFrom&&!!this.busTo&&isSouth(this.busFrom)===isSouth(this.busTo)
 }
 walkInstead(){
   if(this.canWalk){this.onFoot=true;this.busFrom=this.busTo=undefined;this.reset()}
 }
 private via(p:Point,goal:Landmark):RouteTo|null{
   const via=place(goal.stop??'bus0')
   const start=nearestBus(p)
   const separation=isSouth(goal)!==isSouth(p)
   if(start.id!==via.id&&(separation||!this.onFoot&&distance(p,goal)>distance(p,start)+distance(goal,via)+110)){
     this.busFrom=start;this.busTo=via
     return {...start,label:start.name+' 정류장',key:start.id,range:1.15}
   }
   return null
 }
 outdoor(p:Point,s:Student,town:{route:(from:Point,to:Point)=>Point[]}):RouteTo|null{
   const action=this.option
   this.busFrom=this.busTo=undefined
   if(action==='none'||s.me.activity)return null
   if(s.mode!=='free'||['shelf','desk','entrance','board'].includes(action)){
     const door=place('entrance')
     return this.via(p,door)??{...door,label:'학교 현관',key:'entrance',range:1.32}
   }
   if(action==='explore'||action.startsWith('P')){
     const options=action==='explore'?explorePlaces.filter(inPlayArea):[place(action)]
     const hidden=options.filter(l=>!s.me.photos[l.id])
     const pool=hidden.length?hidden:options
     let search=pool.find(l=>l.id===this.probe)
     if(!search){
       search=pool.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b)
       this.probe=search.id;this.avoided=''
       this.reach=trailEnd(search,p)
     }
     const link=this.via(p,search)
     if(link)return link
     if(!hidden.length)return {...search,label:search.name,key:search.id,range:2.15}
     if(distance(this.reach,p)<.22||distance(search,p)<8||this.avoided===search.id){
       this.avoided=search.id
       return null
     }
     return {...this.reach,label:search.trail?'풍경 근처 산책길':'놀이터 근처 산책길',key:'trail'+search.id,range:.15}
   }
   const k=action==='exit'?'gate':action==='fish'?'water':action,mark=place(k)
   if(!mark)return null
   if(fullTown&&k==='water'&&distance(p,brookDeck)<distance(p,mark)){
     return this.via(p,brookDeck)??{...brookDeck,label:'실개천 낚시',key:'brook',range:.65}
   }
   const label=k==='gate'?'교문':activities[action as Item]??mark.name
   return this.via(p,mark)??{...mark,label,key:k,range:k==='life'?2.7:k==='gate'?.4:k==='water'?.85:1.4}
 }
 get clue(){return (this.option==='explore'||this.option.startsWith('P'))&&this.avoided&&!this.busTo?place(this.avoided):null}
 update(t:number,p:Point,dest:RouteTo|null,calc:(a:Point,b:Point)=>Point[]){
   this.target=dest
   if(!dest){this.path=[];this.key='';return}
   if(distance(dest,p)<=dest.range){this.key='';this.path=[];return}
   const x=this.path[0]
   let drift=0
   if(x){
    const a=this.oldStart,b=x,d=distance(a,b)||1
    const prop=Math.min(1,Math.max(0,((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/(d*d)))
    drift=Math.hypot(p.x-a.x-prop*(b.x-a.x),p.z-a.z-prop*(b.z-a.z))
   }
   if(dest.key!==this.key||this.lastTime<0||t-this.lastTime>.55&&(drift>.45||!this.path.length||this.stuck>.18)){
    this.path=calc(p,dest).filter(pt=>!eq(pt,p))
    this.oldStart={...p};this.lastTime=t;this.key=dest.key;this.stuck=0
   }
   this.advance(p)
 }
 advance(p:Point){
  while(this.path.length&&distance(p,this.path[0])<.045)this.oldStart=this.path.shift()!
 }
 step(dt:number,moved:number){this.stuck=moved<dt*.2?this.stuck+dt:0}
 remaining(p:Point){
  return this.path.reduce((sum,q,i)=>sum+distance(q,i?this.path[i-1]:p),0)
 }
}
const labelOffsets:Record<string,[number,number]>={
 entrance:[-4.5,-3.5],gate:[8,-2.6],life:[8.9,.16],bus0:[9.8,1.44],battle:[-6.15,3.26],quest:[1.3,3.17],arena1:[1,3],
 P1:[4,3.3],P2:[3.6,-3.5],P3:[0,3.3],P4:[-1,-3.3],P5:[0,-3],P6:[3,-3],P7:[1,3],P8:[-9,-3],P9:[-7,3.9],P10:[0,3.5],P11:[6,-3],
 arena2:[0,3],arena3:[-5,3],arena4:[.6,-3],arena5:[0,3],water:[2,-3.5],
 bus1:[0,3],bus2:[0,3],bus3:[-1,-3],bus4:[0,3],bus5:[0,3],bus6:[1,-3]
}
export function mapView(c:CanvasRenderingContext2D,p:Point,yaw:number,meters:number,mini:boolean,s:Student,nav:Navigator,closed:Area[]=[],view=quarterView){
 const near=nearestBus(p)
 const central=Math.max(Math.abs(p.x),Math.abs(p.z))<168
 const origin=mini?p:central?{x:0,z:-6}:distance(p,near)>210?p:near
 if(!mini)meters=central?386:origin===p?292:Math.min(meters,Math.max(287,distance(p,origin)*2.46,near.id==='bus6'?498:0))
 const size=c.canvas.width,k=size/meters,a=mini?view.z:1,b=mini?view.x:0
 const xy=(v:Point)=>({x:size/2+k*((v.x-origin.x)*a-(v.z-origin.z)*b),y:size/2+k*((v.x-origin.x)*b+(v.z-origin.z)*a)})
 c.save()
 if(mini&&view.az){c.translate(size/2,size/2);c.rotate(view.az);c.translate(-.715*size,-.715*size);drawMap(c,p,size*1.43,meters*1.43)}
 else drawMap(c,origin,size,meters)
 c.restore()
 hatch(c,closed,xy)
 const radius=size*(mini?.038:.012)
 if(nav.path.length){
   c.beginPath();c.moveTo(xy(p).x,xy(p).y)
   for(const pt of nav.path){const z=xy(pt);c.lineTo(z.x,z.y)}
   c.lineWidth=radius*1.1;c.strokeStyle='#fffaf1';c.stroke()
   c.lineWidth=radius*.68;c.strokeStyle='#197657';c.stroke()
 }
 for(const mark of fullTown?[...landmarks,brookDeck]:landmarks){
   if(!inPlayArea(mark))continue
   if(mark.id.startsWith('P')&&!s.me.photos[mark.id])continue
   if(!mini&&mark.id.startsWith('bus')&&!central&&mark.id!==near.id)continue
   const m=xy(mark)
   if(m.x<-80||m.y<-80||m.x>size+80||m.y>size+80)continue
   const color=mark.id==='life'?'#409755':mark.id==='quest'?'#d6862d':mark.id==='battle'||mark.id.startsWith('arena')?'#8d62c7':mark.id.startsWith('P')||mark.id==='water'?'#2179c1':mark.id.startsWith('bus')?'#da772f':'#367b75'
   c.beginPath();c.arc(m.x,m.y,radius,0,Math.PI*2);c.fillStyle=color;c.fill()
   c.lineWidth=radius*.3;c.strokeStyle='#fffefa';c.stroke()
   if(!mini){
    if(m.x<0||m.y<0||m.x>=size||m.y>=size)continue
    c.font='normal '+(size*.033)+'px Jua, sans-serif';c.textAlign='center';c.textBaseline='middle'
    const label=mark.id.startsWith('bus')?'정류장':activities[mark.id as Item]??mark.name
    const [a,b]=labelOffsets[mark.id]??[0,3.2]
    const width=c.measureText(label).width/2+radius
    const lx=Math.min(size-width,Math.max(width,m.x+radius*a))
    const ly=Math.min(size-radius*1.7,Math.max(radius*1.7,m.y+radius*b))
    c.strokeStyle='#fffdf2';c.lineWidth=radius*.73;c.lineJoin='round';c.strokeText(label,lx,ly)
    c.fillStyle='#163d35';c.fillText(label,lx,ly)
   }
 }
 const h=xy(p)
 c.save();c.translate(h.x,h.y);c.rotate(-yaw+(mini?view.az:0));c.scale(radius,radius)
 c.beginPath();c.moveTo(0,1.55);c.lineTo(-1.03,-1);c.lineTo(0,-.63);c.lineTo(1.03,-1);c.closePath()
 c.lineJoin='round';c.strokeStyle='white';c.lineWidth=.52;c.stroke();c.fillStyle='#ed6046';c.fill();c.restore()
}
