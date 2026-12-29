import {crops,count,pathOf,type Crop} from './crops.ts'

// 학교 텃밭 전용 게임 규칙. 실제 재배 주기가 아니라 학급 활동에 맞춘 날짜다.
export const supplies={
 '지주대':'키가 큰 줄기를 받쳐요', '유인끈':'덩굴이 갈 길을 잡아 줘요',
 '잎퇴비':'흙에 영양을 보태요', '덮개짚':'흙에서 물이 천천히 날아가요',
 '그늘망':'강한 빛을 부드럽게 걸러요', '마사토':'물이 잘 빠지도록 도와요',
 '수태':'뿌리 곁에 촉촉한 자리를 만들어요', '꽃가루붓':'꽃 사이로 꽃가루를 옮겨요'
} as const
export type Supply=keyof typeof supplies
export const specialSupplies:readonly Supply[]=['마사토','수태','유인끈','꽃가루붓']
export const basicSupplies=(Object.keys(supplies) as Supply[]).filter(k=>!specialSupplies.includes(k))
export const isSpecial=(item?:Supply)=>item!==undefined&&specialSupplies.includes(item)
type Target={times:number;item?:Supply}
type Plan={interval:number;steps:Target[]}
const goal=(times:number,item?:Supply):Target=>({times,item})
const plan=(interval:number,...steps:Target[]):Plan=>({interval,steps})
// 첫 숫자 = 물을 다시 줄 수 있는 날짜 간격. 이후 각 칸 = 다음 단계까지 필요한 물 준 날 수와 재료.
const plans:Record<string,Plan>={
 strawberry:plan(1,goal(1),goal(2,'덮개짚'),goal(2,'꽃가루붓'),goal(2,'잎퇴비')),
 tomato:plan(1,goal(2),goal(2,'지주대'),goal(2,'꽃가루붓'),goal(3,'잎퇴비')),
 sunflower:plan(1,goal(1),goal(2,'지주대'),goal(3,'잎퇴비'),goal(2)),
 glory:plan(1,goal(1),goal(2,'유인끈'),goal(2),goal(2,'잎퇴비')),
 bean:plan(1,goal(1),goal(2,'지주대'),goal(2),goal(2,'덮개짚')),
 carrot:plan(2,goal(1),goal(2,'잎퇴비'),goal(1,'덮개짚')),
 sweetpotato:plan(2,goal(2),goal(1,'덮개짚'),goal(2,'잎퇴비')),
 pepper:plan(1,goal(2,'지주대'),goal(2,'꽃가루붓'),goal(3)),
 eggplant:plan(1,goal(2),goal(2,'지주대'),goal(3,'잎퇴비')),
 pumpkin:plan(1,goal(2,'유인끈'),goal(2,'꽃가루붓'),goal(3,'덮개짚')),
 cabbage:plan(1,goal(2),goal(2,'잎퇴비'),goal(2,'덮개짚')),
 broccoli:plan(1,goal(2),goal(3,'잎퇴비'),goal(2)),
 romanesco:plan(1,goal(3,'잎퇴비'),goal(3,'덮개짚')),
 lettuce:plan(1,goal(2),goal(2,'그늘망')),
 onion:plan(2,goal(1),goal(2,'잎퇴비'),goal(1)),
 garlic:plan(2,goal(1,'덮개짚'),goal(1),goal(2,'잎퇴비')),
 corn:plan(1,goal(2),goal(3,'지주대'),goal(3,'꽃가루붓')),
 wheat:plan(2,goal(1),goal(2,'잎퇴비'),goal(2)),
 basil:plan(1,goal(2),goal(3,'잎퇴비')),
 pineapple:plan(2,goal(1,'마사토'),goal(2),goal(2,'잎퇴비')),
 flowercabbage:plan(1,goal(2,'덮개짚'),goal(3)),
 rose:plan(2,goal(1),goal(2,'잎퇴비'),goal(2,'지주대')),
 hydrangea:plan(1,goal(2,'그늘망'),goal(3,'덮개짚'),goal(2)),
 sawahydra:plan(1,goal(2,'그늘망'),goal(3,'덮개짚')),
 tulip:plan(2,goal(1,'마사토'),goal(2),goal(1)),
 lily:plan(2,goal(1),goal(2,'지주대'),goal(2)),
 starlily:plan(2,goal(2,'마사토'),goal(2)),
 daylily:plan(2,goal(1),goal(1,'잎퇴비'),goal(2)),
 iris:plan(1,goal(2,'덮개짚'),goal(2),goal(2,'잎퇴비')),
 camellia:plan(2,goal(2,'그늘망'),goal(2,'덮개짚')),
 azalea:plan(2,goal(1,'덮개짚'),goal(2,'그늘망')),
 orchid:plan(2,goal(1,'수태'),goal(2,'그늘망'),goal(1,'지주대')),
 waterlily:plan(1,goal(2),goal(3,'잎퇴비'),goal(3)),
 hibiscus:plan(1,goal(3),goal(2,'잎퇴비')),
 gerbera:plan(2,goal(1,'마사토'),goal(2,'잎퇴비')),
 poinsettia:plan(2,goal(2),goal(2,'그늘망')),
 guzmania:plan(2,goal(1,'수태'),goal(2,'그늘망')),
 jasmine:plan(2,goal(1,'유인끈'),goal(2)),
 dandelion:plan(2,goal(1),goal(1,'잎퇴비'),goal(1),goal(1)),
 gentian:plan(1,goal(2,'덮개짚'),goal(2)),
 thistle:plan(2,goal(2),goal(1,'지주대')),
 rubus:plan(1,goal(2,'유인끈'),goal(3,'꽃가루붓')),
 sedum:plan(3,goal(1,'마사토'),goal(1)),
 celandine:plan(1,goal(1),goal(2,'그늘망'),goal(2),goal(1,'덮개짚')),
 sorrel:plan(2,goal(1),goal(1,'마사토'),goal(1)),
 nettle:plan(1,goal(1,'덮개짚'),goal(2),goal(2,'잎퇴비'),goal(2)),
 gazania:plan(2,goal(1,'마사토'),goal(1),goal(1,'잎퇴비'),goal(1)),
 ursinia:plan(2,goal(1),goal(1,'마사토'),goal(2),goal(1)),
 empodium:plan(2,goal(1,'마사토'),goal(1),goal(1),goal(2)),
 button:plan(2,goal(1),goal(2,'잎퇴비')),
 vinca:plan(2,goal(1),goal(1,'마사토'),goal(1,'잎퇴비'),goal(1)),
 iceplant:plan(3,goal(1),goal(1,'마사토'),goal(1),goal(1)),
 anthurium:plan(2,goal(1,'수태'),goal(1,'그늘망'),goal(2),goal(1)),
 calathea:plan(1,goal(2,'그늘망'),goal(2),goal(2,'수태'),goal(2)),
 rattle:plan(1,goal(2,'수태'),goal(3,'그늘망')),
 pachira:plan(2,goal(1),goal(1,'마사토'),goal(2,'지주대')),
 peacelily:plan(1,goal(2,'그늘망'),goal(2,'잎퇴비')),
 croton:plan(2,goal(2),goal(1,'잎퇴비')),
 dracaena:plan(2,goal(1,'마사토'),goal(2)),
 yucca:plan(3,goal(1),goal(2,'마사토')),
 bromeliad:plan(2,goal(2,'그늘망'),goal(1,'수태')),
 heart:plan(2,goal(1,'유인끈'),goal(2,'그늘망')),
 fern:plan(1,goal(2,'그늘망'),goal(2,'수태'),goal(2)),
 coleus:plan(1,goal(2),goal(2,'잎퇴비')),
 banyan:plan(2,goal(2,'마사토'),goal(2,'잎퇴비')),
 redbud:plan(2,goal(1,'지주대'),goal(2,'덮개짚')),
 flytrap:plan(1,goal(2,'수태'),goal(2),goal(3),goal(2,'수태')),
 nepenthes:plan(1,goal(2,'수태'),goal(2,'유인끈'),goal(3,'그늘망')),
 pitcher:plan(1,goal(2),goal(3,'수태'),goal(2)),
 sundew:plan(1,goal(1,'수태'),goal(2),goal(3)),
 butterwort:plan(1,goal(2,'수태'),goal(2,'그늘망'),goal(2)),
 kalanchoe:plan(3,goal(1),goal(1,'마사토')),
 cactus:plan(3,goal(1,'마사토'),goal(1),goal(2)),
 bunny:plan(3,goal(1,'마사토'),goal(2)),
 barrel:plan(3,goal(2,'마사토'),goal(1)),
 trigona:plan(3,goal(1,'마사토'),goal(1,'지주대')),
 aloe:plan(3,goal(1),goal(1,'마사토'),goal(1)),
 snake:plan(3,goal(1,'마사토'),goal(2),goal(1)),
 jade:plan(3,goal(1),goal(1,'마사토'),goal(2)),
 aeonium:plan(3,goal(1,'마사토'),goal(1,'그늘망')),
 echeveria:plan(3,goal(1),goal(1,'마사토')),
 afterglow:plan(3,goal(1,'마사토'),goal(2)),
 haworthia:plan(3,goal(1,'그늘망'),goal(1,'마사토')),
 adromischus:plan(3,goal(1),goal(2,'마사토')),
 agavevic:plan(3,goal(2,'마사토'),goal(1)),
 agaveatt:plan(3,goal(1,'마사토'),goal(2)),
 spiky:plan(3,goal(1),goal(1,'마사토')),
 lithops:plan(3,goal(1,'마사토'),goal(2)),
 cheiridopsis:plan(3,goal(1),goal(1,'마사토'),goal(1),goal(1,'마사토'))
}
export const plotCrops=new Map(crops.map(c=>[c.id,c]))
export function cropPlan(c:Crop,path:number){
 const base=plans[c.id]
 if(!path)return base
 // 갈림길에서 골랐던 관찰 목표를 재료에 반영한다.
 if(c.id==='strawberry')return {...base,steps:[goal(1),goal(2,'덮개짚'),goal(2,'유인끈'),goal(2,'잎퇴비')]}
 if(c.id==='tomato')return {...base,steps:[goal(2),goal(2,'지주대'),goal(2,'유인끈'),goal(3,'잎퇴비')]}
 if(c.id==='bean')return {...base,steps:[goal(1),goal(2,'지주대'),goal(2,'꽃가루붓'),goal(2,'덮개짚')]}
 return base
}
export type PlotLook={crop:string;path:number;stage:number}
export type Entry=PlotLook & {day:string;note?:string}
export type Plot={
 revision:number;water:number;item?:Supply;rewardDay?:string;specialReady?:boolean
 plant?:PlotLook & {dates:string[];applied:boolean};lastWater?:string
 album:Entry[];harvests:number
}
export const freshPlot=():Plot=>({revision:0,water:0,album:[],harvests:0})
// 예전 반에서 이미 받은 자연 활동 보상과 손에 든 재료도 한 번 사용할 수 있다.
export const canPickSpecial=(v:Plot)=>v.specialReady??(!!v.rewardDay||isSpecial(v.item))
export const canSize=3
export const shot=({crop,stage,path}:PlotLook)=>'/plants/'+crop+'-'+stage+'-'+pathOf(plotCrops.get(crop)!,stage,path)+'.webp'
export function needs(plot:Plot,day:string){
 const plant=plot.plant!
 const c=plotCrops.get(plant.crop)!,plan=cropPlan(c,plant.path)
 const target=plan.steps[plant.stage-1]
 // 새 씨앗은 이전 식물의 물 주기 간격을 물려받지 않는다. 같은 날 한 밭에 두 번 주는 것은 막는다.
 const interval=plant.stage===1&&!plant.dates.length?1:plan.interval
 const remaining=plot.lastWater?Math.max(0,interval-(Date.parse(day)-Date.parse(plot.lastWater))/86400000):0
 return {c,plan,target,remaining,done:plant.stage===count(c),waterDue:!!target&&plant.dates.length<target.times,item:plant.applied?undefined:target?.item}
}
