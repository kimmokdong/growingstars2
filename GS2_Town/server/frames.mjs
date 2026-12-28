// 권한 필터링이 끝난 스냅샷에서 이미지 전송만 줄인다. 사전은 연결별로 하나이며
// 직전 상태에 있던 그림만 참조한다. 재연결한 화면의 첫 패킷은 항상 스스로 완전하다.
export function pictureWriter(){
 let prior=new Map(),epoch
 return snapshot=>{
   if(epoch!==snapshot.epoch)prior.clear()
   epoch=snapshot.epoch
   const next=new Map(),pictures=[]
   function put(data){
     let index=next.get(data)
     if(index===undefined){
       index=pictures.length
       next.set(data,index)
       pictures.push(prior.get(data)??data)
     }
     return index
   }
   const mapCard=c=>c?.photo?{...c,photo:put(c.photo)}:c
   const state={...snapshot,shares:snapshot.shares.map(mapCard)}
   if(!snapshot.pupils)state.seats=snapshot.seats.map(mapCard)
   if(snapshot.me)state.me={...snapshot.me,photos:Object.fromEntries(
     Object.entries(snapshot.me.photos).map(([key,image])=>[key,put(image)]))}
   prior=next
   return {state,pictures}
 }
}
