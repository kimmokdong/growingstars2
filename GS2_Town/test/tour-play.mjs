// 각 구역의 시작점만 옮긴 다음 화면 방향에 맞춰 실제 키를 누른다.
import {spawnSync} from 'node:child_process'
import {chromium} from 'playwright'
import {HeightField} from '../src/town/terrain.ts'
import {readFileSync} from 'node:fs'
import {walk,read} from './driver.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838),out='evidence/map-pilot/'
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
const browser=await chromium.launch({headless:true,channel:'chrome'})
const viewport={width:1366,height:768}
const p=await browser.newPage({viewport})
const errors=[],results=[]
p.on('pageerror',e=>errors.push(e.message))
const session=await p.context().newCDPSession(p),frames=[]
await mkdir(out+'clips',{recursive:true})
session.on('Page.screencastFrame',({data,metadata,sessionId})=>{
 session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
 if(!frames.length||metadata.timestamp-frames.at(-1).at>.061){
   const file='f'+frames.length+'.jpg'
   frames.push({file,at:metadata.timestamp,ready:writeFile(out+'clips/'+file,Buffer.from(data,'base64'))})
 }
})
let packet
p.on('request',r=>{if(r.url()===base+'/api/pilot8'&&r.method()==='POST')packet=r.postData()})
const yards=[
 ['unjeong-mid',[68.71,39.04],[74.81,39.03],[84.61,38.77],[94.4,38.52],[104.2,38.26],[114,38]],
 ['waseok',[-23.47,-240.45],[-27.76,-244.79],[-30.34,-254.53],[-32.92,-264.26],[-35.5,-274]],
 ['hanbit-elem',[-312.16,-694.56],[-312.04,-700.66],[-311.03,-708.99],[-310.02,-717.33],[-309.01,-725.66],[-308,-734]],
 ['hanbit-mid',[44.17,-663.05],[44.53,-669.14],[47.02,-678.09],[49.51,-687.05],[52,-696]],
 ['hanbit-high',[109.58,-537.67],[106.93,-543.17],[100.2,-549.63],[93.47,-556.08],[86.73,-562.54],[80,-569]],
 ['dream',[364.29,428.05],[360.84,433.08],[353.63,437.56],[346.42,442.04],[339.21,446.52],[332,451]]
]
const schools=process.argv.includes('--schools')
const gardens=process.argv.includes('--gardens')
const detail=gardens||process.argv.includes('--detail')
const gardenWalk=[
 ['roses',[380,-1166.4],[380,-1170],[380,-1173],[380,-1177],[380,-1179.7]],
 ['spring',[75,-1549.88],[81,-1550.16],[88,-1550.47],[95,-1550.77],[102,-1551.1]],
 ['fountain',[366,-1168.3],[367.3,-1172.9],[369,-1179],[370,-1183]],
 ['plaza',[619,-573.46],[624,-571.7],[629,-569.94],[633,-568.6]],
 ['retail',[527.5,-529],[527.14,-523],[526.7,-517],[526.37,-513]],
 ['shop7',[26,-111.3],[29.6,-107.4],[31,-105.6],[37.54,-103.75]]
]
if(gardens)await mkdir(out+'gardens',{recursive:true})
if(detail)await mkdir(out+'detail26',{recursive:true})
const terrain=process.argv.includes('--hills')
const neighborhood=[
 ['gate-out',[40,4],[48,4],[56,4],[58,0],[60,-7],[62,-8.86],[67,-8.8],[72,-8.74]],
 ['entry-road',[77,-96.3],[85,-96.2],[94,-96.05],[103,-95.94],[114,-95.8],[123,-95.6]],
 ['shopfront',[77.7,-58],[77.7,-66],[77.7,-74],[77.7,-82],[77.7,-88]],
 ['residents',[110,-52.7],[116,-52.7],[122,-52.7]],
 ['east-play',[46,21],[46,28.95],[46,34]],
 ['garden-corner',[-54,34],[-54,45],[-46,45],[-38,45]],
 ['flags',[7,47.93],[15,47.93]]
]
const ground=terrain&&new HeightField(JSON.parse(readFileSync('src/town/relief.json','utf8')))
const hills=[
 ['rise-saeam',[-533,-128],[-532,-117],[-531,-106],[-530,-95],[-531,-106],[-532,-117],[-533,-128]],
 ['rise-lake',[-323,-1074],[-312,-1077.25],[-301,-1080.5],[-290,-1083.75],[-280,-1087]],
 ['rise-yubi',[172,-1533],[163,-1529],[154,-1525],[145,-1521],[137,-1517]]
]
const clip=gardens?'gardens/walk':detail?'detail26/walk':terrain?'hills':schools?'schoolyards':process.argv.length>2?'trial':'tour'
const portions=gardens?gardenWalk:detail?neighborhood:terrain?hills:schools?yards:[
 ['station',[629,-571],[629,-567.6],[629,-562.6],[629,-567.6]],
 ['shops',[517,-526],[517,-521],[517,-515.6],[517,-521]],
 ['cinema',[520,-565.55],[528,-565.12],[535,-564.73]],
 ['mart',[-795,-231.4],[-787,-230.8],[-779,-230.1]],
 ['crossing',[-787,-230.8],[-787,-220],[-786.98,-213],[-787.23,-205.16]],
 ['lake',[209.27,-1602.45],[211.395,-1607.65],[214.78,-1616.01]],
 ['waterwalk',[322,-1147],[339,-1147],[355,-1147]],
 ['fountain',[369.8,-1178],[370,-1184],[370,-1186.3]],
 ['bridge',[614.95,-247.62],[628,-247.56],[640.41,-247.34],[640.41,-250.13],[638.5,-257.77]],
 ['brook',[106.75,-177],[107.81,-180],[106.8,-185.8],[107.89,-187.7],[111.2,-187.7]]
]
try{
 if(detail)await p.routeWebSocket(url=>url.host===new URL(base).host,()=>{})
 await p.goto(base+'/pilot8?play='+(detail?'envCourt':'station')+'&qa=1',{waitUntil:'domcontentloaded'})
 await p.waitForURL('**/student?**')
 await p.goto(p.url()+'&who=s09')
 await p.locator('[data-pick="continue"]:visible').first().click({timeout:20000})
 await p.waitForFunction(()=>window.pilot8,undefined,{timeout:50000})
 await p.waitForTimeout(950)
 assert.ok(await p.evaluate(()=>pilot8.town.root.userData.serverCheck?.ok))
 await writeFile(out+(gardens?'gardens/tour-packet.json':detail?'detail26/tour-packet.json':'tour-packet.json'),packet)
 await session.send('Page.startScreencast',{format:'jpeg',quality:87})
 for(const [name,[x,z],...steps] of portions){
   if(detail)await p.locator(['east-play','garden-corner','plaza'].includes(name)?'#s-quarter':'#s-north').click()
   if(!detail&&!terrain&&!schools&&process.argv.length>2&&!process.argv.includes(name))continue
   assert.ok(await p.evaluate(a=>pilot8.jump(a),{x,z}))
   await p.waitForTimeout(420)
   const q=await read(p),r={name,from:[q.hero.x,q.hero.z],steps:[],completed:false}
   if(detail)r.north=q.northUp
   results.push(r)
   try{
    assert.ok(Math.hypot(q.hero.x-x,q.hero.z-z)<.55)
    async function height(){
      const [x,y,z]=await p.evaluate(()=>pilot8.game.stage.avatar.root.position.toArray())
      const expected=ground.at(x,z)
      assert.ok(Math.abs(y-expected)<.01,'발밑의 격자 높이와 다름 '+[x,y,z,expected])
      return +y.toFixed(2)
    }
    if(terrain)r.heights=[await height()]
    for(const [x,z] of steps){
      const {hero}=await walk(p,{x,z},.31,6500)
      r.steps.push([hero.x,hero.z])
      if(terrain)r.heights.push(await height())
    }
    if(terrain){
      assert.ok(Math.max(...r.heights)-r.heights[0]>3)
      if(name==='rise-saeam')assert.ok(Math.abs(r.heights.at(-1)-r.heights[0])<.12)
    }
    r.completed=true
   }catch(e){r.error=e.message}
   console.log(name,r.error||'통과')
   await p.screenshot({path:out+(gardens?'gardens/':detail?'detail26/':'')+'route-'+name+'.jpg',quality:90})
 }
}finally{
 await session.send('Page.stopScreencast').catch(()=>{})
 await p.close()
 await Promise.all(frames.map(f=>f.ready))
 if(frames.length){
   await writeFile(out+'clips/frames.txt',frames.map((f,i)=>"file "+f.file+"\nduration "+(frames[i+1]?frames[i+1].at-f.at:.4)).join('\n'))
   const res=spawnSync('ffmpeg',['-loglevel','error','-y','-f','concat','-i',out+'clips/frames.txt','-vf','fps=24,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','21','-movflags','+faststart',out+clip+'.mp4'])
   if(res.status)console.error(res.stderr?.toString())
 }
 await browser.close()
 await writeFile(out+clip+'.json',JSON.stringify({errors,results},null,2))
}
assert.ok(!errors.length&&results.length&&results.every(r=>r.completed))
