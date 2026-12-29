import type {Habitat,Layout} from './ground.ts'

// 덕이 방면이 빠진 저장 학급에서는 한빛공원 공터에서 같은 도전에 입장한다.
export const owlClearing={id:'arena4',name:'한빛공원 책숲',x:-536,z:-567,radius:6,stop:'bus2'} as const

// 운정 저장 학급의 기본 배치. 교사가 저장한 항목은 이 위에 덮어쓴다.
export function unjeongField(base:Layout):Layout{
 return {...base,closedDistricts:[],areas:base.areas.map(a=>({...a,open:true})),
  battle:{id:'saeam-woods',name:'새암 북쪽 숲',xy:[[-598,-374],[-560,-374],[-560,-352],[-598,-352]],safe:[-578,-346]},
  habitats:[
   ...base.habitats.filter(h=>h.kind!=='oak'),
   {id:'poem',kind:'flowers',center:[-591,-71],r:3.4},
   {id:'leaf',kind:'grass',center:[-563,-141],r:3.2},
   {id:'sap',kind:'oak',center:[-569,-165],r:.42},
   {id:'bark',kind:'oak',center:[-570,-350],r:.42}
  ]}
}
export const sapTree=(id:string)=>id==='sap'||id==='bark'
export const habitatGroup=(id:string)=>id.startsWith('bank-')?'waterside':sapTree(id)?'trees':id==='poem'||id==='leaf'?'meadow':'school'
export const habitatName=(id:string)=>({'bank-river':'소리천 물가','bank-brook':'한빛 실개천 물가',poem:'새암 시비길 꽃밭',leaf:'새암 숲터 풀밭',sap:'새암 숲터 참나무',bark:'새암 북쪽 참나무'} as Record<string,string>)[id]
export const trees=(habitats:Habitat[])=>habitats.filter(h=>h.kind==='oak'&&sapTree(h.id))
export const minutes=(lo:number,hi:number,random:()=>number)=>Math.round((lo+(hi-lo)*random())*60000)
export function insectRest(id:string,random:()=>number){
 const group=habitatGroup(id)
 return group==='school'?minutes(8,12,random):group==='trees'?minutes(4,6,random):minutes(5,8,random)
}
export const minuteText=(end:number,now:number)=>Math.max(1,Math.ceil((end-now)/60000))+'분 이내'
export const deckKey=(site:{name:string})=>site.name==='한빛 실개천'?'brook':'river'
const waterClues=['작은 물결이 퍼져요','바닥이 비칠 만큼 얕아요','바위 사이로 숨어요','바닥이 안 보일 만큼 깊어요']
const baitClues=['동글게 뭉친 가루','꿈틀대는 먹이','노란 알갱이']
export const shoalHint=(s:Shoal)=>waterClues[s.pool]+'. '+baitClues[s.bait]+'를 찾아요.'
export type Shoal={pool:number;bait:number;brook:boolean}
export function fishIndex(s:Shoal,pool:number,bait:number){
 // 어군을 정확히 읽으면 그 포인트의 주 어종, 빗나가면 주변의 작은 어종을 만난다.
 if(pool===s.pool&&bait===s.bait)return pool
 return pool===s.pool?Math.max(0,pool-1):pool%2
}
export const arenaRest:Record<string,[number,number]>={arena2:[2,4],arena5:[2,4]}
export const clawMarks=[
 {id:'west',name:'서쪽 집게 자국',x:-590,z:-350},
 {id:'east',name:'동쪽 집게 자국',x:-566,z:-351}
]
export const tracked=(b?:OutingBook)=>clawMarks.every(m=>b?.tracks?.includes(m.id))
export const plantKey=(id:string)=>'plant-'+habitatGroup(id)
export type OutingBook={
 until:Record<string,number>
 tracks?:string[]
 shoals:Record<string,Shoal>
 trails:Record<string,{step:number;round:number;day?:string}>
}
export const newBook=():OutingBook=>({until:{},shoals:{},trails:{}})
export type Trace={id:string;name:string;x:number;z:number;stop:string;clue:string}
const trace=(id:string,name:string,x:number,z:number,stop:string,clue:string):Trace=>({id:'trail-'+id,name,x,z,stop,clue})
export const trails=[
 {id:'paper',name:'구깃이의 발자국',prize:'종이별 배지',color:'#e8a337',steps:[
  trace('gate','교문 밖 종잇조각',57,9,'bus0','구겨진 별이 하나예요. 남쪽 산책로를 따라 숲 가장자리까지 가 봐요.'),
  trace('edge','숲 가장자리 발자국',-8,69.5,'bus0','발자국 두 줄이 동쪽으로 이어져요. 잔디 마당 너머 한빛 숲길에서 마지막 흔적을 찾아요.'),
  trace('woods','한빛 숲길 쪽지',125,69.5,'bus0','종이별과 발자국 줄 수를 더하면 몇 개일까요?')
 ],choices:['두 개','세 개','네 개'],answer:1},
 {id:'plane',name:'사라진 종이비행기',prize:'하늘길 모빌',color:'#4b93db',steps:[
  trace('plane','비행기놀이터 날개',192.1,-118.5,'bus0','날개 아래 동그라미가 있어요. 남동쪽 동그란광장으로 날아갔어요.'),
  trace('square','동그란광장 종이띠',250,-55,'bus0','날개에 세모 도장도 찍혔어요. 남쪽 배놀이터로 내려가요.'),
  trace('ship','배놀이터 착륙장',268,14,'bus0','비행기 날개에 찍힌 두 모양을 순서대로 골라요.')
 ],choices:['세모 → 별','세모 → 동그라미','동그라미 → 세모'],answer:2},
 {id:'ink',name:'새암의 번진 시 한 줄',prize:'새암 숲 시화',color:'#8561c6',steps:[
  trace('poem','새암 시비길 먹물',-583,-55,'bus1','첫 낱말은 ‘잎새’예요. 북쪽 숲터 풀밭의 먹물 자국을 찾아요.'),
   trace('leaf','새암 숲터 풀잎',-563,-141,'bus1','다음 낱말은 ‘이슬’이에요. 북쪽 숲으로 가는 길에 참나무도 살펴봐요.'),
  trace('bark','북쪽 숲의 시 조각',-574,-347,'bus1','바람이 지운 두 낱말을 처음부터 이어 봐요.')
 ],choices:['잎새 위 이슬','이슬 속 잎새','별 아래 잎새'],answer:0},
 {id:'light',name:'소리천의 반사광',prize:'물빛 파노라마',color:'#149ba0',steps:[
  trace('wave','데크 옆 잔물결',580.6,-143,'bus4','물결은 파란색이에요. 강을 따라 북쪽으로 가서 둔치 너머 자갈을 찾아요.'),
  trace('bend','둔치의 자갈',563,-254,'bus4','자갈 옆 물결은 노란색이에요. 보행교에서 마지막 색을 확인해요.'),
  trace('bridge','보행교의 빛',579,-567.5,'bus5','세 번째는 빨간빛이에요. 서쪽 시네마 골목에서 간판의 방향을 읽어요.'),
  trace('sign','시네마 간판',486,-578,'bus5','거울은 순서를 거꾸로 비춰요. 다리를 건너 야당역에서 반사된 색을 골라요.'),
  trace('station','야당역 파란 지붕',629,-567.6,'bus5','세 물결을 거울에 비춘 순서는 무엇일까요?')
 ],choices:['파랑 → 노랑 → 빨강','빨강 → 노랑 → 파랑','노랑 → 빨강 → 파랑'],answer:1},
 {id:'mobile',name:'세 놀이터의 매듭',prize:'거미줄 모빌',color:'#dc6f47',steps:[
  trace('carrot','당근놀이터 잎사귀',-41.25,-60.6,'bus0','당근 잎이 세 갈래예요. 남서쪽 하트놀이터로 실을 따라가요.'),
  trace('heart','하트놀이터 실타래',-219,41.1,'bus0','잎 한 갈래마다 매듭을 두 번씩 묶어요. 북서쪽 거미줄놀이터에서 엮어 봐요.'),
  trace('web','거미줄놀이터 모빌',-273.49,-104.1,'bus0','당근 잎에 묶을 매듭이 모두 몇 개일까요?')
 ],choices:['다섯 개','여섯 개','일곱 개'],answer:1}
]
// 중간에 자정을 넘겨도 이미 모은 단서와 답은 완주 전까지 유지한다.
const second:Record<string,{first:string;next:string;answer:number}>={
 paper:{first:'구겨진 별이 두 개예요. 남쪽 숲 가장자리에서 발자국을 세어 봐요.',next:'발자국 두 줄이 동쪽 한빛 숲길로 이어져요.',answer:2},
 plane:{first:'날개 안쪽에 세모가 찍혔어요. 동그란광장으로 날아갔어요.',next:'이번에는 동그라미 도장이에요. 배놀이터에서 두 모양을 이어요.',answer:1},
 ink:{first:'시의 첫 낱말은 ‘이슬’이에요. 북쪽 숲터의 먹물 자국을 찾아요.',next:'둘째 낱말은 ‘잎새’예요. 북쪽 숲에서 시를 완성해요.',answer:1},
 light:{first:'첫 물결은 빨간색이에요. 북쪽 둔치의 자갈을 찾아요.',next:'두 번째 물결은 노란색이에요. 보행교에서 다음 색을 확인해요.',answer:0},
 mobile:{first:'당근 잎이 두 갈래예요. 남서쪽 하트놀이터로 실을 따라가요.',next:'한 갈래마다 두 번 묶고 남은 실에 한 번 더 묶어요. 북서쪽 거미줄놀이터로 가요.',answer:0}
}
export function trailRound(t:typeof trails[number],round=0){
 const alt=second[t.id]
 if(!round||!alt)return t
 const steps=t.steps.map(s=>({...s}))
 const odd=round%2===1
 if(odd){
  steps[0].clue=alt.first
  steps[1].clue=alt.next
  if(t.id==='light')steps[2].clue='세 번째는 파란색이에요. 서쪽 시네마 골목에서 간판을 읽어요.'
 }
 const shift=Math.floor(round/2)%t.choices.length
 const choices=t.choices.slice(shift).concat(t.choices.slice(0,shift))
 return {...t,steps,choices,answer:((odd?alt.answer:t.answer)+choices.length-shift)%choices.length}
}
export const trailMarks=trails.flatMap(t=>t.steps)
export const trailRange=2.35
export function nextStep(book:OutingBook,id:string,today:string){
 const row=book.trails[id]
 return row?.day===today?-1:row?.step??0
}
