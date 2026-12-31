// node test/world-look.mjs <출력 폴더> [이름,이름] [--hud] · 빌드본을 임시 학급에서 열어 같은 자리의 동네 화면과 그리기 수치를 남긴다.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const flags=process.argv.slice(2).filter(v=>v.startsWith('--')),[outArg='evidence/world-look',only]=process.argv.slice(2).filter(v=>!v.startsWith('--'))
const out=resolve(outArg);await mkdir(out,{recursive:true})
const temp=await mkdtemp(join(tmpdir(),'gs2-look-'))
const server=spawn(process.execPath,['server/main.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit'],
 env:{...process.env,GS2_STARS_FILE:join(temp,'class.json'),GS2_FIELD_FILE:join(temp,'field.json'),GS2_PORT:'0'}})
let info='';server.stdout.on('data',b=>info+=b)
for(let i=0;i<100&&!info.includes('http://127.0.0.1:');i++)await new Promise(r=>setTimeout(r,100))
const base=info.match(/http:\/\/127\.0\.0\.1:\d+/)[0]
// name,x,z,width(0=play camera),hour,weather,season,el
const V=[
 ['p-gate',62.8,39,0],['p-road',63.1,10,0],['p-bakery',41.1,-104.9,0],['p-market',79,-66,0],['p-shops',-701,-395,0],
 ['p-avenue',-787,-231,0],['p-station',628,-569,0],['p-court',-168,-850,0],['p-square',-276,-481,0],['p-home',-390,271,0],
 ['p-play',-41,-60,0],['p-park',389,-1114,0],['p-garden',386,-1148,0],['p-lake',320.5,-1157.7,0],['p-grove',-190,-1116,0],
 ['p-green',542,-1455,0],['p-east',800,-1300,0],['p-reeds',739,-1204,0],['p-yard',10,20,0],['p-bank',428,-161,0],
 ['p-sori',-230,-60,0],['p-hanbit',-330,-300,0],
 ['w-school',28,5,95],['w-apt',-168,-859,135],['w-square',-276,-481,60],['w-station',628,-569,60],['w-lake',389,-1150,120],
 ['w-lakefar',560,-1300,260],['w-village',60,-90,140],['w-west',-700,-300,140],['w-street',-787,-231,45],
 ['e-walk',42.1,-104.9,0,20,'맑음','summer'],['a-walk',42.1,-104.9,0,13,'맑음','autumn'],['s-walk',42.1,-104.9,0,13,'맑음','spring'],
 ['r-road',63.1,10,0,13,'비','summer'],['n-gate',62.8,39,0,10,'눈','winter'],
].filter(v=>!only||only.split(',').includes(v[0]))
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:768}})
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
 await p.route(/\/assets\/student-[^/]+\.js$/,async route=>{const r=await route.fetch();const b=(await r.text()).replace('"__gs2",{value:{read:','"__gs2",{value:{game:this,read:');await route.fulfill({response:r,body:b})})
 await p.goto(base+'/student?room=stars&qa=1')
 await p.locator('[data-pick="continue"]').click()
 await p.waitForFunction(()=>window.__gs2?.read().playing)
 if(!only)await p.screenshot({path:out+'/0-class.jpg',quality:90})
 const t0=Date.now()
 await p.evaluate(async()=>{const g=window.__gs2.game;await g.portalTo('hall')})
 if(!only)await p.screenshot({path:out+'/0-hall.jpg',quality:90})
 await p.evaluate(async()=>{const g=window.__gs2.game;await g.portalTo('yard')})
 await p.waitForFunction(()=>window.__gs2.read().townProgress===100)
 if(!flags.includes('--hud'))await p.evaluate(()=>{const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];c.dataset.world='1';const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}canvas[data-world]{visibility:visible!important}';document.head.append(s)})
 const rep={load:Date.now()-t0,views:[]}
 for(const [name,x,z,width,hour=11,weather='맑음',season='summer'] of V){
  const at=await p.evaluate(({x,z,width,hour,weather,season})=>{
   const g=window.__gs2.game,s=g.stage,t=s.town
   if(t.sun){const sun=t.sun;sun.prepare=(time,_,__,___,key,sky)=>Object.getPrototypeOf(sun).prepare.call(sun,time,Date.UTC(2026,6,1,hour-9),weather,season,key,sky);t.setSeason(season)}
   let q={x,z}
   for(let i=1;i<=2500&&!s.can(q.x,q.z);i++){const d=.52*Math.sqrt(i);q={x:x+d*Math.cos(i*2.4),z:z+d*Math.sin(i*2.4)}}
   g.nav.set('none');s.arrive(q,Math.PI/4)
   s.frameAnchor=width?{x,z,width,el:.8,height:width>80?9:1.9}:undefined
   t.setRange(width?Math.max(1.4,(width*.68+16)/20):1);s.refocus();return q
  },{x,z,width,hour,weather,season})
  await p.waitForTimeout(900)
  const v=await p.evaluate(async()=>{const s=window.__gs2.game.stage,a=[];for(let i=0;i<30;i++)a.push(await new Promise(r=>requestAnimationFrame(r)));const d=a.slice(5).map((v,i)=>v-a[i+4]).sort((x,y)=>x-y);const {calls,triangles,geo,textures}=s.stats;return {ms:+d[12].toFixed(1),p95:+d[23].toFixed(1),calls,triangles,geo,textures}})
  rep.views.push({name,...at,...v});console.log(name,JSON.stringify(v))
  await p.screenshot({path:out+'/'+name+'.jpg',quality:92})
 }
 await writeFile(out+'/results.json',JSON.stringify({...rep,errors},null,1))
 console.log('load',rep.load,'errors',errors.length,errors.slice(0,3))
}finally{await browser.close();server.kill();await rm(temp,{recursive:true,force:true}).catch(()=>{})}
