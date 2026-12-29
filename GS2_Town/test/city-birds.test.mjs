import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Matrix4,Vector3} from 'three'
import {createServer} from 'vite'
import {landmarks} from '../src/town/map.ts'
import {applyPilot} from '../src/town/mapPatch.ts'
import {expandArea} from '../src/town/pilotDistrict.ts'
import {photoPlan} from '../src/town/pilotSchoolPlan.ts'
import {revisePlaygrounds} from '../src/town/playSites.ts'
import {Walking} from '../src/town/walk.ts'
import {advanceFlock,gatheringPlaces,pigeonPose} from '../src/town/cityFlock.ts'

const read=n=>JSON.parse(readFileSync(new URL('../public/map/'+n+'.json',import.meta.url),'utf8'))
const core=read('town'),outer=read('outer'),{packet,area}=read('unjeong')
applyPilot(core,packet)
expandArea(core,area,outer)
photoPlan(core,landmarks)
revisePlaygrounds(core,landmarks)
const data={...core,features:core.features.concat(outer.features),trails:core.trails.concat(read('links').trails)}
const walk=new Walking(data)
for(const b of read('unjeong-solids')){
  if(b.polygon)walk.solid.polygon(b.polygon,b.r)
  else walk.solid.add(b)
}
walk.solid.record=walk.preferred.record=()=>assert.fail('비둘기는 보행 판정을 바꾸지 않습니다.')
const near=(x,z)=>gatheringPlaces(data,walk,[]).find(f=>Math.hypot(f.x-x,f.z-z)<1)

test('현관·교문·공원·상가에서 걷고 쪼는 두세 마리가 각각 다른 시점에 이륙한다',()=>{
  for(const [x,z] of [[32,2],[45,5],[389,-1110],[-507,-512],[39,-104]]){
    const f=near(x,z),b=f.birds[0]
    assert.ok(f.birds.length>=2&&f.birds.length<=3)
    const start={x:b.x,z:b.z},player={x:b.x-1.4,z:b.z-.75}
    let top=0,span=0,beat=0,landed=false
    for(let i=0;i<132;i++){
      advanceFlock(f,1/60,player)
      const q=pigeonPose(b)
      top=Math.max(top,q.lift);span=Math.max(span,q.open);beat=Math.max(beat,q.beat)
      if(b.action==='land'){
        assert.equal(q.lift,0)
        assert.ok(Math.hypot(b.x-player.x,b.z-player.z)>3)
        assert.ok(Math.hypot(b.x-start.x,b.z-start.z)>2)
        landed=true
        break
      }
    }
    assert.ok(landed&&top>.8&&top<1.7&&span>.99&&beat>.87)
    const next=near(x,z)
    assert.deepEqual([next.birds[0].x,next.birds[0].z],[start.x,start.z])
    let stride=false,dip=false
    for(let i=0;i<260;i++){
      advanceFlock(next,1/30)
      const q=pigeonPose(next.birds[0])
      assert.equal(q.lift,0)
      stride ||= Math.abs(q.stride)>.5
      dip ||= q.dip>.7
    }
    assert.ok(stride&&dip)
  }
})

test('여러 번 방향을 바꿔도 비행과 착지 경로가 차도·물·시설에 닿지 않는다',()=>{
  for(const f of gatheringPlaces(data,walk,[])){
    let person
    for(let i=0;i<360;i++){
      if(i%85===0)person={x:f.birds[0].x+Math.cos(i),z:f.birds[0].z+Math.sin(i)}
      advanceFlock(f,1/30,person)
      for(const {x,z} of f.birds){
        assert.ok(walk.walkable(x,z,.37)&&!walk.solid.road.contains(x,z,.47)&&!walk.solid.water.contains(x,z,.47))
      }
    }
  }
  const sheltered=gatheringPlaces(data,walk,[{x:45,z:5,rx:6,rz:6}])
  assert.ok(!sheltered.some(f=>Math.hypot(f.x-45,f.z-5)<1))
})

test('관절과 접지 그림자를 갱신하고, 카메라 이동·모션 감소·밤과 비에는 비행하지 않는다',async t=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  const {cityBirds}=await vite.ssrLoadModule('/src/town/cityBirds.ts')
  const media={matches:false},original=globalThis.matchMedia
  globalThis.matchMedia=()=>media
  t.after(()=>{if(original)globalThis.matchMedia=original;else delete globalThis.matchMedia})
  const art={root:new Group(),walk,shelters:[],sun:{sky:{dark:0}},animators:[],range:1,occluder:m=>m}
  cityBirds(art,data)
  const [tick]=art.animators,parts=art.root.children,body=parts[0],shadow=parts.at(-1)
  const wrist=parts.find(q=>q.name.endsWith('깃 끝'))
  const m=new Matrix4(),p=new Vector3(),person={x:30.9,z:.75}
  let highest=0
  for(let i=0;i<106;i++){
    tick(i/60,person)
    assert.ok(body.count>0&&body.count<=6)
    assert.equal(body.count,shadow.count)
    body.getMatrixAt(0,m)
    highest=Math.max(highest,m.elements[13])
    wrist.getMatrixAt(0,m)
    const vertices=wrist.geometry.attributes.position
    for(let j=0;j<vertices.count;j++)assert.ok(p.fromBufferAttribute(vertices,j).applyMatrix4(m).y>-.03)
  }
  assert.ok(highest>1)
  art.inspection={intersectsSphere:()=>true}
  for(let i=0;i<45;i++){
    tick(2+i/30,{x:389,z:-1110})
    body.getMatrixAt(0,m)
    assert.ok(body.count>0&&m.elements[13]<.3)
  }
  art.inspection=undefined;media.matches=true
  tick(4,{x:45,z:5})
  const still=body.instanceMatrix.array.slice()
  tick(5,{x:45,z:5})
  assert.deepEqual(body.instanceMatrix.array,still)
  for(const sky of [{rain:true},{snow:true},{dark:.9}]){
    art.sun.sky=sky
    tick(6,person)
    assert.ok(parts.every(q=>!q.visible))
  }
})
