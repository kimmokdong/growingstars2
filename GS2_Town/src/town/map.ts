import {photoPlan,schoolDoor,schoolGroundPlan,unjeongId} from './pilotSchoolPlan.ts'
import {gameCrossings,districtCrossings,gateWalks} from './crossings.ts'
import {lakeSpots,lakePlots,windPlan,reedPlan,rosePlan,butterflyPlan,splashPlan,fairPlan,type LakePath,type LakePlaza} from './lakePlan.ts'
import {owlClearing} from '../field/shared/outings.ts'

/** 수평 좌표 1칸 = 1m. X는 동쪽, Z는 남쪽. 관찰 좌표를 등록 시설점과 구분한다. */
export type Point = { x: number; z: number }
export const TOWN_RADIUS=900
export const WATER_LEVEL=-.21
/** 남쪽 간선도로와 공사 구역 너머의 별도 게임 권역. 현장 도로 판별에는 사용하지 않는다. */
export const isSouth=(p:Point)=>!fullTown&&p.z>142
export type Landmark = Point & {
  id:string;name:string;radius:number;face?:number;photo?:Point
  /** 게임용 안내가 끝나는 지점과 관찰 단서. 촬영 각도만 도 단위이다. */
  trail?:Point;hint?:string;span?:number;azimuth?:number;elevation?:number;stop?:string;aimHeight?:number
}
export type Pair = [number, number]
export type Bounds = [number, number, number, number]
export type Polyline = { xy: Pair[]; bounds: Bounds; width: number }
export type Trail = Polyline & { id: string }
export type Feature = Polyline & {
  bankWidths?:number[]
  plaza?:import('./pilotDistrict.ts').Plaza
  surveyed?:{height:number;levels:number}
  frontage?:{faces:{edge:number;stores:string[][]}[]}
  id: number; kind: string; layer: 'building'|'node'|'path'|'road'|'pitch'|'parcel'|'campus'|'green'|'playground'|'park'|'water'|'lake'|'rail'|'wall'|'parking'
  closed: boolean; inside: boolean; levels: number; base: number; height: number
  number: string; sidewalk: boolean; lanes: string; name: string; source: string
  holes?:Pair[][];member?:number;crossing?:string;tunnel?:boolean;bridge?:boolean;restricted?:boolean
}
export type Pad = {
  id: string; x: number; z: number; area: number; floor: string; xy: Pair[]; bounds: Bounds
  raw: Pair; move: number; reason: string
}
export type MapData = { crossings?:typeof gameCrossings;boundary?:Pair[];features: Feature[]; pads: Pad[]; trails: Trail[];core?:MapData;outer?:MapData;pilotPacket?:unknown;planting?:Feature[] }

function viewpoint(id:string, name:string, x:number, z:number, tx:number, tz:number): Landmark {
  return {id,name,x,z,radius:2.9,face:Math.atan2(tx-x,tz-z),photo:{x:tx,z:tz}}
}

function sight(id:string,name:string,x:number,z:number,tx:number,tz:number,u:number,v:number,
  hint:string,stop:string,span:number,azimuth:number,elevation:number):Landmark{
  return {...viewpoint(id,name,x,z,tx,tz),trail:{x:u,z:v},hint,stop,span,azimuth,elevation}
}
function bus(id:string,name:string,x:number,z:number):Landmark {
  return {id,name,x,z,radius:2.1,face:Math.PI/4,stop:id}
}

export const landmarks: Landmark[] = [
  {id:'entrance',name:'학교 현관',...schoolDoor,radius:1.06,face:0},
  {id:'gate',name:'운정초 교문',x:50,z:4,radius:2,face:Math.PI/2},
  viewpoint('P0','모래 놀이터',18.1,7.6,14.8,5.8),
  // 아파트 사이로 놀이기구가 보이는 실제 시야. 관찰 지점·보행 경로는 그대로 둔다.
  {...viewpoint('P1','두 친구 놀이터',-104.1,-25.2,-108,-26.7),span:7.85,azimuth:248,elevation:32},
  {...viewpoint('P2','하늘길 놀이터',-75.8,-70.9,-79,-73.13),span:8.9,azimuth:267,elevation:30,aimHeight:1.12},
  {...viewpoint('P3','바람 놀이터',-138.2,15.2,-141.4,12.99),span:9.8,azimuth:76,elevation:36},
  {...viewpoint('P4','오름 놀이터',-132.1,-83.7,-135.25,-86.2),span:12.8,azimuth:174,elevation:30},
  {id:'life',name:'산책길 꽃밭',x:60.7,z:27,radius:4},
  {id:'quest',name:'잔디 마당',x:33,z:69.5,radius:6},
  {id:'battle',name:'숲 가장자리',x:-8,z:69.5,radius:6},
  sight('P5','새암공원 시비길',-583,-55,-586,-58,-567,-55,'꽃밭 사이에 시가 새겨진 곳','bus1',8.25,36,32),
  sight('P6','한빛공원 쉼터',-517,-537,-520,-540,-517,-521,'기와지붕 아래 그늘이 진 곳','bus2',12,37,34),
  sight('P7','오름공원 바람길',-61,-660,-61,-664,-77,-660,'커다란 바람개비가 도는 곳','bus3',9,19,31),
  sight('P8','소리천 보행교',579,-567.5,597.5,-573.5,579,-551.5,'물 위를 건너는 다리가 있는 곳','bus5',23,-28,31),
  sight('P9','덕이도서관',37,583,29,574,53,583,'책을 펼친 모습의 조형물이 있는 곳','bus6',18,21,34),
  sight('P10','덕이근린공원 축구장',103,743,123.8,742,103,727,'초록 잔디에 골대가 서 있는 곳','bus6',34,-59,49),
  sight('P11','야당역 앞',629,-567.6,640,-566,629,-551.6,'파란 지붕 아래 역 이름이 보이는 곳','bus5',19,-72,28),
  {id:'water',name:'소리천 체험 데크',x:584.6,z:-133,radius:2.35,face:Math.PI/2,stop:'bus4'},
  {id:'arena1',name:'한빛 숲길',x:137,z:69.5,radius:6,stop:'bus0'},
  {id:'arena2',name:'새암 숲터',x:-553,z:-151,radius:6,stop:'bus1'},
  {id:'arena3',name:'오름 마당',x:-129,z:-639,radius:6,stop:'bus3'},
  {id:'arena4',name:'덕이 풀밭',x:101,z:698,radius:6,stop:'bus6'},
  {id:'arena5',name:'소리천 둔치',x:561,z:-187,radius:6,stop:'bus4'},
  bus('bus0','운정초',62.8,39),bus('bus1','새암공원',-559,31),
  bus('bus2','한빛공원',-507,-516),bus('bus3','오름공원',-110,-665),
  bus('bus4','소리천',578,-101),bus('bus5','야당역',579,-523),
  bus('bus6','덕이근린공원',71,565)
]

export const at = (id: string) => landmarks.find(p=>p.id===id)!
export const feature = (data: MapData,id:number) => data.features.find(f=>f.id===id)!
// 화면의 8방향 키로 곧장 걸을 수 있는 열린 쪽에서 단서를 건넨다.
export function trailEnd(mark:Landmark,from:Point):Point {
 if(mark.trail)return mark.trail
 const diagonal=20*Math.SQRT1_2
 switch(mark.id){
  case 'P1':return from.x<mark.x?{x:mark.x-diagonal,z:mark.z-diagonal}:{x:mark.x+20,z:mark.z}
  case 'P2':return from.x<mark.x?{x:mark.x+12,z:mark.z-12}:{x:mark.x+diagonal,z:mark.z+diagonal}
  case 'P3':return {x:mark.x+20,z:mark.z}
  case 'P4':return {x:mark.x+diagonal,z:mark.z+diagonal}
  default:return mark
 }
}

/** 단서를 받은 뒤 스스로 찾는 마지막 길. 차도와 보도는 바꾸지 않고 조경만 비워 둔다. */
export function discoveryPaths(){
  return landmarks.flatMap(mark=>{
    if(!mark.photo||mark.id==='P0')return []
    const left=trailEnd(mark,{x:mark.x-1,z:mark.z}),right=trailEnd(mark,mark)
    return (left.x===right.x&&left.z===right.z?[left]:[left,right]).map(start=>({mark,start}))
  })
}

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

/** 소리천변의 산책로 중심선과 야당과선교 중심선이 만나는 세 지점이다.
 * 실제 개구부의 크기나 출입 가능 여부는 알 수 없어서 게임에서는 보도 폭만 열어 둔다. */
export function underpasses(data:MapData,add:(x:number,z:number,yaw:number,width:number,depth:number)=>void){
  const over=feature(data,402146075)
  if(!over)return
  for(const id of [768068062,879946507]){
    const route=feature(data,id)
    if(!route)continue
    segments(route.xy,false,(a,b)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1]
      segments(over.xy,false,(c,d)=>{
        const u=d[0]-c[0],v=d[1]-c[1],det=dx*v-dz*u
        if(Math.abs(det)<.00001)return
        const s=((c[0]-a[0])*v-(c[1]-a[1])*u)/det
        const t=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/det
        if(s<0||s>=1||t<0||t>=1)return
        const sign=Math.sign(dz)
        add(a[0]+s*dx,a[1]+s*dz,Math.atan2(sign*dx,sign*dz),route.width,over.width)
      })
    })
  }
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
// 저장 학급은 개발·빌드 모두 같은 정적 지도와 조경을 사용한다. 검수용 옵션은 따로 분리한다.
const query=typeof location==='undefined'?null:new URLSearchParams(location.search)
export const starsRoom=query?.get('room')==='stars'
const trial=import.meta.env?.DEV&&!starsRoom?query:null
export const preset=trial?.get('style')||'D'
export const pilot=trial&&['test','test2','traffic'].includes(trial.get('room')??'')&&location.hostname==='127.0.0.1'
  ?trial.get('pilot')||'':''
export const fullTown=starsRoom||pilot==='8'&&preset==='D'
export const trafficRoom=trial?.get('room')==='traffic'
export const trafficPilot=fullTown&&(starsRoom||trafficRoom||trial?.get('room')==='test')
export const environmentPilot=fullTown&&trial?.get('environment')!=='off'
/** 검수판에서만 이전 모델 비교를 허용한다. */
export const detailPilot=environmentPilot&&trial?.get('detail')!=='before'&&!trial?.get('start')?.startsWith('envBefore-')
// 예전 교사 모형을 쓰는 시연 화면은 막힌 건물 바깥에서 시작한다.
if(query&&!detailPilot)Object.assign(at('entrance'),{x:.8,z:2,radius:1.65,face:Math.PI/2})
// 셔틀과 산책길은 기존 건물·식재 생성을 건드리지 않는 학생용 지점으로 관리한다.
export const lakeStop=bus('bus7','운정호수공원',389,-1114)
export const lakeStops=[lakeStop,bus('bus8','호수 동쪽',800.4,-1300.45)]
export const lakeWalks:Landmark[]=starsRoom?lakeSpots:[]
// 지도 로딩 중에도 저장 학급에서 덕이 방면 셔틀을 제안하지 않는다.
export const reachable=(p:Landmark)=>!!p&&(!starsRoom||p.stop!=='bus6')&&inPlayArea(p)
// 낚시 기록과 도감은 기존 물가 활동을 공유한다. 지점 판정과 캐스팅 원점도 한곳에서 정한다.
export const brookDeck:Landmark={id:'water',name:'한빛 실개천',x:111.2,z:-187.7,radius:1.65,face:Math.PI/2}
export function fishingDeck(p:Point,river:Landmark){
  return fullTown&&Math.hypot(p.x-brookDeck.x,p.z-brookDeck.z)<=brookDeck.radius?brookDeck:river
}

// 지면 구멍, 물가 메시, 실개천 충돌이 같은 윤곽을 쓴다.
export function banks(f:Feature) {
  const n=(a:Pair,b:Pair):Pair=>{
    const x=b[0]-a[0],z=b[1]-a[1],d=hypot(x,z)||1
    return [-z/d,x/d]
  }
  return f.xy.map((p,i)=>{
    const a=i?n(f.xy[i-1],p):n(p,f.xy[1])
    const b=i+1<f.xy.length?n(p,f.xy[i+1]):a
    const w=f.bankWidths?.[i]??f.width
    const k=w*.5/Math.max(.59,1+a[0]*b[0]+a[1]*b[1])
    const at=(s:number):Pair=>[p[0]+s*(a[0]+b[0])*k,p[1]+s*(a[1]+b[1])*k]
    return [at(1),at(-1),at(1+.47/w),at(-1-.47/w)]
  })
}
export const townFeatures=()=>active?.features
export async function getData() {
  if (active) return active
  const read=async <T=MapData>(name:string):Promise<T>=>{
    const res=await fetch((import.meta.env?.BASE_URL??'/')+'map/'+name+'.json')
    if(!res.ok)throw Error('운정초 지도 파일을 불러오지 못했습니다. '+name+' '+res.status)
    return res.json()
  }
  type SavedMap={area:import('./pilotDistrict.ts').PlayArea;packet:Parameters<typeof import('./mapPatch.ts').applyPilot>[1]}
  const [core,land,links,saved]=await Promise.all([read('town'),read('outer'),read('links'),starsRoom?read<SavedMap>('unjeong'):undefined])
  if (!core.features.some(f=>f.id===641490972) || core.pads.length!==5 || !land.features.some(f=>f.id===469324159))
    throw Error('운정초 지도 구성이 잘못되었습니다.')
  const outer={features:land.features,pads:[],trails:links.trails}
  if(starsRoom||pilot==='8'){
    const {applyPilot}=await import('./mapPatch.ts')
    if(starsRoom&&(!saved?.area?.boundary?.length||!saved?.packet?.items?.length))
      throw Error('저장 학급의 운정 지도 구성을 확인해 주세요.')
    const packet=starsRoom?saved!.packet:JSON.parse(localStorage.getItem('gs2.pilot8.game')||'null')
    core.planting=core.features
    applyPilot(core,packet)
    if(fullTown){
      const {expandArea}=await import('./pilotDistrict.ts')
      let area=saved?.area
      if(!starsRoom){
        const response=await fetch('/api/pilot8/world')
        if(!response.ok)throw Error('전체 검수 지도를 생성해 주세요.')
        area=await response.json()
      }
      expandArea(core,area!,outer)
      if(environmentPilot){
        const {revisePlaygrounds}=await import('./playSites.ts')
        photoPlan(core,landmarks)
        revisePlaygrounds(core,landmarks)
      }
    }
    core.pilotPacket={...packet,full:fullTown}
  }
  active={core,outer,boundary:core.boundary,features:core.features.concat(outer.features),trails:core.trails.concat(outer.trails),pads:core.pads}
  if(fullTown){
    // 안길로 바뀐 차도의 옛 횡단보도는 지도, 노면, 길 안내에서 함께 뺀다.
    const roads=new Set(active.features.filter(f=>f.layer==='road'&&!f.tunnel).map(f=>f.id))
    active.crossings=core.crossings=districtCrossings.filter(c=>roads.has(c.road))
  }
  return active
}

export const inPlayArea=(p:Point)=>!active?.boundary||inside(active.boundary,p.x,p.z)
export const playBoundary=()=>active?.boundary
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
  const campus='#eee5c5'
  const view=data.features.filter(f=>visible(f.bounds))
  for(const f of view) {
    if(f.layer==='green' && f.closed) line(f.xy,'',0,true,'#a2c68d')
    else if(f.layer==='park') line(f.xy,'#76a46f',.5,true,'#8fcb8d')
    else if(f.layer==='parking')line(f.xy,'',0,true,'#bebfbe')
    else if(f.layer==='campus') line(f.xy,'#889a91',.5,true,campus)
    else if(f.layer==='parcel' && f.kind==='construction') line(f.xy,'',0,true,'#cbbfad')
  }
  for(const f of view)if(f.layer==='lake'){
    line(f.xy,'#459ab6',.6,true,'#68bcd4')
    for(const ring of f.holes??[])line(ring,'',0,true,'#9bc384')
  }
  for (const f of view) {
    if(f.layer==='pitch') line(f.xy,'',0,true,f.kind==='basketball'?'#7ab8b1':'#f0cd8e')
    if(f.layer==='playground'&&!(environmentPilot&&(f.id===1182992140||f.id===1182992141))) line(f.xy,'#b0765d',.5,true,'#e9a283')
  }
  // 보도는 차로보다 먼저 한 번에 그려 사거리 안에 테두리가 가로지르지 않게 한다.
  for(const f of view)if(f.layer==='road'&&f.sidewalk&&!f.tunnel)line(f.xy,'#edeadd',f.width+4.5)
  for(const f of view) {
    if(f.layer==='road') {
      line(f.xy,f.tunnel?'#aab6ac':'#92a2a7',f.width)
    }
    if(f.kind==='turning_circle') disk(f.xy[0][0],f.xy[0][1],f.width/2,'#92a2a7')
  }
  for(const f of view)if(f.layer==='rail')line(f.xy,'#757286',f.width)
  for(const f of view)if(f.layer==='water')line(f.xy,'#44abcd',f.width)
  for(const f of view)if(f.layer==='path'&&!f.restricted&&f.crossing!=='unmarked')
    line(f.xy,f.bridge?'#bd7a50':f.crossing?'#fffef5':'#fff3cd',f.width)
  for(const path of data.trails)if(visible(path.bounds))line(path.xy,'#fff3cd',path.width)
  // 조경에 그려진 길은 이동 판정에 다시 넣지 않는다.
  if(detailPilot&&(starsRoom||query?.get('planting')!=='source')){
    const near=([x,z,w,h]:readonly number[])=>Math.abs(x-p.x)<=w+r&&Math.abs(z-p.z)<=h+r
    const plaza=({x,z,rx,rz}:LakePlaza,fill:string,edge='#b78051',yaw=0)=>{
      c.beginPath();c.ellipse(x,z,rx,rz,-yaw,0,TAU)
      c.fillStyle=fill;c.fill()
      c.strokeStyle=edge;c.lineWidth=Math.max(.46,1.3/k);c.stroke()
    }
    const paths=(plan:LakePath[],deck=false)=>{
      for(const {xy,width} of plan)line(xy,deck?'#975834':'#b28b5a',width+Math.max(.72,2/k))
      for(const {xy,width} of plan)line(xy,deck?'#ffca84':'#fff4ce',width)
    }
    if(near(lakePlots.wind)){
      paths(windPlan.paths)
      plaza(windPlan.mill,'#ffba82');plaza(windPlan.yard,'#f8d694')
    }
    if(near(lakePlots.butterfly)||near(lakePlots.approach)){
      for(const wing of butterflyPlan.wings){
        plaza({...wing,rx:wing.rx+2.8,rz:wing.rz+2.8},'#ffe1ae','#b88f60',wing.yaw)
        plaza(wing,wing.top?'#ffac7a':'#c5a4dc','#84688c',wing.yaw)
      }
      paths(butterflyPlan.paths)
      plaza(butterflyPlan.hotel,'#f6d5a6');plaza(butterflyPlan.square,'#ffe6ba')
    }
    if(near(lakePlots.rose)){
      const {square,fountain,pavilion,entry}=rosePlan
      plaza(square,'#ffb5b0','#b45d65')
      plaza({...square,rx:10.1,rz:8.73},'#f58f98','#ffe9ba')
      paths(rosePlan.paths)
      plaza(fountain,'#52bbc3','#fff4d6');plaza(pavilion,'#f5d09d');plaza(entry,'#ffe1b6')
    }
    if(near(lakePlots.reeds)){
      paths(reedPlan.paths,true)
      for(const deck of reedPlan.platforms)plaza(deck,'#f3b464','#975834')
    }
    if(near(lakePlots.splash)){
      const {square,pool,pond,stream}=splashPlan
      plaza(square,'#ffe1a5')
      paths(splashPlan.paths)
      plaza(pool,'#62cfde','#fff8dc');plaza(pond,'#79d9cc','#fff8dc')
      line(stream.xy,'#62cfde',stream.width)
    }
    if(near(lakePlots.fair)){
      const {square,stage}=fairPlan
      paths(fairPlan.paths)
      plaza(square,'#ffd69d')
      c.fillStyle='#9863aa'
      c.fillRect(square.x+stage.u-stage.width/2,square.z+stage.v-stage.depth/2,stage.width,stage.depth)
    }
  }
  if(meters<560){
    for(const path of gateWalks)line(path,'#fff3cd',1.81)
    for(const {a,b,width,span} of data.crossings??gameCrossings){
      const x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5
      if(Math.abs(x-p.x)>r+span||Math.abs(z-p.z)>r+span)continue
      const dx=b[0]-a[0],dz=b[1]-a[1]
      const w=Math.max(width,6/k),length=Math.max(span,7/k)
      c.save();c.translate(x,z);c.rotate(Math.atan2(dz,dx))
      c.fillStyle='#406978';c.fillRect(-length/2,-w/2,length,w)
      const n=Math.max(3,Math.min(Math.round(length*k/3.6),8))
      c.fillStyle='#fffdf3'
      for(let i=0;i<n;i++)c.fillRect(-length/2+(i+.22)*length/n,-w*.42,length/n*.55,w*.84)
      c.fillStyle='#ffd36b'
      for(const j of [-1,1])c.fillRect(j*length/2-.255,-w*.51,.51,w*1.02)
      c.restore()
    }
  }
  for(const f of data.pads)if(visible(f.bounds))line(f.xy,'#b77948',.42,true,({
    carrot:'#fc9b51',heart:'#f78e99',plane:'#73bbdc',web:'#69b9bd',ship:'#4ea1c5',rope:'#98cea5',square:'#ebcb8e',
    sand:'#f9db87',mint:'#7dcab7',tangerine:'#ef9962',sky:'#8cc5d9',apricot:'#f3ac84'
  } as Record<string,string>)[f.floor])
  const building=(xy:Pair[],palette:string)=>{
    if(meters<155){
      line(xy,'#536f76',.56,true,palette)
      c.save();c.clip();line(xy,'#f1ead4',1.18,true);line(xy,'#526f77',.25,true)
      c.restore()
    }else line(xy,'#597086',.47,true,palette)
  }
  for(const f of view)if(f.layer==='building'){
    const palette=f.kind==='school'?'#81aba2':f.kind==='apartments'?'#97afba':'#bab4a6'
    if(starsRoom&&f.id===unjeongId){
      const {passage,north,south}=schoolGroundPlan(f)
      line(passage,'',0,true,campus)
      building(north,palette)
      building(south,palette)
    }else building(f.xy,palette)
    if(f.holes)for(const ring of f.holes)line(ring,'#597086',.47,true,campus)
  }
  for(const id of ['life','quest','battle','arena1','arena2','arena3','arena4','arena5']) {
    const a=starsRoom&&id===owlClearing.id?owlClearing:at(id)
    disk(a.x,a.z,a.radius,'#89bd81')
  }
  fenceSegments(data,(a,b)=>line([a,b],'#797f78',.5))
  if(data.boundary){
    c.setLineDash([7/k,5/k]);line(data.boundary,'#397e69',2/k,true);c.setLineDash([])
  }else{c.beginPath();c.arc(0,0,TOWN_RADIUS,0,TAU);c.lineWidth=1/k;c.strokeStyle='#809781';c.stroke()}
  c.restore()
}
