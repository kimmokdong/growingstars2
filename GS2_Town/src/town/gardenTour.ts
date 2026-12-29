import {lakeViews} from './lakePlan.ts'
import {gardenPlots} from './gardenPlots.ts'
import {estateLots} from './parkingPlan.ts'
import type {Point} from './map.ts'

// 학생이 설 자리와 카메라 중심을 나눈다. 건물 안이나 차도 위에서 걷기 모드가 시작되지 않는다.
type Visit=[name:string,x:number,z:number,focusX:number,focusZ:number,span:number,tilt:number,angle:number]
export const tour:Record<string,Visit>={
 envPlayCarrot:['7단지 · 당근놀이터',-41,-59,-41,-64,21,40,-12],
 envPlayHeart:['7단지 · 하트놀이터',-218,43,-219,38,31,53,-9],
 envPlayWeb:['7단지 · 거미줄놀이터',-273,-103,-273.49,-107,25,54,-10],
 envPlayPlane:['8단지 · 비행기놀이터',194,-115,193,-121,26,50,-14],
 envPlaySquare:['8단지 · 동그란광장',253,-43,254,-51,40,56,-10],
 envPlayShip:['8단지 · 배놀이터',266,32,268,27,28,38,-11],
 envPlayRope:['8단지 · 줄놀이터',337,-72,337,-76,25,56,7],
 envPlayNail:['7단지 상가 · 새로움네일',37.79,-103.64,41.1,-107.2,14,31,19],
 envCheck716:['7단지 · 716동 앞 건널목',-104.1,-25.2,-108,-24.5,32,56,-10],
 envCheckPath:['7단지 · 당근놀이터 서쪽 산책로',-75.8,-70.9,-68,-70,54,61,-10],
 envCheck717:['7단지 · 717동 옆 마당',-132.1,-83.7,-135,-83,35,54,-10],
 envCheckLawn:['7단지 · 남쪽 잔디밭',-138.2,15.2,-146,15.5,43,56,-10],
 envLeafGrove:['한빛마을 3단지 · 새잎과 벚꽃',-192,-411,-192,-412,13,38,-16],
 envLeafStone:['호수공원 · 수국과 조경석',-216.63,-1503.08,-216.56,-1501.28,7,43,-11],
 envLeafPine:['호수공원 · 솔잎과 갈대',451,-1576,450,-1576,9,34,28],
 envLeafRose:['장미원 · 꽃아치와 화단',379,-1173,380,-1173,12,37,21],
 envLeafPond:['연꽃 쉼터 · 수련',370,-1182,370,-1186,12,40,8],
 envTourBridge:['경의로 · 호수 횡단교',534,-1312.1,559,-1260,119,61,-9],
 envHouseGuide:['들숲 안내소',848,-1323,842,-1326,30,32,60],
 envHouseLibrary:['숲속 작은도서관',652,-1574,655,-1589,35,34,-21],
 envHouseCraft:['구름공방',463,-1715,453,-1731,35,38,58],
 envHouseSnack:['소풍 매점',535,-1641,532,-1652,30,34,12],
 envHouseEco:['에코토리움',-90,-1108,-102,-1123,32,34,58],
 envHouseCafe:['수변카페',111,-1291,108,-1305,25,33,26],
 envHouseAqua:['아쿠아프라자',429,-1414,451,-1444,60,40,-25],
 envHouseCloud:['유비파크 · 놀이구름',436,-1619,428,-1625,45,31,37],
 envCarWest:['호수공원 · 서쪽 주차장',-474.53,-1271.16,-450,-1340,90,62,20],
 envCarNorth:['유비파크 · 주차장',485,-1693,518,-1750,68,52,-18],
 envCarEast:['야당역 · 주차장',629,-567.6,633,-599,35,52,18]
}
for(const [id,[name,x,z,r]] of Object.entries(gardenPlots)){
 const yaw=id==='envTourMarsh'||id==='envTourStream'?64:id==='envTourWind'?-12:12
 tour[id]=[name,x,z+r*.39,x,z,Math.round(r*2.15+3),id==='envTourWind'?33:49,yaw]
}
Object.assign(tour,lakeViews)
tour.envTourReeds=['호수공원 · 억새 물결',739,-1201,745,-1205,78,43,-12]
// 가까운 주차 마당과 건너편 동까지 이어지는 넓은 시야를 별도로 제공한다.
const drives=[
 [-522,-891,162,-9],[-133,-824,166,9],[-299,-490,173,26],[143,-349,173,-14],
 [148,-901,176,-5],[-396,-229,182,12],[-211,-113,161,16],[184,-119,172,-6],
 [323,-407,152,-14],[-802,-66,182,-12],[-188,-1549,175,13],[15,422,184,-7]
]
for(const [i,{town,n,x,z}] of estateLots.entries()){
 if(estateLots[i].play)tour['envYard'+(i+1)]=[town+' '+n+'단지 · 서쪽 주차열',141,-107,143,-111,54,57,-8]
 else tour['envYard'+(i+1)]=[town+' '+n+'단지 · 주차 마당',x,z,x,z,69,61,-13]
 const [u,v,span,angle]=drives[i]
 tour['envDrive'+(i+1)]=[town+' '+n+'단지 · 단지 도로',x,estateLots[i].play?z+7:z,u,v,span,69,angle]
}
export const tourStops:Record<string,[string,Point]>=Object.fromEntries(Object.entries(tour).map(([k,[name,x,z]])=>[k,[name,{x,z}]]))
export const tourGroups:[string,string[]][]=[
 ['다리와 주제정원',Object.keys(tour).filter(k=>k.startsWith('envTour'))],
 ['호수공원 테마 산책',Object.keys(lakeViews)],
 ['한빛마을 놀이터와 광장',Object.keys(tour).filter(k=>k.startsWith('envPlay')&&k!=='envPlayNail')],
 ['한빛마을 상가',['envPlayNail']],
 ['7단지 산책로',Object.keys(tour).filter(k=>k.startsWith('envCheck'))],
 ['잎과 꽃 가까이',Object.keys(tour).filter(k=>k.startsWith('envLeaf'))],
 ['공원 건축',Object.keys(tour).filter(k=>k.startsWith('envHouse'))],
 ['주차장',Object.keys(tour).filter(k=>k.startsWith('envCar'))],
 ['아파트 단지 도로',Object.keys(tour).filter(k=>k.startsWith('envDrive'))],
 ['아파트 주차 마당',Object.keys(tour).filter(k=>k.startsWith('envYard'))]
]
