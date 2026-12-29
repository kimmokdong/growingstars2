import {closedDistrict,districts} from './field/shared/districts.ts'
import {starsRoom,reachable,playBoundary,type Landmark,type Point} from './town/map.ts'

export type DistrictState={closedDistricts?:readonly string[]}
export const closedPlace=(s:DistrictState|undefined,p:Point|undefined)=>
 starsRoom&&p&&s?.closedDistricts?.length?closedDistrict(s.closedDistricts,p.x,p.z):undefined
export const openPlace=(s:DistrictState|undefined,p:Landmark)=>reachable(p)&&!closedPlace(s,p)

// 전체 지도·부분 지도·회전 미니맵이 각자의 좌표 변환을 그대로 사용한다.
// 닫힌 곳만 칠한다. 작은 활동 구역의 노란 빗금은 별도로 유지한다.
export function shadeDistricts(c:CanvasRenderingContext2D,s:DistrictState,xy:(p:Point)=>{x:number;y:number},labels=false){
 if(!starsRoom||!s.closedDistricts?.length)return
 const size=c.canvas.width
 const rim=playBoundary()
 let clipped=false
 for(const d of districts){
  if(!s.closedDistricts.includes(d.id))continue
  const points=d.xy.map(([x,z])=>xy({x,z}))
  if(points.every(p=>p.x<0)||points.every(p=>p.y<0)||points.every(p=>p.x>size)||points.every(p=>p.y>size))continue
  if(rim&&!clipped){
   c.save();c.beginPath()
   for(const [x,z] of rim){
    const p=xy({x,z});c.lineTo(p.x,p.y)
   }
   c.closePath();c.clip()
   clipped=true
  }
  c.save()
  c.beginPath()
  for(const p of points)c.lineTo(p.x,p.y)
  c.closePath()
  c.fillStyle='#768782a8';c.fill()
  c.lineWidth=Math.max(2,size*.003);c.strokeStyle='#364b49'
  c.setLineDash([c.lineWidth*4,c.lineWidth*2]);c.stroke()
  c.clip()
  c.beginPath()
  for(let i=0;i<=2*size;i+=Math.max(14,size*.025)){
   c.moveTo(i,0);c.lineTo(i-size,size)
  }
  c.setLineDash([]);c.lineWidth=Math.max(1.2,size*.002)
  c.strokeStyle='#f6faf34d';c.stroke()
  c.restore()
 }
 if(clipped)c.restore()
 // 야당역 쪽은 외곽선과 라벨이 가까워 바탕 빗금만 자르고 글자는 온전히 남긴다.
 if(!labels)return
 for(const d of districts){
  if(!s.closedDistricts.includes(d.id))continue
  const p=xy({x:d.label[0],z:d.label[1]})
  if(p.x<0||p.y<0||p.x>size||p.y>size)continue
  const text=d.name+' · 닫힘'
  c.save()
  c.font='27px Jua, sans-serif';c.textAlign='center';c.textBaseline='middle'
  const width=Math.min(c.measureText(text).width+34,size*.34)
  const cx=Math.min(size-width*.5-8,Math.max(width*.5+8,p.x))
  c.beginPath();c.roundRect(cx-width*.5,p.y-22,width,44,15)
  c.fillStyle='#354e4e';c.fill()
  c.fillStyle='#fffdf0';c.fillText(text,cx,p.y+1,width-20)
  c.restore()
 }
}
