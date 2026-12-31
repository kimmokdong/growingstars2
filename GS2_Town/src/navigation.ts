import {plotSites,plotApproach,type PlotSite} from './field/shared/plotSites.ts'
import {discoveries} from './town/playSites'
import {environmentPilot,detailPilot,brookDeck,fullTown,starsRoom,lakeStops,lakeWalks,reachable,drawMap,landmarks,isSouth,trailEnd,type Landmark,type Point} from './town/map'
import {quarterView} from './town/compass'
import {lakeSymbols} from './town/lakePlan'
import {schoolStrip} from './town/pilotSchoolPlan.ts'
import {distance,heading} from './activities/life'
import type {SchoolSpot} from './school'
import type {Item,Student,Zone} from './data'
import {activities} from './data'
import {hatch} from './field/closed'
import type {Area} from './field/shared/ground'
import {closedPlace,openPlace,shadeDistricts,type DistrictState} from './districtGuide'
import {districtAt} from './field/shared/districts'
import {trailMarks,owlClearing} from './field/shared/outings'
export type Geometry={walkable:(x:number,z:number,r?:number)=>boolean}
export type RouteTo=Point&{label:string;key:string;range:number}
export type Travel=Item|PlotSite|`P${number}`|`arena${number}`|`bus${number}`|`Lake${string}`|`trail-${string}`|'sap'|'water'|'garden'|'entrance'|'shelf'|'board'|'desk'|'lab'|'gym'|'aquarium'|'terrarium'|'exit'|'none'
const destinations:Landmark[]=starsRoom?[...landmarks.map(p=>p.id===owlClearing.id?owlClearing:p.id==='battle'?{...p,name:'새암 북쪽 숲',x:-578,z:-362,stop:'bus1'}:p),...lakeStops,...lakeWalks]:landmarks
const trailStops:Landmark[]=starsRoom?[...trailMarks.map(p=>({...p,radius:2.35})),{id:'sap',name:'새암 수액 나무',x:-569,z:-163.65,radius:1.35,stop:'bus1'}]:[]
const mapMarks=fullTown?[...destinations,brookDeck]:destinations
export const place=(id:string):Landmark=>(destinations.find(p=>p.id===id)??trailStops.find(p=>p.id===id)??plotSites.find(p=>p.id===id))!
export const stops=destinations.filter(p=>p.id.startsWith('bus')&&(!starsRoom||p.id!=='bus6'))
const stopDistricts=new Map(stops.map(b=>[b,districtAt(b.x,b.z)]))
export const badges=destinations.filter(p=>p.id.startsWith('arena'))
export const forActivity=(option:string):Item|undefined=>option==='garden'||option==='sap'||plotSites.some(p=>p.id===option)?'life':option==='water'?'fish':option.startsWith('arena')?'battle':option.startsWith('P')||option.startsWith('trail-')?'explore':
 ['life','quest','battle','explore','fish'].includes(option)?option as Item:undefined
export function nearestBus(p:Point,s?:DistrictState){
 // 바람개비언덕 등에서는 큰길 건너 정류장이 더 가깝게 보이므로 같은 권역의 정류장을 우선한다.
 const district=starsRoom?districtAt(p.x,p.z):undefined
 const open=stops.filter(b=>openPlace(s,b)&&isSouth(b)===isSouth(p))
 const local=district&&open.filter(b=>stopDistricts.get(b)===district)
 const list=local?.length?local:open
 return list.length?list.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b):place('bus0')
}
export const closedGoal=(s:DistrictState,id:string)=>closedPlace(s,place(id))
export const outside=(zone:Zone)=>zone==='yard'||zone==='town'
// 동쪽 호숫가는 큰길과 수면을 우회해야 한다. 직접 보행 안내가 가능한 구간끼리만 연결한다.
const shuttleOnly=(a:Landmark,b:Landmark,s:DistrictState)=>isSouth(a)!==isSouth(b)||(a.id==='bus8')!==(b.id==='bus8')||
 // 학교와 호수공원 서쪽을 잇는 육교는 오름공원 구역을 지난다.
 (!!s.closedDistricts?.includes('oreum')&&(a.id==='bus7')!==(b.id==='bus7'))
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
 const step=.12,half=Math.max(78,Math.ceil(Math.max(Math.abs(start.x),Math.abs(start.z),Math.abs(goal.x),Math.abs(goal.z))/step)+17)
 const span=half*2+1,n=span*span
 const center=(n-1)/2
 const prev=new Int32Array(n).fill(-1),dist=new Float32Array(n).fill(Infinity)
 const point=(i:number)=>({x:(i%span-half)*step,z:(Math.floor(i/span)-half)*step})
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
   if(k<0||k>=n||prev[k]!==-1||Math.abs(k%span-i%span)>1)continue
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
  if(/^(P|Lake|arena|bus)/.test(option)&&!reachable(place(option)))option='none'
  this.option=option;this.chosen='';this.probe='';this.avoided=''
  this.reset()
 }
 reset(){this.key='';this.target=null;this.path=[];this.lastTime=-1;this.stuck=0}
 districtsChanged(s:DistrictState){
  const closed=closedGoal(s,this.option)
  const {busFrom,busTo,target}=this
  this.set(closed?'none':this.option)
  if(closed)return closed
  if(target?.key==='litter'&&!closedPlace(s,target))this.target=target
  // 정류장 창을 열어 둔 사이 다른 권역이 닫혀도 유효한 환승 목적지는 유지한다.
  if(busFrom&&busTo&&openPlace(s,busFrom)&&openPlace(s,busTo)){
   this.busFrom=busFrom;this.busTo=busTo;this.shuttleRequired=shuttleOnly(busFrom,busTo,s)
  }
 }
 indoor(zone:Zone,spots:SchoolSpot[],p:Point,seat:Point,s:Student):RouteTo|null{
  let action=this.option
  if(s.mode==='recall')action='desk'
  if(action==='none')return null
  if(zone==='class'&&s.mode==='lesson'&&!['shelf','desk','board'].includes(action))action='board'
  const goal=(a:SchoolSpot,label:string,key:string,dest:Point=a)=>({x:dest.x,z:dest.z,label,key,range:.265})
  if(zone==='class'){
   if(action==='desk'||action==='entrance')return {...seat,label:'내 책상',key:'desk',range:.17}
   if(action==='aquarium'||action==='terrarium'){
    const spot=spots.find(s=>s.kind===action)!
    return {...goal(spot,spot.label,action,spot.spawn),range:.115}
   }
   if(action==='shelf'||action==='board'){
    const spot=spots.find(s=>s.kind===action)!
    return goal(spot,spot.label,action,{x:spot.x+(action==='shelf'?.7:0),z:spot.z+(action==='board'?.85:0)})
   }
  }
  if(zone==='gym'||zone==='lab'){
   if(action===zone)return null
   const exit=spots.find(s=>s.to==='hall')!
   return goal(exit,exit.label,'hall',exit.spawn)
  }
  if(zone==='hall'&&(action==='lab'||action==='gym')){
   const door=spots.find(s=>s.to===action)!
   return goal(door,door.label,action,door.spawn)
  }
  if(zone==='hall'&&!['shelf','board','desk','entrance','aquarium','terrarium'].includes(action)){
   const spot=spots.find(s=>s.kind==='yard')!
   return goal(spot,'학교 현관','yard',spot.spawn)
  }
  const doors=spots.filter(s=>s.kind==='door'&&(zone==='class'||s.to==='class'))
  if(!doors.length)return null
  const preferred=this.chosen||String(doors.sort((a,b)=>distance(a,p)-distance(b,p))[0].index)
  this.chosen=preferred
  const dest=doors.find(s=>String(s.index)===preferred)??doors[0]
  return goal(dest,zone==='class'?'복도 문':'우리 교실로','door'+dest.index,dest.spawn)
 }
 busFrom?:Landmark
 busTo?:Landmark
 private shuttleRequired=false
 onFoot=false
 get canWalk(){
  return !!this.busFrom&&!!this.busTo&&!this.shuttleRequired
 }
 walkInstead(){
   if(this.canWalk){this.onFoot=true;this.busFrom=this.busTo=undefined;this.reset()}
 }
 private via(p:Point,goal:Landmark,s:Student):RouteTo|null{
   const via=place(goal.stop??'bus0')
   if(!openPlace(s,via))return null
   const start=nearestBus(p,s)
   const separation=shuttleOnly(start,via,s)
   // 같은 동네의 연속 흔적은 걸어서 잇는다. 둔치에서 정류장으로 되돌아가지 않는다.
   if(goal.id.startsWith('trail-')&&!separation&&districtAt(p.x,p.z)?.id===districtAt(goal.x,goal.z)?.id)return null
   if(start.id!==via.id&&(separation||!this.onFoot&&distance(p,goal)>distance(p,start)+distance(goal,via)+110)){
     this.busFrom=start;this.busTo=via;this.shuttleRequired=separation
     return {...start,label:start.name+' 정류장',key:start.id,range:1.15}
   }
   return null
 }
 outdoor(p:Point,s:Student,town:{route:(from:Point,to:Point)=>Point[]}):RouteTo|null{
   const action=this.option
   this.busFrom=this.busTo=undefined
   if(action==='none'||s.me.activity)return null
   if(s.mode!=='free'||['shelf','desk','entrance','board','lab','gym','aquarium','terrarium'].includes(action)){
     const door=place('entrance')
     return this.via(p,door,s)??{...door,label:'학교 현관',key:'entrance',range:door.radius-.33}
   }
   if(action==='farm'||action==='tap'||action==='toolshed'){
     const mark=place(action)
     const target=action==='farm'?plotApproach(s.me.id):mark
     if(!target)return null
     const site={...mark,...target}
     return this.via(p,site,s)??{...site,label:site.name,key:action,range:.32}
   }
   if(action==='garden'){
     // 화단과 정원사 사이를 가로지르지 않도록 산책로 쪽에서 멈춘다.
     const bed={...place('life'),x:63.1,z:27}
     return this.via(p,bed,s)??{...bed,key:'garden',range:.45,label:'우리 반 정원'}
   }
   if(action==='explore'||action.startsWith('P')){
     const options=(action==='explore'?explorePlaces:[place(action)]).filter(l=>openPlace(s,l))
     if(!options.length)return null
     const hidden=options.filter(l=>!s.me.photos[l.id])
     const pool=hidden.length?hidden:options
     let search=pool.find(l=>l.id===this.probe)
     if(!search){
       search=pool.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b)
       this.probe=search.id;this.avoided=''
       this.reach=trailEnd(search,p)
     }
     const link=this.via(p,search,s)
     if(link)return link
     if(!hidden.length)return {...search,label:search.name,key:search.id,range:2.15}
     if(distance(this.reach,p)<.22||distance(search,p)<8||this.avoided===search.id){
       this.avoided=search.id
       return null
     }
     return {...this.reach,label:search.trail?'풍경 근처 산책길':'놀이터 근처 산책길',key:'trail'+search.id,range:.15}
   }
   const k=action==='exit'?'gate':action==='fish'?'water':action,mark=place(k)
   if(fullTown&&action==='fish'&&openPlace(s,brookDeck)&&(!openPlace(s,mark)||distance(p,brookDeck)<distance(p,mark))){
     return this.via(p,brookDeck,s)??{...brookDeck,label:'실개천 낚시',key:'brook',range:.65}
   }
   if(!openPlace(s,mark))return null
   const label=k==='gate'?'교문':action==='battle'&&starsRoom?mark.name:activities[action as Item]??mark.name
   return this.via(p,mark,s)??{...mark,label,key:k,range:k==='life'?2.7:k==='gate'?.4:k==='water'?.85:k==='sap'?.5:1.4}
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
    // 교문에서 현관으로 오는 학생에게 관중석 안쪽 지름길 대신 점자판의 꺾임을 안내한다.
    // 각 구간도 일반 보행 경로로 검사한다. 교사가 막은 구역이나 임시 장애물은 우회한다.
    if(starsRoom&&dest.key==='entrance'&&p.x> -7.9&&p.x<54&&p.z>-.4&&p.z<6.1){
      const turns=schoolStrip.slice(1,-1).filter(([x])=>x<p.x-.21).map(([x,z])=>({x,z}))
      const path:Point[]=[]
      let from=p
      for(const to of [...turns,dest]){
        const n=Math.ceil(distance(from,to)/11),start=from
        for(let i=1;i<=n;i++){
          const q={x:start.x+(to.x-start.x)*i/n,z:start.z+(to.z-start.z)*i/n}
          const part=calc(from,q)
          if(!part.length)break
          path.push(...part)
          from=q
        }
        if(!eq(from,to))break
      }
      this.path=(eq(from,dest)?path:calc(p,dest)).filter(pt=>!eq(pt,p))
    }else this.path=calc(p,dest).filter(pt=>!eq(pt,p))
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
 bus1:[0,3],bus2:[0,3],bus3:[-1,-3],bus4:[0,3],bus5:[0,3],bus6:[1,-3],bus7:[0,3]
}
export function mapView(c:CanvasRenderingContext2D,p:Point,yaw:number,meters:number,mini:boolean,s:Student,nav:Navigator,closed:Area[]=[],view=quarterView){
 const near=nearestBus(p,s)
 const central=Math.max(Math.abs(p.x),Math.abs(p.z))<168
 const origin=mini?p:central?{x:0,z:-6}:distance(p,near)>210?p:near
 if(!mini)meters=central?386:origin===p?292:Math.min(meters,Math.max(287,distance(p,origin)*2.46,near.id==='bus6'?498:0))
 const size=c.canvas.width,k=size/meters,a=mini?view.z:1,b=mini?view.x:0
 const xy=(v:Point)=>({x:size/2+k*((v.x-origin.x)*a-(v.z-origin.z)*b),y:size/2+k*((v.x-origin.x)*b+(v.z-origin.z)*a)})
 c.save()
 if(mini&&view.az){c.translate(size/2,size/2);c.rotate(view.az);c.translate(-.715*size,-.715*size);drawMap(c,p,size*1.43,meters*1.43)}
 else drawMap(c,origin,size,meters)
 c.restore()
 shadeDistricts(c,s,xy)
 hatch(c,closed,xy)
 const radius=size*(mini?.038:.012)
 if(nav.path.length){
   c.beginPath();c.moveTo(xy(p).x,xy(p).y)
   for(const pt of nav.path){const z=xy(pt);c.lineTo(z.x,z.y)}
   c.lineWidth=radius*1.1;c.strokeStyle='#fffaf1';c.stroke()
   c.lineWidth=radius*.68;c.strokeStyle='#197657';c.stroke()
 }
 const h=xy(p)
 const lakeFont=mini?0:Math.max(size*.033,12*size/(c.canvas.clientWidth||size))
 for(const mark of mapMarks){
   if(!openPlace(s,mark))continue
   if(mark.id.startsWith('P')&&!s.me.photos[mark.id])continue
   if(!mini&&mark.id.startsWith('bus')&&!central&&mark.id!==near.id)continue
   const lake=detailPilot?lakeSymbols[mark.id]:undefined
   const m=xy(lake??mark)
   if(m.x<-80||m.y<-80||m.x>size+80||m.y>size+80)continue
   const color=mark.id==='life'?'#409755':mark.id==='quest'?'#d6862d':mark.id==='battle'||mark.id.startsWith('arena')?'#8d62c7':mark.id.startsWith('P')||mark.id==='water'?'#2179c1':mark.id.startsWith('bus')?'#da772f':'#367b75'
   // 명소에 도착하면 내 화살표 아래의 표식만 감춘다.
   if(!lake||Math.hypot(m.x-h.x,m.y-h.y)>radius*2.9){
    c.beginPath();c.arc(m.x,m.y,lake?radius*1.38:radius,0,Math.PI*2);c.fillStyle=lake?.color??color;c.fill()
    c.lineWidth=radius*.3;c.strokeStyle='#fffefa';c.stroke()
    if(lake){
     c.beginPath()
     for(let i=0;i<8;i++){
      const r=radius*(i%2?.37:1)
      c.lineTo(m.x+Math.cos(i*Math.PI/4)*r,m.y+Math.sin(i*Math.PI/4)*r)
     }
     c.closePath();c.fillStyle='#fff8d8';c.fill()
    }
   }
   if(!mini){
    if(m.x<0||m.y<0||m.x>=size||m.y>=size)continue
    const font=lake||mark.id==='bus7'||mark.id==='bus8'?lakeFont:size*.033
    c.font='normal '+font+'px Jua, sans-serif';c.textAlign='center';c.textBaseline='middle'
    const label=mark.id.startsWith('bus')?'정류장':lake?.label??activities[mark.id as Item]??mark.name
    const [a,b]=labelOffsets[mark.id]??[0,lake?-4.6:3.2]
    const width=c.measureText(label).width/2+radius
    const lx=Math.min(size-width,Math.max(width,m.x+radius*a))
    const ly=Math.min(size-font*.64,Math.max(font*.64,m.y+radius*b+Math.sign(b)*(font-size*.033)*.6))
    c.strokeStyle='#fffdf2';c.lineWidth=font*.265;c.lineJoin='round';c.strokeText(label,lx,ly)
    c.fillStyle='#163d35';c.fillText(label,lx,ly)
   }
 }
 c.save();c.translate(h.x,h.y);c.rotate(-yaw+(mini?view.az:0));c.scale(radius,radius)
 c.beginPath();c.moveTo(0,1.55);c.lineTo(-1.03,-1);c.lineTo(0,-.63);c.lineTo(1.03,-1);c.closePath()
 c.lineJoin='round';c.strokeStyle='white';c.lineWidth=.52;c.stroke();c.fillStyle='#ed6046';c.fill();c.restore()
}
