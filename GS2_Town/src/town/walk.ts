import {campusGate} from './campuses.ts'
import {banks,dist, feature, fenceSegments, inside, segments, squaredToSegment, isSouth, underpasses, TOWN_RADIUS, type MapData, type Pair, type Point} from './map.ts'
import {gameCrossings,districtCrossings,gateWalks,southWalks} from './crossings.ts'

import {districtEnd,railLanes,railPath,deckHalf} from './railDeck.ts'
import {waterSpans} from './waterBridges.ts'
import {schoolPassage,schoolWings,unjeongId} from './pilotSchoolPlan.ts'

const bucket = (x:number,z:number) => Math.floor(x/8) + Math.floor(z/8)*2048
type Barrier = { x:number;z:number;u:number;v:number;r:number;polygon?:Pair[];holes?:Pair[][] }

/** 충돌과 길찾기는 같은 스냅샷을 쓴다. 지면의 길과 차도는 별개다. */
export class Space {
  record?:(b:Barrier,outline?:boolean)=>void
  private cells=new Map<number,Barrier[]>()
  // 호수처럼 긴 다각형은 현재 8m 행에 걸친 변만 교차 검사한다.
  private bands=new WeakMap<Pair[],Map<number,number[]>>()
  private interior(points:Pair[],x:number,z:number){
    if(points.length<96)return inside(points,x,z)
    let rows=this.bands.get(points)
    if(!rows){
      rows=new Map()
      for(let i=0;i<points.length;i++){
        const a=points[i][1],b=points[(i+points.length-1)%points.length][1]
        for(let k=Math.floor(Math.min(a,b)/8);k<=Math.floor(Math.max(a,b)/8);k++){
          const indices=rows.get(k)
          if(indices)indices.push(i)
          else rows.set(k,[i])
        }
      }
      this.bands.set(points,rows)
    }
    let on=false
    for(const i of rows.get(Math.floor(z/8))??[]){
      const a=points[i],b=points[(i+points.length-1)%points.length]
      if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])on=!on
    }
    return on
  }
  add(b:Barrier,outline=false){
    this.record?.(b,outline)
    const pad=b.r+1.6
    const x1=Math.floor((Math.min(b.x,b.u)-pad)/8),x2=Math.floor((Math.max(b.x,b.u)+pad)/8)
    const z1=Math.floor((Math.min(b.z,b.v)-pad)/8),z2=Math.floor((Math.max(b.z,b.v)+pad)/8)
    for(let z=z1;z<=z2;z++) for(let x=x1;x<=x2;x++){
      const i=x+z*2048
      const cell=this.cells.get(i)
      if (cell) cell.push(b)
      else this.cells.set(i,[b])
    }
  }
  segment(a:Pair,b:Pair,r:number){
    this.add({x:a[0],z:a[1],u:b[0],v:b[1],r})
  }
  dot(x:number,z:number,r:number){this.add({x,z,u:x,v:z,r})}
  box(x:number,z:number,w:number,d:number) {
    this.polygon([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]])
  }
  polygon(points:Pair[],padding=.015,holes?:Pair[][]) {
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
    this.add({x:Math.min(...xs),z:Math.min(...zs),u:Math.max(...xs),v:Math.max(...zs),r:padding,polygon:points,holes})
    for(const hole of holes??[])segments(hole,true,(a,b)=>this.segment(a,b,padding))
    // 서버가 다각형에서 재생성하는 외곽선은 구별한다. 로컬 판정에는 그대로 사용한다.
    segments(points,true,([x,z],[u,v])=>this.add({x,z,u,v,r:padding},true))
  }
  private hit(cell:Barrier[]|undefined,x:number,z:number,r:number) {
    if(!cell)return false
    for(const b of cell) {
      if(b.polygon){
        if(x>=b.x&&x<=b.u&&z>=b.z&&z<=b.v&&this.interior(b.polygon,x,z)&&!b.holes?.some(h=>this.interior(h,x,z)))return true
      }else{
        const pad=Math.abs(b.r+r)
        // 한 칸 안의 먼 화단과 담장은 선분까지의 거리를 계산할 필요가 없다.
        if(x+pad<b.x&&x+pad<b.u||x-pad>b.x&&x-pad>b.u||
           z+pad<b.z&&z+pad<b.v||z-pad>b.z&&z-pad>b.v)continue
        if(squaredToSegment(x,z,b.x,b.z,b.u,b.v)<pad*pad)return true
      }
    }
    return false
  }
  contains(x:number,z:number,r=0) {
    if(r<=1.6)return this.hit(this.cells.get(bucket(x,z)),x,z,r)
    for(let a=Math.floor((x-r)/8);a<=Math.floor((x+r)/8);a++){
      for(let b=Math.floor((z-r)/8);b<=Math.floor((z+r)/8);b++)
        if(this.hit(this.cells.get(a+b*2048),x,z,r))return true
    }
    return false
  }
}

/** 도로는 보행 횡단 구간만, 수로는 보도교만 연다. 철도·교사동·담장 충돌은 항상 우선한다. */
class StreetSpace extends Space{
  readonly road=new Space()
  readonly water=new Space()
  readonly rails=new Space()
  readonly raisedWalk=new Space()
  readonly crossing=new Space()
  readonly bridge=new Space()
  override contains(x:number,z:number,r=0){
    return this.blocked(x,z,r,false)
  }
  blocked(x:number,z:number,r:number,allowLane:boolean){
    return super.contains(x,z,r)||
      (this.rails.contains(x,z,r)&&!this.raisedWalk.contains(x,z,-r))||
      (!allowLane&&this.road.contains(x,z,r)&&(r>=1.2||!this.crossing.contains(x,z,-r)))||
      (this.water.contains(x,z,r)&&(r>=1.2||!this.bridge.contains(x,z,-r)))
  }
}

// 격자 주소의 오프셋이다. 실제 이동 영역은 지도별 경계로 판정한다.
const R=2048,SIDE=2*R+1
const key=(x:number,z:number) => x+R+(z+R)*SIDE
const toPoint=(id:number):Point=>({x:id%SIDE-R,z:Math.floor(id/SIDE)-R})
// 1m 격자 324만 개를 항상 잡아두지 않고 탐색한 64×64m 구역만 사용한다.
class Cells {
  readonly weight=new Uint8Array(4096)
  readonly visited=new Int32Array(4096)
  readonly distance=new Float32Array(4096)
  readonly previous=new Int32Array(4096)
}
const local=(x:number,z:number)=>((x+R)&63)+(((z+R)&63)<<6)

// 오름공원 → 새암공원 → 운정초 → 소리천 → 야당역. 실제 산책로와 지정 횡단 구간을
// 지나는 긴 길은 짧은 구간별로 찾는다. 아래 점 사이도 같은 충돌 검사와 A*를 거친다.
export const spine:Point[]=[
  [-60,-660],[-110,-666],[-303,-682],[-328,-682],[-385,-649],[-503,-652],[-526,-548],
  [-544,-480],[-557,-433],[-589,-324],[-586,-196],[-593,-58],[-559,31],[-506,70],
  [-377,56],[-186,57],[-77,56.7],[64.4,59.8],[197,61.1],[392,62.3],[431,76],
  [482.3,77.7],[549,62],[566,63.5],[571,43],[572,-109],[573,-227],[573.7,-253],
  [575,-328],[577,-425],[578,-524],[579,-573.5],[620.7,-573.1],[629,-567.6]
].map(([x,z])=>({x,z}))

class Heap {
  private costs:number[]=[]
  private ids:number[]=[]
  get length(){return this.ids.length}
  push(id:number, cost:number) {
    let i=this.ids.length
    while(i>0){
      const parent=(i-1)>>1
      if(this.costs[parent]<=cost)break
      this.costs[i]=this.costs[parent];this.ids[i]=this.ids[parent]
      i=parent
    }
    this.costs[i]=cost; this.ids[i]=id
  }
  pop() {
    const result=this.ids[0],id=this.ids.pop()!,cost=this.costs.pop()!
    if(this.ids.length){
      let i=0
      while(true){
        let child=i*2+1
        if(child>=this.ids.length)break
        if(child+1<this.ids.length && this.costs[child+1]<this.costs[child])child++
        if(this.costs[child]>=cost)break
        this.ids[i]=this.ids[child]; this.costs[i]=this.costs[child]
        i=child
      }
      this.ids[i]=id;this.costs[i]=cost
    }
    return result
  }
}

/** A*는 1m 격자와 보도 우선 가중치를 사용한다. 실제 사람의 반경과 꺾임은 연속 공간에서 다시 검사한다. */
export class Walking {
  readonly solid=new StreetSpace()
  readonly preferred=new Space()
  waterSpans:ReturnType<typeof waterSpans>=[]
  private campus: Pair[]
  private boundary?:Pair[]
  private rim=new Space()
  private pages:Cells[]=[]
  private cells(x:number,z:number){
    const id=((x+R)>>6)+(((z+R)>>6)<<6)
    return this.pages[id]??=new Cells()
  }
  get pageCount(){return this.pages.filter(Boolean).length}
  private run=0
  private links=new Map<number,Point[]>()
  private cached:{from:Point;to:Point;path:Point[]}[]=[]
  private routeClosed?:(x:number,z:number,r:number)=>unknown
  constructor(data:MapData,defer=false) {
    this.boundary=data.boundary
    if(data.boundary)segments(data.boundary,true,(a,b)=>this.rim.segment(a,b,0))
    this.campus=feature(data,641490972).xy
    if(!defer)for(const _ of this.setup(data)){}
  }
  *setup(data:MapData) {
    let i=0
    for(const f of data.features) {
      if(++i%32===0)yield i/data.features.length
      if(f.layer==='building' && !f.base){
        if(f.id===unjeongId&&data.boundary){
          const {west,...wings}=schoolWings(f)
          const {room,steps,columns}=schoolPassage(west)
          for(const part of Object.values(wings))this.solid.polygon(part.xy,.035)
          this.solid.polygon(room,.035)
          this.solid.polygon(steps,.035)
          for(const [x,z] of columns)this.solid.dot(x,z,.392)
        }else this.solid.polygon(f.xy,.035,f.surveyed?f.holes:undefined)
      }
      if(f.layer==='campus'&&f.id!==641490972){
        const gate=data.boundary&&campusGate(f)
        if(!gate)this.solid.polygon(f.xy,.1)
        else{
          for(const [a,b] of gate.fence)this.solid.segment(a,b,.17)
          for(const end of [gate.left,gate.right])this.solid.dot(...end,.53)
          this.preferred.segment(gate.step(-6),gate.step(6),2.65)
          this.preferred.segment(gate.step(6),gate.field.center,2.6)
          this.preferred.dot(...gate.field.center,gate.field.w*.56)
        }
      }
      if(f.layer==='road'&&!f.tunnel)segments(f.xy,f.closed,(a,b)=>this.solid.road.segment(a,b,f.width*.5+.14))
      if(f.kind==='turning_circle')this.solid.dot(f.xy[0][0],f.xy[0][1],f.width*.5+.14)
      if(f.layer==='path'&&!f.restricted)segments(f.xy,false,(a,b)=>{
        if(f.kind!=='cycleway')this.preferred.segment(a,b,f.width*.5)
        if(f.bridge||f.crossing&&f.crossing!=='unmarked')this.solid.crossing.segment(a,b,f.width*.5)
        if(f.bridge)this.solid.bridge.segment(a,b,f.width*.5)
      })
      if(f.layer==='lake')this.solid.water.polygon(f.xy,.03,f.holes)
      if(f.layer==='water'&&f.kind==='brook'){
        const sides=banks(f)
        this.solid.water.polygon([...sides.map(q=>q[0]),...sides.map(q=>q[1]).reverse()],0)
      }else if(f.layer==='water')segments(f.xy,false,(a,b)=>this.solid.water.segment(a,b,f.width*.5))
      if(f.layer==='rail')segments(f.xy,false,(a,b)=>this.solid.rails.segment(a,b,f.width*.5+.24))
      if(f.layer==='wall')segments(f.xy,false,(a,b)=>this.solid.segment(a,b,f.width*.5+.24))
      if(f.layer==='parking'||f.layer==='parcel'&&f.kind==='construction')this.solid.polygon(f.xy,.09)
    }
    if(data.boundary)this.waterSpans=waterSpans(data,this.solid)
    // 철로와 평면에서 만나는 통로는 없다. 실재하는 두 보행교 상판 안쪽을 따라갈 때만 반대편에 닿는다.
    for(const lane of railLanes){
      if(!data.features.some(f=>f.id===lane.id&&f.layer==='path'&&f.bridge&&!f.restricted))continue
      const end=data.boundary?districtEnd:undefined
      this.solid.raisedWalk.segment(...railPath(lane,0,end),deckHalf)
      this.preferred.segment(...railPath(lane,0,end),deckHalf+.19)
      for(const side of [-1,1])this.solid.segment(...railPath(lane,side*deckHalf,end),.07)
    }
    // 소리천 산책로는 야당과선교의 지상 차로와 높이가 다르다. 아래를 통과하는 보행로 폭만 허용한다.
    underpasses(data,(x,z,yaw,width,depth)=>{
      const k=depth/2+1.1,u=k*Math.sin(yaw),v=k*Math.cos(yaw)
      this.solid.crossing.segment([x-u,z-v],[x+u,z+v],width/2)
    })
    for(const t of data.trails)segments(t.xy,false,(a,b)=>this.preferred.segment(a,b,t.width*.5))
    // 차도 예외는 양쪽 보도까지 이어지는 흰 띠에만 한정한다. 보도까지는 길 찾기
    // 가중치와 식재 회피 폭을 함께 예약해 나무·가로등이 입구를 막지 않게 한다.
    const roads=new Set(data.features.filter(f=>f.layer==='road'&&!f.tunnel).map(f=>f.id))
    for(const {road,a,b,width} of data.boundary?districtCrossings:gameCrossings){
      if(!roads.has(road))continue
      this.solid.crossing.segment(a,b,width*.5)
      this.preferred.segment(a,b,width*.5+.21)
    }
    for(const path of data.boundary?gateWalks.concat(southWalks):gateWalks)segments(path,false,(a,b)=>this.preferred.segment(a,b,1.1))
    fenceSegments(data,(a,b)=>this.solid.segment(a,b,.14))
  }
  inYard=(p:Point)=>inside(this.campus,p.x,p.z)
  walkable=(x:number,z:number,r=.22,allowLane=false)=>{
    if(this.boundary){
      if(!inside(this.boundary,x,z)||this.rim.contains(x,z,r))return false
    }else if(!(x*x+z*z<=(TOWN_RADIUS-r)**2))return false
    return !this.solid.blocked(x,z,r,allowLane)
  }

  // 교사가 닫은 구역은 학생의 경로 탐색에만 더한다. 지도 생성과 서버의 walkable은 그대로 둔다.
  private passable(x:number,z:number,r=.22){
    return !this.routeClosed?.(x,z,r)&&this.walkable(x,z,r)
  }
  clear(p:Point,q:Point,r=.3,prefer=false,spacing=.16) {
    const dx=q.x-p.x,dz=q.z-p.z, n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/spacing))
    let off=0
    for(let i=1;i<=n;i++) {
      const x=p.x+dx*i/n,z=p.z+dz*i/n
      if(!this.passable(x,z,r))return false
      if(prefer&&i%3===0&&!this.preferred.contains(x,z,.04)&&++off>4)return false
    }
    return true
  }
  /** 직접 이동은 반경 20cm라서 보도 끝의 2cm 구간은 경로 탐색의 시작점이 되지 못한다.
   *  실제로 서 있는 지점에서 출발하고, 첫걸음 전체가 통과 가능한 경우에만 안쪽 길과 잇는다. */
  private rejoin(from:Point,to:Point){
    if(!this.passable(from.x,from.z,.2))return
    const angle=Math.atan2(to.z-from.z,to.x-from.x)
    for(const step of [.36,.14]){
      for(let i=0;i<16;i++){
        const a=angle+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/8
        const p={x:from.x+step*Math.cos(a),z:from.z+step*Math.sin(a)}
        if(this.passable(p.x,p.z,step>.2?.34:.23)&&this.clear(from,p,.2,false,.012))return p
      }
    }
  }

  private cost(x:number,z:number) {
    if(Math.abs(x)>=R||Math.abs(z)>=R)return 1
    return this.cells(x,z).weight[local(x,z)] ||= (!this.passable(x,z,.45)?1:this.preferred.contains(x,z)?2:4)
  }
  private anchor(p:Point) {
    const x=Math.round(p.x),z=Math.round(p.z)
    for(let n=0;n<5;n++){
      let best=-1,score=Infinity
      for(let i=x-n;i<=x+n;i++)for(let j=z-n;j<=z+n;j++){
        if(n>0&&Math.abs(i-x)<n&&Math.abs(j-z)<n)continue
        if(this.cost(i,j)<=1)continue
        const q={x:i,z:j},d=dist(p,q)
        if(d<score&&this.clear(p,q,.222)) {best=key(i,j);score=d}
      }
      if(best>=0)return best
    }
    return -1
  }

  private search(a:number,b:number,weight:number) {
    const end=toPoint(b)
    const run=++this.run
    const open=new Heap()
    open.push(a,0)
    const start=toPoint(a),first=this.cells(start.x,start.z),slot=local(start.x,start.z)
    first.distance[slot]=0;first.visited[slot]=run
    let expanded=0
    while(open.length){
      const i=open.pop()
      if(i===b) {
        const chain:Point[]=[]
        for(let j=b;;){
          const p=toPoint(j)
          chain.push(p)
          if(j===a)break
          j=this.cells(p.x,p.z).previous[local(p.x,p.z)]
        }
        return chain.reverse()
      }
      const x=i%SIDE-R,z=Math.floor(i/SIDE)-R
      const current=this.cells(x,z),idx=local(x,z)
      if(current.visited[idx]===-run)continue
      current.visited[idx]=-run
      if(++expanded>48000)return []
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        if(!(dx||dz))continue
        const u=x+dx,v=z+dz,j=i+dx+dz*SIDE
        if(Math.abs(u)>=R||Math.abs(v)>=R)continue
        const near=this.cells(u,v),index=local(u,v)
        if(near.visited[index]===-run)continue
        const c=this.cost(u,v)
        if(c===1)continue
        if(dx&&dz&&(this.cost(x,v)===1||this.cost(u,z)===1))continue
        const next=current.distance[idx]+(dx&&dz?Math.SQRT2:1)*(c===2?1:1.84)
        if(near.visited[index]===run&&next+.0001>=near.distance[index])continue
        if((!this.preferred.contains(u,v)||c===4)&&!this.clear({x,z},{x:u,z:v},.285))continue
        near.visited[index]=run;near.distance[index]=next;near.previous[index]=i
        const tx=Math.abs(end.x-u),tz=Math.abs(end.z-v)
        open.push(j,next+weight*(Math.max(tx,tz)+.41421356*Math.min(tx,tz)))
      }
    }
    return []
  }
  private simplify(chain:Point[]) {
    const result:Point[]=[]
    for(let i=0;i<chain.length-1;){
      let j=Math.min(i+36,chain.length-1)
      for(;j>i+1;j--){
        const d=j-i
        if(this.clear(chain[i],chain[j],.39,d>6&&this.preferred.contains(chain[i].x,chain[i].z)))break
      }
      if(j===i+1&&!this.clear(chain[i],chain[j],.222))return []
      result.push(chain[j]); i=j
    }
    return result
  }
  // 북쪽 호수와 학교 사이 큰길은 기존 보행교로만 건넌다. 각 구간을 실제 충돌 데이터로 다시 찾는다.
  private lakePath(from:Point,to:Point){
    const points=[{x:-110,z:-665},{x:-304,z:-993},{x:-130,z:-1200}]
    const lo=Math.min(from.z,to.z),hi=Math.max(from.z,to.z)
    const mid=points.filter(p=>p.z>lo+15&&p.z<hi-15)
    if(from.z<to.z)mid.reverse()
    const path:Point[]=[]
    let a=from
    for(const b of [...mid,to]){
      let part=this.localPath(a,b,3.7)
      if(!part.length){
        const back=this.localPath(b,a,3.7)
        if(!back.length)return []
        part=[...back.slice(0,-1).reverse(),{x:b.x,z:b.z}]
      }
      path.push(...part)
      a=b
    }
    return path
  }
  private longPath(from:Point,to:Point){
    const near=(q:Point)=>{
      if(this.inYard(q))return 17
      let best=Infinity,index=-1
      for(let i=0;i<spine.length;i++){
        const d=dist(q,spine[i])
        if(d<best&&this.passable(spine[i].x,spine[i].z,.27)){best=d;index=i}
      }
      return index
    }
    const a=near(from),b=near(to)
    if(a<0||b<0||Math.abs(a-b)<2)return []
    const sign=a<b?1:-1
    const path=this.localPath(from,spine[a])
    if(!path.length)return []
    for(let i=a;i!==b;i+=sign){
      const key=Math.min(i,i+sign)
      let segment=this.links.get(key)
      if(!segment){
        const steps=this.localPath(spine[key],spine[key+1])
        if(!steps.length)return []
        segment=[spine[key],...steps]
        this.links.set(key,segment)
      }
      if(sign>0)path.push(...segment.slice(1))
      else path.push(...segment.slice(0,-1).reverse())
    }
    const last=this.localPath(spine[b],to)
    if(!last.length)return []
    path.push(...last)
    return path.filter((p,i)=>i===0||dist(p,path[i-1])>.001)
  }
  // 철로 동쪽 보행망의 분기점과 과선교 서편의 주 산책로를 잇는다.
  // 철로 너머의 유클리드 최근점(야당역)을 고르면 막다른 길을 길게 탐색하게 된다.
  private eastPath(from:Point,to:Point){
    const east=(q:Point)=>q.x>645&&q.z< -180
    if(!east(from)&&!east(to))return []
    const fork=this.boundary?{x:640,z:-247.34}:{x:727,z:-256},access=spine[27]
    const nodes=[from]
    if(!east(from)&&from.x<515)nodes.push(access)
    nodes.push(fork)
    if(!east(to)&&to.x<515)nodes.push(access)
    nodes.push(to)
    const path:Point[]=[]
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i]
      let segment=a!==fork&&b!==fork&&dist(a,b)>235?this.longPath(a,b):[]
      if(!segment.length)segment=this.localPath(a,b)
      if(!segment.length)return []
      path.push(...segment)
    }
    return path
  }
  // 넓은 도로 옆에서는 직선거리와 실제 보행거리가 크게 다르다. 탐색 격자의
  // 상한은 그대로 두고, 기본 안내가 실패할 때만 목표 방향을 더 우선한다.
  private detour(from:Point,to:Point){
    const seek=(a:Point,b:Point)=>this.localPath(a,b,3.7)
    const crossMain=(a:Point,b:Point)=>a.x>455&&b.x<415&&b.x>170&&b.z< -196&&a.z<120
    // 한빛지하도로 옆 차선을 피해 북쪽의 연결된 보도에서 방향을 바꾼다.
    if(crossMain(from,to)||crossMain(to,from)){
      const joint={x:477,z:-621}
      const start=seek(from,joint)
      const end=start.length?seek(joint,to):[]
      if(end.length)return [...start,...end]
    }
    const direct=seek(from,to)
    if(direct.length)return direct
    const reverse=seek(to,from)
    return reverse.length?[...reverse.slice(0,-1).reverse(),{x:to.x,z:to.z}]:[]
  }
  route=(from:Point,to:Point,closed?:(x:number,z:number,r:number)=>unknown):Point[]=>{
    if(this.routeClosed!==closed){
      this.routeClosed=closed
      this.cached.length=0
      this.links.clear()
      for(const page of this.pages)page?.weight.fill(0)
    }
    if(!this.boundary&&isSouth(from)!==isSouth(to))return []
    if(!this.passable(to.x,to.z))return []
    if(!this.passable(from.x,from.z)){
      const first=this.rejoin(from,to)
      if(!first)return []
      const path=this.route(first,to,closed)
      return path.length?[first,...path]:[]
    }
    const end={x:to.x,z:to.z}
    if(dist(from,to)<13&&this.clear(from,to,.285))return [end]
    for(const cached of this.cached){
      if(dist(cached.to,to)>.0001)continue
      if(dist(cached.from,from)<.001)return cached.path.slice()
      // 현재 구간을 선분 전체에서 찾는다. 꼭짓점과 멀어져도 이미 지난 지점으로 돌아가지 않는다.
      let closest=2.25,segment=-1
      for(let i=0;i<cached.path.length;i++) {
        const a=i?cached.path[i-1]:cached.from,b=cached.path[i]
        const distance=squaredToSegment(from.x,from.z,a.x,a.z,b.x,b.z)
        if(distance<=closest){closest=distance;segment=i}
      }
      if(segment<0)continue
      if(segment+1<cached.path.length&&dist(from,cached.path[segment])<.56&&
        this.clear(from,cached.path[segment+1],.26))return cached.path.slice(segment+1)
      if(this.clear(from,cached.path[segment],.24))return cached.path.slice(segment)
    }
    const far=!isSouth(from)&&dist(from,to)>235&&Math.max(Math.hypot(from.x,from.z),Math.hypot(to.x,to.z))>300
    let path=far&&this.boundary&&Math.min(from.z,to.z)<-875?this.lakePath(from,to):[]
    if(!path.length&&far)path=this.eastPath(from,to)
    if(!path.length&&far)path=this.longPath(from,to)
    if(!path.length)path=this.localPath(from,to)
    // 야당역과 송학1길은 직선으로는 가깝지만 과선교까지 돌아가야 한다.
    if(!path.length&&!far&&!isSouth(from))path=this.eastPath(from,to)
    if(!path.length&&dist(from,to)>110)path=this.detour(from,to)
    if(!path.length)return []
    this.cached.unshift({from:{x:from.x,z:from.z},to:end,path})
    if(this.cached.length>10)this.cached.pop()
    return path.slice()
  }
  private localPath(from:Point,to:Point,weight=1.05) {
    const end={x:to.x,z:to.z}
    if(dist(from,to)<13&&this.clear(from,to,.285))return [end]
    const a=this.anchor(from), b=this.anchor(to)
    if(a===-1||b===-1)return this.clear(from,to,.23)?[end]:[]
    const chain=this.search(a,b,weight)
    if(!chain.length)return []
    if(dist(from,chain[0])<.0001)chain.shift()
    if(chain.length&&dist(chain[chain.length-1],to)<.0001)chain.pop()
    return this.simplify([{x:from.x,z:from.z},...chain,end])
  }
}
