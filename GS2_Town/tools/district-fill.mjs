// 시범판의 상가·골목·산책로를 잇는 환경 연출. 시설의 위치는 게임용이며 건물과 원본 지도를 수정하지 않는다.
import {readFileSync} from 'node:fs'
import {Space} from '../src/town/walk.ts'
import {HeightField} from '../src/town/terrain.ts'

const read=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url),'utf8'))
const degree=180/Math.PI
const fix=n=>Math.round(n*100)/100
// 구역 하나의 변경으로 다른 길의 배치까지 흔들리지 않도록 각 원본 선의 ID와 거리로 결정한다.
function pattern(id,n){
 let h=Math.imul(id|0,0x6d2b79f5)^Math.imul(n+1,0x45d9f3b)
 h=Math.imul(h^(h>>>16),0x45d9f3b)
 return (h^(h>>>16))>>>0
}

// 잘게 끊긴 OSM 선에도 간격을 이어 간다. 좌측과 우측은 같은 진행 방향을 사용한다.
function along(f,gap,fn){
 let start=0,i=0,d=gap*(.18+pattern(f.id,13)%53*.01)
 for(let j=1;j<f.xy.length;j++){
  const [x,z]=f.xy[j-1],[u,v]=f.xy[j],len=Math.hypot(u-x,v-z)
  if(len<.01)continue
  const c=(u-x)/len,s=(v-z)/len
  for(;d<start+len;d+=gap){
   const a=d-start
   fn((offset,shift=0)=>[x+c*(a+shift)-s*offset,z+s*(a+shift)+c*offset],-degree*Math.atan2(s,c),i++,Math.min(a,len-a))
  }
  start+=len
 }
}

export function districtFill({data,walk,taken,margins,items,types,zones}){
 const exclude=new Space(),garden=new Space(),heights=new HeightField(read('src/town/relief.json'))
 const before=items.length,counts={},features=data.features
 const remaining={shop:32,street:28,home:22,park:14}
 const paths=features.filter(f=>f.layer==='path'&&!f.restricted&&!f.bridge)
 const roads=features.filter(f=>f.layer==='road'&&!f.tunnel&&!f.bridge&&f.kind!=='construction')
 const plazas=features.filter(f=>f.plaza)
 const sector=(x,z)=>x>438&&x<678&&z< -305&&z> -752?'station':
  x< -693&&z> -488&&z< -214?'mall':garden.contains(x,z)?'park':'town'
 // 아파트 마당·공원의 기존 가구는 taken에서 보호하고 교정, 철도, 기존 시범 부지는 따로 비운다.
 exclude.box(134.5,-74,137,174)
 exclude.box(-2.5,4.5,143,118)
 for(const f of features){
  if(f.layer==='park'){
   if([476618871,7004603].includes(f.id))exclude.polygon(f.xy,1.8)
   else garden.polygon(f.xy)
  }
  if(f.layer==='parcel'&&f.kind==='construction')exclude.polygon(f.xy,1)
  if(f.layer==='node'&&['crossing','bus_stop','traffic_signals'].includes(f.kind))exclude.dot(...f.xy[0],2.26)
  if(f.layer==='path'&&(f.bridge||f.restricted||f.kind==='cycleway')||f.layer==='rail'||f.layer==='road'&&!f.tunnel){
   const pad=(f.width||2)/2+(f.sidewalk?2.14:.51)
   for(let j=1;j<f.xy.length;j++)exclude.segment(f.xy[j-1],f.xy[j],pad)
  }
 }
 for(const source of ['public/map/town.json','public/map/links.json']){
  for(const f of read(source).trails)for(let j=1;j<f.xy.length;j++)exclude.segment(f.xy[j-1],f.xy[j],f.width/2+.25)
 }
 // 원점을 지나는 보행 전용 접근부와 간판 앞을 남긴다. 기존 지도에 없는 상호를 임의로 정하지 않는다.
 for(const f of plazas){
  const i=f.plaza.edge,p=f.xy[i],q=f.xy[(i+1)%f.xy.length]
  if(!p||!q)continue
  const n=Math.max(1,f.plaza.shops.length)
  for(let j=0;j<n;j++){
   const t=(j+.5)/n
   exclude.dot(p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),2.68)
  }
 }
 const nearTree=new Space(),furniture=new Space()
 for(const row of items){
  const [,k,x,z,,s]=row
  if(k==='oak'||k==='pine'||k==='cherry')nearTree.dot(x,z,2.42*s)
  if(['tea','market','shade','post','bike','sign'].includes(k))furniture.dot(x,z,2.46*s)
 }
 function put(kind,[px,pz],a=0,s=1,group='street',block=false){
  const x=fix(px),z=fix(pz),k=fix(s),[, ,radius,r]=types[kind],pad=k*radius
  const tree=kind==='pine'||kind==='cherry'||kind==='oak'
  const feature=['tea','market','shade','post','bike','sign'].includes(kind)
  if(exclude.contains(x,z,pad)||margins.contains(x,z,pad)||taken.contains(x,z,pad*.94)||
    walk.preferred.contains(x,z,pad+.38)||!walk.walkable(x,z,pad+.06))return
  if(tree&&nearTree.contains(x,z,1.61*k)||feature&&furniture.contains(x,z,2.18*k))return
  // 4개 발의 높이가 달라져 공중에 뜨는 큰 정원 가구는 완만한 지면에서만 허용한다.
  if(!tree&&r&&pad>.65){
   const h=heights.at(x,z)
   if([[pad,0],[-pad,0],[0,pad],[0,-pad]].some(([u,v])=>Math.abs(h-heights.at(x+u,z+v))>.08))return
  }
  const solid=!!(block&&r&&remaining[group]>0)
  if(solid)remaining[group]--
  const id='ds-'+kind+'-'+Math.round(x*100)+'_'+Math.round(z*100)
  items.push([id,kind,x,z,Math.round(a)%360,k,solid])
  taken.dot(x,z,pad*.94)
  if(tree)nearTree.dot(x,z,2.38*k)
  if(feature)furniture.dot(x,z,2.48*k)
  counts[group]=(counts[group]||0)+1
  return true
 }
 const storefront={cafe:'tea',snack:'sign',market:'market',dining:'tea',fruit:'market',bakery:'sign',flowers:'pots',
  pharmacy:'planter',academy:'bike',book:'bench',stationery:'bike',salon:'planter',laundry:'pots',estate:'sign'}
 // 매장 정면에는 낮은 소품을, 그 바깥에는 파라솔과 진열대를 세운다. 양옆의 보행 띠를 남긴다.
 function fronts(f){
  const shop=f.plaza,points=f.xy,n=points.length
  const idx=shop?.edge??points.reduce((best,p,i)=>{
   const edge=j=>Math.hypot(points[j][0]-points[(j+1)%n][0],points[j][1]-points[(j+1)%n][1])
   return edge(i)>edge(best)?i:best
  },0)
  const p=points[idx],q=points[(idx+1)%n]
  if(!p||!q)return
  const l=Math.hypot(q[0]-p[0],q[1]-p[1])
  if(l<4)return
  const c=(q[0]-p[0])/l,s=(q[1]-p[1])/l
  const side=points.reduce((sum,[x,z],i)=>sum+x*points[(i+1)%n][1]-z*points[(i+1)%n][0],0)>0?-1:1
  const angle=-degree*Math.atan2(s,c)+(side<0?180:0)
  const at=(along,d)=>[p[0]+along*c-d*side*s,p[1]+along*s+d*side*c]
  const count=Math.min(10,Math.max(1,Math.floor(l/(shop?7.2:11))))
  for(let j=0;j<count;j++){
   const seed=pattern(f.id,j),a=l*(j+(j%2?.68:.32))/count
   const category=shop?.shops[Math.min(shop.shops.length-1,Math.floor(a/l*shop.shops.length))]?.[1]
   const main=shop?(storefront[category]||'planter'):['post','pots','bed','bike','planter','bench'][seed%6]
   const group=shop?'shop':'home'
   for(const d of shop?[4.51,6.34,3.76]:[3.23,4.73]){
    if(!put(main,at(a,d),angle,.87,group,seed%3===0))continue
    for(const t of [-1,1])put(t===1?'pots':'border',at(a+t*2.18,d-.27),angle,.81,group)
    break
   }
  }
 }
 for(const f of plazas)fronts(f)
 for(const f of features)if(f.layer==='building'&&!f.plaza&&['residential','house','office','retail','library','public','commercial'].includes(f.kind))fronts(f)

 // 환승 광장, 역 앞 상가 골목, 마트 남측 보도. 가로를 따라 사람 쪽으로 좌석과 매대를 향하게 한다.
 const routes=[
  [[579,-574],[619,-573.5],[639,-566.4]],
  [[618.6,-608],[619,-575],[618,-535]],
  [[521,-556],[520,-509],[519,-479]],
  [[-844,-232.28],[-731,-227.6]]
 ]
 for(const [idx,xy] of routes.entries()){
  const kit=idx<2?['bike','planter','lantern','bench','post','bed','bench','light']:
   idx===2?['sign','planter','tea','pots','lantern','bench']:['bike','market','bed','bench','pots','lantern','tea','planter']
  along({id:idx+31,xy},3.79,(pt,a,i)=>{
   for(const side of [-1,1]){
    const angle=a+(side>0?180:0),type=kit[(i+(side<0?3:0))%kit.length]
    for(const d of [3.04,4.77,6.49]){
     if(put(type,pt(side*d),angle,.89,'shop',i%5===1)){
      put(i%3?'hydrangea':'border',pt(side*d,1.815),angle,.76,'shop')
      break
     }
    }
   }
  })
 }

 const shopping=['bench','pots','lantern','sign','planter','bike','bed','tea','hydrangea','pots','light','bench']
 const gardenSet=['pine','stone','border','oak','hydrangea','bench','light','rose','rest','cherry','stone','oak','border']
 const quiet=['oak','stone','border','lantern','pine','bench','hydrangea','bed','bike','stone','oak','post','border','pots']
 const rim=['pine','oak','stone','oak','lantern','border','pine','stone','oak','bench','hydrangea']
 function greenway(f,road){
  const gap=road?9.75:f.kind==='alley'?8.32:7.17
  along(f,gap,(pt,a,i,left)=>{
   const [x,z]=pt(0),where=sector(x,z)
   const n=pattern(f.id,i),side=n%2?1:-1,angle=a+(side>0?180:0)
   const park=where==='park',retail=where==='mall'||where==='station'
   const list=road?rim:retail?shopping:park?gardenSet:quiet
   const main=list[pattern(f.id,Math.floor(i/3))%list.length]
   const k=i%3===1||main==='oak'||main==='pine'?main:i%2?'stone':'border'
   const d=(f.width||2)/2+(road?(f.sidewalk?4.01:2.98):2.16)
   const group=park?'park':retail?'shop':'street'
   const size=.79+(n>>>9)%21*.01
   const placed=put(k,pt(side*d),angle,size,group,n%17<2)
   if(placed&&left>2.42&&n%3!==1){
    // 한 구간의 화단은 꽃 색을 맞추고 군데군데 잔디가 드러나게 한다.
    const flowers=(pattern(f.id,Math.floor(i/6))%3===0?'hydrangea':park?'rose':'border')
    for(const t of [-1,1])put(flowers,pt(side*(d-.29),t*2.06),angle,.74+(i%3)*.055,group)
   }
   if(!placed||park||retail||n%4===1){
    const other=park?(n%9===0?'rest':'stone'):retail?i%3===1?'pots':'planter':n%3===1?'border':'stone'
    put(other,pt(-side*(d-.27),.84),angle+180,.84,group)
   }
  })
 }
 for(const f of paths)greenway(f,false)
 for(const f of roads)greenway(f,true)
 // 소리천의 마른 둔치에만 억새를 두고 다리와 수면은 비워 둔다.
 for(const f of features.filter(f=>f.layer==='water'&&f.kind==='stream'&&!f.tunnel)){
  along(f,4.35,(pt,a,i)=>{
   const side=i%4===1?1:-1
   for(const t of [-1.05,0,1.12])put(i%7===2&&t===0?'stone':'reed',pt(side*(f.width/2+1.23+.19*Math.sin(i+t)),t),a+i,.77+i%4*.053)
  })
 }
 // 산책로가 드문 공백은 한 칸에 한 그루씩 나열하지 않고 어긋난 무리와 열린 잔디를 교대로 둔다.
 const xs=data.boundary.map(p=>p[0]),zs=data.boundary.map(p=>p[1])
 const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs)
 for(let z=Math.floor(minZ);z<maxZ;z+=21)for(let x=Math.floor(minX);x<maxX;x+=21){
  const n=pattern(x,z),u=x+n%153*.1,v=z+(n>>>8)%171*.1
  if(n%5===0||taken.contains(u,v,4.33)||exclude.contains(u,v,2.7)||!walk.walkable(u,v,2.78))continue
  const where=sector(u,v),park=where==='park',group=park?'park':'street'
  const k=park&&n%13===0?'cherry':n%4===1?'pine':'oak'
  if(!put(k,[u,v],n%360,.79+(n%23)*.01,group))continue
  const a=n%123*.27,parts=park?4:2+n%2
  for(let i=0;i<parts;i++){
   const t=a+1.37*i,d=1.985+.22*Math.sin(n+i)
   const type=i===0?'stone':n%3===1?'hydrangea':'border'
   put(type,[u+Math.cos(t)*d,v+Math.sin(t)*d],-t*degree,.78,group)
  }
 }
 console.log('주거지·상가·산책로 추가',counts,items.length-before)
 return counts
}
