import { getData, at } from './map'
import { Walking } from './walk'
import { TownArt } from './art'
import { makeGround } from './ground'
import { makeBuildings } from './buildings'
import { makeStreet } from './street'
import { makePlaygrounds } from './play'
import { makeNature } from './foliage'

export { landmarks, drawMap, type Landmark, type Point } from './map'

export async function createTown() {
  let prev=performance.now()
  const metrics:Record<string,number>={}
  const mark=(label:string)=>{const now=performance.now();metrics[label]=now-prev;prev=now}
  const data=await getData()
  const walk=new Walking(data)
  const art=new TownArt(data,walk)
  mark('map')
  makeGround(art)
  mark('ground')
  makeBuildings(art)
  mark('buildings')
  makeStreet(art)
  makePlaygrounds(art)
  mark('street')
  await makeNature(art)
  mark('nature')
  art.bake()
  mark('bake')
  if(import.meta.env.DEV)art.root.userData.timings={...metrics,materials:art.timings}
  art.tick(0,at('entrance'))
  return {
    root:art.root, tick:art.tick, walkable:walk.walkable, inYard:walk.inYard,
    route:walk.route, dispose:art.dispose, setRange:(factor:number)=>art.setRange(factor)
  }
}
