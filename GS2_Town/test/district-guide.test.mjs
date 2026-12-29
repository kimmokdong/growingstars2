import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync,readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'

// 학생 화면과 같은 모듈을 불러오되 CSS와 지도 요청은 로컬 테스트에서 처리한다.
globalThis.location={search:'?room=stars'}
const hooks=registerHooks({
 resolve(spec,ctx,next){
  if(spec.startsWith('.')&&!/\.\w+$/.test(spec)){
   spec+=existsSync(new URL(spec+'.ts',ctx.parentURL))?'.ts':'/index.ts'
  }
  return next(spec,ctx)
 },
 load(url,ctx,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true}
  return next(url,ctx)
 }
})
const {Navigator,nearestBus,place,stops}=await import('../src/navigation.ts')
const {guide}=await import('../src/atlas.ts')
const {cardScene}=await import('../src/lakeBook.ts')
const {detail}=await import('../src/fieldbook.ts')
const {schoolBook}=await import('../src/campus.ts')
hooks.deregister()
const {getData,lakeWalks}=await import('../src/town/map.ts')
const {districts,districtAt}=await import('../src/field/shared/districts.ts')
const {shadeDistricts,openPlace}=await import('../src/districtGuide.ts')
const {makeGround}=await import('../src/field/shared/ground.ts')
const {Walking}=await import('../src/town/walk.ts')
const local=url=>JSON.parse(readFileSync(new URL('../public'+url,import.meta.url),'utf8'))
const request=globalThis.fetch
globalThis.fetch=async url=>({ok:true,json:async()=>local(url)})
const data=await getData()
globalThis.fetch=request
delete globalThis.location

const closed=districts.slice(1).map(d=>d.id)
test('소리천은 학교에서 셔틀로 접근하고 둔치 다음 보행교까지는 강변을 따라 걷는다',()=>{
 const nav=new Navigator()
 nav.set('trail-bridge')
 assert.equal(nav.outdoor(school,pupil([]),{}).key,'bus0')
 assert.equal(nav.outdoor(place('trail-bend'),pupil([]),{}).key,'trail-bridge')
 assert.equal(nav.busFrom,undefined)
 assert.equal(nav.outdoor(place('trail-bend'),pupil(['yadang']),{}),null)
})
const pupil=closedDistricts=>({
 mode:'free',persistent:true,closedDistricts,weather:'',season:'summer',
 enabled:{life:true,battle:true,explore:true,quest:true,fish:true},
 me:{zone:'class',photos:{P5:'saved'},battleLog:{arena2:{wins:3,fastest:10}},samples:{},catchBook:{},
 journal:{stamps:[],notes:[],walks:[],cards:[],xp:0,level:1,next:10}},
 campus:{day:'2026-12-29',stage:0,points:0,goal:3}
})
const school=place('bus0')
test('권역을 어떤 조합으로 닫아도 학교로 돌아갈 수 있고 닫힌 정류장과 산책지는 안내하지 않는다',()=>{
 for(let mask=0;mask<64;mask++){
  const s=pupil(closed.filter((_,i)=>mask&(1<<i)))
  assert.equal(nearestBus(school,s),school)
  const nav=new Navigator()
  for(const p of [...stops,...lakeWalks]){
   nav.set(p.id)
   const d=nav.outdoor(school,s,{})
   const open=!s.closedDistricts.includes(districtAt(p.x,p.z).id)
   assert.equal(!!d,open,p.id)
   if(nav.busTo)assert.ok(openPlace(s,nav.busTo))
   if(!open)continue
   nav.set('desk')
   assert.ok(nav.outdoor(p,s,{}))
   if(nav.busFrom)assert.ok(openPlace(s,nav.busFrom))
  }
 }
})

test('호수에서는 같은 권역의 정류장으로 돌아가고 오름공원 육교가 닫히면 셔틀만 안내한다',()=>{
 const nav=new Navigator(),s=pupil(['oreum','yadang'])
 for(const p of lakeWalks)assert.equal(nearestBus(p,pupil([])).id,p.stop)
 nav.set('LakeMill')
 assert.equal(nav.outdoor(school,s,{}).key,'bus0')
 assert.equal(nav.busTo.id,'bus7')
 assert.equal(nav.canWalk,false)
 assert.equal(nav.outdoor(school,pupil([]),{}).key,'bus0')
 assert.equal(nav.canWalk,true)
 nav.districtsChanged(s)
 assert.equal(nav.busTo.id,'bus7')
 assert.equal(nav.canWalk,false)
 nav.path=[place('bus7')]
 assert.equal(nav.districtsChanged(pupil(closed)).id,'lakeWest')
 assert.equal(nav.busTo,undefined)
 assert.equal(nav.option,'none')
 assert.deepEqual(nav.path,[])
 nav.set('fish')
 assert.equal(nav.outdoor(place('bus4'),s,{}).key,'brook')
 nav.set('explore')
 s.me.photos={P1:'1',P2:'2',P3:'3',P4:'4'}
 assert.equal(nav.outdoor(school,{...s,closedDistricts:closed},{}).key.startsWith('P'),true)
})

test('셔틀·풍경·도전·관찰 수첩에서 이동만 잠그고 이미 얻은 기록은 그대로 보여 준다',()=>{
 const s=pupil(closed),nav=new Navigator()
 const panel=key=>guide(s,key,nav,school,key==='ride'?'bus0':'')
 assert.match(panel('ride'),/data-pick="ride:bus7" disabled/)
 assert.match(panel('districts'),/data-pick="go:LakeHeron"[^>]*disabled/)
 assert.match(panel('scenes'),/data-pick="go:P5" disabled/)
 assert.match(panel('scenes'),/data-pick="photo:P5"/)
 assert.match(panel('hunts'),/data-pick="go:arena2" disabled/)
 assert.match(detail(s,'creature-ink'),/도전 성공 3회/)
 assert.match(detail(s,'creature-ink'),/data-pick="go:arena2"[^>]*disabled/)
 assert.match(detail(pupil(['saeam']),'creature-ink'),/data-pick="go:arena5"/)
 assert.doesNotMatch(cardScene(s,0,'LakeHeron','',false),/go:LakeHeron/)
 assert.match(cardScene(pupil([]),0,'LakeHeron','',false),/go:LakeHeron/)
 assert.doesNotMatch(schoolBook(s),/호수공원 산책/)
 assert.match(schoolBook(pupil(['lakeWest'])),/호수공원 산책/)
})

test('미니맵 바깥은 그리지 않고 전체 지도는 운정 외곽선 안쪽의 닫힌 권역만 표시한다',()=>{
 const words=[]
 let clips=0,depth=0
 const c=new Proxy({canvas:{width:1024},save(){depth++},restore(){depth--},clip(){clips++},
  measureText(){return {width:180}},fillText(t){assert.equal(depth,1);words.push(t)}},{get:(obj,k)=>obj[k]??(()=>{})})
 const s=pupil(['lakeEast','lakeWest'])
 shadeDistricts(c,s,p=>({x:p.x,y:p.z}))
 assert.equal(clips,0)
 shadeDistricts(c,s,p=>({x:512+(p.x-92)*.418,y:512+(p.z+662)*.418}),true)
 assert.equal(depth,0)
 assert.equal(clips,3)
 assert.deepEqual(words,districts.filter(d=>s.closedDistricts.includes(d.id)).map(d=>d.name+' · 닫힘'))
})

test('길 찾기는 이미 거친 길도 소구역이 닫히면 우회하고 열리면 원래 길을 다시 쓴다',()=>{
 const w=new Walking(data,true),a={x:0,z:0},b={x:20,z:0}
 const area={id:'small',open:false,xy:[[7,-3],[12,-3],[12,3],[7,3]]}
 const g=makeGround({areas:[area],habitats:[],bins:[]})
 const initial=w.route(a,b)
 assert.deepEqual(initial,[b])
 const path=w.route(a,b,g.closedAt)
 assert.ok(path.length>1)
 assert.ok(w.walkable(9,0))
 let prev=a
 for(const p of path){
  for(let i=0;i<=100;i++)assert.ok(!g.blocked(prev.x+(p.x-prev.x)*i/100,prev.z+(p.z-prev.z)*i/100,.2))
  prev=p
 }
 assert.deepEqual(w.route(a,b),initial)
})

test('운정 실지도에서 다른 권역을 모두 닫아도 호수 산책지 여섯 곳은 소속 정류장과 왕복할 수 있다',()=>{
 const w=new Walking(data)
 for(const prop of local('/map/unjeong-solids.json'))w.solid.add(prop)
 for(const p of lakeWalks){
  const stop=place(p.stop),district=districtAt(p.x,p.z).id
  const g=makeGround({areas:[],bins:[],habitats:[],closedDistricts:closed.filter(id=>id!==district)})
  for(const [from,to] of [[stop,p],[p,stop]]){
   const path=w.route(from,to,g.closedAt)
   assert.ok(path.length,p.id)
   let prev=from
   for(const q of path){
    assert.ok(w.clear(prev,q,.2),p.id)
    prev=q
   }
  }
 }
})
