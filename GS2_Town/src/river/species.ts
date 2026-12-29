import {fishCards} from '../field/shared/wildCards.ts'
import {fishIndex,type Shoal} from '../field/shared/outings.ts'

export type FishId=typeof fishCards[number][0]
export type Waterway=typeof fishCards[number][3]|'outer'
export const waterways:Record<Waterway,string>={
 river:'맑은 시냇물',lake:'고요한 연못',jungle:'열대의 강',reef:'산호초 안쪽',outer:'산호초 바깥',coast:'바위 해안',blue:'먼바다'
}
export type FishInfo={id:FishId;waterway?:Waterway;portrait?:number;name:string;note:string;range:[number,number];hue:string;back:string;belly:string;fin:string;spot:string;depth:number;girth:number;rate:number}
// 소리천의 실제 어종 분포나 채집 허용 정보와 무관한 게임 속 관찰 대상이다.
export const fishBook:FishInfo[]=[
 {id:'silver',name:'은점피라미',note:'길쭉한 옆줄을 따라 은빛 점이 반짝여요.',range:[9,17],hue:'#76c7cf',back:'#1c697d',belly:'#fffad9',fin:'#e69b58',spot:'#edffee',depth:.149,girth:.092,rate:1},
 {id:'sunny',name:'해님붕어',note:'해를 닮은 볼과 둥근 배를 살펴보세요.',range:[14,29],hue:'#f7bc48',back:'#b95729',belly:'#fff5bc',fin:'#d85a32',spot:'#ffe78c',depth:.237,girth:.113,rate:1.04},
 {id:'loach',name:'초롱미꾸리',note:'입가의 수염을 흔들며 구불구불 헤엄쳐요.',range:[10,22],hue:'#b7a15c',back:'#525836',belly:'#ffeeae',fin:'#ad7437',spot:'#594932',depth:.098,girth:.073,rate:1.18},
 {id:'koi',name:'별꼬리잉어',note:'흰 옆구리에 노을빛 무늬 세 개가 이어져요.',range:[28,58],hue:'#fff3db',back:'#eaad6a',belly:'#fff9e6',fin:'#ef7c42',spot:'#d84527',depth:.17,girth:.101,rate:1.26}
]
// 기존 네 별명과 저장 키를 지키고, 도감에는 표본 이름으로 기록한다.
export const fishName=(id:string)=>fishCards.find(c=>c[0]===id)![1]
export const isFish=(id?:string):id is FishId=>fishCards.some(c=>c[0]===id)
const hues=['#68b7b0','#e78766','#7aaada','#d8aa47','#8aa77c','#ca7464']
export const allFish=[...fishBook]
for(const [portrait,[id,name,mm,place]] of fishCards.entries()){
 if(fishBook.some(f=>f.id===id))continue
 const waterway=place==='reef'&&['redGrouper','sweetlips','stripeySnapper'].includes(id)?'outer':place
 const base=mm/10
 const hue=hues[portrait%hues.length]
 allFish.push({...fishBook[0],id,name,portrait,waterway,hue,fin:hue,spot:'#ffecad',
  note:waterways[waterway]+'에서 만났어요. 수족관에서 실제 크기와 사는 곳도 살펴보세요.',
  range:[Math.max(1,Math.round(base*.75)),Math.round(base*1.18)],rate:1+Math.min(.34,Math.sqrt(mm)/85)})
}
export const waters=(Object.keys(waterways) as Waterway[]).map(id=>({
 id,title:waterways[id],fish:allFish.filter(f=>(f.waterway??'river')===id)
}))
type Log=Record<string,{count:number}>
// 물길별로 4개 포인트 × 미끼 3종. 단서를 맞히면 가장 적게 낚은 종을 우선하며,
// 조합을 한 칸씩 바꿔 같은 어군 안의 모든 물고기를 다시 만날 수 있다.
export function hook(water:string,shoal:Shoal|undefined,pool:number,bait:number,book:Log){
 if(!water)return fishBook[shoal?fishIndex(shoal,pool,bait):pool]
 const group=waters.find(w=>w.id===water)
 if(!group)return
 const list=group.fish
 const anchor=list.reduce((a,b)=>(book[b.id]?.count??0)<(book[a.id]?.count??0)?b:a)
 const shift=shoal?shoal.pool*3+shoal.bait:0
 return list[(list.indexOf(anchor)+(pool*3+bait-shift+12)%12)%list.length]
}
export const fishBy=(id?:string)=>allFish.find(f=>f.id===id)??fishBook[0]
