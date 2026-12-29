// 로컬 검수판의 실제 보행면에서 산책로와 건물 입구를 남겨 두고 조경 시안을 만든다.
// node tools/environment-plan.mjs --capture 로 입력 갱신. 교사 검수 자료나 개인 수정본은 변경하지 않는다.
import {readFileSync,writeFileSync} from 'node:fs'
import {districtFill} from './district-fill.mjs'
import {parkFill} from './park-fill.mjs'
import {estatePlan} from './estate-plan.mjs'
import {plantingBeds} from './planting-beds.mjs'
import {drivewayEstates} from '../src/town/parkingPlan.ts'
import {inLakePlot} from '../src/town/lakePlan.ts'
import {onLilyDeck} from '../src/town/planting.ts'
import {inDrive} from '../src/town/estateDrive.ts'
import {Walking,Space} from '../src/town/walk.ts'
import {inside,discoveryPaths} from '../src/town/map.ts'
const root='evidence/map-pilot/'
if(process.argv.includes('--capture')){
 const {chromium}=await import('playwright')
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const url='http://127.0.0.1:'+(process.env.GS2_PORT||5842),p=await browser.newPage()
  await p.goto(url+'/pilot8')
  await p.evaluate(()=>localStorage.setItem('gs2.pilot8.game',JSON.stringify(review.snapshot())))
  const req=p.waitForRequest(r=>r.url()===url+'/api/pilot8'&&r.method()==='POST',{timeout:90000})
  await p.goto(url+'/town/preview.html?room=test&pilot=8&start=envCourt&planting=source')
  const result=await req
  const input=await p.evaluate(async()=>{const {getData,landmarks}=await import('/src/town/map.ts');const {features,boundary}=await getData();return {features,boundary,landmarks}})
  writeFileSync(root+'plan-source.json',JSON.stringify(input))
  writeFileSync(root+'planting-base.json',result.postData())
 }finally{await browser.close()}
}
const read=name=>JSON.parse(readFileSync(root+name+'.json','utf8'))
const data=read('plan-source'),walk=new Walking({...data,pads:[],trails:[]})
const {props}=read('planting-base')
for(const b of props)walk.solid.add(b)
const margins=new Space(),taken=new Space()
for(const {mark,start} of discoveryPaths())margins.segment([start.x,start.z],[mark.x,mark.z],1.3)
// 상가 앞에서 상호를 읽고 문 쪽으로 걸어갈 수 있는 폭을 확보한다.
for(const [x,z] of [[29.59,-107.4],[26.06,-111.09],[37.79,-103.64],[-241.38,-171.75],[629,-567.6],[521,-518],[-787,-231]])margins.dot(x,z,1.44)
for(const m of data.landmarks)margins.dot(m.x,m.z,(m.radius||1)+2)
for(const f of data.features)if(['pitch','playground','campus'].includes(f.layer))margins.polygon(f.xy,.7)
const output='src/town/environment.json'
const walks=data.features.filter(f=>f.layer==='path'&&!f.restricted).map(f=>[f.width,f.xy])
function save(plan){
 if(new Set(plan.items.map(q=>q[0])).size!==plan.items.length)throw Error('중복된 배치')
 writeFileSync(output,JSON.stringify({...plan,walks})+'\n')
}
// 기존 편집 ID와 고정시설을 보존하고 장식용 식재만 다시 산정할 때 사용한다.
if(process.argv.includes('--replant')){
 const plan=JSON.parse(readFileSync(output,'utf8'))
 const streets=process.argv.includes('--streets'),lake=process.argv.includes('--lake')
 const touches=([id,k,x,z,,s,solid])=>{
  const r=plan.types[k][2]*s
  return lake&&!solid&&/^(border-|reed-|park-(oak|pine|cherry|stone|border|hydrangea|reed|rose)-)/.test(id)&&inLakePlot(x,z,r+.15)||
   streets&&(inDrive(x,z,r+.05)||k==='reed'&&onLilyDeck(x,z,r+.05))
 }
 if(streets||lake)console.log('기존 구역에서 옮길 항목',plan.items.filter(touches).length)
 plantingBeds({...plan,data,walk,margins},drivewayEstates(plan.estates),streets||lake?touches:undefined)
 save(plan)
 console.log('식재 갱신 완료 · 기존 환경 항목',plan.items.length)
 process.exit(0)
}
// 표시 이름, 지도 색, 배치 여유 반경, 충돌 반지름(0은 기본 통과), 양 끝점 거리의 절반
const types={
 bed:['벽돌 꽃상자','#b96174',1.22,.31,.83],
 rose:['장미 화단','#dc4a71',.85,0,0],arch:['장미 아치','#c94165',2.1,0,0],
 dial:['꽃시계 광장','#c4955a',1.75,0,0],cherry:['왕벚나무','#e48aab',1.18,.26,0],
 oak:['느티나무','#61923d',1.18,.26,0],pine:['소나무 정원','#1b7658',1.2,.24,0],
 bench:['목재 벤치','#a56242',1.12,.32,.78],light:['꽃등','#d88a24',.37,.13,0],
 planter:['수국 화분','#7463b6',.74,.38,0],border:['계절 화단','#ae5f94',.78,0,0],
 shade:['꽃그늘 정자','#2f817a',2.15,0,0],lotus:['연꽃과 수련','#329599',.88,0,0],
 reed:['물억새','#95a348',.68,0,0],tea:['파라솔 탁자','#d66656',1.62,.52,0],
 market:['과일 가판대','#c97239',1.31,.47,.73],bike:['자전거 거치대','#337897',1.12,.27,.69],
 post:['꽃잎 우체통','#c93249',.51,.21,0],deck:['나무 디딤길','#987050',1,0,0],
 pots:['골목 화분','#cb813c',.88,.23,.55],bollard:['안전 볼라드','#626e88',.21,.15,0],
 sign:['카페 입간판','#256753',.49,.23,0],van:['승합차','#42889c',2.43,.89,1.34],truck:['소형 화물차','#627d9b',2.43,.89,1.34],car:['승용차','#416889',2.31,.84,1.21],
 lantern:['등불 가로등','#397e7b',.45,.13,0],rest:['나무 평상','#a67f56',1.25,.36,.63],
 hydrangea:['수국 꽃길','#826dbb',.7,0,0],stone:['조경석과 풀','#768988',.8,0,0]
}
const zones={envRose:['호수공원 · 장미원',379,-1173],envBlossom:['호수공원 · 벚꽃길',85,-1550.32],
 envWaterGarden:['호수공원 · 연꽃 쉼터',370,-1182],envPier:['호수공원 · 꽃길 산책',323,-1147],
 envArcade:['야당역 · 노천 거리',521,-518],envPlaza:['야당역 · 만남의 광장',629,-567.6],
 envAvenue:['이마트 · 가로 정원',-787,-231],envEntry:['한빛마을 8단지',83.06,-98.37],envDoor:['운정초',52.91,3.97]}
const items=[],totals={}
let zone='호수공원',solidCount=0
const fix=x=>+x.toFixed(2),rad=Math.PI/180
function put(kind,x,z,a=0,s=1,force=false){
 x=fix(x);z=fix(z);s=fix(s)
 const [, ,size,r]=types[kind],pad=size*s,wet=kind==='lotus'
 if(!inside(data.boundary,x,z)||x>67&&x<202&&z>-160&&z<12||x>-73&&x<68&&z>-53&&z<62)return
 if(wet){
  if(!walk.solid.water.contains(x,z)||walk.solid.bridge.contains(x,z,1.8)||taken.contains(x,z,.56))return
 }else{
  if(!walk.walkable(x,z,force?.21:pad)||margins.contains(x,z,pad))return
  if(!force&&(walk.preferred.contains(x,z,pad+.28)||taken.contains(x,z,pad*.79)))return
 }
 // 각 구역에 충돌 물체 예산을 나눠 한 곳에만 벤치가 몰리지 않도록 한다.
 const block=!!r&&solidCount<1760
 if(r&&!block)return
 if(block)solidCount++
 const key=kind+'-'+Math.round(x*100)+'_'+Math.round(z*100)
 items.push([key,kind,x,z,Math.round(a)%360,s,block])
 totals[zone]=(totals[zone]||0)+1
 taken.dot(x,z,pad*.84)
 return true
}
function path(x,z,u,v,spacing,fn){
 const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
 for(let i=0,at=spacing*.5;at<length;i++,at+=spacing)fn(i,(d,k=0)=>[x+dx*(at+k)-dz*d,z+dz*(at+k)+dx*d],-Math.atan2(dz,dx)/rad)
}
// 지면의 꽃시계와 양쪽 출입구 사이 남북·동서 통로를 비운다.
function rosette(x,z,k){
 put('dial',x,z,0,k,true)
 for(const [dx,dz,a] of [[0,6,0],[0,-6,0],[-6,0,90],[6,0,90]])put('arch',x+dx*k,z+dz*k,a,k,true)
 for(const [d,n] of [[3.7,16],[5.4,24],[7.2,32]]){
  for(let i=0;i<n;i++){
   if(i%(n/4)===0)continue
   const t=i*2*Math.PI/n
   const kind=d===7.2?(i%4===2?'light':i%4===1?'hydrangea':'rose'):'rose'
   put(kind,x+k*d*Math.cos(t),z+k*d*Math.sin(t),-i*360/n,k*(d===5.4?.9:.83))
  }
 }
 for(const i of [-1,1]){
  put('bench',x+i*k*3.95,z-7.8*k,i*-23,k)
  put('cherry',x+i*k*6.3,z-6.8*k,0,.93*k)
 }
}
rosette(380,-1173,1)
rosette(316,-1146,.82)
put('shade',356,-1175,25,1.08)
put('post',373,-1171,26)
for(const [x,z,u,v] of [[21.8,-1547.48,119.466,-1551.876],[119.466,-1551.876,145.849,-1552.73],[355,-1147,364,-1161],[364,-1161,370,-1183],[316,-1147,355,-1147],[370,-1182,387,-1182]]){
 path(x,z,u,v,3.5,(i,pt,a)=>{
  const side=i%2?-1:1
  put('cherry',...pt(side*3.5),a,side<0?1.1:.9)
  put(i%4===0?'bench':'light',...pt(-side*2.16),a+(side<0?180:0),.94)
  for(const s of [-1,1])for(const t of [-.94,.8])put(i%3?'hydrangea':'rose',...pt(s*2.82,t),a,.83)
  if(i%6===1)put('arch',...pt(0),a+90,.95,true)
 })
}
for(const x of [47,82,119])put('post',x,-1547.7-.045*(x-22)+2.1,180)
for(const [x,z,u,v] of [[351,-1187,394,-1187],[334,-1146,350,-1146],[193,-1604,223,-1611],[216,-1567,226,-1570]]){
 path(x,z,u,v,1.34,(i,pt,a)=>{for(const s of [-1,1])put('lotus',...pt(s*(1+Math.sin(i)*.71)),a+i*23,.73+i%3*.13)})
}
const parks=data.features.filter(f=>f.layer==='park')
const lakeAt=(x,z)=>z< -1010&&parks.some(f=>(f.id===7004603||f.id===476618871)&&inside(f.xy,x,z))
const busy=(x,z)=>x>443&&x<679&&z< -307&&z> -745
for(const f of data.features.filter(f=>f.layer==='lake')){
 for(let j=1;j<f.xy.length;j++){
  path(...f.xy[j-1],...f.xy[j],4.75,(i,pt,a)=>{
   for(const s of [-1,1]){
    const [x,z]=pt(s*1.3)
    if(z> -1080||!inside(data.boundary,x,z))continue
    if(walk.solid.water.contains(x,z))put('lotus',x,z,a,.79+(j%3)*.11)
    else put('reed',x,z,a,.9)
   }
  })
 }
}
function scatter(list,pad,spacing){
 for(const f of list)for(let j=1;j<f.xy.length;j++){
  path(...f.xy[j-1],...f.xy[j],spacing,(i,pt,a)=>{
   const [x,z]=pt(0)
   if(!inside(data.boundary,x,z))return
   const n=Math.abs((i*7+j*31+f.id)%41)
   zone=lakeAt(x,z)?'호수공원':busy(x,z)?'역세권':'동네 산책로'
   const set=zone==='호수공원'?['hydrangea','cherry','rose','bench','light','border','pine','cherry','hydrangea','stone','rest','rose']:
    busy(x,z)?['lantern','market','pots','tea','sign','planter','bike','pots','bench','light']:
    ['border','pine','bench','oak','stone','lantern','hydrangea','border','planter','bike']
   if(zone==='동네 산책로'&&n%6!==0||zone==='호수공원'&&n%3!==0||zone==='역세권'&&n%2!==0)return
   for(const side of [-1,1]){
    const angle=a+(side>0?180:0),d=side*(f.width*.5+pad)
    if(!put(set[(n+side+2+j)%set.length],...pt(d),angle,.92)&&n%5===0)put(n%2?'border':'stone',...pt(d),angle,.85)
    if(n%5===0)put('hydrangea',...pt(d,1.74),angle,.86)
   }
  })
 }
}
zone='역세권'
for(const [x,z,u,v] of [[619,-573.5,640,-566.3],[619,-585,618,-545],[521,-532,520,-509],[594,-574,617,-574],[520,-511,533,-508],[-798,-231,-772,-231]]){
 path(x,z,u,v,3.4,(i,pt,a)=>{
  for(const side of [-1,1]){
   const angle=a+(side===1?180:0)
   const type=['lantern','market','planter','tea','bike','pots','sign'][i+(side<0?2:0)]||'bench'
   if(!put(type,...pt(side*3.27),angle,.94))put('pots',...pt(side*2.33),angle,.91)
  }
 })
}
zone='상가'
for(const f of data.features.filter(f=>f.plaza)){
 const i=f.plaza.edge,xy=f.xy,a=xy[i],b=xy[(i+1)%xy.length]
 if(!a||!b)continue
 path(...a,...b,5.7,(i,pt,angle)=>{
  for(const s of [-1,1])for(const d of [3.24,4.62]){
   if(put(['pots','sign','market','tea','bike','planter'][i%6],...pt(d*s),angle+(s<0?180:0),.85))break
  }
 })
}
zone='주거지'
for(const f of data.features.filter(f=>f.layer==='building'&&f.kind==='apartments')){
 const xy=f.xy
 for(let j=0;j<xy.length;j++)path(...xy[j],...xy[(j+1)%xy.length],12.5,(i,pt,a)=>{
  const n=Math.abs((i+j+f.id)%9)
  if((i+j+f.id)%3!==0)return
  for(const s of [-1,1]){
   if(put(['pine','border','bike','stone','oak','pine','rest','hydrangea','bench'][n],...pt(s*(n===4?5:3.5)),a,.94)){
    put('border',...pt(s*3.07,2.37),a,.93)
    if(n%2)put(n%3?'stone':'hydrangea',...pt(s*3.77,-2.22),a,.85)
   }
  }
 })
}
// 폭이 넓고 보행로와 떨어진 길가에만 차를 세운다.
for(const f of data.features.filter(f=>f.layer==='road'&&f.sidewalk)){
 for(let j=1;j<f.xy.length;j++)path(...f.xy[j-1],...f.xy[j],87,(_,pt,a)=>{
  if(!lakeAt(...pt(0)))put(j%5===0?'truck':j%3===0?'van':'car',...pt(f.width/2+3.52),a,.89)
 })
}
scatter(data.features.filter(f=>f.layer==='path'&&!f.restricted&&!f.bridge),1.92,7.5)
scatter(data.features.filter(f=>f.layer==='road'&&f.sidewalk&&!f.tunnel),3.96,16)
// 두 구역은 기본 모델을 유지한다. 수정한 항목에 한해 해당 원본 생성을 생략한다.
for(const s of [-1,1]){
 items.push(['pilot-bench'+s,'bench',fix(110.94+s*1.016),-55.411,0,1,true])
 items.push(['pilot-lamp'+s,'lantern',fix(110.94+s*7),-51.93,0,.87,true])
}
for(const [x,z,n] of [[18.82,-1.792,8],[14.66,-1.792,8],[106.66,-87.68,10],[122.1,-87.68,11],[120.3,-63.04,12],[105.03,-76.94,10],[125.29,-77.24,9],[89.23,-55.01,8]])
 items.push(['pilot-bed'+x.toString().replace('.','_'),'bed',x,z,0,fix(n/6),true])
const settings={data,walk,taken,margins,items,types,zones}
const estates=estatePlan(settings)
console.log('호수공원 추가',parkFill(settings))
districtFill(settings)
plantingBeds(settings,estates)
console.log(totals,items.length,solidCount,props.length)
save({types,zones,items,walks,estates})
