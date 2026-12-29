// node test/one.mjs city-views [--before] · 격리한 검수 서버의 실제 학생 빌드에서 촬영한다.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
const base=process.env.GS2_URL
assert.ok(base&&new URL(base).hostname==='127.0.0.1'&&process.env.GS2_STARS_FILE)
const out='evidence/city/'+(process.argv.includes('--before')?'before':'after')
const sites=[
 ['gate',62.8,39],['road',63.1,10],['bakery',41.1,-107.2],['market',79,-66],['shopping',79,-74,31],
 ['avenue',-787,-231,39],['station',628,-569,33],['court',-168,-858.99,38],['square',-276,-481.99,52],
 ['apartments',-168,-859,135],['school',28,5,95],['park',389,-1114],['garden',386,-1148,52],
 ['water',316,-1146,37],['east',800,-1300],['grove',-190,-1116,47],
 ['hello',45,6],['shops',-701,-395],['play',-41,-60],
 ['planters',49,-12],['bank',428,-161],['green',542,-1455],['homes',-390,271,46],['balcony',-140,-835,35],
 ['reeds',739,-1204],['north',62.8,39],['walk',42.1,-104.9,0,13,'맑음','spring'],
 ['low',-168,-849,111,15,'맑음','autumn'],['shore',321,-1160,16,14,'맑음','spring'],
 ['lake',320.5,-1157.7,0,13,'맑음','spring'],['ducks',391.1,-1125.6,0,13,'맑음','summer'],
 ['evening',42.1,-104.9,0,20,'맑음','summer'],['glow',7,23.7,0,20,'맑음','spring'],
 ['rainywalk',45,6,0,14,'소나기','summer'],['storm',391.1,-1125.6,0,13,'비','summer'],
 ['night',-168,-859,105,21,'맑음','autumn'],['rain',63.1,10,0,13,'비','summer'],
 ['snow',62.8,39,0,10,'눈','winter'],['sunrise',-168,-859,102,7,'맑음','spring']
]
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({viewport:{width:1152,height:648}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'&&errors.length<5){errors.push(m.text().slice(0,610));console.log(errors.at(-1))}})
 // 3D 위치 변경은 검수 중인 탭에서만 가능하다. 게임 파일과 기존 학생의 상태를 변경하지 않는다.
 await p.route(/\/assets\/student-[^/]+\.js$/,async route=>{
   const response=await route.fetch()
   const body=(await response.text()).replace('"__gs2",{value:{read:', '"__gs2",{value:{game:this,read:')
   await route.fulfill({response,body})
 })
 await p.goto(base+'/student?room=stars&qa=1')
 await p.locator('[data-pick="continue"]').click()
 await p.waitForFunction(()=>window.__gs2?.read().playing)
 const start=Date.now()
 await p.evaluate(async()=>{
  const g=window.__gs2.game
  await g.portalTo('hall')
  await g.portalTo('yard')
 })
 await p.waitForFunction(()=>window.__gs2.read().townProgress===100)
 const report={build:JSON.parse(await readFile('dist/release.json','utf8')).hash,load:Date.now()-start,views:[]}
 console.log('동네 진입',report.load)
 for(const [name,x,z,width,hour,weather,season] of sites){
  const at=await p.evaluate(({name,x,z,width,hour,weather,season})=>{
   const g=window.__gs2.game,s=g.stage,t=s.town
   if(hour!==undefined&&t.sun){
    const sun=t.sun
    sun.prepare=(time,_,__,___,key,sky)=>Object.getPrototypeOf(sun).prepare.call(sun,time,Date.UTC(2026,6,1,hour-9),weather,season,key,sky)
    t.setSeason(season)
   }
   let q={x,z}
   for(let i=1;i<=2500&&!s.can(q.x,q.z);i++){
    const d=.52*Math.sqrt(i)
    q={x:x+d*Math.cos(i*2.4),z:z+d*Math.sin(i*2.4)}
   }
   g.nav.set('none')
   s.arrive(q,Math.PI/4)
   s.northUp=name==='north'
   s.frameAnchor=width?{x,z,width,el:name==='low'?.58:.8,az:name==='low'?.66:undefined,height:name==='shore'?.35:width>80?9:1.9}:undefined
   t.setRange(width?Math.max(1.4,(width*.68+16)/20):1)
   s.refocus()
   return q
  },{name,x,z,width,hour,weather,season})
  if(!width)await p.waitForTimeout(560)
  const values=await p.evaluate(async()=>{
   const g=window.__gs2.game,s=g.stage
   const a=[]
   for(let i=0;i<13;i++)a.push(await new Promise(resolve=>requestAnimationFrame(resolve)))
   const times=a.slice(5).map((v,i)=>v-a[i+4]).sort((x,y)=>x-y)
   const {calls,triangles,geo,textures}=s.stats
   const {groundcover}=s.town.root.userData
   const effects=s.town.root.children.filter(c=>c.visible&&['계절 바람','소나기','저녁 등불','호숫가 · 청둥오리'].includes(c.name)).map(c=>c.name)
   return {ms:Math.round(times[4]),calls,triangles,geo,textures,groundcover,sky:s.town.sun?.sky,effects}
  })
  if(!process.argv.includes('--before')){
   assert.ok(values.sky)
   if(name==='rainywalk')assert.ok(values.effects.includes('소나기'))
   if(name==='snow')assert.ok(values.effects.includes('계절 바람'))
   if(name==='glow')assert.ok(values.effects.includes('저녁 등불'))
   if(name==='ducks')assert.ok(values.effects.includes('호숫가 · 청둥오리'))
  }
  if(hour!==undefined&&values.sky){
   assert.equal(values.sky.hour,hour)
   assert.equal(values.sky.rain,weather==='비'||weather==='소나기')
   assert.equal(values.sky.snow,weather==='눈')
   assert.equal(values.sky.season,season)
  }
  report.views.push({name,...at,...values})
  console.log(name,values.ms,values.calls,values.triangles)
  await p.screenshot({path:out+'/'+name+'.jpg',quality:90})
  if(name==='rainywalk'&&values.sky){
   await p.emulateMedia({reducedMotion:'reduce'})
   await p.waitForFunction(()=>!window.__gs2.game.stage.town.root.getObjectByName('소나기').visible)
   await p.emulateMedia({reducedMotion:'no-preference'})
   await p.waitForFunction(()=>window.__gs2.game.stage.town.root.getObjectByName('소나기').visible)
  }
 }
 await writeFile(out+'/results.json',JSON.stringify({...report,errors},null,2))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
