import {distance,sites,type Point} from './bugs.ts'
import type {Habitat} from './ground.ts'

// 들판의 실제 포기와 도감의 이름을 연결한다. 배치를 옮겨도 같은 포기를 가리킨다.
export const wildPlants=[
 {name:'민들레',h:.4,hint:'둥근 갓털 아래에 작은 열매가 달려 있어요.'},
 {name:'토끼풀',h:.32,hint:'작은 흰 꽃이 여러 개 모여 동그란 꽃송이를 만들어요.'},
 {name:'강아지풀',h:.54,hint:'이삭의 가느다란 털이 바람에 흔들려요.'},
 {name:'나팔꽃',h:.61,hint:'줄기가 지지대를 감고 올라가요.'},
 {name:'봉선화',h:.47,hint:'열매가 익으면 껍질이 말리며 씨앗이 튀어요.'},
 {name:'해바라기',h:.74,hint:'꽃 한가운데에서 나선 모양을 찾아보세요.'}
] as const
export type PlantSpot=Point & {home:string;index:number;kind:number}
export const focusRange=1.65
export function plantSpots(h:Habitat):PlantSpot[]{
 if(h.kind==='oak')return []
 const positions=sites(h)
 return [2,4,8].map((index,i)=>{
  const {x,z}=positions[index]
  return {home:h.id,index,x,z,kind:i+(h.kind==='grass'?0:3)}
 })
}
export function canFocus(p:Point,spot:PlantSpot){
 return distance(p,spot)<=focusRange
}
