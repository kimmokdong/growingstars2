import {inside,squaredToSegment,type Pair} from '../../town/map.ts'

export type District={id:string;name:string;sub:string;label:Pair;xy:Pair[]}

// 경계와 번호는 교사 지도·학생 안내·서버 통행 판정에서 함께 쓴다.
// 실제 이동 가능 범위는 운정 지도의 외곽선이 정한다. 학교는 모든 학생의 출발점이다.
export const districts:District[]=[
 {id:'school',name:'운정초와 학교 앞 마을',sub:'한빛 7·8단지 · 한빛 실개천',label:[60,-58],
  xy:[[-365,-213],[-76,-230],[86,-232],[420,-205],[456,100],[-365,100]]},
 {id:'saeam',name:'새암·한빛공원',sub:'서쪽 상권 · 한빛 3·6단지',label:[-590,-284],
  xy:[[-1050,-620],[-76,-620],[-76,-230],[-365,-213],[-365,100],[-1050,100]]},
 {id:'oreum',name:'오름공원과 북쪽 마을',sub:'한빛 1·2·4·5·9단지 일대',label:[-74,-789],
  xy:[[-1050,-1000],[492,-1000],[430,-565],[420,-205],[86,-232],[-76,-230],[-76,-620],[-1050,-620]]},
 {id:'yadang',name:'소리천과 야당역',sub:'역 앞 상권 · 둔치와 보행교',label:[584,-367],
  xy:[[492,-1000],[1250,-1000],[1250,100],[456,100],[420,-205],[430,-565]]},
 {id:'lakeWest',name:'호수공원 서쪽과 중앙',sub:'풍차 · 나비 · 장미 · 장터',label:[33,-1410],
  xy:[[-1050,-1900],[571,-1900],[562,-1000],[-1050,-1000]]},
 {id:'lakeEast',name:'호수공원 동쪽',sub:'억새 데크 · 고래 물놀이터',label:[771,-1533],
  xy:[[571,-1900],[1250,-1900],[1250,-1000],[562,-1000]]},
 {id:'south',name:'남쪽 예비 구역',sub:'동서대로 이남 · 후속 기획',label:[-93,304],
  xy:[[-1050,100],[1250,100],[1250,550],[-1050,550]]}
]

export const districtAt=(x:number,z:number)=>districts.find(d=>inside(d.xy,x,z))

// 공용 경계 위의 점도 닫힌 쪽에 포함시켜 서버와 화면의 경계 판정을 맞춘다.
export function closedDistrict(ids:readonly string[]|undefined,x:number,z:number){
 if(!ids?.length)return
 return districts.find(d=>ids.includes(d.id)&&(inside(d.xy,x,z)||d.xy.some(([a,b],i)=>{
  const [c,e]=d.xy[(i+1)%d.xy.length]
  return squaredToSegment(x,z,a,b,c,e)<=1e-14
 })))
}
