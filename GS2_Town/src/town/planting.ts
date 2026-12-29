import {inLakePlot} from './lakePlan.ts'
import {inGardenPlot} from './gardenPlots.ts'
import {inParking} from './parkingPlan.ts'
import {inDrive} from './estateDrive.ts'

// 주제정원과 공원 건물의 현관은 자동 식재에서만 제외한다. 사용자가 옮긴 나무는 유지한다.
const doors=[[-90.52,-1108.6,3],[847.3,-1324,3],[435.45,-1620.5,6],[534.33,-1642.8,3]]
export const openGarden=(x:number,z:number,r:number)=>inLakePlot(x,z,r)||inGardenPlot(x,z,r)||inParking(x,z,r)||inDrive(x,z,r)||
  z< -1080&&doors.some(([u,v,size])=>(u-x)**2+(v-z)**2<(size+r)**2)

// 둔덕 하나의 그늘과 가장자리 양지가 이어지도록, 인접한 나무와 화단은 같은 값을 읽는다.
// 고정 좌표로 계산해 식재 편집·순서·카메라 거리가 달라져도 군락은 움직이지 않는다.
export function patch(x:number,z:number,width:number,seed:number) {
  const u=(x*.82+z*.57)/width,v=(z*.82-x*.57)/width
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
  const s=a*a*(3-2*a),t=b*b*(3-2*b)
  const sample=(m:number,n:number)=>{
    let h=Math.imul(m,0x1b873593)^Math.imul(n,0x85ebca6b)^seed
    h=Math.imul(h^(h>>>16),0x7feb352d)
    return ((h^(h>>>15))>>>0)/4294967296
  }
  return (sample(i,j)*(1-s)+sample(i+1,j)*s)*(1-t)+(sample(i,j+1)*(1-s)+sample(i+1,j+1)*s)*t
}

// 수련 전망 데크의 목재 바닥과 바깥 테두리는 갈대가 뚫고 자라지 않도록 비운다.
export const onLilyDeck=(x:number,z:number,r:number)=>Math.abs(x-370)<3.98+r&&Math.abs(z+1184.46)<2.13+r

// 같은 숲은 비슷한 빛을 띠되, 가장자리는 새잎·황토·구리빛이 작은 무리로 섞인다.
// 색만 바꾸고 배치 난수는 소비하지 않는다. 벚꽃과 상록수는 고유한 색을 유지한다.
export const springTones=[0x965d42,0xa6774c,0xb59158,0xdad48d,0xf9edaa,0xc4ead3,0xb9ddd9]
export function canopyTint(x:number,z:number,base:number){
 const stand=.7*patch(x,z,16,9427)+.3*patch(x,z,3,3761)
 if(stand<.213)return springTones[0]
 if(stand<.282)return springTones[1]
 if(stand<.34)return springTones[2]
 if(stand<.44)return springTones[3]
 if(stand<.53)return springTones[4]
 if(stand<.68)return base
 return springTones[stand<.76?5:6]
}

// 큰 숲 안의 작은 빈터와 숲 가장자리를 만든다. 배치 생성기와 원경 수관이 같은 경계를 쓴다.
export const canopyCover=(x:number,z:number)=>patch(x,z,46,3181)*.68+patch(x,z,14,7711)*.32
