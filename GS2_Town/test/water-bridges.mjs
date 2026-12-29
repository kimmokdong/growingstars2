// npm run pilot으로 전체 지도를 만든 뒤 node test/water-bridges.mjs로 실행한다.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import {Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Vector3} from 'three'
import {expandArea} from '../src/town/pilotDistrict.ts'
import {Walking,Space} from '../src/town/walk.ts'
import {lotusFits,paintWaterBridges} from '../src/town/waterBridges.ts'

const read=file=>JSON.parse(readFileSync(file+'.json','utf8'))
const core=read('public/map/town'),outer=read('public/map/outer'),links=read('public/map/links')
const area=read('evidence/map-pilot/world')
const data={...core,features:core.features.concat(outer.features),trails:core.trails.concat(links.trails)}
expandArea(data,area)
const walk=new Walking(data)
expandArea(core,area,outer)
const student=new Walking({...core,features:core.features.concat(outer.features),trails:data.trails})
assert.deepEqual(walk.waterSpans,student.waterSpans,'서버와 학생판 교량 좌표')

// 브라우저용 모듈은 Vite에서 읽고, 렌더러 없이 실제 바닥의 삼각형을 수직 광선으로 검사한다.
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
const water=[],roads=[],paint=[]
try{
 const {makeGround}=await vite.ssrLoadModule('/src/town/ground.ts')
 const {Paint}=await vite.ssrLoadModule('/src/town/paint.ts')
 const art={data,walk,animators:[],add:m=>water.push(m),shopPaving:new Space(),brush(x,z,key){
  const p=new Paint()
  if(key==='road')paint.push(p)
  return p
 }}
 for(const _ of makeGround(art)){}
 const mat=new MeshBasicMaterial({side:DoubleSide})
 for(const p of paint)roads.push(new Mesh(p.build(),mat))
}finally{await vite.close()}
const cast=new Raycaster(new Vector3(),new Vector3(0,-1,0))
let floor=0,steps=0,rails=0,clearance=Infinity
const roadIds=new Set(),pathIds=new Set()
for(const {f,a,b} of walk.waterSpans){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
 if(f.layer==='road')roadIds.add(f.id)
 else pathIds.add(f.id)
 for(let d=0;d<=len;d+=.1){
  const x=a[0]+dx*d/len,z=a[1]+dz*d/len
  if(f.layer==='path'){
   assert.ok(walk.walkable(x,z,.25),'보행교 통행 '+f.id)
   assert.ok(!walk.solid.road.contains(x,z,.2),'보행교 차도 침범 '+f.id)
   steps++
  }else if(f.id!==402146075){ // 야당과선교는 지면이 아닌 전용 고가 모형이다.
   for(const off of [0,f.width*.5-.12,-f.width*.5+.12]){
    cast.ray.origin.set(x-off*dz/len,2,z+off*dx/len)
    const wet=cast.intersectObjects(water,false)[0]
    if(!wet)continue
    const lane=cast.intersectObjects(roads,false)[0]
    assert.ok(lane&&lane.distance<wet.distance,'도로 침수 '+f.id+' '+cast.ray.origin.toArray())
    clearance=Math.min(clearance,wet.distance-lane.distance)
    floor++
   }
  }
 }
}
assert.ok([1585943613,1585943616,556025394].every(id=>roadIds.has(id)))
assert.ok([768068055,768068071,932811387,1099639151].every(id=>pathIds.has(id)))
assert.ok(floor>3000&&clearance>.004)

const probe={post(){},stripe(){},box(){},disk(){},floor(){},beam(a,b){
 if(a[1]<.5||a[1]!==b[1])return
 const len=Math.hypot(b[0]-a[0],b[2]-a[2])
 for(let d=.2;d<len-.2;d+=.2){
  const x=a[0]+(b[0]-a[0])*d/len,z=a[2]+(b[2]-a[2])*d/len
  assert.ok(!walk.preferred.contains(x,z,-.25)&&!walk.solid.road.contains(x,z,-.07),'난간 간섭 '+[x,z])
  rails++
 }
}}
paintWaterBridges({walk,brush:()=>probe})
assert.ok(rails>0)
const lotus=read('src/town/environment').items.filter(([,name])=>name==='lotus')
assert.ok(lotus.length)
for(const [id,,x,z,,k] of lotus)assert.ok(lotusFits(walk,x,z,k),'수련이 길과 겹침 '+id)
console.log({교량도로:roadIds.size,물가보행로:pathIds.size,교차구간:walk.waterSpans.length,보행점:steps,난간표본:rails,노면표본:floor,최소높이차mm:+(1000*clearance).toFixed(2),수련:lotus.length})
