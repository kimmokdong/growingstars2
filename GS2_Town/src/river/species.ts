export type FishId='silver'|'sunny'|'loach'|'koi'
export type FishInfo={id:FishId;name:string;note:string;range:[number,number];hue:string;back:string;belly:string;fin:string;spot:string;depth:number;girth:number;rate:number}
// 소리천의 실제 어종 분포나 채집 허용 정보와 무관한 게임 속 관찰 대상이다.
export const fishBook:FishInfo[]=[
 {id:'silver',name:'은점피라미',note:'길쭉한 옆줄을 따라 은빛 점이 반짝여요.',range:[9,17],hue:'#76c7cf',back:'#1c697d',belly:'#fffad9',fin:'#e69b58',spot:'#edffee',depth:.149,girth:.092,rate:1},
 {id:'sunny',name:'해님붕어',note:'해를 닮은 볼과 둥근 배를 살펴보세요.',range:[14,29],hue:'#f7bc48',back:'#b95729',belly:'#fff5bc',fin:'#d85a32',spot:'#ffe78c',depth:.237,girth:.113,rate:1.04},
 {id:'loach',name:'초롱미꾸리',note:'입가의 수염을 흔들며 구불구불 헤엄쳐요.',range:[10,22],hue:'#b7a15c',back:'#525836',belly:'#ffeeae',fin:'#ad7437',spot:'#594932',depth:.098,girth:.073,rate:1.18},
 {id:'koi',name:'별꼬리잉어',note:'흰 옆구리에 노을빛 무늬 세 개가 이어져요.',range:[28,58],hue:'#fff3db',back:'#eaad6a',belly:'#fff9e6',fin:'#ef7c42',spot:'#d84527',depth:.17,girth:.101,rate:1.26}
]
export const fishBy=(id?:string)=>fishBook.find(f=>f.id===id)??fishBook[0]
