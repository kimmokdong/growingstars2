import {Walking} from './walk.ts'
import type {Feature,Pair,MapData} from './map.ts'

// 시범판에서만 사용한다. 지도 원본과 검수 상태는 바꾸지 않는다.
type ShopSide={edge:number;shops:[string,string][];upstairs:string[]}
export type Plaza=ShopSide&{
  title:string; address:string; floors:number; color:number; accent:number
  sides?:ShopSide[]
}
export const shopSides=(plaza:Plaza)=>[plaza,...(plaza.sides??[])]
// 점포는 상가정보의 도로명주소로 선별했다. 윗층은 길찾기용 대표 간판이며 호수 순서가 아니다.
export const plazas:Record<number,Plaza>={
  // 같은 도로명 주소에 상가가 두 곳이다. 현장 검수로 지정한 동쪽 정문에만 무인마트를 둔다.
  1182992142:{title:'한빛마을 7단지 정문상가 · 동쪽',address:'와석순환로 61',floors:2,edge:1,color:0x365875,accent:0x68b4b3,
    shops:[['한빛옷수선','tailor'],['도깨비냉장고','unmanned']],upstairs:['차 수학학원','한빛미술교습소'],
    sides:[
      {edge:2,shops:[['새로움네일','nail']],upstairs:['해피클래스영어학원']},
      {edge:3,shops:[['JJ헤어','salon']],upstairs:[]},
      {edge:4,shops:[['한빛세븐부동산','estate']],upstairs:[]}
    ]},
  1182992143:{title:'한빛마을 7단지 서쪽 상가',address:'와석순환로 61',floors:2,edge:1,color:0x376b61,accent:0xf4bb50,
    shops:[['GS25 운정7단지점','market']],upstairs:['준수학교습소'],
    sides:[{edge:4,shops:[['한빛7단지부동산','estate']],upstairs:['오름헤어']}]},
  471689284:{title:'이마트 파주운정점',address:'한울로 123',floors:5,edge:3,color:0x375157,accent:0xffba27,
    shops:[['던킨','bakery'],['배스킨라빈스','cafe'],['뉴욕버거','snack'],['송사부고로케','bakery']],upstairs:['몰리스','문화센터','완구 · 문구']},
  634835858:{title:'호수프라자',address:'경의로 1070',floors:7,edge:6,color:0x216c68,accent:0x458b82,
    shops:[['과자창고','market'],['한솥도시락','dining'],['봄날약국','pharmacy']],upstairs:['연세청담내과','서울호수치과']},
  634835859:{title:'명동프라자',address:'경의로 1080',floors:10,edge:6,color:0x26687a,accent:0x279caa,
    shops:[['GS25','market'],['던킨','bakery'],['배스킨라빈스','cafe'],['맘스터치','snack'],['일상약국','pharmacy']],upstairs:['아이푸른 어린이수영장','소희발레트리학원','청담클루빌어학원']},
  645296307:{title:'중앙타워',address:'경의로 1066',floors:9,edge:9,color:0x52657d,accent:0x6490a9,
    shops:[['왓더버거','snack'],['우리들약국','pharmacy']],upstairs:['봄날치과','이을무용학원']},
  645296308:{title:'삼융프라자',address:'경의로 1068',floors:7,edge:1,color:0x684974,accent:0xdd9160,
    shops:[['프롬디오븐','bakery'],['오렌즈','glasses'],['우지커피','cafe']],upstairs:['운정한빛동물병원','고흐미술학원','드뷔시음악학원']},
  645296309:{title:'하나프라자',address:'소리천로8번길 46',floors:6,edge:4,color:0x804b38,accent:0xe8a04d,
    shops:[['오빠네옛날떡볶이','snack'],['운정김밥','dining']],upstairs:['이철헤어커커','어노트헤어']},
  933635319:{title:'삼융시네마',address:'경의로 1074',floors:10,edge:3,color:0x315572,accent:0xc85240,
    shops:[['운정시네마약국','pharmacy'],['빽다방','cafe'],['우리할매떡볶이','snack'],['파리바게뜨','bakery'],['이마트24','market']],upstairs:['운정야당정형외과','365다정한치과','송수학','으뜸50안경']},
  1154043621:{title:'호수프라자 Ⅱ',address:'소리천로8번길 36',floors:2,edge:1,color:0x9f4636,accent:0xf5ac47,
    shops:[['버거킹','snack']],upstairs:[]}
}

export function outline(b:Feature,xy:Pair[]):Feature{
 const x=xy.map(p=>p[0]),z=xy.map(p=>p[1])
 return {...b,xy,bounds:[Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)]}
}

// 꼭짓점 평균은 오목한 현관 쪽으로 치우친다. 다각형의 면적 중심과 방향을 고정한다.
function apartment(b:Feature){
 let sum=0,sx=0,sz=0
 let [x,z]=b.xy.at(-1)!
 for(const [u,v] of b.xy){
   const cross=x*v-u*z
   sx+=(x+u)*cross;sz+=(z+v)*cross;sum+=cross
   x=u;z=v
 }
 if(!Number.isFinite(sum)||Math.abs(sum)<1)throw Error('8단지 외곽선의 면적을 확인하세요.')
 const cx=sx/(3*sum),cz=sz/(3*sum)
 const shrink=([u,v]:Pair):Pair=>[cx+.9*(u-cx),cz+.9*(v-cz)]
 return {...outline(b,b.xy.map(shrink)),holes:b.holes?.map(ring=>ring.map(shrink)),
   surveyed:b.surveyed??{height:b.height,levels:b.levels},levels:5,height:13.5}
}

// 기존 게임 외곽 중 골목과 맞닿은 두 쌍의 벽만 물린다. 교사 도형의 변 번호를 재사용하지 않는다.
function alley(b:Feature){
 const key=b.id
 if(![634835858,645296308,645296307].includes(key))return b
 const [n,x0,z0]=key===634835858?[12,488.8,-566.2]:key===645296308?[4,481.9,-509.5]:[29,481.9,-508]
 if(b.xy.length!==n||Math.hypot(b.xy[0][0]-x0,b.xy[0][1]-z0)>.15)throw Error('야당역 골목 원본이 변경되어 다시 확인해야 합니다.')
 return outline(b,b.xy.map(([x,z],j)=>{
   let shift=0
   if(key===634835858&&j>=1&&j<=6)shift=-.975
   if(key===645296308)shift=j>=2?.975:-2.265
   if(key===645296307)shift=j===0||j>=27?2.265:2.265*Math.max(0,1-(z+508-(x-481.9)*.123)/15)
   return [x-.122*shift,z+.99253*shift]
 }))
}

type Info={levels?:number;commercial?:boolean;apartment?:boolean;number?:string;title?:string;edge?:number;shops?:[string,string][];upstairs?:string[]}
export type PlayArea={boundary:Pair[];extras:Feature[];omitted:number[];updates:Record<number,Info>}

// 차도 예외를 횡단보도 목록에 넣으면 큰길과 겹친 지점도 뚫린다. 안길 자체만 보행로로 바꾼다.
export function sharedLane(f:Feature){
 if(f.layer!=='road'||f.bridge||f.tunnel||f.restricted||f.width>6.5||Number(f.lanes)>=2)return false
 if(f.kind==='service'||f.kind==='living_street')return true
 return ['unclassified','residential'].includes(f.kind)&&(!f.name||/길$|단지|골목/.test(f.name))
}

// 원본에서 검증한 동향 정면만 게임에서 서향으로 돌린다. 편집기로 선택한 다른 면은 유지한다.
function westFront(b:Feature){
 const face=b.frontage?.faces[0]
 if(!face)return b.frontage
 const area=b.xy.reduce((sum,[x,z],i)=>{
   const [u,v]=b.xy[(i+1)%b.xy.length]
   return sum+x*v-u*z
 },0)
 const normalX=(i:number)=>{
   const [x,z]=b.xy[i],[u,v]=b.xy[(i+1)%b.xy.length]
   const len=Math.hypot(u-x,v-z)
   return len>=Math.max(14,face.stores.length*3.5)?Math.sign(area)*(v-z)/len:0
 }
 if(normalX(face.edge)<.98)return b.frontage
 const west=b.xy.map((_,i)=>i).filter(i=>normalX(i)<-.98)
 if(west.length!==1)return b.frontage
 // 벽의 진행 방향이 반대이므로 편의점은 남쪽, 분식집은 북쪽에 그대로 둔다.
 return {faces:[{edge:west[0],stores:[...face.stores].reverse()}]}
}

function districtFeature(b:Feature,info?:Info):Feature{
 if(sharedLane(b))return {...b,layer:'path',kind:'alley',crossing:undefined}
 if(b.layer!=='building'||b.base)return b
 // 기존 OSM이 오피스텔을 아파트로 표시한 곳은 대장과 대응한 교사 용도를 우선한다.
 if(info?.commercial&&b.kind==='apartments'&&!info.apartment)b={...b,kind:'office',number:''}
 if(b.kind==='apartments'||info?.apartment){
   return apartment({...b,kind:'apartments',number:b.number||info?.number||''})
 }
 if(b.id===642080908)return {...b,levels:2,height:6.5,frontage:westFront(b)}
 const fixed=plazas[b.id]
 if(!fixed&&!info?.commercial&&!['commercial','retail','office'].includes(b.kind))return b
 const next=fixed?alley(b):b
 const floors=Math.max(1,fixed?.floors??info?.levels??b.levels??1),levels=Math.min(floors,5)
 const height=levels<5?3.75+(levels-1)*2.85:11.9+Math.min(5,floors-5)*.31
 let plaza=fixed
 if(!plaza&&info?.edge!==undefined&&info.shops){
   const paint=[0x3b786f,0x466184,0x965f4f,0x756089,0x996a33]
   plaza={title:info.title||b.name||'',address:'',floors,edge:info.edge,
    color:paint[Math.abs(b.id)%paint.length],accent:0xf3b45a,shops:info.shops,upstairs:info.upstairs||[]}
 }
 const result={...next,levels,height}
 if(!plaza)return result
 const faces=shopSides(plaza).map(({edge,shops})=>{
   const a=next.xy[edge],d=next.xy[(edge+1)%next.xy.length]
   if(!a||!d||Math.hypot(a[0]-d[0],a[1]-d[1])<3.5*shops.length)throw Error(plaza.title+' 정면을 확인하세요.')
   return {edge,stores:shops}
 })
 return {...result,plaza,frontage:{faces}}
}

// 제공한 지도에서 보이는 실개천을 동 번호와 와석순환로 굴곡에 맞춰 옮긴 근사선.
// 한빛로와 단지 진입부 아래는 복개 구간으로 남겨 기존 통행을 가로막지 않는다.
function waterside():Feature[]{
 const add=(id:number,xy:Pair[],width:number,bankWidths?:number[]):Feature=>{
   const path=id<=-805&&id>=-807
   return outline({id,xy,width,bankWidths,bounds:[0,0,0,0],closed:false,inside:true,
    kind:path?'footway':'brook',layer:path?'path':'water',levels:0,height:0,base:0,
    name:path?'실개천 산책길':'한빛 실개천',number:'',sidewalk:false,lanes:'',source:'pilot'},xy)
 }
 return [
   // 차도 폭 11m + 인도 2.2m. 인도 바깥쪽에 1~2m 폭으로 두고 횡단부 아래는 복개한다.
   add(-801,[[-213,-218],[-202,-210.8],[-190,-204.6],[-179,-199.3],[-167,-193.6],[-160,-190.8]],1.56),
   add(-811,[[-152,-188],[-140,-183.2],[-133,-180.2],[-110,-174.8],[-98,-171.4],[-86,-169.1],[-77,-167.3]],1.62),
   add(-812,[[-68,-166.3],[-54,-164.2],[-42,-163.1],[-33,-162.7],[-22,-163]],1.55),
   add(-813,[[-12,-163.3],[6,-164],[12,-164.6],[25,-166.6]],1.55),
   add(-814,[[36,-168.1],[45,-169.5],[55,-172.2]],1.6),
   add(-802,[[112.1,-187.7],[114,-187.7],[117.2,-188.45],[119.5,-190],[123,-192],[129,-194.1],[133,-195.5],[138,-196.5],[145,-198.2],[151,-200.6]],1.9,[4.3,5.18,4.27,3.17,2.16,1.96,1.81,1.82,1.78,1.82]),
   add(-803,[[196,-214.1],[200,-214.5],[205,-216.4],[210,-218.3],[218,-220.7],[226,-222.5]],1.77),
   add(-804,[[276,-233.6],[294,-234.8],[309,-236.4],[324,-238.3],[345,-237.3],[362,-236.8]],1.52),
   add(-805,[[112,-148],[108,-152],[106.7,-157],[106.7,-170],[108,-180],[106.7,-185.9],[107.85,-187.7],[109.65,-187.7]],1.94),
   {...add(-806,[[323,-1147],[355,-1147]],2.8),bridge:true,name:'물빛다리'},
   {...add(-807,[[355,-1147],[364,-1161],[370,-1183]],2.2),name:'분수 산책길'}
 ]
}

// 게임 바닥 윤곽으로 정면을 다시 검사한다. 바로 앞이 벽·주차장·차도인 경우에만 다른 면을 찾는다.
function placeShops(b:Feature,walk:Walking){
 const plaza=b.plaza
 if(!plaza||plazas[b.id])return
 const ring=b.xy,n=Math.max(1,plaza.shops.length)
 const reverse=ring.reduce((sum,[x,z],i)=>{
   const [u,v]=ring[(i+1)%ring.length]
   return sum+x*v-z*u
 },0)>0
 function score(edge:number){
   let a=ring[edge],c=ring[(edge+1)%ring.length]
   if(reverse)[a,c]=[c,a]
   const dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz)
   if(l<3.5*n)return -Infinity
   let clear=0
   for(let j=0;j<n;j++){
     const t=.5+(j+.5-n/2)*Math.min(l/n,8.55)/l
     if([1.1,1.85,2.6].every(d=>walk.walkable(a[0]+dx*t-dz/l*d,a[1]+dz*t+dx/l*d,.34)))clear++
   }
   return clear*10+(dx-dz)/l+Math.min(.95,l/60)
 }
 let best=plaza.edge,quality=score(best)
 if(quality>=10*n-1.5)return
 for(let i=0;i<ring.length;i++){
   const value=score(i)
   if(value>quality){best=i;quality=value}
 }
 if(best===plaza.edge)return
 b.plaza={...plaza,edge:best}
 b.frontage={faces:[{edge:best,stores:plaza.shops}]}
}

// 서버는 합쳐진 지도, 학생판은 중심부와 외곽을 각각 넘긴다. 같은 입력 도형에 같은 규칙을 한 번만 쓴다.
export function expandArea(core:MapData,area:PlayArea,outer?:MapData){
 if(!area?.boundary?.length)throw Error('건물 지도 경계가 없습니다.')
 const align=lakeWalks(core.features.concat(outer?.features??[],area.extras))
 const convert=(fs:Feature[])=>fs.filter(f=>f.layer!=='building'||!area.omitted.includes(f.id))
  .map(f=>districtFeature(align(f),area.updates[f.id]))
 const extra=area.extras.concat(waterside())
 core.boundary=area.boundary
 if(outer){
   core.features=convert(core.features)
   outer.features=convert(outer.features.concat(extra))
   outer.boundary=area.boundary
 }else core.features=convert(core.features.concat(extra))
 const features=outer?core.features.concat(outer.features):core.features
 const walk=new Walking({...core,features})
 for(const b of features)if(b.plaza)placeShops(b,walk)
}

// 지도에서 확대된 왕복 차로 폭에 맞춰 경의로 양쪽 보행교와 접속 산책로를 함께 물린다.
// 공통 꼭짓점의 좌표를 같이 바꿔 지도·길찾기·서버의 길과 실제 상판이 한 선을 쓴다.
export function lakeWalks(features:Feature[]){
 const west=[768068055,768068054,476335604]
 const east=[768068071,768068070,477542466,952545035]
 const roads=features.filter(f=>f.layer==='road'&&f.name==='경의로'&&!f.tunnel)
 return (f:Feature)=>{
  if(f.layer!=='path')return f
  // 심학산로 아래의 수변 길은 평면 게임에서 차로를 가로질러 열지 않는다.
  if(f.id===1204323841)return {...f,bridge:false}
  const side=west.includes(f.id)?-1:east.includes(f.id)?1:0
  if(!side)return f
  const xy=f.xy.map(([x,z]):Pair=>{
   if(z< -1390||z> -1070)return [x,z]
   for(const road of roads){
    if(z<road.bounds[1]||z>road.bounds[3])continue
    for(let i=1;i<road.xy.length;i++){
     const [u,v]=road.xy[i-1],[a,b]=road.xy[i]
     if(b===v||(z-v)*(z-b)>0||Math.sign(v-b)!==side)continue
     const slope=(a-u)/(b-v),center=u+(z-v)*slope
     const edge=center+side*((road.width+f.width)/2+.5)*Math.hypot(1,slope)
     if(Math.abs(x-center)<11&&side*(edge-x)>0)x=edge
    }
   }
   return [x,z]
  })
  return outline(f,xy)
 }
}
