import type {Landmark,MapData,Pad} from './map'

// map/운정초_사진지도.html 북쪽이 -Z, 한 칸은 1m. 기존 경기장 동쪽 터치선과 펜스 사이로 맞춘다.
// 학교 정문·교과 활동·원본 JSON은 유지한다. 사진에서 읽은 근사값을 측량 좌표로 취급하지 않는다.
export const sandbox={x:50.68,z:30.16}
export const playView={x:47.94,z:28.95}

// 교사 확인 위치는 남서쪽 울타리의 ㄴ자 구간. 화분의 정확한 간격과 작물 순서는 시범 배치다.
export const farmView={x:-53.74,z:46.42}
export function farmBeds(){
 const x=-56.44,z=48.69
 return Array.from({length:24},(_,i)=>{
  const west=i<10
  const yaw=west?Math.PI/2-Math.atan2(3.007,102.433):-Math.atan2(1.321,64.565)
  const u=west?1.064+(9-i)*1.34:(i-10)*1.34
  return {x:x+u*Math.cos(yaw),z:z-u*Math.sin(yaw),yaw,kind:west?(9-i)%3:(i-10)%3}
 })
}

export function photoPlan(core:MapData,marks:Landmark[]){
 const i=core.pads.findIndex(p=>p.id==='P0'),mark=marks.find(p=>p.id==='P0')
 if(i<0||!mark)throw Error('운정초 놀이터와 관찰 지점을 함께 확인하세요.')
 const {x,z}=sandbox,raw=core.pads[i].raw
 const left=47.18,right=54.18,top=24.06,bottom=36.26
 const pad:Pad={id:'P0',x,z,raw,floor:'sand',area:(right-left)*(bottom-top),
   xy:[[left,top],[right,top],[right,bottom],[left,bottom]],bounds:[left,top,right,bottom],
   move:Math.hypot(x-raw[0],z-raw[1]),reason:'운정초 사진지도에 따른 운동장 동쪽 시범 배치'}
 core.pads[i]=pad
 Object.assign(mark,playView,{face:Math.atan2(x-playView.x,z-playView.z),photo:{x,z}})
}
