/** 수평 좌표 1칸 = 1m. X는 동쪽, Z는 남쪽. 관찰 좌표를 등록 시설점과 구분한다. */
export type Point = { x: number; z: number }
export type Landmark = Point & { id: string; name: string; radius: number; face?: number; photo?: Point }
export type Pair = [number, number]
export type Bounds = [number, number, number, number]
export type Polyline = { xy: Pair[]; bounds: Bounds; width: number }
export type Trail = Polyline & { id: string }
export type Feature = Polyline & {
  id: number; kind: string; layer: 'building'|'node'|'path'|'road'|'pitch'|'parcel'|'campus'|'green'|'playground'
  closed: boolean; inside: boolean; levels: number; base: number; height: number
  number: string; sidewalk: boolean; lanes: string; name: string; source: string
}
export type Pad = {
  id: string; x: number; z: number; area: number; floor: string; xy: Pair[]; bounds: Bounds
  raw: Pair; move: number; reason: string
}
export type MapData = { features: Feature[]; pads: Pad[]; trails: Trail[] }

function viewpoint(id:string, name:string, x:number, z:number, tx:number, tz:number): Landmark {
  return {id,name,x,z,radius:2.9,face:Math.atan2(tx-x,tz-z),photo:{x:tx,z:tz}}
}

export const landmarks: Landmark[] = [
  {id:'entrance',name:'학교 현관',x:29,z:-3,radius:1.6,face:0},
  {id:'gate',name:'운정초 교문',x:50,z:4,radius:2,face:Math.PI/2},
  viewpoint('P0','모래 놀이터',18.1,7.6,14.8,5.8),
  viewpoint('P1','두 친구 놀이터',-104.1,-25.2,-108,-26.7),
  viewpoint('P2','하늘길 놀이터',-75.8,-70.9,-79,-73.13),
  viewpoint('P3','바람 놀이터',-138.2,15.2,-141.4,12.99),
  viewpoint('P4','오름 놀이터',-132.1,-83.7,-135.25,-86.2),
  {id:'life',name:'산책길 꽃밭',x:60.7,z:27,radius:4},
  {id:'quest',name:'잔디 마당',x:33,z:69.5,radius:6},
  {id:'battle',name:'숲 가장자리',x:-8,z:69.5,radius:6}
]

export const at = (id: string) => landmarks.find(p=>p.id===id)!
export const feature = (data: MapData,id:number) => data.features.find(f=>f.id===id)!
export const hypot = Math.hypot
export const TAU = 2*Math.PI
export const dist = (p:Point,q:Point) => hypot(p.x-q.x,p.z-q.z)
export const lerp = (a:number,b:number,t:number) => a+(b-a)*t
export function random(seed:number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function inside(points: Pair[], x: number, z: number) {
  let on = false
  for (let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[i], b=points[j]
    if ((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) on=!on
  }
  return on
}

export function segments(path:Pair[], closed:boolean, fn:(a:Pair,b:Pair,i:number)=>void) {
  for(let i=0,n=path.length-(closed?0:1);i<n;i++) fn(path[i], path[(i+1)%path.length], i)
}

export function fenceSegments(data:MapData, fn:(a:Pair,b:Pair,i:number)=>void) {
  const fence = feature(data,641490972).xy
  // 실제 도로 회차부와 학교 동쪽 경계의 굴곡 사이 개구부는 게임용 추정이다.
  segments(fence,true,(a,b,i)=>{
    if(i===3) fn(a,[51.06,6.46],i)
    else if(i===4) fn([51.06,1.44],b,i)
    else fn(a,b,i)
  })
}

export function squaredToSegment(x:number,z:number,ax:number,az:number,bx:number,bz:number) {
  const u=bx-ax,v=bz-az
  const t=Math.max(0,Math.min(1,((x-ax)*u+(z-az)*v)/(u*u+v*v || 1)))
  return (x-ax-u*t)**2+(z-az-v*t)**2
}

let active: MapData | undefined
export async function getData() {
  if (active) return active
  const res = await fetch(import.meta.env.BASE_URL+'map/town.json')
  if (!res.ok) throw Error('운정초 지도 파일을 불러오지 못했습니다. '+res.status)
  const data: MapData = await res.json()
  if (!data.features.some(f=>f.id===641490972) || data.pads.length!==5) throw Error('운정초 지도 구성이 잘못되었습니다.')
  active=data
  return data
}

export function drawMap(c:CanvasRenderingContext2D,p:Point,size:number,meters:number) {
  c.save()
  c.fillStyle='#cce0b7'
  c.fillRect(0,0,size,size)
  const data=active
  if (!data) { c.restore();return }
  c.beginPath()
  c.rect(0,0,size,size)
  c.clip()
  const k=size/meters
  c.translate(size/2,size/2)
  c.scale(k,k)
  c.translate(-p.x,-p.z)
  c.lineJoin=c.lineCap='round'
  const r=meters*.5+9
  const visible=([x,z,u,v]:Bounds)=>x<=p.x+r&&u>=p.x-r&&z<=p.z+r&&v>=p.z-r
  const line=(pts:Pair[],color:string,w:number,closed=false,fill='')=>{
    c.beginPath()
    c.moveTo(pts[0][0],pts[0][1])
    for (let i=1;i<pts.length;i++) c.lineTo(pts[i][0],pts[i][1])
    if(closed)c.closePath()
    if(fill){ c.fillStyle=fill; c.fill() }
    if(w>0){ c.lineWidth=Math.max(w,1/k); c.strokeStyle=color; c.stroke() }
  }
  const disk=(x:number,z:number,r:number,color:string)=>{
    c.beginPath(); c.arc(x,z,r,0,TAU);c.fillStyle=color; c.fill()
  }
  const view=data.features.filter(f=>visible(f.bounds))
  for(const f of view) {
    if(f.layer==='green' && f.closed) line(f.xy,'',0,true,'#a2c68d')
    else if(f.layer==='campus') line(f.xy,'#889a91',.5,true,'#eee5c5')
    else if(f.layer==='parcel' && f.kind==='construction') line(f.xy,'',0,true,'#cbbfad')
  }
  for (const f of view) {
    if(f.layer==='pitch') line(f.xy,'',0,true,f.kind==='basketball'?'#7ab8b1':'#f0cd8e')
    if(f.layer==='playground') line(f.xy,'#b0765d',.5,true,'#e9a283')
    if(f.layer==='road') {
      if(f.sidewalk) line(f.xy,'#edeadd',f.width+4.5)
      line(f.xy,'#92a2a7',f.width)
    }
    if(f.kind==='turning_circle') disk(f.xy[0][0],f.xy[0][1],f.width/2,'#92a2a7')
  }
  for(const f of view)if(f.layer==='path')line(f.xy,'#fff3cd',f.width)
  for(const path of data.trails)if(visible(path.bounds))line(path.xy,'#fff3cd',path.width)
  for(const f of data.pads)if(visible(f.bounds))line(f.xy,'#b77948',.42,true,({
    sand:'#f9db87',mint:'#7dcab7',tangerine:'#ef9962',sky:'#8cc5d9',apricot:'#f3ac84'
  } as Record<string,string>)[f.floor])
  for(const f of view)if(f.layer==='building')line(f.xy,'#597086',.47,true,f.kind==='school'?'#8da5bf':'#adbaca')
  for(const id of ['life','quest','battle']) {
    const a=at(id)
    disk(a.x,a.z,a.radius,'#89bd81')
  }
  fenceSegments(data,(a,b)=>line([a,b],'#797f78',.5))
  c.beginPath(); c.arc(0,0,300,0,TAU); c.lineWidth=1/k;c.strokeStyle='#809781';c.stroke()
  c.restore()
}
