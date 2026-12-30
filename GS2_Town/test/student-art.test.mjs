import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {inventoryArt,collectionArt,gardenArt,supplyArt,baitArt,itemArt,specimenArt,supplySticker,toolArt} from '../src/student-art.ts'
import {baits} from '../src/river/cast.ts'
import {food} from '../src/field/shared/terrarium.ts'
import {bagTools} from '../src/field/hud.ts'
import {tools} from '../src/field/shared/people.ts'
import {litter} from '../src/field/shared/litter.ts'
import {souvenirs} from '../src/field/shared/finder.ts'
import {species,variant} from '../src/field/shared/bugs.ts'
import {bugSpecimen} from '../src/field/shared/specimens.ts'
import {allFish} from '../src/river/species.ts'
import {art} from '../src/deskEditor.ts'
import {deskOptions} from '../src/field/shared/deskStyle.ts'
import {count,crops} from '../src/field/shared/crops.ts'
import {shot,supplies} from '../src/field/shared/plotPlan.ts'
import {seedPacket,seedPocket} from '../src/seedPocket.ts'

globalThis.location={search:'?room=stars'}
const {categories}=await import('../src/data.ts')
const {battleLoot,fromDesk,pieceInfo,collectedHTML,choicesForDesk,sampleAction,ownsMemento,samplesFor}=await import('../src/artworks.ts')
delete globalThis.location

test('도구, 기념품, 보물, 쓰레기와 책상 장식은 빠짐없이 각자 그림을 갖는다',()=>{
 for(const [tiles,n] of [[inventoryArt,30],[collectionArt,32],[gardenArt,16],[supplyArt,16]]){
  assert.equal(tiles.length,n)
  assert.equal(new Set(tiles).size,n)
 }
 const ids=[...categories,...souvenirs.map(s=>s.id),...litter.map(l=>'litter-'+l.id)]
 for(const id of ids)assert.match(itemArt(id),/s-item-art/,id)
 assert.equal(new Set(ids.map(itemArt)).size,ids.length)
 const items=Object.values(deskOptions).flatMap(Object.keys).filter(id=>id!=='none')
 for(const id of items)assert.match(art(id),/s-collection-art/,id)
 assert.equal(new Set(items.map(art)).size,items.length)
 const drawings=[...tools.map(k=>toolArt(k)),toolArt('weapon',1),toolArt('weapon',2)]
 assert.equal(new Set(drawings).size,drawings.length)
 for(const tool of tools){
  const html=bagTools(tool,true,1,true)
  assert.equal(html.match(/ disabled/g)?.length,tools.length)
  assert.ok(html.includes(`data-pick="tool:${tool}" aria-pressed="true"`))
  assert.ok(html.includes(toolArt('weapon',1)))
 }
})

test('숲 전리품과 전시 모형을 따로 표시하고 미끼와 관찰 먹이마다 아이콘이 있다',()=>{
 const me={samples:{battle:['battle']},bag:['battle'],field:{foes:{drops:{star:9,clip:2}}}}
 const drops=battleLoot(me)
 assert.ok(drops.includes(supplySticker('star')+'종이별 조각 <b>9개</b>'))
 assert.ok(drops.includes(supplySticker('clip')+'반짝 클립 <b>2개</b>'))
 assert.equal(battleLoot({}),'')
 assert.equal(baitArt.length,baits.length)
 for(const k of [...Object.keys(food),...baitArt])assert.ok(supplyArt.includes(k))
})

test('채집 가능한 곤충 네 무늬와 낚을 수 있는 물고기, 방해꾼을 가방에서 구별할 수 있다',()=>{
 const seen=new Set()
 function check(item,id,name){
  const info=pieceInfo(fromDesk(item,id),true)
  if(name)assert.equal(info.name,name)
  assert.match(info.art,/s-(?:item|collection|insects|fish)-art/,id)
  const drawing=info.art.replace(/alt="[^"]*"/,'')
  assert.ok(!seen.has(drawing),'그림 중복 '+id)
  seen.add(drawing)
  return info.art
 }
 for(const [key,info] of Object.entries(species)){
  for(const [pattern,label] of info.patterns.entries()){
   const id=variant({species:key,pattern})
   const image=check('life',id,info.name+' · '+label)
   if(!info.model)assert.equal(image,specimenArt(id))
  }
 }
 assert.equal(seen.size,200)
 for(const fish of allFish){
  const image=check('fish',fish.id,fish.name)
  if(fish.portrait===undefined)assert.equal(image,specimenArt('fish-'+fish.id))
 }
 for(const id of ['battle','arena1','arena2','arena3','arena4','arena5'])assert.equal(check('battle',id),itemArt(id))
})

test('도감 순번에 맞춰 새 생물 스티커 100종의 칸을 하나씩 쓴다',()=>{
 const packs=[
  ['fish',9,allFish.filter(f=>f.portrait!==undefined).map(f=>[f.name,'fish',f.id])],
  ['insects',8,Object.entries(species).filter(([,s])=>s.model).map(([key,s])=>[s.name,'life',variant({species:key,pattern:0})])]
 ]
 for(const [kind,rows,entries] of packs){
  const atlas=readFileSync(new URL('../src/student-art/'+kind+'.webp',import.meta.url))
  assert.equal(atlas.toString('ascii',8,16),'WEBPVP8X')
  assert.equal(atlas.readUIntLE(24,3)+1,6*128)
  assert.equal(atlas.readUIntLE(27,3)+1,rows*128)
  assert.equal(entries.length,6*rows-1)
  for(const [i,[name,item,key]]of entries.entries()){
   const {art}=pieceInfo(fromDesk(item,key),true)
   assert.ok(art.includes('s-'+kind+'-art'),name)
   const [,x,y]=art.match(/--sx:([\d.]+)%;--sy:([\d.]+)%/)
   assert.equal(Math.round(+x/20),i%6,name)
   assert.equal(Math.round(+y*(rows-1)/100),Math.floor(i/6),name)
  }
 }
})

test('가방은 획득한 표본과 본인 사진만 펼치고 책상에 전시 중인 하나를 표시한다',()=>{
 const me={photos:{lake:'data:image/webp;base64,AAAA'},samples:{life:['butterfly-1','stag-3']},
  bag:['life','explore'],display:'life',featured:'stag-3'}
 assert.equal(collectedHTML(me,'fish'),'')
 const bugs=collectedHTML(me,'life')
 assert.equal(bugs.match(/<figure>/g)?.length,2)
 assert.equal(bugs.match(/전시 중/g)?.length,1)
 assert.ok(bugs.includes(specimenArt('stag-3')))
 assert.ok(collectedHTML(me,'explore').includes(me.photos.lake))
 assert.ok(choicesForDesk(me,'explore').includes('data-pick="put:explore:lake"'))
 assert.equal(choicesForDesk(me,'life').match(/disabled/g)?.length,1)
})

test('소장품에서 관찰 기록과 사진을 연결하고 기록이 없는 옛 저장은 그림만 보여 준다',()=>{
 const me={field:{bugs:{book:{}}},catchBook:{},battleLog:{},photos:{P9:'사진'}}
 for(const [key,info] of Object.entries(species)){
  const book=me.field.bugs.book[key]={best:info.mm+3,patterns:[]}
  for(let pattern=0;pattern<info.patterns.length;pattern++){
   const id=variant({species:key,pattern})
   assert.equal(sampleAction(me,'life',id),'')
   book.patterns.push(pattern)
   assert.equal(sampleAction(me,'life',id),'specimen:bug-'+id+'-'+book.best)
   assert.deepEqual(bugSpecimen('bug-'+id+'-'+book.best),{species:key,pattern,mm:book.best})
  }
 }
 assert.equal(bugSpecimen('bug-0-44'),undefined)
 for(const {id} of allFish){
  assert.equal(sampleAction(me,'fish',id),'')
  me.catchBook[id]={count:1,best:11}
  assert.equal(sampleAction(me,'fish',id),'specimen:fish-'+id)
 }
 assert.equal(sampleAction(me,'battle','battle'),'specimen:action-crumple')
 for(const [i,kind] of ['eraser','ink','clip','owl','ruler'].entries()){
  const key='arena'+(i+1)
  assert.equal(sampleAction(me,'battle',key),'')
  me.battleLog[key]={wins:1}
  assert.equal(sampleAction(me,'battle',key),'specimen:creature-'+kind)
 }
 assert.equal(sampleAction(me,'explore','P9'),'photo:P9')
 assert.equal(sampleAction(me,'explore','P1'),'')
 assert.equal(sampleAction(me,'battle','constructor'),'')
})

test('기존 파일을 그대로 두고 출현하지 않는 종은 가방, 상세 모형, 전시 선택지에서 제외한다',()=>{
 const me={bag:['life','fish'],samples:{life:['0','1'],fish:['retired']},catchBook:{retired:{count:1}},field:{bugs:{book:{}}}}
 const snapshot=structuredClone(me)
 for(const k of me.bag){
  assert.deepEqual(samplesFor(me,k),[])
  assert.equal(ownsMemento(me,k),false)
  assert.equal(collectedHTML(me,k),'')
  assert.equal(choicesForDesk(me,k),'')
  for(const id of me.samples[k])assert.equal(sampleAction(me,k,id),'')
 }
 assert.deepEqual(me,snapshot)
 // 마지막 항목이 이전 장식이어도 화면에서 고른 실제 표본의 키를 전송한다.
 me.samples.life=['0','butterfly-1','stag-3','1']
 me.samples.fish=['koi','unlinked']
 assert.deepEqual(samplesFor(me,'life'),['butterfly-1','stag-3'])
 assert.equal(ownsMemento(me,'life'),true)
 assert.match(choicesForDesk(me,'life'),/data-pick="put:life:stag-3"/)
 assert.match(choicesForDesk(me,'fish'),/data-pick="put:fish:koi"/)
 assert.equal(collectedHTML(me,'life').match(/<figure>/g)?.length,2)
 assert.doesNotMatch(collectedHTML(me,'life'),/햇살무늬|하늘빛 날개나비|action-butterfly/)
 const atlas=readFileSync(new URL('../src/student-art/items.webp',import.meta.url))
 assert.equal(atlas.readUIntLE(24,3)+1,5*128)
 assert.equal(atlas.readUIntLE(27,3)+1,6*128)
})

test('텃밭 주머니는 실제 씨앗과 한 가지 재료만 보유로 표시하고 활동 중에는 텃밭 이동을 막는다',()=>{
 const seeds=[],plot={water:2,item:'수태'}
 const student={mode:'free',enabled:{life:true},me:{journal:{plot},field:{terrarium:{study:{seeds}}}}}
 assert.doesNotMatch(seedPocket(student),/<figure>/)
 seeds.push(...crops.map(c=>c.id),crops[0].id)
 const html=seedPocket(student)
 assert.equal(html.match(/<figure>/g)?.length,crops.length)
 assert.equal(html.match(/들고 있어요/g)?.length,1)
 assert.match(html,/수태<\/b>\s*<small>들고 있어요/)
 for(const item of Object.keys(supplies))assert.ok(gardenArt.includes(item))
 for(const c of crops){
  const cover=seedPacket(c)
  assert.ok(html.includes(cover))
  assert.ok(cover.includes(shot({crop:c.id,stage:count(c),path:0})),c.name)
  assert.doesNotMatch(cover,/--s[xy]:-|undefined|NaN/)
 }
 assert.doesNotMatch(html,/data-pick="school-plot"[^>]*disabled/)
 student.me.activity={item:'life'}
 assert.match(seedPocket(student),/data-pick="school-plot"[^>]*disabled/)
})
