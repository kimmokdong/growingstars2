import type {Garden} from './foliage'
import {inside,TAU,type Pair,type Feature} from './map'
import {bench} from './street'
import {synchronous} from './plantingSteps'

// 유비파크의 두 운동면 안에만 인라인 연습선과 꽃무늬 바닥을 그린다.
// 지형과 길찾기는 원래대로 유지하고, 보행 통로에서 떨어진 가장자리에만 관람석을 둔다.
export const lakeTracks=synchronous(lakeTrackParts)
export function* lakeTrackParts(g:Garden,outer:Feature[]){
 let count=0
 const a=g.art,cream=0xfff5ce,teal=0x268f8b,rose=0xec7962,gold=0xffc658
 for(const [id,x,z,w,h] of [[476667530,282,-1657,29,10],[476098924,485,-1693,34,16]]){
  yield
  const field=outer.find(f=>f.id===id)??a.data.features.find(f=>f.id===id)
  if(!field)continue
  const p=a.brush(x,z,'rubber',83),ink=a.brush(x,z,'bare',83)
  const main=id===476667530?teal:0x497fa2,second=main===teal?0x54b9aa:0x69b5c5
  const at=(i:number,r:number):Pair=>[x+Math.cos(i*TAU/96)*(w-r),z+Math.sin(i*TAU/96)*(h-r)]
  if(!Array.from({length:96},(_,i)=>at(i,0)).every(q=>inside(field.xy,...q)))continue
  count++
  p.disk(x,-.022,z,w,h,main,96)
  p.disk(x,-.020,z,w-3,h-3,second,96)
  p.disk(x,-.018,z,w-5,h-5,0xb7d8bc,96)
  for(let i=0;i<96;i++){
   for(const d of [.21,2.61,4.81]){
    if(d===2.61&&i%3===0)continue
    ink.stripe(at(i,d),at(i+1,d),-.015,.107,cream,.021)
   }
   if(i%12===6)for(const d of [1.37,3.69]){
    ink.stripe(at(i,d-.41),at(i+.56,d),-.011,.18,gold)
    ink.stripe(at(i,d+.41),at(i+.56,d),-.011,.18,gold)
   }
  }
  // 종점의 체크무늬와 꽃바람 문장
  for(let j=0;j<10;j++)for(let k=0;k<2;k++)ink.floor(x+.455*k,-.01,z+h-.435-j*.454,.453,.452,(j+k)%2?cream:0x314b51)
  for(let i=0;i<12;i++){
   const t=i*TAU/12
   ink.disk(x+2.49*Math.cos(t),-.012,z+2.49*Math.sin(t),1.61,.55,i%2?rose:cream,14,-t)
  }
  ink.disk(x,-.008,z,1.77,1.77,main,32)
  ink.disk(x,-.006,z,1.36,1.36,gold,32)
  for(const side of [-1,1]){
   for(let j=0;j<9;j++){
    const u=x+side*(7.4+j*1.48)
    ink.disk(u,-.01,z+.54*Math.sin(j*.67),.265,.265,[cream,rose,main,gold][j%4],10)
   }
   const u=x+side*(w+5)
   for(const v of [z-5,z,z+5]){
    if(!inside(field.xy,u,v)||!a.walk.walkable(u,v,2.45)||a.walk.preferred.contains(u,v,2.24))continue
    const y=side*Math.PI/2
    bench(a,u,v,-y,0xd7904d)
    const q=a.brush(u,v,'building')
    for(const t of [-1,1]){
     q.post(u+.44*side,v+t*1.34,0,2.64,.074,0x254a50)
     a.walk.solid.dot(u+.44*side,v+t*1.34,.093)
    }
    for(let j=0;j<9;j++){
     const b=v+(j-4)*.387
     q.beam([u+side*.79,2.67,b],[u-side*1.39,2.39,b],.387,.114,j%2?cream:main)
     q.box(u-side*1.356,2.31,b,.094,.203,.387,j%2?cream:main)
    }
    a.shelters.push({x:u,z:v,rx:1.44,rz:1.77,top:2.78})
    a.sun?.roofs.box(u-side*.3,v,2.18,3.48)
    a.shadow(u,v,1.37,1.84)
    g.bloom(u+.65*side,v+1.64,1.08,2)
   }
  }
 }
 a.root.userData.lakeTracks=count
}
