import type {Wall} from './buildings'
import {detailPilot,type Feature} from './map.ts'
import {mix,shade,sun} from './paint'
import complex from './complex.json'
import {blockStyle} from './blockStyle'

const names:Record<string,string>=complex
const ivory=0xfff4dc,bronze=0xb78958,brass=0xffd58c,ink=0x254c55
const trims=[0x40736f,0x4d7587,0x457c78,0x647c86]
const canopyWidth=(cell:number)=>Math.min(4.45,cell-.13)
const opening=(cell:number)=>Math.min(2.36,canopyWidth(cell)-1.06)

// 단지명과 동 번호를 분리해 간판 글자를 재사용한다. 긴 명칭은 현관에서 읽기 쉬운 형태로 줄인다.
function lobbyName(b:Feature){
 const title=(names[String(b.id)]||(detailPilot?b.name?.match(/^(한빛마을|한울마을|해솔마을)\s*(\d+)단지/)?.[0].replace(/마을\s*/,'마을 ')||b.name:b.source==='pilot'?b.name:''))?.replace(/^일산하이파크시티(\d+)단지.*$/,'하이파크시티 $1단지').replace(/아파트$/,'')
 const label=b.number?.trim()
 return {title,tag:label?label.endsWith('동')?label:label+'동':''}
}

/** 나무를 심기 전에 현관 앞 여유 공간을 한 번만 표시한다. 장애물이나 차도는 열지 않는다. */
export function apartmentApproach(w:Wall,u:number,cell:number,paths=w.art.walk.preferred){
 if(detailPilot&&!w.art.sample&&paths===w.art.walk.preferred){
  const side=Math.min(1.6,cell*.41)
  w.art.lobbies.push({front:w.xy(u,1.88),sides:[w.xy(u,1.03),w.xy(u-side,1.24),w.xy(u+side,1.24)]})
 }
 if(!w.art.sample)paths.segment(w.xy(u,.15),w.xy(u,2),opening(cell)*.5+.47)
}

/** 아파트 1층의 기존 현관 한 칸만 바꾼다. 창의 반복 간격과 상층 입면은 건드리지 않는다. */
export function apartmentTrim(w:Wall,b:Feature,index:number){
 const district=!!w.art.parent
 const count=Math.max(1,Math.round(w.width/(district?4.72:4.45)))
 const cell=w.width/count
 const u=(district?Math.floor(count/2)+.5:.5)*cell-w.width/2
 const span=canopyWidth(cell)
 const top=Math.min(2.84,b.height/b.levels-.06)
 const lintel=top-.49
 const door=opening(cell)
 const jamb=(span-door)*.5
 const {title,tag}=lobbyName(b)
 const style=w.art.data.boundary?blockStyle(b):undefined
 const color=style?.ink??trims[(Number.parseInt(b.number,10)||Math.abs(b.id))%trims.length]
 const stone=mix(ivory,color,.18),frame=shade(color,.39)
 const radius=span*.5
 const localDoor=detailPilot&&!!tag&&span>3.53&&jamb>.74
 if(!district)apartmentApproach(w,u,cell)

 // 입구의 목재 벽과 유리 미닫이문. 연속된 외벽 하단 띠를 가리고 바깥쪽 통로는 그대로 둔다.
 w.panel(u,lintel*.5,.217,span,lintel,ink)
 for(const side of [-1,1]){
  const mid=u+side*door*.25
  const post=u+side*(radius-jamb*.5)
  const edge=u+side*(radius-.133)
  w.glass(mid,lintel*.5,.227,door*.5-.058,lintel-.151,index+side+4,0xbfe6e7)
  w.panel(mid,1.237,.236,door*.5-.03,.071,ivory)
  w.panel(mid,1.18,.236,door*.5-.03,.024,frame)
  w.panel(mid,.153,.236,door*.5-.03,.111,0x869b98)
  w.box(u+side*.089,1.014,.26,.043,.48,.069,brass,bronze)
  w.panel(post,lintel*.5,.233,jamb-.032,lintel-.035,bronze)
  w.wood(post,lintel*.5,.239,jamb-.051,lintel-.053,0xffd68e)
  w.panel(post,.204,.247,jamb-.04,.356,stone)
  for(const y of [.407,.728,1.803])w.panel(post,y,.246,jamb-.04,.023,bronze)
  // 1층 기둥의 깊이는 벽 가까이에만 둔다. 보행 높이 위에서 받침이 처마까지 뻗는다.
  w.box(edge,lintel*.5,.154,.252,lintel,.283,ivory,stone)
  w.skin(edge,.007,.301,.249,lintel-.026,ivory,false,stone,.14)
  w.box(edge,.177,.174,.307,.352,.326,stone,shade(stone,.18))
  w.panel(edge,.365,.333,.305,.041,ivory)
  const cap=edge+side*.039
  w.p.tri(w.at(cap,lintel-.398,.277),w.at(cap,lintel,.78),w.at(cap,lintel,.277),stone)
  w.box(edge,lintel-.079,.447,.264,.157,.645,ivory,stone)
  // 빛과 아래 받침을 하나의 작은 벽등에 묶는다.
  if(localDoor&&side>0)continue
  const lamp=u+side*(door*.5+(jamb-.25)*.5)
  w.panel(lamp,1.237,.254,.181,.484,frame)
  w.box(lamp,1.236,.299,.142,.374,.099,0xffedb5,0xffc578)
  for(const y of [1.03,1.441])w.panel(lamp,y,.354,.208,.039,frame)
 }
 w.box(u,lintel*.5,.242,.044,lintel-.044,.047,0xc1ccbf)
 w.panel(u,lintel-.083,.255,door,.112,frame)
 w.panel(u,.065,.26,door,.068,0xc2b599)
 // 별도의 통행 장애물 없이 문 앞 매트와 포장 경계만 낮게 표시한다.
 const [x,z]=w.xy(u,.956)
 w.art.brush(x,z,'tile',48).floor(x,-.005,z,span,1.91,0xf6dfbc,w.yaw)
 w.mat(u,.796,door*.88,.681,frame)
 w.shadow(u,.457,radius+.5,1.32)

 // 얇은 차양에는 밝은 석재 테두리와 살짝 접힌 금속 지붕을 두어 위에서 재질이 읽히게 한다.
 const front=style?1.174+style.form*.065:1.174
 w.box(u,lintel+.166,front*.5,span+.076,.357,front,color,frame)
 w.box(u,top-.084,front*.5,span+.152,.092,front+.112,ivory,stone)
 w.box(u,top-.015,front*.5,span-.016,.041,front-.054,sun(color,.32))
 // 위에서 보이는 덮개는 공용 유리의 반사 무늬와 알루미늄 이음매를 재사용한다.
 const panes=w.art.brush(w.x,w.z,'glass',36)
 const n=Math.max(3,Math.round((span-.4)/1.06)),bay=(span-.41)/n
 for(let i=0;i<n;i++){
  const left=u+(i-n*.5)*bay+.018,right=left+bay-.036
  const y=top+.014,a=((i+index)%4)*.25+.053
  panes.quad(w.at(left,y,front-.128),w.at(right,y,front-.128),w.at(right,y,.189),w.at(left,y,.189),style?.form===3?0xffe0a9:0xcde6e0,
   [[a,.731],[a+.161,.731],[a+.161,.972],[a,.972]])
  if(i>0)w.box(left-.018,top+.029,(front+.066)/2,.042,.042,front-.288,stone)
 }
 for(const side of [-1,1]){
  w.box(u+side*(radius-.075),top+.014,front*.5,.045,.044,front-.057,sun(color,.72))
 }
 w.box(u,lintel+.011,front*.5,span+.115,.058,front+.062,stone,bronze)
 w.wood(u,lintel+.203,front+.012,span+.032,.344,0xffd095)
 // 동 번호판은 그늘진 처마에서도 대비가 유지되게 한다.
 const numWidth=tag&&title?Math.min(1.28,span*.319):0
 const leftWidth=span-numWidth-.143
 const label=title||tag||'공동 현관'
 const center=u-numWidth*.5
 w.panel(center,lintel+.207,front+.026,leftWidth,.321,frame)
 w.text(label,center,lintel+.211,front+.036,Math.min(leftWidth-.106,label.length*.256),.358,ivory)
 if(numWidth){
  const at=u+(span-numWidth)*.5-.049
  w.panel(at,lintel+.207,front+.031,numWidth-.047,.327,ink)
  w.text(tag,at,lintel+.21,front+.045,Math.min(numWidth-.093,tag.length*.251),.386,brass)
 }

 if(localDoor){
  const control=u+door*.5+(jamb-.25)*.5
  // 현관의 호출장치와 자동문 감지기. 전용 물체는 벽 안쪽·매트 위로 한정한다.
  w.box(control,1.242,.289,.252,.683,.126,0x425a62,ink)
  w.panel(control,1.237,.355,.219,.645,0x243c44)
  w.panel(control,1.438,.359,.169,.159,0x7dc2c0)
  w.panel(control,1.468,.363,.116,.026,ivory)
  w.panel(control,1.428,.363,.074,.014,ivory)
  for(let i=0;i<3;i++)for(const j of [-1,0,1])
   w.panel(control+j*.053,1.278-i*.059,.361,.037,.035,0xcbd1c9)
  w.panel(control,1.003,.36,.125,.059,0xffc461)
  w.box(u,lintel-.084,.294,.398,.096,.091,0x1c3040)
  w.panel(u,lintel-.084,.347,.126,.035,0x85ddc4)
  for(const side of [-1,1]){
   const mid=u+side*door*.25
   w.panel(mid,.647,.243,door*.5-.077,.061,0xfdf3d7)
   w.panel(mid,.599,.244,door*.5-.077,.021,0x6b9390)
   w.panel(mid,1.583,.238,.338,.308,color)
   w.text('자동',mid,1.588,.249,.253,.181,ivory)
   const jambEdge=u+side*(radius-.151)
   for(const y of [.512,.941,1.393,1.854])w.panel(jambEdge,y,.311,.236,.018,stone)
   w.box(jambEdge,lintel-.127,.757,.17,.089,.331,frame)
   w.box(jambEdge,lintel-.182,.757,.141,.029,.263,0xffe890)
  }
  // 유리 고정대 오른쪽에 위에서 읽히는 동 번호를 새긴다.
  for(const v of [.18,front-.11])w.box(u,top+.034,v,span-.303,.046,.058,ivory)
  const number=u+span*.5-.683
  const [nx,nz]=w.xy(number,.641)
  w.box(number,top+.059,.641,.876,.063,.543,frame)
  w.art.brush(nx,nz,'fascia',36).floor(nx,top+.095,nz,.71,.427,brass,w.yaw,w.art.letters.uv(tag.replace(/동$/,'')))
  for(const side of [-1,1])w.box(u+side*(radius-.158),top+.032,(front+.054)*.5,.095,.046,front-.218,frame)
  // 매트 바깥 점형 블록과 좁은 배수 틈을 별도로 둔다. 동선의 높이와 충돌은 변하지 않는다.
  for(const step of [-1,0,1]){
   const cx=u+step*.338
   const [a,b]=w.xy(cx,1.461)
   w.p.floor(a,.009,b,.327,.317,0xf2b345,w.yaw)
   for(const dx of [-.093,0,.093])for(const dz of [-.088,0,.088]){
    const [x,z]=w.xy(cx+dx,1.461+dz)
    w.p.floor(x,.013,z,.043,.046,0xffdf85,w.yaw)
   }
  }
  for(const side of [-1,1]){
   const mid=u+side*(radius-.413)
   w.p.floor(...w.at(mid,.007,.89),.145,1.066,0x8c8d82,w.yaw)
   for(let i=0;i<9;i++)w.p.floor(...w.at(mid,.01,.428+i*.113),.091,.039,0x435054,w.yaw)
  }
 }
}
