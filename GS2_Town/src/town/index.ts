import { getData, at, pilot, fullTown, trafficPilot, trafficRoom } from './map'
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
  const trial=import.meta.env.DEV&&fullTown?new URLSearchParams(location.search):undefined
  if(trial&&trial.get('terrain')!=='flat'&&trial.get('start')!=='flat-hills'){
    const [{enableTerrain},{default:grid}]=await Promise.all([import('./terrain'),import('./relief.json')])
    enableTerrain(grid)
  }
  await prep.ready(.01,'지도 읽기')
  const walk=new Walking(data,true)
  await prep.run(.04,'길과 경계',walk.setup(data))
  const props:unknown[]=[]
  let planting:Walking|undefined
  if(import.meta.env.DEV&&pilot==='8'&&data.core?.planting){
    // 조경 후보는 원래의 대지에서 같은 순서로 뽑아야 다른 동네의 나무·바위 위치가 유지된다.
    planting=new Walking({...data,features:data.core.planting.concat(data.outer!.features)})
    walk.solid.record=(b,outline)=>{
      planting?.solid.add(b)
      if(fullTown&&outline)return
      if(fullTown||b.x>=70&&b.x<=195&&b.z>=-150&&b.z<=-44)props.push(b)
    }
  }
  const art=new TownArt(data.core??data,walk)
  mark('map')
  await prep.run(.1,'잔디와 보도',makeGround(art,data))
  mark('ground')
  await prep.run(.245,'학교와 아파트',buildingParts(art))
  if(import.meta.env.DEV&&planting){
    (await import('./pilotGarden')).reserveOriginal(art,planting)
    walk.preferred.record=b=>planting?.preferred.add(b)
  }
  await prep.run(.31,'동네 건물',makeDistrict(art,data.outer?.features??[]))
  if(import.meta.env.DEV&&fullTown)(await import('./schoolyards')).schoolyards(art,data)
  mark('buildings')
  await prep.run(.34,'교문과 운동장',makeStreet(art))
  await prep.run(.38,'놀이터',makePlaygrounds(art))
  await prep.do(.39,'소리천 데크',()=>riverDeck(art))
  await prep.do(.4,'소리천 보행교',()=>soriBridge(art))
  await prep.do(.41,'정류장',()=>stops(art))
  await prep.run(.42,'공원',parkScenes(art))
  await prep.run(.44,'역과 도서관',publicSites(art,data))
  mark('street')
  const oak=await makeNature(art,data.outer,prep,planting)
  if(import.meta.env.DEV&&pilot==='8'){
    walk.solid.record=undefined
    walk.preferred.record=undefined
    const packet=data.core?.pilotPacket
    const answer=await fetch(trafficRoom?'/api/pilot8?room=traffic':'/api/pilot8',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({packet,props})})
    if(!answer.ok)throw Error('검수 서버 응답 오류 '+await answer.text())
    art.root.userData.serverCheck=await answer.json()
  }
  const traffic=import.meta.env.DEV&&trafficPilot?(await import('./traffic')).streetTraffic(art):undefined
  mark('nature')
  await prep.run(options.renderer ? .914 : .98,'표면과 그림자',art.bakeParts(data.features))
  mark('bake')
  await prep.do(options.renderer ? .923 : .994,'운동장 입구',()=>art.tick(0,at('entrance')))
  if(options.renderer)art.root.userData.entrance=await warmEntrance(options.renderer,art.root,prep)
  prep.done('운동장 준비 완료')
  art.root.userData.preparation=prep.stats
  if(import.meta.env.DEV)art.root.userData.timings={...metrics,materials:art.timings}
  const silhouette=import.meta.env.DEV&&fullTown?(await import('./silhouette')).makeSilhouette(data.features,art.hangingSigns,art.shelters):undefined
  if(silhouette){
    art.disposeCallbacks.push(silhouette.dispose)
    if(import.meta.env.DEV)art.root.userData.hangingSigns=art.hangingSigns
  }
  return {
    oak,silhouette,traffic,crossings:traffic?.crossings??data.crossings,
    setSeason:seasons(art.root,art.lawns),
    root:art.root, tick:art.tick, walkable:walk.walkable, inYard:walk.inYard,
    roadAt:(x:number,z:number)=>walk.solid.road.contains(x,z,.2)&&!walk.solid.crossing.contains(x,z,-.2),
    route:walk.route, dispose:art.dispose, setRange:art.setRange.bind(art)
  }
}
