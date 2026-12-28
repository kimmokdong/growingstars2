import { getData, at } from './map'
import { Walking } from './walk'
import { TownArt } from './art'
import { makeGround } from './ground'
import { buildingParts } from './buildings'
import { makeStreet } from './street'
import { makePlaygrounds } from './play'
import { makeNature } from './foliage'
import { Preparation, type TownPreparation } from './preparation'
import {warmEntrance} from './warmup'
export type {TownPreparation} from './preparation'
import {riverDeck,soriBridge} from './river'
import {makeDistrict} from './district'
import {parkScenes,stops} from './scenery'
import {publicSites} from './sights'
import {seasons} from './seasons'
export type {Season} from './seasons'

export { landmarks, drawMap, isSouth, TOWN_RADIUS, WATER_LEVEL, type Landmark, type Point } from './map'

export async function createTown(options:TownPreparation={}) {
  const prep=new Preparation(options)
  let prev=performance.now()
  const metrics:Record<string,number>={}
  const mark=(label:string)=>{const now=performance.now();metrics[label]=now-prev;prev=now}
  const data=await getData()
  await prep.ready(.01,'지도 읽기')
  const walk=new Walking(data,true)
  await prep.run(.04,'길과 경계',walk.setup(data))
  const art=new TownArt(data.core??data,walk)
  mark('map')
  await prep.run(.1,'잔디와 보도',makeGround(art,data))
  mark('ground')
  await prep.run(.245,'학교와 아파트',buildingParts(art))
  await prep.run(.31,'동네 건물',makeDistrict(art,data.outer?.features??[]))
  mark('buildings')
  await prep.run(.34,'교문과 운동장',makeStreet(art))
  await prep.run(.38,'놀이터',makePlaygrounds(art))
  await prep.do(.39,'소리천 데크',()=>riverDeck(art))
  await prep.do(.4,'소리천 보행교',()=>soriBridge(art))
  await prep.do(.41,'정류장',()=>stops(art))
  await prep.run(.42,'공원',parkScenes(art))
  await prep.run(.44,'역과 도서관',publicSites(art,data))
  mark('street')
  const oak=await makeNature(art,data.outer,prep)
  mark('nature')
  await prep.run(options.renderer ? .914 : .98,'표면과 그림자',art.bakeParts())
  mark('bake')
  await prep.do(options.renderer ? .923 : .994,'운동장 입구',()=>art.tick(0,at('entrance')))
  if(options.renderer)art.root.userData.entrance=await warmEntrance(options.renderer,art.root,prep)
  prep.done('운동장 준비 완료')
  art.root.userData.preparation=prep.stats
  if(import.meta.env.DEV)art.root.userData.timings={...metrics,materials:art.timings}
  return {
    oak,
    setSeason:seasons(art.root,art.lawns),
    root:art.root, tick:art.tick, walkable:walk.walkable, inYard:walk.inYard,
    roadAt:(x:number,z:number)=>walk.solid.road.contains(x,z,.2)&&!walk.solid.crossing.contains(x,z,-.2),
    route:walk.route, dispose:art.dispose, setRange:(factor:number)=>art.setRange(factor)
  }
}
