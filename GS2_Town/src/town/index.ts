import { getData, at, pilot, fullTown, starsRoom, trafficPilot, trafficRoom } from './map'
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
import {districtMarks} from './districtMarks'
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
  const trial=import.meta.env.DEV&&fullTown&&!starsRoom?new URLSearchParams(location.search):undefined
  const exportGround=import.meta.env.DEV&&starsRoom&&new URLSearchParams(location.search).get('exportGround')==='1'
  if(starsRoom||trial&&trial.get('terrain')!=='flat'&&trial.get('start')!=='flat-hills'){
    const [{enableTerrain},{default:grid}]=await Promise.all([import('./terrain'),import('./relief.json')])
    enableTerrain(grid)
  }
  await prep.ready(.01,'지도 읽기')
  const walk=new Walking(data,true)
  await prep.run(.04,'길과 경계',walk.setup(data))
  const props:unknown[]=[]
  let planting:Walking|undefined
  if(data.core?.planting){
    // 조경 후보는 원래의 대지에서 같은 순서로 뽑아야 다른 동네의 나무·바위 위치가 유지된다.
    // 조경 기준이 되는 원본 도로망도 한 번에 만들면 교실의 입력이 멈춘다.
    const original={...data,features:data.core.planting.concat(data.outer!.features)}
    planting=new Walking(original,true)
    await prep.run(.048,'조경 경계',planting.setup(original))
    walk.solid.record=(b,outline)=>{
      planting?.solid.add(b)
      if(fullTown&&outline||starsRoom&&!exportGround)return
      if(fullTown||b.x>=70&&b.x<=195&&b.z>=-150&&b.z<=-44)props.push(b)
    }
  }
  const art=new TownArt(data.core??data,walk)
  mark('map')
  await prep.run(.1,'잔디와 보도',makeGround(art,data))
  mark('ground')
  await prep.run(.137,'학교와 아파트',buildingParts(art))
  if(planting){
    (await import('./pilotGarden')).reserveOriginal(art,planting)
    walk.preferred.record=b=>planting?.preferred.add(b)
  }
  await prep.run(.18,'동네 건물',makeDistrict(art,data.outer?.features??[]))
  if(fullTown)(await import('./schoolyards')).schoolyards(art,data)
  mark('buildings')
  await prep.run(.19,'교문과 운동장',makeStreet(art))
  await prep.run(.20,'놀이터',makePlaygrounds(art))
  await prep.do(.204,'소리천 데크',()=>riverDeck(art))
  await prep.do(.208,'소리천 보행교',()=>soriBridge(art))
  await prep.do(.212,'정류장',()=>stops(art))
  await prep.run(.216,'공원',parkScenes(art))
  await prep.run(.22,'역과 도서관',publicSites(art,data))
  mark('street')
  const oak=await makeNature(art,data.outer,prep,planting)
  if(planting){
    walk.solid.record=undefined
    walk.preferred.record=undefined
    planting=undefined
  }
  if(exportGround){
    art.root.userData.starsProps=props
    Object.assign(window,{__starsProps:props})
  }
  if(import.meta.env.DEV&&pilot==='8'){
    const packet=data.core?.pilotPacket
    const answer=await fetch(trafficRoom?'/api/pilot8?room=traffic':'/api/pilot8',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({packet,props})})
    if(!answer.ok)throw Error('검수 서버 응답 오류 '+await answer.text())
    art.root.userData.serverCheck=await answer.json()
  }
  const traffic=trafficPilot?(await import('./traffic')).streetTraffic(art):undefined
  const [people,rainGear,steps]=await Promise.all([
    fullTown?import('./cityLife'):undefined,art.sun?import('./cityUmbrella'):undefined,art.sun?import('./footfalls'):undefined
  ])
  const neighbors=people?.cityLife(art,data)
  const umbrellas=rainGear?.studentUmbrellas(art)
  const footprints=art.sun?steps?.footfalls(art,data,art.sun,neighbors):undefined
  let ambience:ReturnType<typeof import('./ambience').townAmbience>|undefined
  if(art.sun){
    const [{lanterns,drift},{lakeBirds},{cityBirds},{commuter},{lawnDetails},{townAmbience},{shoals}]=await Promise.all([
      import('./cityAir'),import('./lakeBirds'),import('./cityBirds'),import('./commuter'),import('./lawnDetails'),import('./ambience'),import('./shoal')
    ])
    lanterns(art,art.sun)
    drift(art,art.sun)
    lakeBirds(art)
    shoals(art,data)
    cityBirds(art,data)
    const trains=commuter(art,data.features)
    const grove=lawnDetails(art,data)
    ambience=townAmbience(art,grove,traffic,trains)
  }
  if(starsRoom)districtMarks(art,data)
  mark('nature')
  await prep.run(options.renderer ? .914 : .98,'표면과 그림자',art.bakeParts(data.features))
  if(fullTown)await prep.run(options.renderer ? .92 : .986,'시야 구획',art.indexRegions())
  mark('bake')
  await prep.do(options.renderer ? .923 : .994,'운동장 입구',()=>art.tick(0,at('entrance')))
  if(options.renderer)art.root.userData.entrance=await warmEntrance(options.renderer,art.root,prep)
  prep.done('운동장 준비 완료')
  art.root.userData.preparation=prep.stats
  if(import.meta.env.DEV)art.root.userData.timings={...metrics,materials:art.timings}
  const silhouette=fullTown?(await import('./silhouette')).makeSilhouette(data.features,art.hangingSigns,art.shelters):undefined
  if(silhouette){
    art.disposeCallbacks.push(silhouette.dispose)
    if(import.meta.env.DEV)art.root.userData.hangingSigns=art.hangingSigns
  }
  return {
    oak,silhouette,traffic,footprints,umbrellas,ambience,sun:art.sun,crossings:traffic?.crossings??data.crossings,
    setSeason:seasons(art.root,art.lawns),
    root:art.root, tick:art.tick, walkable:walk.walkable, inYard:walk.inYard,
    roadAt:(x:number,z:number)=>walk.solid.road.contains(x,z,.2)&&!walk.solid.crossing.contains(x,z,-.2),
    route:walk.route, dispose:art.dispose, setRange:art.setRange.bind(art)
  }
}
