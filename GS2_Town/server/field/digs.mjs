import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {world} from '../world.mjs'
import {at,dist,landmarks,squaredToSegment} from '../../src/town/map.ts'
import {Walking} from '../../src/town/walk.ts'
import {insidePoly} from '../../src/field/shared/ground.ts'

const gate=at('gate')
const read=name=>JSON.parse(readFileSync(new URL('../../public/map/'+name+'.json',import.meta.url),'utf8'))
const entrances=landmarks.filter(p=>p.id==='gate'||p.id==='entrance'||p.id.startsWith('bus'))

// 길가의 기준점을 중심으로 빈 땅을 찾는다. 앞 네 곳은 교문에서 바로 신호가 닿는다.
const places=[
 [57,-13,'교문 북쪽 담장 옆'],
 [59.5,9,'교문 앞 산책로 어귀'],
 [70.75,18,'운동장 맞은편 풀밭'],
 [60,30.5,'꽃밭 남쪽 산책로'],
 [58,44,'정류장 지나 학교 담장 옆'],
 [59,57,'남쪽 산책로 갈림길'],
 [82,66,'동쪽 숲길 입구'],
 [66,75,'갈림길 남쪽 나무 사이'],
 [44,68,'잔디 마당 동쪽'],
 [28,76,'잔디 마당 남쪽'],
 [26,59,'잔디 마당 앞 산책로'],
 [14,65,'잔디 마당 서쪽'],
 [-3,58,'숲 가장자리 북쪽 길'],
 [-24,61,'숲 가장자리 산책로'],
 [-40,58,'학교 뒤 숲길'],
 [-53,73,'서쪽 숲의 풀밭'],
 [-68,23,'놀이터로 가는 갈림길'],
 [-84,31,'아파트 앞 산책로'],
 [-70,37,'학교 서쪽 길가'],
 [-70,51,'서쪽 마을 어귀'],
 [-85,51,'아파트 뒤 잔디'],
 [-56,-45,'학교 북서쪽 담장길'],
 [-72,-49,'아파트 옆 풀밭'],
 [-62,-59,'하늘길 놀이터 입구'],
 [-72,-74,'하늘길 놀이터 옆 잔디'],
 [-58,-75,'놀이터 동쪽 공터'],
 [-78,-89,'아파트 앞 풀밭'],
 [-90,-81,'하늘길 놀이터 북쪽']
]

export function checker(terrain=world){
 const town=read('town')
 const walk=new Walking({...town,features:town.features.concat(read('outer').features),trails:town.trails.concat(read('links').trails)})
 const props=read('solids').filter(b=>Math.min(b.x,b.u)<110&&Math.max(b.x,b.u)>-175&&Math.min(b.z,b.v)<90&&Math.max(b.z,b.v)>-115)
 const reach=terrain.reach(gate,60)
 function distance(p){
  const path=terrain.route(gate,p)
  return path.length?path.reduce((sum,v,i)=>sum+dist(v,path[i-1]??gate),0):Infinity
 }
 function valid(p){
  const {x,z}=p,area=terrain.ground.areaAt(p)
  if(!area?.open||terrain.inYard(p)||insidePoly(p,terrain.layout.battle.xy))return false
  if(!terrain.walkable(x,z,.55)||terrain.ground.blocked(x,z,3))return false
  if(walk.solid.road.contains(x,z,3)||walk.solid.crossing.contains(x,z,4))return false
  if(entrances.some(a=>dist(a,p)<3))return false
  return !props.some(b=>squaredToSegment(x,z,b.x,b.z,b.u,b.v)<(3+b.r)**2)
 }
 return {valid,distance,near:p=>reach.distance(p)<=40&&distance(p)<=40}
}

export function generate(){
 const {valid,distance,near}=checker()
 const digs=[]
 for(const [x,z,place] of places){
  const points=[]
  for(let u=-6;u<=6;u++)for(let v=-6;v<=6;v++)points.push({x:x+u,z:z+v})
  points.sort((a,b)=>dist(a,{x,z})-dist(b,{x,z}))
  const p=points.find(p=>{
   if(!digs.every(d=>dist(p,d)>=14)||!valid(p))return false
   if(digs.length<4)return near(p)
   return distance(p)<=220
  })
  if(p)digs.push({id:'dig'+(digs.length+1),...p,area:world.ground.areaAt(p).id,place})
 }
 return digs
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const file=new URL('./layout.json',import.meta.url)
 const digs=generate()
 if(digs.length<24||digs.length>30)throw Error('발굴 장소 수를 확인해 주세요. '+digs.length)
 const layout=readFileSync(file,'utf8')
 const list='[\n'+digs.map(p=>'    '+JSON.stringify(p)).join(',\n')+'\n  ]'
 writeFileSync(file,layout.replace(/"digs": \[[\s\S]*?\],/,'"digs": '+list+','))
}
