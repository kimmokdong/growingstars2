import type {Pair} from './map.ts'

// 운정호수공원 현 지형에 맞춘 창작 구역. 기존 산책로와 수면, 사용자가 편집한 배치는 유지한다.
export const lakePlots={
 wind:[-391,-1175,64,49],
 fair:[128,-1684,35,27],
 splash:[851,-1414,37,51],
 butterfly:[-190,-1120,36,25],
 approach:[-194,-1088,8,14],
 rose:[384,-1154,27,19],
 dial:[380,-1173,10,10],
 reeds:[748,-1200,69,58]
} as const
const clearings=Object.values(lakePlots)
export function inLakePlot(x:number,z:number,r=0){
 if(z> -1070||z< -1730)return false
 return clearings.some(([u,v,w,d])=>((x-u)/(w+r))**2+((z-v)/(d+r))**2<1)
}

// 산책로와 광장은 조경과 지도가 같은 미터 단위 도면을 쓴다.
const lane=(width:number,...xy:Pair[])=>({width,xy})
const oval=(x:number,z:number,rx:number,rz=rx)=>({x,z,rx,rz})
export type LakePath=ReturnType<typeof lane>
export type LakePlaza=ReturnType<typeof oval>
const [fx,fz]=lakePlots.fair,[sx,sz]=lakePlots.splash
const splashAt=(u:number,v:number):Pair=>[sx+u,sz+v]
export const splashStream=(v:number)=>3.9*Math.sin((v-5)*.28)
export const windPlan={
 paths:[
  lane(2.94,[-429,-1228],[-429,-1221],[-424,-1215],[-421,-1210],[-416,-1204],[-415,-1197],[-420,-1188],[-421,-1180],[-418,-1172],[-415,-1167],[-411,-1165],[-404,-1164],[-404,-1168]),
  lane(2.21,[-404,-1164],[-390,-1162],[-375,-1166],[-365,-1165],[-356,-1160],[-355,-1152],[-365,-1145],[-383,-1143],[-403,-1147],[-419,-1155],[-430,-1166],[-433,-1184],[-427,-1194],[-415,-1197],[-399,-1201],[-377,-1204],[-357,-1196],[-347,-1186],[-345,-1172],[-356,-1160])
 ],
 mill:oval(-404,-1174,8.6),yard:oval(-375,-1183,9.3)
}
export const fairPlan={
 paths:[lane(3,[97.086,-1678.45],[fx-19,fz],[159.32,fz])],
 square:oval(fx,fz,22.4,13.3),stage:{u:0,v:-9.7,width:8.41,depth:4.44}
}
export const splashPlan={
 paths:[lane(3.75,splashAt(-32.15,11),splashAt(-4,11)),lane(3.75,splashAt(-28.64,-27),splashAt(-10,-21))],
 square:oval(sx+1,sz,28,42),pool:oval(sx,sz-5,19,20),pond:oval(sx-1,sz+26,11.6,10),
 stream:lane(6.8,...Array.from({length:35},(_,i)=>{
  const v=7+i*.53
  return splashAt(splashStream(v),v)
 }))
}
// 전망마루가 만나는 지점은 데크의 꼭짓점과 같다.
const crane:Pair=[739,-1204],north:Pair=[786,-1239],west:Pair=[716,-1175],east:Pair=[786,-1170]
const fork:Pair=[704,-1200],bend:Pair=[770,-1194],join:Pair=[788,-1205]
export const reedPlan={
 paths:[
  lane(2.85,[686,-1204],fork,[722,-1207],crane,[756,-1196],bend,join,[815,-1213]),
  lane(2.16,crane,[739,-1212.4],[751,-1223],[759,-1237],north,[794,-1224],join),
  lane(2.16,fork,[700,-1181],west,[736,-1183],crane),
  lane(2.16,bend,[770,-1177],east,[801,-1185],join)
 ],
 platforms:[oval(...crane,7.4),oval(...north,5.3),oval(...west,4.5),oval(...east,4.8)]
}

// 정원 중심에서 회랑과 관찰 마당까지 이어지는 길이다.
const [bx,bz]=lakePlots.butterfly,rx=lakePlots.rose[0]+2,rz=lakePlots.rose[1]+2
export const rosePlan={
 paths:[lane(2.63,[rx-28,rz],[rx+21,rz]),lane(2.64,[rx-6,rz-14.7],[rx,rz]),lane(2.42,[rx,rz],[rx,rz+15.98])],
 square:oval(rx,rz,17.65,15.6),fountain:oval(rx,rz,3.45),pavilion:oval(rx+22,rz,4.87),entry:oval(rx,rz+15.75,2.81)
}
export const butterflyPlan={
 paths:[
  lane(3.05,[bx-26,bz],[bx,bz],[bx+27,bz-9]),lane(3.05,[bx,bz-24],[bx,bz+21]),
  lane(3.05,[bx,bz-24],[bx-16,bz-33.3]),lane(3.05,[bx,bz+21],[bx-9,bz+42.45])
 ],
 square:oval(bx,bz,5.4),hotel:oval(bx-27,bz,4.15),
 wings:[-1,1].flatMap(s=>[true,false].map(top=>({
  ...oval(bx+s*(top?14.16:11.98),bz+(top?-10.63:9.25)-(s>0?2:0),top?12.5:8.93,top?7.36:6.21),
  yaw:s*(top?.48:-.53)+(s>0?.193:0),top
 })))
}

// 관찰 지점은 그대로 두고 지도 표식만 시설 중심에 놓는다.
export const lakeSymbols:Record<string,{x:number;z:number;color:string;label?:string}>={
 LakeMill:{...windPlan.mill,color:'#ba502c',label:'바람개비언덕 풍차'},
 LakeButterfly:{...butterflyPlan.square,color:'#8652ac'},
 LakeRose:{...rosePlan.square,color:'#bd385d'},
 LakeHeron:{...reedPlan.platforms[0],color:'#9b5d22'},
 LakeSplash:{...splashPlan.pool,color:'#166c9d'},
 LakeFair:{x:fx+fairPlan.stage.u,z:fz+fairPlan.stage.v,color:'#694691',label:'소풍장터 음악 무대'}
}

// 정면과 산책로가 만나는 지점에서 걷기를 시작한다. 시야는 전체 구역과 가까운 관찰 지점을 구분한다.
type View=[string,number,number,number,number,number,number,number]
export const lakeViews:Record<string,View>={
 envLakeRose:['장미정원 · 분수와 꽃회랑',386,-1148,382,-1158,52,52,-9],
 envLakeFountain:['장미정원 · 꽃잎 분수',386,-1148,386,-1150.8,19,31,-19],
 envLakeSilver:['억새 물결 · 은빛 데크길',739,-1201,746,-1200,112,53,-18],
 envLakeHeron:['억새 물결 · 두루미 전망마루',739,-1201,739,-1202,24,32,-14],
 envLakeWind:['바람개비언덕 · 오색 연마당',-375,-1166,-389,-1174,80,36,4],
 envLakeMill:['바람개비언덕 · 풍차',-404,-1168,-404,-1175,38,27,12],
 envLakeButterfly:['들꽃 물결 · 나비정원',-190,-1116,-190,-1120,54,59,-8],
 envLakeHotel:['나비정원 · 곤충 호텔',-216,-1119,-217,-1120,10,28,-8],
 envLakeFair:['유비파크 · 주말 소풍장터',128,-1683.2,128,-1684,38,45,0],
 envLakeCraft:['주말 소풍장터 · 공방 거리',128,-1683.2,117,-1688,15,29,14],
 envLakeSplash:['물방울 광장 · 고래 물놀이터',845,-1403,851,-1413,72,44,-11]
}

export const lakeTrail=[
 ['envLakeMill','바람개비언덕','풍차 위로 날아오른 연의 꼬리를 따라가 보세요.'],
 ['envLakeButterfly','나비정원','꽃밭의 왼쪽과 오른쪽 날개에서 같은 무늬를 찾아보세요.'],
 ['envLakeRose','장미정원','분수에서 꽃시계로 이어지는 장미 아치를 찾아보세요.'],
 ['envLakeHeron','억새 물결','두루미 사이를 지나 은빛 이삭이 일렁이는 길을 걸어 보세요.'],
 ['envLakeSplash','고래 물놀이터','물길을 따라가며 고래 꼬리를 찾아보세요.'],
 ['envLakeFair','주말 소풍장터','가게마다 다른 천막과 진열대를 둘러보세요.']
] as const

// 관찰 가능한 지점만 안내한다. 학생의 도착 판정과 산책 수첩, 서버가 같은 좌표를 쓴다.
const questions:Record<typeof lakeTrail[number][0],string>={
 envLakeMill:'연꼬리와 풍차를 보고 어느 쪽에서 바람이 불어올지 짐작해 볼까요?',
 envLakeButterfly:'나비의 양쪽 날개를 포개면 어떤 꽃무늬가 겹칠까요?',
 envLakeRose:'장미 아치 너머로 분수를 보면 물줄기가 어떤 모양으로 보이나요?',
 envLakeHeron:'억새와 두루미가 나란히 서 있어요. 멀리서도 두루미를 알아볼 수 있는 특징은 뭘까요?',
 envLakeSplash:'고래 꼬리와 물방울을 찾아보세요. 고래가 어느 쪽으로 헤엄쳐 갈까요?',
 envLakeFair:'나도 가게를 연다면 어떤 색 천막 아래 무엇을 진열하고 싶나요?',
}
export const lakeSpots=lakeTrail.map(([key,name,hint])=>{
 const [,x,z,aimX,aimZ,width]=lakeViews[key]
 const stop=key==='envLakeHeron'||key==='envLakeSplash'?'bus8':'bus7'
 // 고래 꼬리는 관찰 지점보다 북쪽으로 약 36m, 지면에서 11m 위에 있다.
 const view=key==='envLakeSplash'
  ?{x:aimX,z:-1426,width:84,question:questions[key]}
  :{x:aimX,z:aimZ,width:Math.min(39,width),question:questions[key]}
 return {id:key.slice(3),name,hint,x,z,stop,radius:2.15,question:questions[key],view}
})
