import {creatureNames,type Kind} from './creatures'
import {place} from './navigation'
import {reachable,starsRoom} from './town/map'
export type Expedition={id:string;title:string;grade:string;foes:Kind[];tip:string}
export const expeditions:Expedition[]=[
 {id:'arena1',title:'통통 뛰는 발자국',grade:'첫걸음',foes:['eraser'],tip:'주황색 원 밖으로 나간 뒤 지우개가 착지하면 다가가요.'},
 {id:'arena2',title:'잉크를 피해 폴짝',grade:'연습',foes:['ink','ruler'],tip:'잉크 줄 사이로 피하고 부채꼴 바깥에서 꼬리가 지나가길 기다려요.'},
 {id:'arena3',title:'달려드는 두 친구',grade:'도전',foes:['clip','eraser'],tip:'집게가 돌진할 때 옆으로 두 번 피한 뒤 빈틈을 노려요.'},
 {id:'arena4',title:'도서관의 수호자',grade:'우두머리',foes:['owl'],tip:'날갯짓은 등 뒤로, 종이는 틈으로 피하세요. 큰 고리가 보이면 안쪽으로 들어가요.'},
 {id:'arena5',title:'둔치의 두 번째 물결',grade:'연속전',foes:['eraser','ink','clip','ruler'],tip:'지우개와 달팽이 다음엔 집게와 도마뱀이에요. 여럿이 모이면 비법으로 함께 맞혀요.'},
]
export const trip=(site:string)=>expeditions.find(e=>e.id===site)
export const openTrips=()=>expeditions.filter(e=>reachable(place(e.id)))
export const villain=(site:string)=>creatureNames[trip(site)?.foes[0]??'eraser']
export const stopFor=(id:string)=>place(place(id)?.stop??'bus0')
export const stopNotes:Record<string,string>={
 bus0:'학교 · 꽃밭 · 한빛 숲길',
 bus1:'시비길 · 새암 숲터',
 bus2:starsRoom?'공원 쉼터 엽서 · 책장 올빼미':'공원 쉼터 엽서',
 bus3:'바람개비 · 오름 마당',
 bus4:'체험 낚시 · 연속전',
 bus5:'보행교와 역 앞 엽서',
 bus6:'도서관 · 축구장 · 우두머리',
 bus7:'장미정원 · 나비정원 · 소풍장터',
 bus8:'억새 물결 · 고래 물놀이터'
}
