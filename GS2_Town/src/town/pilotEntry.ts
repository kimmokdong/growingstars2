import type {TownArt} from './art'
import type {Garden} from './foliage'
import {detailPilot,type Pair} from './map.ts'
import {shade,sun,type V} from './paint'

// 단지 안길 북쪽의 빈 땅을 활용한 게임용 배치. 경비실, 문주, 주차장 출입구는 실측 위치가 아니다.
// 모든 구조물은 642080900번 안길 바깥에 두며, 가림은 건물과 같은 깊이 검사를 쓴다.
const pine=0x255e59,deep=0x173d44,brass=0xf0b95e,cream=0xfff2d5,pearl=0xe6ddc8
const slate=0x4c6267,iron=0x263946,red=0xdc5f48,mint=0x7adbaf,soil=0x775340
const daylight=0xffe594

function cutCorners(x:number,z:number,w:number,d:number,r:number):Pair[]{
 const l=x-w/2,t=z-d/2,u=x+w/2,v=z+d/2
 return [[l+r,t],[u-r,t],[u,t+r],[u,v-r],[u-r,v],[l+r,v],[l,v-r],[l,t+r]]
}

function flowerStrip(g:Garden,x:number,z:number,w:number){
 const art=g.art,p=art.brush(x,z,'building')
 p.extrude(cutCorners(x,z,w,.83,.125),-.047,.344,pearl,0xb4a383,cream)
 p.extrude(cutCorners(x,z,w-.12,.709,.104),.297,.037,soil)
 const count=Math.round(w/.354)
 for(let i=0;i<count;i++){
  const u=x+(i+.5-count*.5)*(w-.18)/count
  g.place('low',u,z-.094,.78+.148*Math.cos(i),.33,i*1.31,.73)
  g.place(i%3===2?'lemon':i%3===1?'white':'pink',u,z+.13,.95,.34,i*.79)
 }
 art.shadow(x,z,w*.61,.62)
 art.walk.solid.segment([x-w/2+.38,z],[x+w/2-.38,z],.41)
}

export function marker(g:Garden,x=80.12,z=-100.47,town='한빛마을',number='8'){
 const art=g.art,p=art.brush(x,z,'building')
 const face=art.brush(x,z,'stonework',48)
 p.extrude(cutCorners(x,z,5.61,1.074,.217),-.038,.302,pearl,0x908578)
 p.extrude(cutCorners(x,z,5.34,.868,.143),.264,1.203,slate,deep)
 p.extrude(cutCorners(x,z,5.42,.931,.176),1.467,.088,brass,slate,cream)
 p.extrude(cutCorners(x,z,5.49,.973,.167),1.555,.124,pearl,0xbca887,cream)
 face.panel(x,.876,z+.439,5.211,1.125,0,0x506967,[[0,0],[2,0],[2,.44],[0,.44]])
 const col=x-1.858
 p.extrude(cutCorners(col,z,1.307,1.153,.139),.21,2.206,pine,deep)
 p.extrude(cutCorners(col,z,1.392,1.221,.141),2.416,.067,brass)
 p.extrude(cutCorners(col,z,1.427,1.26,.156),2.483,.146,pearl,0xc1ac85,cream)
 art.sign(number,col,1.46,z+.591,.718,1.38,0,daylight)
 art.sign('단 지',col,.645,z+.591,.615,.249)
 art.sign(town,x+.575,1.057,z+.458,2.558,.691)
 art.sign(town==='한빛마을'?'H A N B I T':'W E L C O M E',x+.575,.645,z+.458,1.475,.219,0,daylight)
 for(const s of [-1,1]){
  const u=x+.575+s*1.537
  p.box(u,.919,z+.459,.036,.81,.055,brass)
 }
 flowerStrip(g,x,z+1.053,5.332)
 art.shadow(x,z,3.374,1.138)
 art.walk.solid.box(x,z,5.59,1.103)
 art.shelters.push({x,z,rx:2.81,rz:.59,top:2.66})
}

export function guardHouse(art:TownArt,x=85.75,z=-101.398){
 const p=art.brush(x,z,'building')
 const deck=(w:number,d:number,y:number,h:number,c:number,r=.21)=>
   p.extrude(cutCorners(x,z,w,d,r),y,h,c,shade(c,.22),sun(c,.13))
 deck(3.904,3.061,-.053,.205,0xb5ab99)
 deck(3.636,2.845,.152,.786,pearl)
 deck(3.718,2.907,.938,.1,slate)
 deck(3.501,2.716,1.038,1.199,deep)
 // 4면의 창틀과 반사. 모서리의 깊은 기둥은 방범 초소의 각이 진 실루엣을 만든다.
 for(let i=0;i<4;i++){
  const angle=i*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle),width=i%2?2.715:3.5
  const front=i%2?1.75:1.358,count=i%2?2:3,step=(width-.469)/count
  const at=(u:number,y:number,v:number):V=>[x+u*c+v*s,y,z+v*c-u*s]
  for(let j=0;j<count;j++){
   const u=(j-(count-1)/2)*step,left=u-step/2+.039,right=u+step/2-.039
   const glass=(u:number,v:number):V=>at(u,v,front+.014)
   p.quad(glass(left,1.078),glass(right,1.078),glass(right,2.185),glass(left,2.185),0x507784,undefined,
    [0x446774,0x476a70,0x90bebe,0x779eac])
   for(const [a,b] of [[.05,.148],[.206,.251]]){
    const pt=(u:number,v:number)=>at(left+u*(right-left),v,front+.019)
    p.quad(pt(a,1.104),pt(b,1.104),pt(b+.53,2.177),pt(a+.53,2.177),0x91bfbe)
   }
   p.box(...at(u,1.916,front+.031),step-.047,.038,.063,iron,angle)
   if(j)p.box(...at(u-.5*step,1.64,front+.038),.047,1.19,.082,slate,angle)
  }
  for(const side of [-1,1])p.box(...at(side*(width*.5-.228),1.636,front+.042),.111,1.241,.108,cream,angle)
  p.box(...at(0,.38,front+.071),width-.42,.064,.061,slate,angle)
 }
 const door=x+1.012,f=z+1.452
 p.box(door,1.178,f,.999,2.043,.107,iron)
 p.panel(door,.577,f+.059,.882,.724,0,0x91a49f)
 p.panel(door,1.546,f+.059,.882,1.115,0,0x507584)
 p.box(door-.329,1.104,f+.097,.043,.367,.058,cream)
 p.box(door,.127,f+.18,1.15,.126,.396,pearl)
 p.panel(x-.775,.653,f+.017,1.314,.394,0,pine)
 art.sign('경 비 실',x-.775,.654,f+.03,1.03,.322)
 // 진한 녹색 처마, 황동 띠, 반투명 색조로 칠한 지붕과 환기 팬.
 deck(3.699,2.866,2.237,.202,pearl)
 deck(4.132,3.337,2.439,.071,brass)
 deck(4.182,3.382,2.51,.205,pine)
 deck(4.21,3.409,2.715,.067,cream)
 deck(4.002,3.192,2.782,.052,slate)
 for(let j=-3;j<=3;j++)p.box(x+j*.493,2.845,z,.039,.035,3.102,0x819597)
 const fx=x-.992,fz=z-.463
 p.box(fx,2.97,fz,.788,.293,.751,pearl,0,0x929c9a)
 p.post(fx,fz,3.116,.022,.298,iron,12)
 for(let i=-2;i<=2;i++)p.floor(fx,3.141,fz+i*.089,.53-.034*i*i,.026,pearl)
 p.post(fx,fz,3.14,.019,.074,slate,8)
 p.box(x-.222,2.384,z+1.713,1.855,.467,.089,deep)
 art.sign('방문 안내',x-.222,2.391,z+1.77,1.417,.349)
 // 출입 카메라와 외부 호출기
 const u=x+1.71,v=z+1.377
 p.box(u,2.194,v,.094,.458,.103,iron)
 p.beam([u,2.144,v-.09],[u,2.022,v+.341],.228,.154,cream)
 p.rod([u,2.022,v+.341],[u,1.994,v+.391],.062,iron)
 p.box(door-.641,1.197,f+.046,.201,.368,.104,slate)
 p.panel(door-.641,1.244,f+.109,.137,.086,0,mint)
 p.panel(door-.641,1.139,f+.109,.045,.045,0,cream)
 art.walk.solid.polygon(cutCorners(x,z,3.7,2.912,.185))
 art.shadow(x,z,2.543,1.919)
 art.shelters.push({x,z,rx:2.12,rz:1.72,top:3.21})
}

// 보행로를 막지 않는 열린 차단봉과 번호 인식기.
export function barrier(art:TownArt,x=88.797,z=-99.12){
 const p=art.brush(x,z,'building')
 p.extrude(cutCorners(x,z,1.592,.846,.307),-.047,.216,0xf1b744,slate)
 for(const i of [-1,0,1])p.box(x+i*.426,.065,z+.419,.191,.165,.017,iron)
 p.box(x,.788,z,.401,1.242,.361,pearl,0,0x969fa4)
 p.box(x,1.217,z,.414,.279,.384,deep)
 p.box(x,1.41,z,.431,.106,.391,red)
 p.panel(x,1.229,z+.207,.253,.064,0,mint)
 p.post(x,z,1.462,.127,.085,brass)
 const point=(i:number):V=>[x-.22,1.223+i*.195,z+.031+i*.094]
 for(let i=0;i<16;i++)p.beam(point(i),point(i+1),.094,.135,i%3===0?red:cream)
 p.rod([x-.32,1.229,z],[x-.176,1.229,z],.115,slate,10)
 const reader=x-.574
 p.post(reader,z,.17,1.048,.059,iron)
 p.beam([reader,1.346,z],[reader-.168,1.27,z+.105],.254,.163,pearl)
 p.rod([reader-.144,1.271,z+.111],[reader-.203,1.248,z+.154],.064,iron)
 art.walk.solid.segment([x-.391,z],[x+.36,z],.412)
 art.shadow(x,z,1.011,.544)
 art.shelters.push({x,z:z+.756,rx:.846,rz:1.159,top:4.453})
}

function guide(art:TownArt){
 const x=92.31,z=-100.28,p=art.brush(x,z,'building')
 for(const s of [-1,1]){
  p.box(x+s*1.07,.9,z,.096,1.83,.117,deep)
  p.box(x+s*1.07,.11,z,.233,.233,.327,slate)
 }
 p.box(x,1.29,z,2.752,1.841,.146,pine,0,deep)
 p.box(x,2.25,z,2.92,.113,.536,cream)
 p.box(x,2.342,z,2.967,.119,.542,slate)
 p.panel(x,1.131,z+.079,2.603,1.382,0,0xffedc2)
 p.box(x,2.024,z+.201,2.773,.386,.214,pine)
 art.sign('8단지 안내도',x,2.028,z+.317,1.826,.326)
 // 현재 지도에 들어 있는 동의 상대 위치와 방향을 축소한다.
 for(const f of art.data.features){
  if(f.layer!=='building'||!/^8(0[1-9]|1[0-6])동?$/.test(f.number??''))continue
  const [l,t,r,b]=f.bounds
  const u=(l+r)/2,v=(t+b)/2
  if(u<80||u>355||v< -175||v>100)continue
  const a=x-1.216+(u-76)*.00785,y=1.737-(v+178)*.0046
  p.panel(a,y,z+.09,.209,.107,0,0x7caa98)
  art.sign(f.number!,a,y,z+.099,.142,.115,0,deep)
 }
 p.panel(x-1.121,1.361,z+.099,.078,.08,0,red)
 art.sign('현위치',x-.988,.599,z+.107,.457,.144,0,red)
 art.sign('북',x+1.075,1.619,z+.106,.124,.157,0,pine)
 p.tri([x+1.044,1.708,z+.106],[x+1.107,1.708,z+.106],[x+1.075,1.792,z+.106],red)
 art.walk.solid.box(x,z,2.72,.202)
 art.shadow(x,z,1.81,.537)
 art.shelters.push({x,z,rx:1.48,rz:.275,top:2.422})
}

// 내부 통행이 없는 시범 진입부. 옹벽과 캐노피 사이의 주차장 안쪽만 어두워진다.
export function garage(g:Garden,x=114.81,z=-101.803){
 const art=g.art,p=art.brush(x,z,'building')
 const at=(u:number,y:number,v:number):V=>[x+u,y,z+v]
 const box=(u:number,y:number,v:number,w:number,h:number,d:number,c:number)=>
  p.box(...at(u,y,v),w,h,d,c,0,shade(c,.21))
 const a=art.brush(x,z,'road',46)
 a.floor(x,-.017,z+1.732,7.367,4.45,0x798589)
 box(0,1.27,-3.132,7.143,2.576,.25,deep)
 for(const s of [-1,1]){
  box(s*3.42,1.341,-1.189,.418,2.747,4.171,pearl)
  box(s*3.411,.452,-1.176,.51,.972,4.286,slate)
  box(s*3.44,1.001,-1.16,.477,.061,4.186,brass)
  for(const v of [-2.822,-1.878,-.934,.01])box(s*3.635,1.708,v,.025,1.346,.033,0xc0b39e)
  const side=s*Math.PI/2
  p.panel(x+s*3.666,1.728,z-2.331,.778,.683,side,slate)
  for(let j=-2;j<=2;j++)box(s*3.689,1.729+j*.112,-2.331,.074,.041,.709,0x97a5a2)
  p.panel(x+s*3.67,1.707,z-.451,.813,.762,side,pine)
  art.sign('B1',x+s*3.684,1.717,z-.451,.549,.499,side,cream)
  box(s*3.415,1.535,.829,.496,3.162,.542,cream)
  box(s*3.414,1.297,1.12,.317,2.446,.065,pine)
  box(s*3.414,.566,1.184,.212,.918,.084,brass)
  for(let i=0;i<4;i++)p.beam(at(s*3.414-.1,.178+i*.22,1.233),at(s*3.414+.1,.286+i*.22,1.233),.012,.09,iron)
  box(s*3.436,.152,2.433,.388,.354,2.625,0xd6c9ac)
  for(let j=0;j<3;j++)box(s*3.432,.332,1.568+j*.885,.383,.015,.028,0x928d80)
  box(s*3.407,.539,3.318,.121,.548,.133,slate)
  box(s*3.407,.812,3.318,.139,.101,.141,daylight)
  // 하향 시점에서 깊이가 읽히도록 유리 천장을 경사지게 분할한다.
  for(let i=0;i<4;i++){
   const v=.358-.972*i,y=2.701+.12*v
   const pane=(u:number,d:number,offset=0)=>at(s*u,y+.12*d+offset,v+d)
   p.quad(pane(.07,-.45),pane(3.43,-.45),pane(3.43,.45),pane(.07,.45),0x587b83,undefined,
    [0x4b717b,0x638c91,0x8db5af,0x658e8d])
   p.quad(pane(.86,-.45,.008),pane(1.202,-.45,.008),pane(1.56,.45,.008),pane(1.22,.45,.008),0x95babb)
   box(s*1.799,y+.05,v+.478,3.616,.091,.111,pearl)
  }
  // 진입·출차 방향을 분리한다.
  const u=s*1.553,v=2.46
  p.floor(x+u,-.002,z+v+.229*s,.182,.798,cream)
  p.tri(at(u-.436,-.001,v-.079*s),at(u+.436,-.001,v-.079*s),at(u,-.001,v-.743*s),cream)
 }
 for(const u of [-3.523,-1.793,0,1.793,3.523])p.beam(at(u,2.362,-3.19),at(u,2.855,.925),.143,.16,pine)
 box(0,2.536,-3.198,7.419,.294,.217,pine)
 // 원래 길을 파내지 않고 입구 안쪽에 깊이 있는 두 차로·천장등·표면 반사를 만든다.
 p.quad(at(-3.201,-.003,-3),at(3.201,-.003,-3),at(3.201,-.003,1.853),at(-3.201,-.003,1.853),
  iron,undefined,[0x12202c,0x12202c,0x748385,0x748385])
 for(const u of [-3.135,0,3.135]){
  p.stripe([x+u,z-2.87],[x+u,z+3.618],.003,.081,u?cream:brass)
 }
 for(let i=0;i<7;i++)p.floor(x,.002,z+1.784-i*.219,6.393,.028,0x47545d)
 box(0,1.163,-2.985,6.381,2.341,.026,0x192c3d)
 for(const s of [-1,1])for(const v of [-2.24,-.82,.475]){
  box(s*1.535,2.169,v,.874,.063,.116,daylight)
  box(s*3.174,.988,v,.089,.143,.44,brass)
 }
 box(0,2.641,.941,7.631,.778,.521,pine)
 box(0,3.067,.957,7.7,.105,.586,pearl)
 box(0,2.263,.967,7.639,.041,.551,brass)
 art.sign('지하주차장',x,2.648,z+1.228,2.195,.599)
 box(-2.827,2.66,1.213,.676,.606,.063,0x457bb0)
 art.sign('P',x-2.827,2.66,z+1.261,.395,.621)
 art.sign('B1',x-2.148,2.673,z+1.228,.501,.424,0,daylight)
 box(2.468,2.656,1.218,1.446,.433,.053,iron)
 art.sign('진입 가능',x+2.468,2.662,z+1.256,1.19,.286,0,mint)
 for(const d of [-2.18,2.18])box(d,2.129,1.006,.032,.293,.032,iron)
 box(0,2.011,1.007,5.594,.137,.133,brass)
 for(let i=-6;i<=6;i++)box(.414*i,2.011,1.008,.184,.144,.146,iron)
 for(const side of [-1,1])flowerStrip(g,x+side*4.215,z+1.131,.976)
 art.shadow(x,z-.841,4.59,3.395)
 // 안쪽 벽의 충돌선은 문지방에 맞추고 원래 보행로는 비워 둔다.
 art.walk.solid.box(x,z-1.054,7.312,4.38)
 for(const s of [-1,1])art.walk.solid.segment([x+s*3.436,z+1.122],[x+s*3.436,z+3.59],.189)
 art.shelters.push({x,z:z-1.055,rx:3.85,rz:2.276,top:3.194})
}

export function estateEntry(g:Garden){
 if(!detailPilot)return
 const art=g.art
 const islands=[[86.67,-101.426,19.77,5.264],[114.81,-102.358,9.703,7.804]]
 // 기존 잔디와 꽃만 포장 바깥에 남긴다. 기존 나무, 충돌, 경로는 그대로 유지한다.
 for(const name of ['grass','ferns','low','pink','white','lilac','lemon'] as const){
  const seeds=g.plants.get(name)
  if(seeds)g.plants.set(name,seeds.filter(q=>!islands.some(([x,z,w,d])=>Math.abs(q.x-x)<w/2&&Math.abs(q.z-z)<d/2)))
 }
 for(const [x,z,w,d] of islands){
  const curb=art.brush(x,z,'bare')
  curb.floor(x,-.024,z,w,d,0xa9a090)
  art.brush(x,z,'tile',46).floor(x,-.021,z,w-.27,d-.211,0xeeddbb)
  for(let j=0;j<w-1;j++)curb.floor(x-w/2+.52+j,-.0198,z+d/2-.054,.953,.089,0xe5d9bf)
 }
 // 원형 가림 셰이더가 글자만 지우지 않도록 건물과 같은 간판 재질을 쓴다.
 const previous=art.architecture
 art.architecture=true
 try{
  marker(g)
  guardHouse(art)
  barrier(art)
  guide(art)
  garage(g)
  // 후면 포장 가장자리와 잔디의 높이 차를 낮은 풀과 관목으로 연결한다.
  for(const [x,z,w,d] of islands){
   const n=Math.floor(w/.49)
   for(let j=0;j<n;j++){
    const u=x+(j-(n-1)/2)*.483,v=z-d/2-.296+.155*Math.cos(j*.94)
    if(Math.abs(u-88.931)<.9||!g.allowed(u,v,.36))continue
    g.place('low',u,v,.701+.169*Math.cos(j*2.02),-.04,j*.91,.943)
    g.place('ferns',u-.13,v+.116,.671,-.013,j*.43)
    if(j%3===2)g.place('white',u-.14,v+.211,.786,-.006,j*2.66)
    art.shadow(u,v,.352,.262,j*.51,true)
   }
  }
 }finally{art.architecture=previous}
}
