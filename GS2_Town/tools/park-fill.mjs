// 운정호수공원과 유비파크의 검수용 경관. 원래의 물·섬·보행교·산책로는 바꾸지 않는다.
import {inside,random} from '../src/town/map.ts'
import {Space} from '../src/town/walk.ts'

const rad=Math.PI/180,fix=n=>+n.toFixed(2)
// 지도에서 길게 이어진 구간도 꼭짓점마다 간격을 재시작하지 않는다.
function along(line,pitch,fn){
 let d=pitch*.5,i=0
 for(let j=1;j<line.length;j++){
  const [x,z]=line[j-1],[u,v]=line[j],len=Math.hypot(u-x,v-z)
  if(len<.01)continue
  const c=(u-x)/len,s=(v-z)/len
  for(;d<len;d+=pitch){
   const at=(side,step=0)=>[x+c*(d+step)-s*side,z+s*(d+step)+c*side]
   fn(i++,at,-Math.atan2(s,c)/rad)
  }
  d-=len
 }
}

export function parkFill({data,walk,taken,margins,items,types,zones}){
 const park=new Space(),paths=new Space(),rng=random(712403),base=items.length
 const lakes=[],trails=[]
 for(const f of data.features){
  if(f.layer==='park'&&[476618871,7004603].includes(f.id))park.polygon(f.xy,0,f.holes)
  if(f.layer==='lake'&&[7002453,11516430].includes(f.id))lakes.push(f)
  if(f.layer==='path'&&f.xy.some(([x,z])=>z< -980)){
   for(let i=1;i<f.xy.length;i++)paths.segment(f.xy[i-1],f.xy[i],f.width/2)
   if(!f.restricted&&!f.bridge&&f.kind!=='steps')trails.push(f)
  }
 }
 const water=walk.solid.water,bridge=walk.solid.bridge
 const onPark=(x,z)=>park.contains(x,z)&&inside(data.boundary,x,z)
 const stops={
  envParkRink:['호수공원 · 꽃바람 인라인장',275,-1657],
  envParkBridge:['호수공원 · 수련다리',211,-1607],
  envParkIsland:['호수공원 · 꽃등섬',210.78,-1552.6],
  envParkPine:['호수공원 · 솔향 쉼터',205.77,-1163.92],
  envParkGrove:['호수공원 · 동쪽 숲길',542.69,-1455.1],
  envParkMeadow:['호수공원 · 서쪽 꽃들판',-474.53,-1271.16]
 }
 for(const [key,[label,x,z]] of Object.entries(stops)){
  if(!onPark(x,z)||!walk.walkable(x,z,.46))continue
  zones[key]=[label,x,z]
  margins.dot(x,z,1.04)
 }
 let solids=0
 function put(kind,[u,v],a=0,k=1,rail=false){
  const x=fix(u),z=fix(v),scale=fix(k),pad=types[kind][2]*scale
  if(!onPark(x,z)||taken.contains(x,z,pad*.76))return false
  if(kind==='lotus'){
   if(!water.contains(x,z)||bridge.contains(x,z,pad+.23))return false
  }else if(rail){
   // 보행교의 기존 난간 안쪽에만 소품을 고정한다. 가운데 1.7m 이상은 비운다.
   if(!bridge.contains(x,z,-.1)||!water.contains(x,z)||!walk.walkable(x,z,.1))return false
  }else{
   if(!walk.walkable(x,z,pad)||water.contains(x,z,pad)||margins.contains(x,z,pad))return false
   if(paths.contains(x,z,pad+.22)||walk.preferred.contains(x,z,pad+.22))return false
  }
  // 의자 중심부터 양 끝의 통행 여유까지 남아야 장식에서 실제 충돌체로 전환한다.
  const guard=(types[kind][3]+types[kind][4])*scale+.31
  const solid=kind==='bench'&&solids<64&&walk.walkable(x,z,guard)&&!walk.preferred.contains(x,z,guard)
  if(solid)solids++
  const id='park-'+kind+'-'+Math.round(x*100)+'_'+Math.round(z*100)
  items.push([id,kind,x,z,Math.round(a)%360,scale,solid])
  taken.dot(x,z,pad*.82)
  return true
 }

 // 기본 시작점은 호수 한가운데의 보행교다. 꽃등은 마주보게, 화분은 엇갈리게 둔다.
 const crossing=data.features.find(f=>f.layer==='path'&&f.id===476098893)
 if(crossing)along(crossing.xy,3.58,(i,at,a)=>{
  for(const s of [-1,1]){
   if(i%3===0)put(i%6?'light':'lantern',at(1.135*s),a,.8,true)
   else if((i%3===1)===(s===1))put('bed',at(s*1.092),a,.65,true)
   // 가까운 잎에서 먼 꽃으로 번지는 부채꼴 수련 무리와 열린 수면을 번갈아 둔다.
   if((i+2*s+12)%5>2)continue
   for(let j=0;j<7;j++){
    const t=j*2.4,r=.92*Math.sqrt(j)
    put('lotus',at(s*(4.84+Math.sin(i+s)+r*Math.cos(t)),r*Math.sin(t)),a+137*j,.66+rng()*.49)
   }
  }
 })

 // 각 섬과 산책로 입구의 팔각 정자. 정면은 비워 두고 후면을 나무와 꽃으로 감싼다.
 for(const [x,z,yaw,tree,flower] of [
  [218,-1557,-62,'cherry','hydrangea'],[202,-1168,24,'pine','border'],
  [550,-1456,-83,'oak','hydrangea'],[-476,-1264,165,'cherry','border'],
  [76,-1264,-13,'pine','border'],[757,-1399,152,'oak','hydrangea']
 ]){
  const c=Math.cos(yaw*rad),s=Math.sin(yaw*rad)
  const pt=(u,v)=>[x+u*c+v*s,z-u*s+v*c]
  if(!put('shade',[x,z],yaw+22.5,.95))continue
  for(const d of [-1,1]){
   put('lantern',pt(d*1.94,2.46),yaw,.93)
   put('bench',pt(d*3.61,.26),yaw-d*77,.93)
   put('planter',pt(d*2.21,3.6),yaw,.86)
  }
  for(let j=-6;j<=6;j++){
   const angle=j*.31,r=4.35+.26*Math.cos(j*3)
   const arc=d=>pt(d*Math.sin(angle),-d*Math.cos(angle))
   if(j%3===0)put(tree,arc(5.94),yaw+j*31,1.01+rng()*.21)
   put(j%4===1?'stone':flower,arc(r),yaw+j*17,.85)
  }
  for(let j=0;j<4;j++)if(!put('deck',pt(0,2.92+1.57*j),yaw,.77))break
 }

 // 호안과 섬의 둘레를 모두 순회한다. 물 쪽에는 수련, 육지 쪽에는 억새·돌·수국.
 for(const f of lakes)for(const loop of [f.xy,...(f.holes??[])]){
  along([...loop,loop[0]],2.63,(i,at,a)=>{
   if(!onPark(...at(0)))return
   const side=water.contains(...at(1.27))?-1:1
   const burst=Math.sin(i*.31)+Math.cos(i*.073)
   put(i%6===1?'stone':'reed',at(side*(.85+.54*rng())),a+25*rng(),.75+.47*rng())
   if(burst<-.59)return
   put(i%5===1?'stone':i%3?'reed':'hydrangea',at(side*(2.1+rng()),1),a-27,.83+.28*rng())
   put('lotus',at(-side*(2.59+1.01*rng()),.49),a+i*31,.74+.51*rng())
   if(burst>.57){
    put('lotus',at(-side*(4.09+1.14*rng()),-.53),a+i*23,.88+.32*rng())
    put('lotus',at(-side*(5.7+.97*rng()),.61),a+i*19,.62+.38*rng())
   }
  })
 }

 // 구역마다 주 수종과 꽃색이 바뀐다. 산책로에 가까운 낮은 꽃, 그 뒤에 키 큰 나무를 놓는다.
 function palette(x,z){
  if(x< -90)return ['cherry','border','stone']
  if(z< -1430&&x<360)return ['cherry','hydrangea','border']
  if(x>465)return ['oak','hydrangea','reed']
  return ['pine','border','hydrangea']
 }
 for(const f of trails)along(f.xy,5.12,(i,at,a)=>{
  const [x,z]=at(0)
  if(!onPark(x,z))return
  const [tree,flower,accent]=palette(x,z)
  const n=i+Math.abs(f.id),left=n%2?1:-1
  for(const d of [left,-left]){
   const face=a+(d>0?180:0),pt=(v,u=0)=>at(d*(f.width/2+v),u)
   if(d===left){
    if(n%9===0){
     put('bench',pt(2.27),face,.91)
     put('lantern',pt(2.43,-1.74),face,.94)
    }else if(n%4===1)put('light',pt(1.51),face,.92)
    else if(n%23===3)put('rest',pt(2.43),face,1)
    if(n%6!==2)put(n%7?tree:'oak',pt(3.87+1.38*rng()),a+127*i,.84+.39*rng())
   }
   if((n+(d===1?1:3))%5<2)continue
   const length=d===left?4:3
   for(let j=0;j<length;j++){
    const h=j-(length-1)/2
    put((n+j)%5===0?accent:flower,pt(1.19+.31*rng()+.21*h*h,h*1.32),face+19*h,.73+.25*rng())
   }
  }
 })

 // 너른 녹지는 작은 숲 무리 사이로 열린 잔디를 남긴다. 사각 격자가 보이지 않도록 군락의 축을 돌린다.
 for(let u=-608;u<=1005;u+=17)for(let v=-1800;v<-995;v+=17){
  const x=u+rng()*16,z=v+rng()*16
  if(!onPark(x,z)||!walk.walkable(x,z,1.56)||paths.contains(x,z,5.68))continue
  const [tree,flower,accent]=palette(x,z),a=rng()*Math.PI*2
  const pt=(t,r)=>[x+Math.cos(t+a)*r,z+Math.sin(t+a)*r]
  put(tree,[x,z],a/rad,.96+rng()*.37)
  put(rng()<.4?tree:'oak',pt(.07,4.43),a/rad+63,.82+rng()*.28)
  if(rng()>.48)put('pine',pt(1.19,4.08),a/rad+108,.79+rng()*.29)
  for(let i=0;i<5;i++)put(i===1?'stone':i%3?flower:accent,pt(1.61+.61*i,2.36+rng()*.75),a/rad+i*37,.78+rng()*.35)
 }
 return {count:items.length-base,solids}
}
