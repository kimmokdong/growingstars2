export const grades=['일반','희귀','특별'] as const
export type Grade=typeof grades[number]
export type Find={at:number;day:string;place:string;grade:Grade;item:string}
export type Book={found:Find[];items:Record<string,number>;best:Grade|null;notice?:{at:number;text:string}}
export type Signal={band:number;level:number;trend:-1|0|1;sweep?:number[]}

export const souvenirs=[
 {id:'marble',name:'유리구슬',grade:'일반',story:'햇빛에 비추면 작은 파도가 보여요.'},
 {id:'tile',name:'낡은 딱지',grade:'일반',story:'모서리에 친구 이름이 세 개나 적혀 있어요.'},
 {id:'button',name:'별 단추',grade:'일반',story:'누군가의 소매에서 반짝이던 별이에요.'},
 {id:'shell',name:'조개껍데기',grade:'일반',story:'귀에 대면 여름 바다가 떠올라요.'},
 {id:'acorn',name:'도토리 모자',grade:'일반',story:'다람쥐가 간식만 쏙 가져갔나 봐요.'},
 {id:'stamp',name:'토끼 우표',grade:'일반',story:'토끼가 먼 곳까지 편지를 배달했어요.'},
 {id:'pinwheel',name:'바람개비',grade:'일반',story:'바람이 불면 네 잎이 빙글빙글 돌아요.'},
 {id:'whistle',name:'새소리 피리',grade:'희귀',story:'살짝 불면 숲에서 새가 대답할 것 같아요.'},
 {id:'compass',name:'은빛 나침반',grade:'희귀',story:'처음 떠난 소풍에서 길을 알려 줬대요.'},
 {id:'key',name:'작은 열쇠',grade:'희귀',story:'어떤 비밀 상자를 열 수 있을까요?'},
 {id:'moon',name:'달빛 조각',grade:'희귀',story:'밤마다 창가에서 빛을 모았대요.'},
 {id:'train',name:'꼬마 기차',grade:'희귀',story:'작은 바퀴로 마을 한 바퀴를 돌았대요.'},
 {id:'star',name:'별똥별 목걸이',grade:'특별',story:'소원을 빌던 밤에 별 하나가 내려왔어요.'},
 {id:'crown',name:'햇살 왕관',grade:'특별',story:'아침 햇살을 한 줄기씩 엮어 만들었대요.'}
] as const

export function drawGrade(roll:number,misses:number):Grade{
 return misses>=12||roll>=.93?'특별':roll<.68?'일반':'희귀'
}

export function strength(distance:number){
 return Math.max(0,Math.min(1,1-distance/40))
}

export function signal(distance:number,previous=Infinity):Signal{
 const band=distance<=1?5:distance<=5?4:distance<=15?3:distance<=25?2:distance<=40?1:0
 const change=previous-distance
 const trend=!Number.isFinite(change)||Math.abs(change)<=.35+1e-9?0:change>0?1:-1
 return {band,level:strength(distance),trend}
}

export function interval(level:number){
 return 1.4-1.15*level
}
