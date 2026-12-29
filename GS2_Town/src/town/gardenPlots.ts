// 공원 안에서도 산책로, 수면, 활동 원판과 떨어진 곳만 사용한다. 반지름은 m 단위.
export const gardenPlots = {
  envTourWind: ['호수공원 · 바람개비언덕', -429, -1228, 16],
  envTourPrairie: ['호수공원 · 들꽃 물결', -149, -1129, 16],
  envTourPicnic: ['유비파크 · 소풍 잔디마당', 89, -1636, 19],
  envTourStage: ['유비파크 · 숲속 공연장', 303, -1743, 11],
  envTourMarsh: ['호수공원 · 새 관찰마루', 456, -1563, 9],
  envTourFamily: ['호수공원 · 물방울 광장', 774, -1380, 12],
  envTourReeds: ['호수공원 · 억새 물결', 739, -1204, 16],
  envTourArc: ['호수공원 · 물빛 조각정원', 534, -1316, 10],
  envTourPoem: ['새암공원 · 책 읽는 숲', -576, -90, 16],
  envTourPine: ['새암공원 · 솔바람 쉼터', -536, -399, 17],
  envTourMoon: ['한빛공원 · 달문 정원', -492, -532, 14],
  envTourStar: ['오름공원 · 별자리 마당', -39, -685, 16],
  envTourWood: ['오름공원 · 통나무 숲놀이터', 130, -668, 12],
  envTourLight: ['빛오름공원 · 햇살 광장', 634, -820, 9],
  envTourStream: ['소리천 · 물억새 관찰대', 565, -288, 7],
  envTourFarm: ['남서쪽 · 이웃 텃밭', -499, 211, 17],
  envTourHill: ['남쪽 구릉 · 노을 정원', 0, 227, 18],
  envTourPlay: ['남동쪽 · 동네 운동마당', 427, 322, 14]
} as const

const areas = Object.values(gardenPlots)
export function inGardenPlot(x:number,z:number,r=0) {
  return areas.some(([,u,v,size])=>(u-x)**2+(v-z)**2<(size+r)**2)
}
