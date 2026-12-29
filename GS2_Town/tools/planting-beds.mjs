// 장식용 수목과 꽃을 다시 모아 심는다. 편집기 식별자, 충돌체, 정자와 직접 설계한
// 장미원·벚꽃터널의 식재는 유지한다. 각 점의 좌표는 편집기와 3D가 같은 자료를 읽는다.
import {inside,random,segments,TAU} from '../src/town/map.ts'
import {Space} from '../src/town/walk.ts'
import {inLakePlot} from '../src/town/lakePlan.ts'
import {patch,canopyCover,openGarden,onLilyDeck} from '../src/town/planting.ts'

const trees=new Set(['oak','cherry','pine'])
const wild=new Set([...trees,'border','hydrangea','stone','reed','rose'])
const movable=([id,kind,,,,,solid])=>!solid&&
 (kind==='lotus'||kind==='reed'||id.startsWith('border-')||wild.has(kind)&&/^(yard|ds|park)-/.test(id))
const fixed=n=>+n.toFixed(2)

// 꽃빛과 수관이 붙어서 하나의 경관으로 읽히도록 동네별 우점종과 동반종을 정한다.
const pine=['pine','oak','border','stone']
const bloom=['cherry','oak','border','hydrangea']
const shade=['oak','pine','hydrangea','stone']
const lawn=['oak','cherry','border','hydrangea']
function palette(site,x,z){
 switch(site?.name){
  case '운정호수공원':case '유비파크':
   if(x< -90)return lawn                              // 서쪽 꽃들판
   if(x>465)return shade                             // 동쪽 그늘숲
   return z< -1430?bloom:pine                        // 꽃등섬과 남쪽 솔향 쉼터
  case '오름공원':case '빛오름공원':return bloom
  case '새암공원':case '운정건강공원':return pine
  case '한빛공원':return lawn
 }
 if(site?.layer==='parcel')return [pine,lawn,shade,bloom][site.id%4]
 // 역세권·상가에는 넓은 수관과 보랏빛 띠, 동네 완충녹지에는 작은 꽃 군락을 이어 둔다.
 if(x>438&&z< -305||x< -693&&z< -214)return shade
 return patch(x,z,110,815)>.5?lawn:pine
}

export function plantingBeds({items,data,walk,types,zones,margins},estates,relocate){
 const blocked=new Space(),occupied=new Space(),shore=new Space(),access=new Space()
 const districts=data.features.filter(f=>f.layer==='park'||f.layer==='parcel'&&f.kind!=='construction')
 for(const [,x,z] of Object.values(zones))margins.dot(x,z,1.04)
 for(const f of data.features){
  if(f.layer==='path'&&[768068055,768068054,476335604,768068071,768068070,477542466,952545035].includes(f.id))
   segments(f.xy,false,(a,b)=>access.segment(a,b,f.width/2+.35))
  if(f.layer==='path'||f.layer==='rail')
   segments(f.xy,false,(a,b)=>blocked.segment(a,b,f.width/2+.33))
  if(f.layer==='road'&&!f.tunnel)
   segments(f.xy,f.closed,(a,b)=>blocked.segment(a,b,f.width/2+(f.sidewalk?2.24:.6)))
  if(f.layer==='lake'){
   for(const ring of [f.xy,...(f.holes??[])])segments(ring,true,(a,b)=>shore.segment(a,b,0))
  }
 }
 for(const {lots,links} of estates){
  for(const [,x,z,w,d] of lots)blocked.box(x,z,w*2+.8,d*2+.8)
  for(const [x,z,u,v,w] of links)blocked.segment([x,z],[u,v],w/2+.23)
 }
 const group=[]
 for(const row of items){
  const [id,kind,x,z,,k,solid]=row
  // 경의로 양쪽 보행교의 접속선이 물러났다. 예전 선에 맞춘 비충돌 소품만 길 밖으로 옮긴다.
  const origin=id.match(/(?:^|-)([a-z]+)-(-?\d+)_(-?\d+)$/)
  const edge=origin&&types[origin[1]]?.[2]*1.4
  if(relocate?relocate(row):movable(row)||!solid&&edge&&(access.contains(+origin[2]/100,+origin[3]/100,edge)||
     openGarden(+origin[2]/100,+origin[3]/100,edge))){
   group.push(row);continue
  }
  occupied.dot(x,z,types[kind][2]*k)
 }
 // 보도 가장자리의 가구와 나무 위치를 먼저 고른 뒤 낮은 식재를 끼워 넣는다.
 const order=([,k])=>!wild.has(k)&&k!=='lotus'?0:trees.has(k)?1:2
 group.sort((a,b)=>order(a)-order(b))
 const {road,bridge,water}=walk.solid
 for(const row of group){
  // 자동 식재 ID의 원래 수종과 ㎝ 좌표를 씨앗으로 사용한다. 같은 자료를 여러 번
  // 다시 심어도 조금씩 옆으로 떠밀리지 않고 사용자의 편집은 예전 ID로 적용된다.
  const [id]=row
  const match=id.match(/(?:^|-)([a-z]+)-(-?\d+)_(-?\d+)$/)
  if(!match)throw Error('원래 식재 좌표를 찾지 못했습니다. '+id)
  const [,kind]=match,x=+match[2]/100,z=+match[3]/100
  const wet=kind==='lotus',tree=trees.has(kind),seat=!wet&&!wild.has(kind)
  const yard=id.startsWith('yard-'),lake=id.startsWith('park-')
  const site=wet?null:districts.find(f=>{
   const [l,t,r,b]=f.bounds
   return (!yard||f.layer==='parcel')&&(!lake||f.layer==='park')&&x>=l&&x<=r&&z>=t&&z<=b&&inside(f.xy,x,z)
  })
  const seed=Math.imul(Math.round(x*100),13679)^Math.imul(Math.round(z*100),17939)
  const rng=random(seed),rotation=rng()*TAU
  const atWater=kind==='reed'&&water.contains(x,z,4)
  const theme=palette(site,x,z)
  const bed=patch(x,z,17,466)
  const next=relocate?row[1]:tree?theme[bed<.72?0:1]:
   kind==='border'||kind==='hydrangea'?theme[bed<.65?2:3]:kind
  // 억새원 안쪽은 가장 가까운 빈터까지 50m가 넘는다. 기존 자리부터 정원 외곽까지 탐색한다.
  const clearing=!wet&&!seat&&inLakePlot(x,z,types[next][2]*row[5]+1)
  const reach=clearing?26:wet?18:atWater?11:lake?18:yard?12:8
  const size=seat||relocate?row[5]:fixed(tree?.78+rng()*.53:.65+rng()*.47)
  const radius=types[next][2]*size,spacing=radius*(seat?1:wet?.77:tree?1.2:.83)
  let best=-Infinity,point
  function tryAt(u,v,d){
   if(!inside(data.boundary,u,v)||occupied.contains(u,v,spacing))return
   if(wet){
    if(!water.contains(u,v)||shore.contains(u,v,size)||road.contains(u,v,size+5)||
      bridge.contains(u,v,size+1)||walk.preferred.contains(u,v,size+1)||blocked.contains(u,v,size+.65))return
   }else{
    if(site&&!inside(site.xy,u,v)||blocked.contains(u,v,radius)||margins.contains(u,v,radius)||
      !walk.walkable(u,v,radius)||walk.preferred.contains(u,v,radius+.32)||water.contains(u,v,radius)||
      openGarden(u,v,(tree?radius*1.7:radius)+(relocate?.22:0)))return
    if(kind==='reed'&&onLilyDeck(u,v,radius+.12))return
    if(atWater&&!water.contains(u,v,4.8))return
   }
   // 같은 속의 무리가 바람에 휘어진 비정형 띠를 이룬다. 수련은 연안에, 키 큰 수목은
   // 숲 중심에, 낮은 숙근초는 숲 가장자리와 볕이 드는 열린 땅에 모은다.
   const cover=canopyCover(u,v)
   const band=patch(u+4*Math.sin(v*.115),v+3*Math.sin(u*.137),wet?12:8,wet?677:223)
   const drift=wet?patch(u,v,32,517):tree?cover:1-Math.abs(cover-.42)*1.5
   const score=seat?-d:band*(tree?.37:.7)+drift*(tree?.63:.3)-.048*d/reach
   if(score>best){point=[u,v];best=score}
  }
  tryAt(x,z,0)
  if(seat){
   const a=row[4]*Math.PI/180
   for(let r=.5;r<=5&&!point;r+=.25)for(const s of [-1,1])
    tryAt(fixed(x+s*r*Math.sin(a)),fixed(z+s*r*Math.cos(a)),r)
  }
  for(let j=1;!seat&&j<=22||!point&&j<480;j++){
   const angle=rotation+2.399963*j,r=reach*Math.sqrt(j/22)
   tryAt(fixed(x+r*Math.cos(angle)),fixed(z+r*Math.sin(angle)),r)
  }
  if(!point)throw Error('식재 가능한 자리를 찾지 못했습니다. '+id)
  row.splice(1,5,next,...point,seat||relocate?row[4]:Math.round(rotation*180/Math.PI)%360,size)
  occupied.dot(...point,spacing)
 }
}
