import type {Landmark,MapData,Pad,Feature,Pair,Point} from './map'

// map/운정초_사진지도.html 북쪽이 -Z, 한 칸은 1m. 기존 경기장 동쪽 터치선과 펜스 사이로 맞춘다.
// 학교 정문·교과 활동·원본 JSON은 유지한다. 사진에서 읽은 근사값을 측량 좌표로 취급하지 않는다.
export const sandbox={x:50.68,z:30.16}
export const playView={x:47.94,z:28.95}

// 교사 확인 위치는 남서쪽 울타리의 ㄴ자 구간. 화분의 정확한 간격과 작물 순서는 시범 배치다.
export const farmView={x:-53.74,z:46.42}
export {farmBeds} from '../field/shared/plotSites.ts'

export const unjeongId=642080883
export const floorHeight=3.66
// 외곽선은 원본 그대로다. 안쪽의 절단선만 두어 가리는 동과 지붕 높이를 각각 계산한다.
export function schoolWings(b:Feature){
 const r=b.xy
 const along=(i:number,j:number,t:number):Pair=>[0,1].map(k=>r[i][k]+t*(r[j][k]-r[i][k])) as Pair
 const a=along(0,16,.199),g=along(5,4,.858),s=along(14,15,.632)
 const w:Pair=[-14.92,-6.75]
 const part=(levels:number,xy:Pair[]):Feature=>{
  const xs=xy.map(v=>v[0]),zs=xy.map(v=>v[1])
  return {...b,levels,height:levels*floorHeight,xy,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]}
 }
 return {
  north:part(5,[r[8],...r.slice(9,15),w,r[4],g]),
  west:Object.assign(part(4,[w,r[14],s,r[3],r[4]]),{piloti:true}),
  south:part(4,[a,r[2],r[3],s,r[15],r[16]]),
  terrace:part(1,[r[0],r[1],r[2],a]),
  gym:part(3.5,[r[5],r[6],r[7],r[8],g])
 }
}

// 같은 벽선에서 그림과 서버 보행 경계를 만든다. 기둥은 가장 넓은 하부 받침 기준.
export const schoolDoor={x:-8.6,z:-3.24}
// 길 안내는 문 중앙을 향한다. 입장은 매트 앞 8m 폭과 비스듬한 첫 단의 양 끝까지 허용한다.
export function atSchoolDoor({x,z}:Point){
 return z>=-4.35&&z<=-1.4&&(Math.abs(x-schoolDoor.x)<=4||z<=-3.5&&x>=-13.9&&x<=-2.95)
}
export const schoolStrip:Pair[]=[[51.68,4],[45.73,4],[44,4.19],[6.89,4.19],[4.71,2],[schoolDoor.x,2],[schoolDoor.x,-2.32]]
export function schoolPassage(west:Feature){
 const [nw,ne,se,sw,corner]=west.xy
 const onEdge=(a:Pair,b:Pair,z:number):Pair=>[a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]),z]
 const end=onEdge(corner,sw,9.96),lip=onEdge(ne,se,10.44)
 const columns:Pair[]=[]
 for(const z of [-4.56,.11,5.97,9.61])columns.push([-2.08-.037*(z+6.27),z])
 for(const z of [.32,5.71,9.3])columns.push([-14.8-.037*z,z])
 const dx=ne[0]-nw[0],dz=ne[1]-nw[1],length=Math.hypot(dx,dz)
 const stair=(u:number,d:number):Pair=>[(nw[0]+ne[0])/2+(dx*u-dz*d)/length,(nw[1]+ne[1])/2+(dz*u+dx*d)/length]
 const width=10.92,depth=2.395
 const steps=[stair(-width/2,0),stair(width/2,0),stair(width/2,depth),stair(-width/2,depth)]
 return {columns,steps,width,depth,ceiling:[nw,ne,lip,end,corner],room:[end,lip,se,sw]}
}

// 지도에는 지붕 대신 1층 외곽선을 그린다. 통로 양쪽 입구를 가로지르는 테두리는 남기지 않는다.
export function schoolGroundPlan(b:Feature){
 const {ceiling,room}=schoolPassage(schoolWings(b).west)
 return {
  passage:ceiling,
  north:[...b.xy.slice(4,15),ceiling[0]],
  south:[...b.xy.slice(0,4),room[0],room[1],...b.xy.slice(15)]
 }
}

export function photoPlan(core:MapData,marks:Landmark[]){
 const i=core.pads.findIndex(p=>p.id==='P0'),mark=marks.find(p=>p.id==='P0')
 if(i<0||!mark)throw Error('운정초 놀이터와 관찰 지점을 함께 확인하세요.')
 const {x,z}=sandbox,raw=core.pads[i].raw
 const left=47.18,right=54.18,top=24.06,bottom=36.26
 const pad:Pad={id:'P0',x,z,raw,floor:'sand',area:(right-left)*(bottom-top),
   xy:[[left,top],[right,top],[right,bottom],[left,bottom]],bounds:[left,top,right,bottom],
   move:Math.hypot(x-raw[0],z-raw[1]),reason:'운정초 사진지도에 따른 운동장 동쪽 시범 배치'}
 core.pads[i]=pad
 Object.assign(mark,playView,{face:Math.atan2(x-playView.x,z-playView.z),photo:{x,z}})
}
