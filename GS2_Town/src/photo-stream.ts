import type {State} from './data.ts'

// 인덱스는 전송 중에만 쓴다. 게임 쪽에는 원래의 사진 문자열이 든 완전한 상태를 넘긴다.
export class PhotoStream<T extends State>{
 private previous:string[]=[]
 read(frame:{state:T;pictures:(string|number)[]}):T{
   const {state,pictures}=frame
   const current=pictures.map(value=>typeof value==='string'?value:this.previous[value])
   const restore=(ref:unknown)=>{
     if(typeof ref!=='number'||!current[ref])throw Error('전시 사진을 다시 받아야 합니다.')
     return current[ref]
   }
   for(const card of state.shares)if(card.photo!==undefined)card.photo=restore(card.photo)
   for(const seat of state.seats){
     if(typeof seat!=='string'&&seat.photo!==undefined)seat.photo=restore(seat.photo)
   }
   if('me' in state){
     const photos=state.me.photos
     for(const point in photos)photos[point]=restore(photos[point])
   }
   this.previous=current
   return state
 }
}
