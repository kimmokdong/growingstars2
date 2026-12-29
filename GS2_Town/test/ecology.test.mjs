import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync,readdirSync} from 'node:fs'
import {BufferAttribute,BufferGeometry,Scene} from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {fishCredits,importedFish} from '../src/field/terrarium/fishSources.ts'
import {originals} from '../src/field/terrarium/fishTraits.ts'
import {extraWaters} from '../src/field/terrarium/fishWaters.ts'
import {bendTargets} from '../src/field/terrarium/fishRig.ts'
import {shoalLife} from '../src/field/terrarium/shoalLife.ts'
import {discoveryNames,discoverySite,validDiscoveries,familyOf} from '../src/field/shared/discovery.ts'
import {garden} from '../src/field/shared/garden.ts'
import {brookDeck,landmarks} from '../src/town/map.ts'
import {botanyZones} from '../src/field/terrarium/botany.ts'
import {canopyZones} from '../src/field/terrarium/canopy.ts'
import {insectPlaces,fishPlaces} from '../src/field/terrarium/habitatMenu.ts'
import {specimenFiles} from '../src/field/terrarium/meadowSources.ts'
import {oceanZones} from '../src/field/terrarium/ocean.ts'
import {reefPassage} from '../src/field/terrarium/reefPassage.ts'
import {fishLife} from '../src/field/terrarium/fishLife.ts'
import {insectLife} from '../src/field/terrarium/insectLife.ts'
import {samples,schoolFish} from '../src/field/terrarium/subjects.ts'
import {metric,scaleFor} from '../src/field/terrarium/journal.ts'

const groups={곤충:canopyZones,식물:botanyZones,물고기:oceanZones}
const zoneCounts={곤충:17,식물:6,물고기:22}
test('교실 서식지에서 관찰 지점을 빠짐없이 한 번씩 찾아갈 수 있다',()=>{
 for(const [places,list,n] of [[insectPlaces,canopyZones,3],[fishPlaces,oceanZones,6]]){
  assert.equal(new Set(places.map(p=>p.id)).size,n)
  assert.deepEqual(places.flatMap(p=>p.stops).sort(),list.map(z=>z.id).sort())
  for(const place of places){
   assert.ok(place.stops.length&&place.name&&place.hint)
   const photo=readFileSync(new URL('../public/habitats/'+place.id+'.webp',import.meta.url))
   assert.equal(photo.toString('ascii',8,12),'WEBP')
  }
 }
})
const meadowZones=canopyZones.filter(z=>z.id.startsWith('meadow-'))
test('도감 전 표본은 학명과 측정 부위, 표본 치수, 서식지, 관찰 근거를 갖는다',()=>{
 const ids=new Set(),zones=new Set()
 for(const [key,list] of Object.entries(groups)){
  assert.equal(list.length,zoneCounts[key],key)
  assert.deepEqual(list.flatMap(z=>z.cards.map(c=>c.name)).sort(),[...discoveryNames[key]].sort())
  for(const z of list){
   assert.ok(!zones.has(z.id));zones.add(z.id)
   for(const c of z.cards){
    assert.ok(!ids.has(c.id),c.id);ids.add(c.id)
    assert.ok(c.measure&&c.sizeMm>0&&c.habitat&&c.fact&&c.latin.includes(' '),c.name)
    assert.equal(new URL(c.source).protocol,'https:')
    const scale=scaleFor(c.sizeMm)
    assert.ok(Math.abs(scale.subject/scale.reference-c.sizeMm/scale.length)<1e-6)
   }
  }
 }
 assert.equal(ids.size,125)
 assert.equal(zones.size,45)
 const insects=canopyZones.flatMap(z=>z.cards)
 assert.equal(insects.length,50)
 assert.equal(new Set(insects.map(c=>c.latin)).size,50)
 assert.equal(new Set(insects.map(c=>c.name)).size,50)
 const fish=oceanZones.flatMap(z=>z.cards)
 assert.equal(new Set(fish.map(c=>c.latin)).size,56)
 assert.deepEqual(fish.filter(c=>c.latin==='Carassius auratus').map(c=>c.name),['붕어','금붕어'])
 const all=Object.values(discoveryNames).flat()
 assert.ok(validDiscoveries(all))
 assert.ok(validDiscoveries([...all,'가시복','전기뱀장어','송사리','대서양대구','망치고등어']))
 assert.equal(familyOf('가시복'),undefined)
 assert.equal(familyOf('복어(복섬)'),'물고기')
 for(const key of ['고등어','다랑어','아로와나','넙치'])assert.equal(fish.filter(c=>c.name.includes(key)).length,1,key)
 assert.ok(validDiscoveries([...all,'집귀뚜라미','물자라']))
 assert.ok(!validDiscoveries([...all,'왕사슴벌레']))
 assert.equal(familyOf('왕사슴벌레'),'곤충')
 assert.equal(familyOf('사슴벌레'),'곤충')
 assert.deepEqual(insects.filter(c=>c.name.includes('사슴벌레')).map(c=>c.name).sort(),
  ['사슴벌레','넓적사슴벌레','왕사슴벌레','톱사슴벌레','무지개사슴벌레'].sort())
 assert.equal(insects.filter(c=>c.name.includes('메뚜기')).length,1)
 assert.equal(insects.filter(c=>c.latin.startsWith('Trypoxylus ')).length,1)
 assert.ok(validDiscoveries(['집귀뚜라미','귀뚜라미','물자라','물방개','애물방개']))
 assert.ok(validDiscoveries(['금붕어','붕어','고래상어','미모사']))
 assert.ok(!validDiscoveries(['금붕어','금붕어']))
 assert.ok(!validDiscoveries(['없는 물고기']))
 assert.equal(metric(7),'7 mm')
 assert.equal(metric(8000),'8 m')
})

test('기증함을 포함한 곤충은 모두 다운로드 원본과 개별 출처가 있고 압축 메시와 재질을 읽을 수 있다',async()=>{
 const dir=new URL('../public/insects/',import.meta.url)
 const files=readdirSync(dir).filter(f=>f.endsWith('.glb'))
 const cards=canopyZones.flatMap(z=>z.cards)
 assert.equal(meadowZones.length,16)
 assert.equal(cards.length,50)
 assert.deepEqual(Object.keys(specimenFiles).sort(),cards.map(c=>c.id).sort())
 assert.deepEqual(files.sort(),cards.map(c=>specimenFiles[c.id]+'.glb').sort())
 const sources=new Set()
 await MeshoptDecoder.ready
 for(const card of cards){
  const id=card.id,stem=specimenFiles[id]
  const mint=id==='orchid-mantis'
  if(mint)assert.equal(stem,id)
  else{
   assert.match(stem,/^[a-f0-9]{32}$/)
   assert.equal(id,'ff-'+stem.slice(0,8))
  }
  assert.ok(card.action&&card.active&&card.move&&card.kind,id)
  assert.ok(card.pace>0&&card.beat>=0&&typeof card.example==='boolean',id)
  const data=readFileSync(new URL(stem+'.glb',dir))
  assert.equal(data.toString('ascii',0,4),'glTF',id)
  assert.equal(data.readUInt32LE(4),2,id)
  assert.equal(data.readUInt32LE(8),data.length,id)
  assert.equal(data.toString('ascii',16,20),'JSON',id)
  const end=20+data.readUInt32LE(12)
  const json=JSON.parse(data.subarray(20,end))
  const bin=data.subarray(end+8)
  assert.equal(data.readUInt32LE(end),bin.length,id)
  assert.equal(data.toString('ascii',end+4,end+8),'BIN\0',id)
  const {author,title,source,license}=json.asset.extras
  assert.ok(author&&title&&!sources.has(source),id)
  sources.add(source)
  const url=new URL(source)
  assert.equal(url.protocol,'https:',id)
  if(mint){
   assert.equal(author,'Mint')
   assert.equal(source,'https://mint.gg/free-3d-models/orchid-mantis')
   assert.match(license,/^CC0 1\.0 /)
  }else assert.equal(url.hostname,'sketchfab.com',id)
  assert.ok(url.pathname.endsWith(stem),id)
  assert.match(license,/^(CC-BY-4\.0|CC0[ -]1\.0)\b/,id)
  // 이 전시본의 정점과 삼각형은 각각 별도의 Meshopt 버퍼에 저장된다.
  const decode=index=>{
   const accessor=json.accessors[index]
   const view=json.bufferViews[accessor.bufferView]
   const ext=view.extensions.EXT_meshopt_compression
   const bytes=bin.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength)
   assert.equal(bytes.length,ext.byteLength,id)
   assert.equal(ext.count,accessor.count,id)
   assert.equal(ext.count*ext.byteStride,view.byteLength,id)
   const out=new Uint8Array(view.byteLength)
   MeshoptDecoder.decodeGltfBuffer(out,ext.count,ext.byteStride,bytes,ext.mode,ext.filter)
   const ArrayType={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[accessor.componentType]
   return new ArrayType(out.buffer)
  }
  const primitives=json.meshes.flatMap(m=>m.primitives)
  assert.ok(primitives.length,id)
  for(const p of primitives){
   const positions=decode(p.attributes.POSITION),indices=decode(p.indices)
   const count=positions.length/3
   assert.ok(count>100&&positions.every(Number.isFinite),id)
   assert.ok(indices.length>0&&indices.length%3===0&&indices.every(i=>i<count),id)
   for(const [key,width] of [['NORMAL',3],['TEXCOORD_0',2]]){
    const values=decode(p.attributes[key])
    assert.ok(values.length===count*width&&values.every(Number.isFinite),id)
   }
   const texture=json.materials[p.material].pbrMetallicRoughness.baseColorTexture
   const image=json.images[json.textures[texture.index].source]
   const view=json.bufferViews[image.bufferView]
   assert.ok(view.byteLength>0&&view.byteOffset+view.byteLength<=bin.length,id)
   assert.equal(bin.readUInt16BE(view.byteOffset),{'image/jpeg':0xffd8,'image/png':0x8950}[image.mimeType],id)
  }
 }
 assert.equal(sources.size,cards.length)
})

test('기증함은 채집 순서와 치수를 유지하고 먹이가 놓인 꽃에서 날개를 위로 모은다',()=>{
 const life=insectLife(new Scene(),100)
 const grove=canopyZones[0]
 assert.deepEqual(grove.cards.map(c=>[c.name,c.sizeMm]),samples.map(b=>[b.name,b.mm]))
 const tank={list:[],feed:null,recent:null}
 life.tick(0,100000,tank)
 life.react(0)
 const {root}=life.actors[0]
 for(let frame=1;frame<=150;frame++){
  life.tick(frame/30,100000+frame*1000/30,tank)
  if(root.position.y<2.14)assert.ok(root.userData.joints.wings.x>.34)
 }
 assert.equal(life.state(0),'먹이를 먹는 중')
 const donated={...samples[0],id:'gift',pattern:3,mm:45}
 const before=root.scale.x
 life.select(0,donated)
 life.tick(6,106000,{...tank,list:[donated]})
 assert.equal(root.userData.asset,grove.cards[0].id)
 assert.ok(root.scale.x>before)
 assert.equal(life.actors[3].root.visible,false)
})

test('곤충 표본은 재입장 시 탐색 경로가 달라지고 수서 유충은 날갯짓하지 않는다',()=>{
 for(const zone of meadowZones){
  const a=zone.build(new Scene(),492),b=zone.build(new Scene(),9003)
  const count=zone.cards.length
  const different=new Set(),leg=new Set(),wing=new Set(),feel=new Set()
  for(let i=0;i<count;i++){
   a.react(i)
   assert.equal(a.state(i),zone.cards[i].active)
  }
  for(let frame=1;frame<=720;frame++){
   a.tick(frame/30);b.tick(frame/30)
   for(const [i,c] of zone.cards.entries()){
    const {root}=a.actors[i]
    const {legs,wings,feelers}=root.userData.joints
    assert.ok([...legs,...wings,...feelers].every(Number.isFinite),c.id)
    if(root.position.distanceTo(b.actors[i].root.position)>.025)different.add(c.id)
    if(legs.length()>.003)leg.add(c.id)
    if(Math.abs(wings.x)>.03)wing.add(c.id)
    if(Math.abs(feelers.x-feelers.y)>.006)feel.add(c.id)
   }
  }
  for(const c of zone.cards){
   assert.ok(different.has(c.id),c.id)
   if(!c.beat&&c.kind!=='cricket')assert.ok(!wing.has(c.id),c.id)
   if(c.beat&&c.kind!=='cicada')assert.ok(wing.has(c.id),c.id)
   if(['jump','lunge','swim','trail','dig','skate'].includes(c.move))assert.ok(leg.has(c.id),c.id)
   if(c.kind==='ant'||c.kind==='cricket')assert.ok(feel.has(c.id),c.id)
  }
 }
})

// 재질을 따로 경량화하면 이음매 양쪽의 삼각형이 어긋나 뒤쪽 배경이 보인다.
// UV가 달라도 공간에서 같은 정점을 묶고, 짝이 없는 모서리 수를 확인한다.
test('여러 재질을 연결한 수중 표본에 경량화로 인한 틈이 생기지 않는다',()=>{
 for(const [asset,limit] of [[importedFish.ray,0],[importedFish.puffer,1005]]){
  const data=readFileSync(new URL('../public/fish/'+asset+'.glb',import.meta.url))
  const n=data.readUInt32LE(12),g=JSON.parse(data.subarray(20,20+n))
  const bin=data.byteOffset+28+n,primitive=g.meshes[0].primitives[0]
  const position=g.accessors[primitive.attributes.POSITION],tri=g.accessors[primitive.indices]
  const points=new Float32Array(data.buffer,bin+g.bufferViews[position.bufferView].byteOffset,position.count*3)
  const Index=tri.componentType===5125?Uint32Array:Uint16Array
  const indices=new Index(data.buffer,bin+g.bufferViews[tri.bufferView].byteOffset,tri.count)
  const ids=new Map(),edges=new Set()
  const welded=Uint32Array.from({length:position.count},(_,i)=>{
   const key=points.subarray(i*3,i*3+3).join(',')
   if(!ids.has(key))ids.set(key,ids.size)
   return ids.get(key)
  })
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
   const a=welded[indices[i+j]],b=welded[indices[i+(j+1)%3]]
   const edge=Math.min(a,b)*ids.size+Math.max(a,b)
   if(!edges.delete(edge))edges.add(edge)
  }
  assert.ok(edges.size<=limit,asset+' 모서리 '+edges.size)
 }
})

test('수족관 전체 GLB에 몸통 파동과 호흡, 지느러미가 각각 적용된다',()=>{
 const list=extraWaters.flatMap(g=>g.fish)
 const ids=[...Object.values(originals),...list.map(f=>f.asset)]
 assert.equal(ids.length,57)
 assert.equal(new Set(ids).size,ids.length)
 const files=readdirSync(new URL('../public/fish/',import.meta.url)).filter(f=>f.endsWith('.glb'))
 assert.deepEqual(files.sort(),ids.map(id=>id+'.glb').sort())
 assert.equal(fishCredits.size,8)
 assert.equal(oceanZones.flatMap(z=>z.cards).length,ids.length)
 for(const asset of ids){
  const trait=list.find(f=>f.asset===asset)
  const data=readFileSync(new URL('../public/fish/'+asset+'.glb',import.meta.url))
  assert.equal(data.readUInt32LE(8),data.byteLength)
  const n=data.readUInt32LE(12),json=JSON.parse(data.subarray(20,20+n))
  const pos=json.accessors[json.meshes[0].primitives[0].attributes.POSITION]
  const start=data.byteOffset+28+n+json.bufferViews[pos.bufferView].byteOffset
  const g=new BufferGeometry(),p=new BufferAttribute(new Float32Array(data.buffer,start,pos.count*3),3)
  g.setAttribute('position',p)
  assert.equal(json.asset.extras.id,asset)
  const key=Object.keys(importedFish).find(k=>importedFish[k]===asset)
  if(key){
   assert.equal(json.asset.extras.source,fishCredits.get(key).url)
   assert.match(json.asset.extras.license,/^CC-BY-4\.0 /)
   assert.ok(json.asset.copyright.includes(fishCredits.get(key).artist))
  }else assert.match(json.asset.copyright,/dogfooter/)
  assert.equal(json.images[0].mimeType,'image/jpeg')
  const lengthAxis=key==='horse'?1:0
  assert.ok(pos.count>800&&pos.min[lengthAxis]===-.5&&pos.max[lengthAxis]===.5)
  if(trait?.mode==='flat')assert.ok(pos.max[2]>pos.max[1])
  bendTargets(g,{asset,trait})
  assert.ok(g.morphTargetsRelative)
  assert.equal(g.morphAttributes.position.length,7)
  for(const target of g.morphAttributes.position){
   assert.equal(target.count,pos.count)
   assert.ok(target.array.every(Number.isFinite),asset)
   assert.ok(target.array.some(v=>Math.abs(v)>.0001),asset)
  }
  const [w]=g.morphAttributes.position
  if(key==='horse'||key==='ray'){
   const across=key==='horse'?'getZ':'getY'
   assert.ok(w.array.some((v,i)=>Math.abs(v)>.008&&i%3===(across==='getY'?1:2)))
   if(key==='horse')for(let i=0;i<p.count;i++)if(p.getY(i)>.2)assert.equal(w.getZ(i),0)
   continue
  }
  const axis=trait?.mode==='flat'?'getY':'getZ'
  let extent=0
  for(let i=0;i<p.count;i++){
   if(p.getX(i)>.49)assert.equal(Math.abs(w[axis](i)),0)
   if(p.getX(i)<-.42)extent=Math.max(extent,Math.abs(w[axis](i)))
  }
  const sweep=g.morphAttributes.position[1]
  assert.ok(extent>.008||sweep.array.some(v=>Math.abs(v)>.04),asset)
  g.dispose()
 }
})

test('추가 수역의 물고기는 재입장 시 동선이 달라지고 개체 선택과 무리 행동을 유지한다',()=>{
 for(const group of extraWaters){
  const a=shoalLife(new Scene(),group,859),b=shoalLife(new Scene(),group,727)
  for(const {root} of a.actors)assert.equal(root.userData.asset,group.fish[root.userData.member].asset)
  for(let t=1;t<=40;t++){a.tick(t/10);b.tick(t/10)}
  for(const [i,f] of group.fish.entries()){
   assert.ok(a.actors[i].root.position.distanceTo(b.actors[i].root.position)>.001,f.name)
   assert.ok(f.depth>=0&&f.depth<=1&&f.speed>0&&f.beat>0&&f.count>=1)
   a.react(i)
   assert.equal(a.state(i),f.active)
  }
  for(let t=41;t<=46;t++)a.tick(t/10)
  a.actors.forEach(({root},i)=>{
   const f=group.fish[root.userData.member]
   if(f.mode==='school'&&root.position.z> -4)assert.equal(a.state(i),f.active)
   if(f.mode==='flat')assert.ok(Math.abs(root.rotation.z)<.09)
  })
 }
})

test('탐사 지점은 실개천, 데크, 공동 정원으로 구분한다',()=>{
 assert.ok(discoverySite(landmarks.find(l=>l.id==='water'),'town').water)
 assert.ok(discoverySite(brookDeck,'town',true).water)
 assert.equal(discoverySite(garden,'town').water,false)
 assert.equal(discoverySite(garden,'class'),undefined)
})

for(const [family,zones] of Object.entries(groups))for(const zone of zones){
 test(family+' · '+zone.name+' 표본별 3D 메시와 90초 행동 전환',()=>{
  const scene=new Scene()
  let life=zone.build?zone.build(scene,517):family==='곤충'?insectLife(scene,517):fishLife(scene,schoolFish,517)
  const count=zone.cards.length
  if(['reef','offshore'].includes(zone.id)){
   life=reefPassage(scene,zone,517,life)
   assert.ok(life.actors.length>count)
   for(const a of life.actors.slice(count))assert.ok(zone.cards[a.root.userData.member])
  }
  const states=zone.cards.map(()=>new Set()),tracks=zone.cards.map(()=>new Set())
  assert.ok(life.actors.length>=count)
  const tank={list:[],feed:null,recent:null}
  life.tick(0,100000,tank)
  for(const [i,c] of zone.cards.entries()){
   const {root,radius}=life.actors[i]
   let vertices=0
   root.traverse(o=>{
    if(!o.isMesh)return
    const position=o.geometry.attributes.position
    const morph=o.geometry.morphAttributes
    if(morph.normal)assert.equal(morph.normal.length,morph.position.length,c.name+' 변형 노멀')
    vertices+=position.count
    if(!position.array.every(Number.isFinite))assert.fail(c.name+' 정점 좌표')
   })
   // 비동기로 읽는 표본은 이 자리에서 에셋 연결을, 별도 GLB 검사에서 실제 메시를 확인한다.
   if(family==='물고기'){
    assert.equal(root.userData.asset,c.asset??originals[c.id])
    assert.ok(root.userData.asset)
    assert.equal(vertices,0,'원본을 읽기 전에 임시 물고기를 만들지 않는다')
   }
   else if(family==='곤충'){
    assert.equal(root.userData.asset,c.id)
    assert.equal(vertices,0,'원본을 읽기 전에 임시 곤충을 생성하지 않는다')
   }
   else assert.ok(vertices>100,c.name)
   assert.ok(radius>0,c.name)
  }
  for(let n=1;n<=900;n++){
   life.tick(n/10,100000+n*100,tank)
   if(n===300||n===605)for(let j=0;j<count;j++)life.react(j)
   if(n===310&&zone.id==='sensory')life.react(2)
   for(const [i,c] of zone.cards.entries()){
    const {root}=life.actors[i]
    // 사마귀처럼 몸통은 고정한 채 목과 앞다리로 사냥하는 종도 있다.
    const values=[...root.position,...root.quaternion,...root.scale]
    if(family==='곤충')root.traverse(j=>{if(j!==root&&j.isGroup)values.push(...j.quaternion)})
    assert.ok(values.every(Number.isFinite),c.name)
    assert.ok(life.state(i),c.name)
    tracks[i].add(values.map(v=>v.toFixed(3)).join(','))
    states[i].add(life.state(i))
   }
  }
  for(const [i,c] of zone.cards.entries()){
   if(family!=='식물')assert.ok(tracks[i].size>100,c.name+' 움직임 '+tracks[i].size)
   assert.ok(states[i].size>1,c.name+' 행동 전환 '+[...states[i]])
  }
 })
}
test('파리지옥은 한 번만 건드리면 기다리고 두 번째 자극이 늦으면 다시 기다린다',()=>{
 const life=botanyZones.find(z=>z.id==='sensory').build(new Scene(),812)
 life.tick(1);life.react(2);life.tick(2)
 assert.match(life.state(2),/첫 자극/)
 life.tick(25);life.react(2);life.tick(26)
 assert.match(life.state(2),/첫 자극/)
 life.react(2);life.tick(26.5)
 assert.match(life.state(2),/교차/)
})
