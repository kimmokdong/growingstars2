import {dist, feature, fenceSegments, inside, segments, squaredToSegment, type MapData, type Pair, type Point} from './map'

const bucket = (x:number,z:number) => Math.floor(x/8) + Math.floor(z/8)*2048
type Barrier = { x:number;z:number;u:number;v:number;r:number;polygon?:Pair[] }

/** 충돌과 길찾기는 같은 스냅샷을 쓴다. 지면의 길과 차도는 별개다. */
class Space {
  private cells=new Map<number,Barrier[]>()
  private add(b:Barrier){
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
  polygon(points:Pair[],padding=.015) {
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
    this.add({x:Math.min(...xs),z:Math.min(...zs),u:Math.max(...xs),v:Math.max(...zs),r:padding,polygon:points})
    segments(points,true,(a,b)=>this.segment(a,b,padding))
  }
  private hit(cell:Barrier[]|undefined,x:number,z:number,r:number) {
    if(!cell)return false
    for(const b of cell) {
      if(b.polygon){
        if(x>=b.x&&x<=b.u&&z>=b.z&&z<=b.v&&inside(b.polygon,x,z))return true
      } else if(squaredToSegment(x,z,b.x,b.z,b.u,b.v)<(b.r+r)**2)return true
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

const SIDE=601,COUNT=SIDE*SIDE
const key=(x:number,z:number) => x+300+(z+300)*SIDE
const toPoint=(id:number):Point=>({x:id%SIDE-300,z:Math.floor(id/SIDE)-300})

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
  readonly solid=new Space()
  readonly preferred=new Space()
  private campus: Pair[]
  private costs=new Uint8Array(0)
  private visited=new Int32Array(0)
  private costFrom=new Float32Array(0)
  private prev=new Int32Array(0)
  private run=0
  private cached:{from:Point;to:Point;path:Point[]}[]=[]
  constructor(data:MapData) {
    this.campus=feature(data,641490972).xy
    for(const f of data.features) {
      if(f.layer==='building' && !f.base)this.solid.polygon(f.xy,.035)
      if(f.layer==='campus' && f.id!==641490972)this.solid.polygon(f.xy,.1)
      if(f.layer==='road')segments(f.xy,f.closed,(a,b)=>this.solid.segment(a,b,f.width*.5+.14))
      if(f.kind==='turning_circle')this.solid.dot(f.xy[0][0],f.xy[0][1],f.width*.5+.14)
      if(f.layer==='path' && f.kind==='footway')segments(f.xy,false,(a,b)=>this.preferred.segment(a,b,f.width*.5))
    }
    for(const t of data.trails)segments(t.xy,false,(a,b)=>this.preferred.segment(a,b,t.width*.5))
    fenceSegments(data,(a,b)=>this.solid.segment(a,b,.14))
  }
  inYard=(p:Point)=>inside(this.campus,p.x,p.z)
  walkable=(x:number,z:number,r=.22)=>x*x+z*z<=(300-r)*(300-r)&&!this.solid.contains(x,z,r)

  clear(p:Point,q:Point,r=.3,prefer=false) {
    const dx=q.x-p.x,dz=q.z-p.z, n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.16))
    let off=0
    for(let i=1;i<=n;i++) {
      const x=p.x+dx*i/n,z=p.z+dz*i/n
      if(!this.walkable(x,z,r))return false
      if(prefer&&i%3===0&&!this.preferred.contains(x,z,.04)&&++off>4)return false
    }
    return true
  }

  private cost(x:number,z:number) {
    if(x*x+z*z>=300*300)return 1
    if(!this.costs.length){
      this.costs=new Uint8Array(COUNT)
      this.visited=new Int32Array(COUNT)
      this.costFrom=new Float32Array(COUNT)
      this.prev=new Int32Array(COUNT)
    }
    const id=key(x,z)
    return this.costs[id] ||= (!this.walkable(x,z,.45)?1:this.preferred.contains(x,z)?2:4)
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

  private search(a:number,b:number) {
    const end=toPoint(b)
    const run=++this.run
    const open=new Heap()
    open.push(a,0)
    this.costFrom[a]=0;this.visited[a]=run
    while(open.length){
      const i=open.pop()
      if(i===b) {
        const chain:Point[]=[]
        for(let j=b;;j=this.prev[j]){
          chain.push(toPoint(j))
          if(j===a)break
        }
        return chain.reverse()
      }
      if(this.visited[i]===-run)continue
      this.visited[i]=-run
      const x=i%SIDE-300,z=Math.floor(i/SIDE)-300
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        if(!(dx||dz))continue
        const u=x+dx,v=z+dz,j=i+dx+dz*SIDE
        if(this.visited[j]===-run)continue
        const c=this.cost(u,v)
        if(c===1)continue
        if(dx&&dz&&(this.cost(x,v)===1||this.cost(u,z)===1))continue
        const next=this.costFrom[i]+(dx&&dz?Math.SQRT2:1)*(c===2?1:1.84)
        if(this.visited[j]===run&&next+.0001>=this.costFrom[j])continue
        if((!this.preferred.contains(u,v)||c===4)&&!this.clear({x,z},{x:u,z:v},.285))continue
        this.visited[j]=run;this.costFrom[j]=next;this.prev[j]=i
        const tx=Math.abs(end.x-u),tz=Math.abs(end.z-v)
        open.push(j,next+1.05*(Math.max(tx,tz)+.41421356*Math.min(tx,tz)))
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
  route=(from:Point,to:Point):Point[]=>{
    if(!this.walkable(from.x,from.z)||!this.walkable(to.x,to.z))return []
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
    const a=this.anchor(from), b=this.anchor(to)
    if(a===-1||b===-1)return this.clear(from,to,.23)?[end]:[]
    const chain=this.search(a,b)
    if(!chain.length)return []
    if(dist(from,chain[0])<.0001)chain.shift()
    if(chain.length&&dist(chain[chain.length-1],to)<.0001)chain.pop()
    const path=this.simplify([{x:from.x,z:from.z},...chain,end])
    this.cached.unshift({from:{x:from.x,z:from.z},to:end,path})
    if(this.cached.length>10)this.cached.pop()
    return path.slice()
  }
}
