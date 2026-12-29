import type {Scene} from 'three'
import {swimmers} from './oceanMotion.ts'
import type {Life,Zone} from './ecology.ts'

// 안쪽 산호 언덕에도 물고기를 둔다. 풍경은 reefGarden이 앞뒤를 함께 만든다.
export function reefPassage(scene:Scene,zone:Zone,seed:number,front:Life):Life{
 const reef=zone.id==='reef'
 const ids=reef?['tang','puffer','tang']:['ray']
 const rear=swimmers(scene,ids,seed+451,ids.length,0)
 rear.actors.forEach(({root},i)=>{
  root.userData.member=zone.cards.findIndex(c=>c.id===ids[i])
 })
 const count=front.actors.length
 return {
  actors:[...front.actors,...rear.actors],
  tick(t){front.tick(t);rear.tick(t)},
  state:i=>i<count?front.state(i):rear.state(i-count),
  react:i=>i<count?front.react?.(i):rear.react?.(i-count)
 }
}
