import {landmarks,brookDeck,fullTown,type Point} from '../../town/map.ts'
import {garden} from './garden.ts'
import {TERRARIUM} from './terrarium.ts'
import type {Habitat} from './ground.ts'

import {bugCards,fishCards} from './wildCards.ts'

// 실제 채집·낚시에서 쓰는 종만 수집한다. 별도 전시의 이름은 저장 호환에만 사용한다.
export const discoveryNames={
 곤충:bugCards.map<string>(card=>card[1]),
 식물:['민들레','토끼풀','강아지풀','나팔꽃','봉선화','해바라기','강낭콩','딸기','방울토마토','부들','연꽃','수련','선인장','미모사','파리지옥','벌레잡이통풀','빅토리아수련','라플레시아'],
 물고기:fishCards.map<string>(card=>card[1])
}
export type Family=keyof typeof discoveryNames
const families=new Map((Object.keys(discoveryNames) as Family[]).flatMap(f=>discoveryNames[f].map(name=>[name,f] as const)))
export const familyOf=(name:string)=>families.get(name)
export const AQUARIUM={x:-5.14,z:-3.33,w:.56,d:2.1}
const deck=landmarks.find(l=>l.id==='water')!
export const discoveryTime=1200

export function discoverySite(p:Point,zone:string,extended=fullTown,habitats:readonly Habitat[]=[]){
 const near=(q:Point,r:number)=>Math.hypot(p.x-q.x,p.z-q.z)<=r
 if(zone==='class'){
  if(near(AQUARIUM,.95))return {water:true,point:AQUARIUM}
  if(near(TERRARIUM,.8))return {water:false,point:TERRARIUM}
 }
 if(zone==='town'){
  const bank=extended&&near(brookDeck,brookDeck.radius)?brookDeck:deck
  if(near(bank,bank.radius))return {water:true,point:bank}
  if(near(garden,garden.radius))return {water:false,point:garden}
  // 이미 설치된 꽃밭·풀밭·수액 나무를 활용한다. 월드별 희귀도나 출현표와는 독립이다.
  if(extended)for(const h of habitats){
   const point={x:h.center[0],z:h.center[1]}
   if(near(point,h.r+1.4))return {water:false,point,habitat:h.id}
  }
 }
}
export const speciesCount=(names:string[],family:Family)=>new Set(names.filter(n=>discoveryNames[family].includes(n))).size
// 이전 전시에서 얻은 기록은 보관한다. 새 탐사 가능 여부는 familyOf만 사용한다.
const retiredNames=new Set([
  '송사리','전기뱀장어','가시복','동자개','블루캣피시',
  '채널캣피시','초어','백련어','대두어','나일틸라피아',
  '팡가시우스','플래티','카디널테트라','실버아로와나','두동가리돔',
  '스쿨링배너피시','해포리고기','관독가시치','허니콤그루퍼','밴디드고비',
  '대서양연어','산천어','갈색송어','북극곤들매기','망치고등어',
  '전갱이','삼치','부시리','숭어','가다랑어',
  '황다랑어','청새치','황새치','여름넙치','겨울가자미',
  '태평양 도버솔','대서양대구','명태','대서양청어','감성돔',
  '점농어','타이거그루퍼','날개다랑어','눈다랑어','점다랑어',
  '호랑나비','왕잠자리','사마귀','참매미','귀뚜라미',
  '반딧불이','대벌레','나뭇잎벌레',
  '헤라클레스장수풍뎅이','아틀라스나방','검정정원개미','갈색바퀴','제왕나비',
  '북미동부뒤영벌','이집트숲모기','루나나방','도토리바구미','왕쇠똥구리',
  '복숭아혹진딧물','골리앗대왕꽃무지','북미동부흰개미','장수말벌','유럽큰여치',
  '유리알락하늘소','사막메뚜기','비단벌레','집귀뚜라미','가루털풍뎅이',
  '애사슴벌레','물방개',
  '물땡땡이','청동풍뎅이','구리풍뎅이','톱하늘소','모래밭털풍뎅이',
  '외뿔장수풍뎅이','물자라','털매미','개미허리왕잠자리 유충',
  '산잠자리 유충','청분홍메뚜기','풀무치','각시메뚜기','벼메뚜기',
  '방게아재비','큰습지처녀나비','섬서구메뚜기','붉은제독나비',
  '유럽초록통잎벌레','유럽열여섯점무당벌레','유럽금빛딱정벌레','사과나무줄하늘소',
  '숲가꽃하늘소','곰매미','자작나무청동비단벌레','흰점꼬마꽃무지'
])
const limit=retiredNames.size+Object.values(discoveryNames).reduce((sum,group)=>sum+group.length,0)
export function validDiscoveries(list:unknown){
 return Array.isArray(list)&&list.length<=limit&&list.length===new Set(list).size&&list.every(n=>typeof n==='string'&&(familyOf(n)||retiredNames.has(n)))
}
