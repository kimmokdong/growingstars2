import type {Garden} from './foliage'
import type {Estate} from './estateYards'
import {inside,random,TAU,segments,type MapData,type Pair} from './map'
import {Space} from './walk'
import {estateLots,inParking} from './parkingPlan'
import {gardenPlots} from './gardenPlots'
import {offset} from './paint'
import {streetPlans,stallSpace,inDrive} from './estateDrive'
import {retiredPlay} from './playSites.ts'
import {estatePavingParts} from './estatePaving'
import {retainPlants,synchronous} from './plantingSteps'

const ground=[0xf1d4ac,0xe5d7bc,0xf1dabb,0xd6d3bb]
const accent=[0xb65e47,0x498485,0xdc923c,0x667fa0]
const ivory=0xfff3d6
const length=(a:Pair,b:Pair)=>Math.hypot(a[0]-b[0],a[1]-b[1])

// 동 사이 휴게마당의 등받이 의자, 목재 그늘막과 열려 있는 중앙 통로.
function terrace(g:Garden,x:number,z:number,r:number,tint:number){
 const a=g.art,p=a.brush(x,z,'solid',62),timber=a.brush(x,z,'schoolwood',62)
 a.brush(x,z,'tile',62).disk(x,-.024,z,r*.95,r*.86,0xe2c9a9,32)
 timber.floor(x,-.021,z-1.4,7.8,4.3,0xc79767)
 for(const s of [-1,1]){
  for(const v of [-3.18,.42]){
   const u=x+s*3.56
   p.post(u,z+v,-.04,2.91,.105,0x425953,8)
   a.walk.solid.dot(u,z+v,.113)
  }
  timber.box(x,2.71,z-1.38+s*1.84,7.64,.19,.16,0x976641)
  const u=x+s*2.68
  timber.box(u,.45,z-1.41,.68,.15,2.56,0xb87547)
  p.box(u+s*.31,.76,z-1.41,.08,.58,2.56,tint)
  for(const k of [-1,1])p.box(u,.18,z-1.41+k,.48,.42,.14,0x495b54)
  a.walk.solid.segment([u,z-2.4],[u,z-.42],.32)
 }
 for(let i=-8;i<=8;i++)timber.box(x+i*.448,2.89,z-1.41,.31,.145,4.36,i%4?tint:ivory)
 for(const side of [-1,1]){
  const u=x+side*2.32,v=z+2.61
  p.post(u,v,-.028,.42,.84,0xc78555,12,1)
  p.post(u,v,.397,.052,.89,0x694f36,12)
  for(let j=0;j<8;j++){
   const t=j*TAU/8
   g.place('low',u+.56*Math.cos(t),v+.56*Math.sin(t),.85,.424,t)
   g.place(j%2?'pink':'lemon',u+.57*Math.cos(t),v+.57*Math.sin(t),.95,.6,t)
  }
  a.walk.solid.dot(u,v,.89)
 }
}

// 원형 놀이마당에 그늘지붕, 미끄럼틀과 징검발판을 둔다.
function playTower(g:Garden,x:number,z:number,r:number,tint:number){
 const a=g.art,p=a.brush(x,z,'solid',58)
 const u=x-1.05,v=z-1.26
 for(const i of [-1,1])for(const j of [-1,1]){
  p.post(u+i*.93,v+j*.83,-.05,3.11,.089,0x376473)
 }
 p.box(u,1.32,v,2.11,.21,1.92,0xc68049)
 p.post(u,v,2.97,.96,1.92,tint,6,.095)
 p.post(u,v,3.88,.26,.175,ivory)
 for(let i=0;i<6;i++){
  p.box(u-i*.27-1.1,1.3-i*.218,v,.32,.22,1.06,i%2?0xf2ac33:0xfed576)
 }
 p.beam([u+.92,1.4,v],[u+3.43,.15,v],1.02,.115,0xfdb847)
 for(const s of [-1,1])p.beam([u+.92,1.58,v+s*.5],[u+3.43,.34,v+s*.5],.102,.29,0xed7450)
 a.walk.solid.segment([u-2.26,v],[u+2.94,v],.95)
 for(let i=-3;i<=3;i++){
  const t=i*.376
  p.post(x+Math.sin(t)*r*.63,z+Math.cos(t)*r*.58,-.034,.26+.083*((i+3)%3),.37,i%2?0x56b7ab:0xf6ba4e,8)
 }
}

// 실제 보행 판정을 한 번 샘플링한다. 정문·마당·현관의 가장 가까운 빈 칸을 차례로
// 기존 길망에 붙인다. 경로 단순화 때에도 구간 전체가 걸을 수 있는지 다시 검사한다.
export const courtyards=synchronous(courtyardParts)
export function* courtyardParts(g:Garden,data:MapData,estates:Estate[],keep:Space){
 const a=g.art,walk=a.walk,paving=new Space(),plots=new Space()
 const paths:[Pair,Pair,number][]=[]
 const stats:{name:string;doors:number;linked:number;meters:number;gardens:number;parkingLinks:number}[]=[]
 const apartments=[],parcels=[]
 for(let j=0;j<data.features.length;j++){
  if((j&255)===0)yield
  const f=data.features[j]
  if(f.layer==='campus'||f.layer==='playground'||f.layer==='pitch')plots.polygon(f.xy,.18)
  if(f.kind==='apartments')apartments.push(f)
  if(f.layer==='parcel'&&f.kind!=='construction')parcels.push(f)
 }
 for(const pad of data.pads)if(pad.id!=='P0')plots.polygon(pad.xy,.72)
 for(const [ix,lot] of estateLots.entries()){
  yield .48+.29*ix/estateLots.length
  const {x:cx,z:cz,town,n}=lot
  const estate=estates.find(e=>e.n===n&&e.town===town)
  const parcel=parcels.find(q=>inside(q.xy,cx,cz))
  if(!estate||!parcel)continue
  const streets=streetPlans[ix]
  if(streets.id!==parcel.id)throw Error(town+n+'단지 필지가 바뀌어 안길을 다시 생성해야 합니다.')
  for(const [p,q,width] of streets.links)paving.segment(p,q,width/2+.59)
  const rand=random(parcel.id),tint=accent[ix%4],buff=ground[ix%4]
  const [l,t,r,b]=parcel.bounds,step=2.5
  const cols=Math.ceil((r-l)/step)+3,rows=Math.ceil((b-t)/step)+3
  const count=cols*rows,free=new Uint8Array(count),net=new Uint8Array(count),parent=new Int32Array(count),queue=new Int32Array(count)
  // 격자 축 좌표만 보관한다. 탐색 중 이웃을 확인할 때마다 좌표 배열 두 개를 만들지 않는다.
  const xs=Array.from({length:cols},(_,i)=>l+(i-1)*step)
  const zs=Array.from({length:rows},(_,i)=>t+(i-1)*step)
  const point=(i:number):Pair=>[xs[i%cols],zs[Math.floor(i/cols)]]
  // 18개 공원 중 이 단지의 보행 격자에 닿는 곳만 대조한다.
  const gardens=Object.values(gardenPlots).filter(([,u,v,h])=>u+h+1>=l&&u-h-1<=r&&v+h+1>=t&&v-h-1<=b)
  const inLot=(x:number,z:number)=>{
   if(!inside(parcel.xy,x,z))return false
   for(const [,u,v,h] of gardens)if((u-x)**2+(v-z)**2<(h+.6)**2)return false
   return true
  }
  const allowed=(x:number,z:number,h:number)=>inLot(x,z)&&!plots.contains(x,z,h)&&!stallSpace.contains(x,z,h)&&!keep.contains(x,z,h)&&walk.walkable(x,z,h)
  // 단지 밖과 먼 빈 땅까지 모두 검사하는 대신, 탐색이 실제로 닿은 칸만 한 번 판정한다.
  const isFree=(i:number)=>{
   if(i<0||i>=count)return false
   if(!free[i]){
    const x=xs[i%cols],z=zs[Math.floor(i/cols)]
    free[i]=x>=l&&x<=r&&z>=t&&z<=b&&allowed(x,z,.86)?1:2
   }
   return free[i]===1
  }
  const open=(a:Pair,b:Pair,h:number,first=0)=>{
   const n=Math.ceil(length(a,b)/.68)
   for(let j=first;j<=n;j++){
    const f=n?j/n:0
    if(!allowed(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,h))return false
   }
   return true
  }
  const near=(p:Pair,limit=6)=>{
   if(!allowed(p[0],p[1],.43))return -1
   let best=limit,id=-1
   const i=Math.round((p[0]-l)/step)+1+(Math.round((p[1]-t)/step)+1)*cols
   const radius=Math.ceil(limit/step)
   for(let m=-radius;m<=radius;m++)for(let k=-radius;k<=radius;k++){
    const j=i+m+k*cols
    if(j<0||j>=count||free[j]===2)continue
    const x=xs[j%cols],z=zs[Math.floor(j/cols)]
    if(Math.abs(p[0]-x)>=best||Math.abs(p[1]-z)>=best)continue
    const d=Math.hypot(p[0]-x,p[1]-z)
    if(d<best&&isFree(j)&&open(p,[x,z],.43,1)){id=j;best=d}
   }
   return id
  }
  const doors=a.lobbies.filter(d=>inLot(...d.front))
  const info={name:town+' '+n+'단지',doors:doors.length,linked:0,meters:0,gardens:0,trees:0,parkingLinks:0,unlinked:[] as Pair[],sites:[] as [number,number,number,number][]}
  stats.push(info)
  const paint=(p:Pair,q:Pair,width:number)=>{
   const len=length(p,q)
   if(len<.1)return
   const [x,z]=p,edge=a.brush(x,z,'concrete',72),fill=a.brush(x,z,'brick',72)
   const c=buff,y=-.0296
   edge.stripe(p,q,y-.0015,width+.4,0xb19e82,.08)
   fill.stripe(p,q,y,width,c,.12)
   for(const [u,v] of [p,q]){
    edge.disk(u,y-.0015,v,width*.5+.2,width*.5+.2,0xb19e82,12)
    fill.disk(u,y,v,width*.5,width*.5,c,12)
   }
   if(len>5){
    const dx=(q[0]-x)/len,dz=(q[1]-z)/len
    for(let j=1.5;j<len-1;j+=4.5)edge.floor(x+j*dx,y+.001,z+j*dz,.208,width-.11,ivory,Math.atan2(-dz,dx))
   }
   paths.push([p,q,width])
   walk.preferred.segment(p,q,width*.46)
   paving.segment(p,q,width*.5+.17)
   info.meters+=Math.round(len)
  }

  // 동별 석재 앞마당과 외벽 녹지대. 단지 바깥 차도까지 번지지 않도록 보도 아래에 둔다.
  for(const f of apartments){
   if(!inside(parcel.xy,...f.xy[0]))continue
   const slab=a.brush(...f.xy[0],'concrete',78),lawn=a.brush(...f.xy[0],'grass',78)
   segments(f.xy,true,(p,q)=>{
    if(length(p,q)<2)return
    lawn.stripe(p,q,-.0398,9.8,ix%2?0x83ae69:0x7aaa70,.52)
    slab.stripe(p,q,-.0371,3.6,ix%2?0xddd7bc:0xd7d5bd,.44)
   })
  }

  const ends:Pair[]=[],centers:Pair[]=[]
  for(const [kind,x,z,w,d] of estate.lots){
   const p:Pair=[x,z+d+.71]
   if(inLot(...p))ends.push(p)
   if(kind==='court'||kind==='swings'||kind==='entry'||kind==='garage')centers.push(p)
   if(kind==='entry'||kind==='garage')continue
   const floor=a.brush(x,z,'tile',64)
   floor.floor(x,-.0324,z,w*2+2.12,d*2+1.84,buff)
  }
  const moves=[-1,1,-cols,cols,1+cols,-1-cols,1-cols,cols-1]
  const joins=new Map<number,Pair>()
  let visited=0
  parent.fill(-1)
  const connect=function*(p:Pair,wide=false){
   yield
   const start=near(p)
   if(start<0)return false
   // 직전 탐색이 실제 방문한 칸만 비운다. 대다수 현관은 가까운 길에 바로 닿는다.
   for(let i=0;i<visited;i++)parent[queue[i]]=-1
   let at=0,end=1,hit=-1
   queue[0]=start;parent[start]=start
   while(at<end){
    if((at&127)===127)yield
    const i=queue[at++]
    if(net[i]){hit=i;break}
    const x=xs[i%cols],z=zs[Math.floor(i/cols)]
    for(const delta of moves){
     const j=i+delta
     if(parent[j]>=0||!isFree(j))continue
     if(Math.abs(delta)>1&&Math.abs(delta)!==cols){
      const row=delta>0?cols:-cols
      if(!isFree(i+row)||!isFree(j-row))continue
     }
     const u=xs[j%cols],v=zs[Math.floor(j/cols)]
     if(!walk.walkable((x+u)*.5,(z+v)*.5,.7))continue
     parent[j]=i;queue[end++]=j
    }
   }
   visited=end
   if(hit<0)return false
   const chain=[hit]
   while(chain.at(-1)!==start)chain.push(parent[chain.at(-1)!])
   const route:Pair[]=[p]
   let k=chain.length-1
   while(k>=0){
    yield
    let next=k
    for(let i=Math.max(0,k-12);i<=k;i++)if(open(route.at(-1)!,point(chain[i]),.78)){next=i;break}
    const q=point(chain[next])
    if(!open(route.at(-1)!,q,.4))return false
    route.push(q);k=next-1
   }
   // 2.5m 격자마다 짧은 돌기를 만들지 않고 합류하는 보도만 기존 중심선까지 연장한다.
   const join=joins.get(hit)
   if(join){
    if(open(route.at(-2)!,join,.62))route[route.length-1]=join
    else if(open(route.at(-1)!,join,.4))route.push(join)
   }
   for(let j=1;j<route.length;j++){
    const p=route[j-1],q=route[j]
    const width=wide&&open(p,q,1.52)?3.12:open(p,q,.99)?2.08:1.48
    paint(p,q,width)
    const samples=Math.ceil(length(p,q)/step)
    for(let k=0;k<samples;k++){
     const h=k/samples,u=p[0]+(q[0]-p[0])*h,v=p[1]+(q[1]-p[1])*h
     const index=near([u,v],1.76)
     if(index>=0&&!net[index]){
      net[index]=1
      joins.set(index,[u,v])
     }
    }
   }
   return true
  }
  // 보도는 포장된 안길의 양옆에서 출발한다. 빈 주차면도 통과 보도로 사용하지 않는다.
  info.parkingLinks=streets.entries.length
  for(const [p,q,w] of streets.links){
   yield
   const len=length(p,q),dx=(q[0]-p[0])/len,dz=(q[1]-p[1])/len
   for(let s=0;s<len;s+=2.5)for(const side of [-1,1]){
    const h=side*(w/2+.58)
    const foot:Pair=[p[0]+dx*s-dz*h,p[1]+dz*s+dx*h]
    if(!allowed(...foot,.56))continue
    const k=near(foot,2.23)
    if(k>=0){net[k]=1;joins.set(k,foot)}
   }
  }
  for(const p of centers)yield* connect(p,true)
  for(const p of ends)if(!paving.contains(...p,.47))yield* connect(p)
  for(const {front,sides} of doors.sort((p,q)=>length(p.front,[cx,cz])-length(q.front,[cx,cz]))){
   let landing:Pair|undefined
   for(const p of [front,...sides]){
    if(yield* connect(p)){landing=p;break}
    // 벽과 수목 사이의 좁은 현관은 격자 대신 실제 보도의 가장 가까운 지점에 붙인다.
    let candidate:Pair|undefined,d=24
    for(const q of joins.values()){
     if(Math.abs(p[0]-q[0])>=d||Math.abs(p[1]-q[1])>=d)continue
     const distance=length(p,q)
     if(distance<d&&open(p,q,.28)){candidate=q;d=distance}
    }
    if(candidate){paint(p,candidate,1.28);landing=p;break}
   }
   // 단지 끝의 좁은 건물 사이는 2.5m 격자에 들어오지 않을 수 있다.
   // 이때는 바깥쪽 기존 골목까지 여유 폭을 직접 확인해 벽을 따라 짧은 길을 낸다.
   if(!landing){
    search:for(const p of sides){
     if(!allowed(...p,.39))continue
     for(let dist=4;dist<=23;dist+=.6)for(let j=0;j<96;j++){
      if(!j)yield
      const q=offset(...p,dist,0,TAU*j/96)
      if(!walk.preferred.contains(...q)||!open(p,q,.39))continue
      paint(p,q,open(p,q,.65)?1.32:.94)
      landing=p
      break search
     }
    }
   }
   if(landing){
    info.linked++
    const radius=landing===front?2.22:1.28
    a.brush(...landing,'tile',66).disk(landing[0],-.024,landing[1],radius,radius,buff,14)
   }else info.unlinked.push(front)
  }

  // 보행망 사이 넓은 빈 땅은 주민 정원·어린이 운동장·휴게 마당이 번갈아 차지한다.
  const candidates:{p:Pair;radius:number;score:number}[]=[]
  for(let j=0;j<count;j+=3){
   if(j%192===0)yield
   if(!isFree(j))continue
   const p=point(j)
   if(ix===6&&retiredPlay(...p))continue
   if(ix===7&&length(p,[268.154,-62.104])<10)continue
   if(inParking(...p,9)||plots.contains(...p,8)||walk.preferred.contains(...p,5.8))continue
   if(!allowed(...p,6)||!paving.contains(...p,32))continue
   const size=allowed(...p,9.5)&&!walk.preferred.contains(...p,9.5)?9:6
   candidates.push({p,radius:size,score:size+rand()*3-Math.min(2,length(p,[cx,cz])*.02)})
  }
  const pads:Pair[]=[]
  for(const {p,radius:s} of candidates.sort((a,b)=>b.score-a.score)){
   if(pads.length>=Math.min(9,Math.ceil((r-l)*(b-t)/12600)))break
   if(pads.some(b=>length(b,p)<46)||paving.contains(...p,s)||inParking(...p,s+.65))continue
   if(!(yield* connect(p)))continue
   pads.push(p)
   const [x,z]=p,j=(ix+pads.length)%4,patch=a.brush(x,z,'tile',72),floor=a.brush(x,z,'rubber',72),marks=a.brush(x,z,'bare',72)
   // 격자는 마당을 짓기 전의 상태다. 이후 추가될 의자·놀이대·네트와 여유 폭을 포함해
   // 이 마당 안쪽 칸을 먼저 확정하고, 중간 지점 검사에는 실시간 충돌을 계속 쓴다.
   const center=Math.round((x-l)/step)+1+(Math.round((z-t)/step)+1)*cols
   const radius=Math.ceil((s+.86)/step)
   for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++)isFree(center+dx+dz*cols)
   info.sites.push([x,z,s,j])
   paving.dot(x,z,s)
   if(j===0){
    floor.floor(x,-.022,z,s*1.56,s*1.12,tint)
    floor.floor(x,-.020,z,s*1.32,s*.91,0x4e9e8b)
    for(const k of [-1,1]){
     marks.floor(x+k*s*.66,-.013,z,.095,s*.93,ivory)
     marks.floor(x,-.013,z+k*s*.455,s*1.33,.085,ivory)
     marks.floor(x+k*s*.27,-.012,z,.091,s*.9,ivory)
     marks.floor(x+k*s*.46,-.012,z,s*.38,.08,ivory)
    }
    marks.floor(x,-.01,z,.115,s*1.06,ivory)
    for(const side of [-1,1])marks.post(x,z+side*s*.48,0,1.56,.069,0x3a636b,7)
    for(let m=0;m<=7;m++)marks.box(x,.73+.112*m,z,.024,.028,s*.96,m===7?ivory:0x42686c)
    for(let k=-10;k<=10;k++)marks.box(x,1.09,z+k*s*.047,.023,.73,.023,0x42686c)
    walk.solid.segment([x,z-s*.48],[x,z+s*.48],.08)
   }else if(j===1){
    patch.disk(x,-.021,z,s,s,0xe1bd95,32)
    floor.disk(x,-.019,z,s*.83,s*.83,tint,32)
    for(let i=0;i<7;i++){
     const t=i*TAU/7
     marks.disk(x+Math.cos(t)*s*.45,-.014,z+Math.sin(t)*s*.45,s*.251,s*.12,i%2?0xffcf66:ivory,12,-t)
    }
    marks.disk(x,-.009,z,s*.21,s*.21,0xf9b347,21)
    playTower(g,x,z,s,tint)
   }else if(j===3){
    terrace(g,x,z,s,tint)
   }else{
    const wood=a.brush(x,z,'schoolwood',72)
    patch.floor(x,-.024,z,s*1.4,s*1.24,j===2?0xe6c692:0xe3dac6)
    for(const side of [-1,1]){
     const u=x+side*s*.43
     for(let i=-1;i<=1;i++){
      const v=z+i*s*.38
      wood.floor(u,-.016,v,s*.33,s*.31,0xb47543)
      marks.floor(u,-.008,v,s*.3,s*.28,0x76503b)
      for(let k=0;k<6;k++){
       const t=TAU*k/6
       const b=u+Math.cos(t)*s*.102,c=v+Math.sin(t)*s*.096
       const bed=g.bed(b,c)
       a.shadow(b,c,.56,.53)
       bed.leaves(b,.248,c,.47,.38,.46,j===2?0x65a34e:0x508449,t)
       for(let n=0;n<3;n++){
        const a=t+n*2.4
        bed.card('bloom',b+.18*Math.cos(a),.532+.07*Math.sin(a),c+.17*Math.sin(a),.312,.29,a,.58,j===2?0xf2b84a:0xf191a5)
       }
      }
     }
    }
   }
  }
  info.gardens=pads.length

  // 넓은 잔디 중간에는 작은 숲과 굽은 초화대를 번갈아 둔다. 주민 통행로와 운동 시설 주변은 비운다.
  const greenbelt=new Space()
  const limitTrees=Math.min(59,Math.ceil((r-l)*(b-t)/2140))
  const freeBed=(x:number,z:number,h:number)=>allowed(x,z,h)&&!paving.contains(x,z,h)&&!walk.preferred.contains(x,z,h)&&!inParking(x,z,h)&&!inDrive(x,z,h)
  let trees=0
  for(let m=0;m<limitTrees*9&&trees<limitTrees;m++){
   if((m&15)===0)yield
   const x=l+rand()*(r-l),z=t+rand()*(b-t)
   if(!freeBed(x,z,5.6)||greenbelt.contains(x,z,7.3))continue
   greenbelt.dot(x,z,11)
   const yaw=rand()*Math.PI,turf=a.brush(x,z,'grass',78)
   const group=1+Math.floor(rand()*3)
   const col=[0x79a360,0x91ad5a,0x78a961,0x719f61][(ix+m)%4]
   for(let k=-4;k<=4;k++){
    const [u,v]=offset(x,z,k*1.87,Math.sin(k*.69)*2.5,yaw)
    const radius=2.16+.98*Math.sin(k*.88+m)
    if(!freeBed(u,v,radius+.46))continue
    turf.disk(u,-.0408+.00018*(k+4),v,2.85,radius,col,13,yaw)
    if((k+4)%3===0&&trees<limitTrees){
     const type=group===1?'birch':group===2?'oak':k===-1?'cherry':'apple'
     if(g.place(type,u,v,2.46+rand()*1.23,-.041,rand()*TAU,1.13)){
      walk.solid.dot(u,v,.216)
      trees++
     }
    }
    for(const side of [-1,1]){
     const q=offset(u,v,rand()-.5,side*(radius*.62),yaw)
     if(!freeBed(...q,.52))continue
     g.place(k%3?'low':'bush',...q,1.28+rand()*.62,-.029,yaw)
     if(side===1)g.place(group===1?'white':group===2?'pink':'lemon',...q,1.63,.122,yaw)
    }
   }
  }
  info.trees=trees

  // 차의 앞뒤에는 분절된 식재 섬을 둔다. 모서리에서 보행로와 만나는 부분은 비워 둔다.
  const parkingEdge=a.brush(cx,cz,'bare',66)
  const verge=a.brush(cx,cz,'grass',66)
  const freeEdge=(u:number,v:number,d:number)=>!inDrive(u,v,d)&&allowed(u,v,d)&&!paving.contains(u,v,d)&&!walk.preferred.contains(u,v,d)
  if(!lot.play)for(const side of [-1,1]){
   const v=cz+side*(lot.d/2+1.21)
   for(const half of [-1,1]){
    for(let j=0;j<Math.floor(lot.w/2)-2;j++){
     const u=cx+half*(1.78+j)
     if(!freeEdge(u,v,1.02))continue
     verge.floor(u,-.034,v,1.012,2.08,0x6a995a)
     for(const k of [-1,1])parkingEdge.box(u,.02,v+.95*k,1,.132,.14,0xd3c5ac)
     const tree=j===3&&freeEdge(u,v,1.76)&&side===-1
     if(tree&&g.place(ix%3?'birch':'oak',u,v,2.38,-.036,ix,.97)){
      walk.solid.dot(u,v,.18)
     }else{
      g.place('bush',u,v,1.38,-.033,j*1.7,.79,ix%2?0xc4e0ab:0xb9eacb)
      if(j%2===1)g.place(ix%2?'white':'lemon',u,v+side*.51,1.2,-.02,j)
     }
    }
   }
  }
  if(!lot.play)for(const side of [-1,1]){
   const u=cx+side*(lot.w/2+1),v=cz+side*3.76
   if(!freeEdge(u,v,.72))continue
   parkingEdge.post(u,v,-.045,2.51,.084,0x375762,7)
   parkingEdge.box(u,2.32,v,1.46,1.33,.126,ivory)
   parkingEdge.box(u,2.32,v,1.32,1.21,.144,0x28638f)
   a.sign('P',u,2.35,v+.078,.7,.84)
   a.sign('P',u,2.35,v-.078,.7,.84,Math.PI)
   walk.solid.dot(u,v,.105)
  }

  // 실제 단지 안쪽 녹지에는 길을 따라 낮은 관목 띠를 두고, 사이사이에는 밝은 초화 군락을 남긴다.
  const beds=new Space()
  let clusters=0
  const limit=Math.min(110,Math.ceil((r-l)*(b-t)/850))
  for(let j=0;j<limit*12&&clusters<limit;j++){
   if((j&15)===0)yield
   const x=l+rand()*(r-l),z=t+rand()*(b-t)
   if(!allowed(x,z,1.52)||inParking(x,z,2.12)||beds.contains(x,z,1.3)||paving.contains(x,z,1.13)||walk.preferred.contains(x,z,1.23))continue
   const along=paving.contains(x,z,5.6)||walk.preferred.contains(x,z,4.6)
   if(!along&&rand()>.33)continue
   const ang=rand()*3.14
   let best=0,yaw=ang
   for(let k=0;k<4;k++){
    const theta=ang+k*Math.PI/4
    let fit=0
    for(const u of [-4,-2,2,4]){
     const [b,v]=offset(x,z,u,0,theta)
     if(!allowed(b,v,1.14)||paving.contains(b,v,1.16)||walk.preferred.contains(b,v,1.08)||inParking(b,v,1.4))continue
     fit+=paving.contains(b,v,4.2)?2:1
    }
    if(fit>best){best=fit;yaw=theta}
   }
   if(best<3)continue
   beds.dot(x,z,4.95)
   const green=a.brush(x,z,'grass',92)
   const layer=-.0392+(clusters%8)*.00022
   const color=[0x719f61,0x8cb767,0x669a62,0x87ac52][(ix+clusters)%4]
   const tall=clusters%3===0
   for(let k=-4;k<=4;k++){
    const u=k*1.06,v=.49*Math.sin(k*.57)
    const [b,c]=offset(x,z,u,v,yaw)
    if(!allowed(b,c,.85)||inParking(b,c,1.16)||paving.contains(b,c,.92)||walk.preferred.contains(b,c,.87))continue
    green.disk(b,layer,c,1.46,1.63-.173*Math.abs(k),color,8,yaw)
    g.place(tall?'bush':'low',b,c,.9+rand()*.57,-.039,yaw,1+rand()*.34,ix%3===0?0xdbefa9:0xd1f2d1)
    if(k%2===0){
     const q=offset(b,c,0,.61,yaw)
     g.place((ix+clusters)%3===0?'lemon':ix%2?'lilac':'white',...q,.94,-.028,yaw)
    }
   }
   clusters++
  }
 }
 // 이동식 장식은 길 위에 그리지 않는다. 충돌이 있는 나무와 교사 배치는 항상 남긴다.
 for(const k of ['low','bush','lemon','pink','white','lilac','grass','ferns','oak','birch','sapling','apple','cherry'] as const){
  const list=g.plants.get(k)
  if(list)yield* retainPlants(list,p=>!paving.contains(p.x,p.z,.25)||!walk.walkable(p.x,p.z,.16)||keep.contains(p.x,p.z,.08))
 }
 yield .78
 yield* estatePavingParts(g,data,paths,paving,keep)
 a.root.userData.courtyards=stats
 return paving
}
