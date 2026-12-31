// node test/school-look.mjs <출력 폴더> [이름,이름] [--hud] · 임시 학급에서 화면·렌더링 수치를 남긴다.
// 별도 확인은 walk --walk --hud, passage --passage --hud, card --postcard --hud, load [--previous=이전빌드/index.html].
// m01~m11은 저각 정사영, p01~p11은 검수 전용 원근 화면. --profile은 메시별 삼각형 수를 기록한다.
// --overview는 학생을 따라가는 카메라의 폭만 넓힌다. 프레임 앵커로 가림 판정을 끄지 않는다.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {unjeongId,schoolWings,schoolPassage,schoolDoor} from '../src/town/pilotSchoolPlan.ts'
import {spawn} from 'node:child_process'
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const flags=process.argv.slice(2).filter(v=>v.startsWith('--')),[outArg='evidence/school-look',only]=process.argv.slice(2).filter(v=>!v.startsWith('--'))
const out=resolve(outArg);await mkdir(out,{recursive:true})
const temp=await mkdtemp(join(tmpdir(),'gs2-look-'))
const server=spawn(process.execPath,['server/main.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit'],
 env:{...process.env,GS2_STARS_FILE:join(temp,'class.json'),GS2_FIELD_FILE:join(temp,'field.json'),GS2_PORT:'0'}})
let info='';server.stdout.on('data',b=>info+=b)
for(let i=0;i<100&&!info.includes('http://127.0.0.1:');i++)await new Promise(r=>setTimeout(r,100))
const base=info.match(/http:\/\/127\.0\.0\.1:\d+/)[0]
// 이름, 중심, 가로 폭(0은 플레이), 카메라, 시각, 날씨, 계절. 사진 방향은 건물 너머까지 소급해서 찍지 않도록 앞쪽을 자른다.
// 추가 사진 대조용 원근 렌즈. 발 위치 x,z, 바라보는 지점 x,y,z, 눈높이와 세로 화각.
const eyes=[
 [-52.75,48.41,-49.1,2.9,37.5,1.63,66],
 [-.66,45.48,.35,4.93,13.2,1.65,68],
 [-2.02,47.82,-21,4.41,41.45,1.69,62],
 [-7.23,44.1,-17,2.19,48.74,1.61,65],
 [6.61,22.18,8.62,1.73,35.41,2.25,61],
 [12.01,37.34,36.66,5.53,17.98,1.65,58],
 [1.48,7.82,6.91,6.69,-5.11,1.6,77],
 [-16.32,8.08,-32.41,2.13,9.54,1.67,71],
 [-7.41,3.11,7.44,1.58,3.81,1.57,62],
 [-19.91,-36.4,2,6.51,-23.17,1.62,66],
 [-2.01,-35.88,-15.62,4.81,-26.44,1.66,61]
]
const extra=[['door',-8.6,-3.24],['approach',7.85,4.15],['middle',-8.6,2],['mouth',-16.48,3.68],['exit',-25.3,6.2],['rear',-9,8.94],['beds',3.27,36],['bike',-17.1,47.1],['pine',45,11.2],['table',-41,12.6],['slide',45.9,38.4],['flags',4.11,27.2],['shelter',-44,46.8]]
const V=[
 ...extra.flatMap(([id,x,z])=>[['n-'+id,x,z,0],['q-'+id,x,z,0,'q']]),
 ['n-gate',50,4,0],['n-stand',27,4,0],['n-corner',2,2,0],['n-oldgate',29,-2,0],['n-podium',8.6,24,0],['n-plaza',-10,46,0],['n-pav',-32,44,0],['n-sw',-47,46,0],['n-court',-28,8,0],['n-park',0,-38,0],
 ['q-gate',50,4,0,'q'],['q-corner',3,4,0,'q'],['q-wing',2,20,0,'q'],['q-podium',8.6,24,0,'q'],['q-plaza',-6,46,0,'q'],['q-pav',-32,44,0,'q'],['q-court',-28,8,0,'q'],
 ['wn-all',0,5,100],['wq-all',0,8,100,'q'],['wn-north',20,-2,48],['wn-south',-27,42,54],['wq-corner',4,2,40,'q'],['wn-court',-32,8,42],['wn-field',30,24,56],
 ['n-wing',2,20,0],['q-stand',27,4,0,'q'],['q-sw',-47,46,0,'q'],['q-park',0,-38,0,'q'],
 ['n-entry',.8,2,0],['q-entry',.8,2,0,'q'],['n-tap',9.7,28.22,0],['q-play',47.94,28.95,0,'q'],
 ['w-school',0,5,95],['w-quarter',0,8,95,'q'],['w-plaza',-22,42,68],['w-rear',-11,-29,60,{az:3.16,el:.78,h:4}],
 ['m01',-49,39,23,{az:-.24,el:.28,h:5,depth:11}],['m02',1,12,40,{az:.24,el:.22,h:5,depth:39}],
 ['m03',-26,41,46,{az:1.02,el:.23,h:5.5,depth:24}],['m04',-19,46,31,{az:1.23,el:.27,h:2.6,depth:21}],
 ['m05',8,29,23,{az:3.02,el:.29,h:2.2,depth:18}],['m06',30,8,50,{az:-1.02,el:.24,h:5,depth:26}],
 ['m07',15,-4,44,{az:.32,el:.21,h:8,depth:16}],['m08',-35,9,31,{az:1.47,el:.28,h:2.62,depth:17}],
 ['m09',-5.91,3.02,6.51,{az:-1.57,el:.177,h:1.42,depth:5.4}],['m10',9,-24,39,{az:-2.58,el:.26,h:7,depth:16}],
 ['m11',-17,-26,34,{az:2.63,el:.27,h:5,depth:14}],
 ['w-annex',-37,15,34,{az:2.69,el:.34,h:3,depth:11}],['w-gym',-33,2,36,{az:.09,el:.31,h:5,depth:13}],
 ['cut-north',12,-28,0],['cut-gym',-35,-34,0],['cut-west',-17,5,0,'q'],['cut-south',-23,19,0],['cut-annex',-40.45,16.26,0],
 ['w-entire',0,0,158],['w-diagonal',0,1,194,'q'],
 ...eyes.map((eye,i)=>['p'+String(i+1).padStart(2,'0'),eye[0],eye[1],87,{eye,el:.24,az:0,h:2}]),
 ['night-door',-8.6,-3.24,0,'n',21],['rain-door',-8.6,-3.24,0,'q',13,'비'],['snow-door',-8.6,-3.24,0,'n',10,'눈','winter'],
 ['night-entry',.8,2,0,'n',21],['night',2,4,48,'q',20],['rain',2,4,0,'q',13,'비'],['snow',-10,46,0,'n',10,'눈','winter'],
].filter(v=>!only||only.split(',').includes(v[0]))
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:768}})
 await p.context().grantPermissions(['local-network-access'],{origin:base})
 // 이전 빌드의 해시 파일은 tools/build.mjs가 보존한다. 같은 서버에서 진입 HTML만 교체해 번갈아 측정한다.
 const previous=flags.find(s=>s.startsWith('--previous='))?.slice(11)
 const html=await readFile(previous||'dist/index.html','utf8')
 await p.route('**/student?*',async route=>route.fulfill({response:await route.fetch(),body:html}))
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
 const rep={load:Date.now()-t0,entry:html.match(/src="([^"]+\.js)"/)?.[1],views:[]}
 await p.evaluate(overview=>{
  const s=window.__gs2.game.stage,ortho=s.ortho.bind(s)
  const lens=s.gymCamera.clone(),render=s.renderer.render.bind(s.renderer)
  s.renderer.render=(scene,camera)=>{
   const eye=s.frameAnchor?.eye
   if(!eye||scene!==s.scene)return render(scene,camera)
   const [x,z,tx,ty,tz,y,fov]=eye
   lens.near=.11;lens.far=140;lens.fov=fov;lens.aspect=1366/768
   lens.position.set(x,y,z);lens.lookAt(tx,ty,tz);lens.updateProjectionMatrix()
   const avatar=s.avatar.root,was=avatar.visible
   avatar.visible=false
   try{return render(scene,lens)}finally{avatar.visible=was}
  }
  s.ortho=(span,az,el,range,near)=>ortho(overview&&!s.frameAnchor?21:span,az,el,range,s.frameAnchor?.depth?72-s.frameAnchor.depth:near)
 },flags.includes('--overview'))
 for(const [name,x,z,width,cam='n',hour=11,weather='맑음',season='summer'] of V){
  const at=await p.evaluate(({x,z,width,cam,hour,weather,season,fixed,overview})=>{
   const g=window.__gs2.game,s=g.stage,t=s.town
   if(t.sun){const sun=t.sun;sun.prepare=(time,_,__,___,key,sky)=>Object.getPrototypeOf(sun).prepare.call(sun,time,Date.UTC(2026,6,1,hour-9),weather,season,key,sky);t.setSeason(season)}
   let q={x,z}
   for(let i=1;!fixed&&i<=2500&&!s.can(q.x,q.z);i++){const d=.52*Math.sqrt(i);q={x:x+d*Math.cos(i*2.4),z:z+d*Math.sin(i*2.4)}}
   g.nav.set('none');s.arrive(q,Math.PI/4)
   s.northUp=cam!=='q';s.frameAnchor=width?(typeof cam==='object'?{x,z,width,az:cam.az,el:cam.el,height:cam.h,depth:cam.depth,eye:cam.eye}:{x,z,width,el:.8,height:width>80?9:3}):undefined
   t.setRange(width?Math.max(1.4,(width*.68+16)/20):overview?2.2:1)
   // 멀리 있는 구역을 더 불러와도 지붕은 일반 플레이와 같은 위치·시야 판정을 사용한다.
   if(overview&&!width)t.sun.art.cover.value=true
   s.refocus();return q
  },{x,z,width,cam,hour,weather,season,fixed:flags.includes('--fixed'),overview:flags.includes('--overview')})
  await p.waitForTimeout(flags.includes('--profile')?440:900)
  const v=await p.evaluate(async()=>{const s=window.__gs2.game.stage,a=[];for(let i=0;i<30;i++)a.push(await new Promise(r=>requestAnimationFrame(r)));const d=a.slice(5).map((v,i)=>v-a[i+4]).sort((x,y)=>x-y);const {calls,triangles,geo,textures}=s.stats;return {cut:s.town.root.children.filter(c=>c.name==='옥상 · 642080883').length,ms:+d[12].toFixed(1),p95:+d[23].toFixed(1),calls,triangles,geo,textures}})
  if(flags.includes('--profile'))v.meshes=await p.evaluate(()=>{
   const s=window.__gs2.game.stage,counts={}
   const renderer=s.renderer,render=renderer.renderBufferDirect.bind(renderer)
   renderer.renderBufferDirect=(camera,scene,geometry,material,object,group)=>{
    if(camera===s.camera){
     const key=object.name||material.name||object.type
     counts[key]=(counts[key]||0)+Math.round((geometry.index?.count??geometry.attributes.position.count)/3)*(object.isInstancedMesh?object.count:1)
    }
    return render(camera,scene,geometry,material,object,group)
   }
   try{renderer.render(s.scene,s.camera)}finally{renderer.renderBufferDirect=render}
   return Object.fromEntries(Object.entries(counts).filter(([,n])=>n>200).sort((a,b)=>b[1]-a[1]))
  })
  rep.views.push({name,...at,...v});console.log(name,v.calls,v.triangles,v.cut)
  await p.screenshot({path:out+'/'+name+'.jpg',quality:92})
 }
 if(flags.includes('--postcard')){
  await p.waitForFunction(()=>window.__gs2.read().unlocked)
  await p.keyboard.press('p')
  await p.locator('[data-pick="souvenir"]:visible').click()
  const card=p.locator('[data-shot-view][data-view="entrance"]')
  await card.screenshot({path:out+'/postcard.jpg',quality:95})
  await p.locator('[data-shot="mirror"]').click()
  await card.screenshot({path:out+'/mirror.jpg',quality:95})
  await p.keyboard.press('Escape')
 }
 if(flags.includes('--passage')){
  const map=JSON.parse(await readFile('public/map/town.json','utf8'))
  const {columns}=schoolPassage(schoolWings(map.features.find(b=>b.id===unjeongId)).west)
  const read=()=>p.evaluate(()=>{
   const {zone,hero:{x,z,yaw},prompt,path,northUp}=window.__gs2.read()
   const cuts=window.__gs2.game.stage.town.sun.art.cuts
   const lot=cuts.wings.find(l=>l.feature.piloti)
   return {zone,x,z,yaw,prompt,path,northUp,near:cuts.near,cut:cuts.values[lot.index],lid:lot.lid?.parent?lot.lid.position.y+.34:0}
  })
  const ready=zone=>p.waitForFunction(zone=>{const s=window.__gs2.read();return s.zone===zone&&s.unlocked},zone)
  const press=async(keys,fn)=>{
   for(const key of keys)await p.keyboard.down(key)
   try{await fn()}finally{for(const key of keys)await p.keyboard.up(key)}
  }
  const start=async(x,z,north,guide=false)=>{
   await p.evaluate(({x,z,north,guide})=>{
    const g=window.__gs2.game,s=g.stage
    if(!s.can(x,z))throw Error('시작점 충돌 '+[x,z])
    document.activeElement?.blur()
    s.frameAnchor=undefined;s.northUp=north;s.town.setRange(1)
    s.arrive({x,z},0);s.refocus();g.nav.set(guide?'entrance':'none');g.nav.reset()
   },{x,z,north,guide})
   await p.waitForTimeout(420)
  }
  await ready('yard')
  const spawn=await read()
  assert.ok(Math.hypot(spawn.x-schoolDoor.x,spawn.z-schoolDoor.z)<.05&&Math.abs(spawn.yaw)<.01,JSON.stringify(spawn))
  rep.passage={spawn,walks:[],columns:[]}
  for(const north of [true,false]){
   const view=north?'n':'q',walk={view}
   rep.passage.walks.push(walk)
   const shot=async name=>{
    await p.waitForTimeout(395)
    const q=walk[name]=await read()
    console.log(view,name,q.zone,q.x.toFixed(2),q.z.toFixed(2),q.prompt,q.cut)
    await p.screenshot({path:out+'/'+view+'-'+name+'.jpg',quality:93})
    return q
   }
   const west=north?['a']:['a','w'],east=north?['d']:['d','s']
   const walkX=(keys,x,sign)=>press(keys,()=>p.waitForFunction(([v,s])=>s*(window.__gs2.read().hero.x-v)>=0,[x,sign],{timeout:13000}))
   await start(50,4,north,true)
   const gate=await shot('01-gate')
   assert.ok(gate.path.some(p=>p.x< -8&&p.z===2),JSON.stringify(gate))
   await press(['Space'],()=>p.waitForFunction(()=>window.__gs2.read().hero.x<7.91,null,{timeout:28000}))
   const approach=await shot('02-approach')
   assert.equal(approach.cut,0)
   await press(['Space'],()=>p.waitForFunction(()=>window.__gs2.read().hero.x<-.64))
   assert.equal((await shot('03-mouth')).cut,26)
   await press(['Space'],()=>p.waitForFunction(()=>window.__gs2.read().prompt==='현관으로'))
   const door=await shot('04-door')
   assert.equal(door.cut,26)
   assert.ok(Math.hypot(door.x-schoolDoor.x,door.z-schoolDoor.z)<1.07)
   await p.keyboard.press('e');await ready('hall')
   const hall=await shot('05-hall')
   assert.equal(hall.prompt,'운동장으로')
   await p.keyboard.press('e');await ready('yard')
   const back=await shot('06-return')
   assert.ok(Math.hypot(back.x-schoolDoor.x,back.z-schoolDoor.z)<.05&&Math.abs(back.yaw)<.01)
   await start(5.04,2.84,north)
   await walkX(west,-8,-1)
   assert.equal((await shot('07-middle')).cut,26)
   await walkX(west,-18.7,-1)
   assert.equal((await shot('08-west')).cut,26)
   await walkX(east,6.27,1)
   assert.equal((await shot('09-edge')).cut,26)
   await p.waitForTimeout(400);assert.equal((await read()).cut,26)
   await walkX(east,7.88,1)
   assert.equal((await shot('10-restored')).cut,0)
  }
  // 7개 기둥 밑동까지 키를 누른 채 접근하고 반대로 빠져나온다.
  for(const [x,z] of columns){
   // 북동 기둥 양옆은 계단과 경사로이므로 통로 안쪽인 남쪽에서 접근한다.
   const side=x< -8?1:-1,from=x+side*1.01
   await start(z<0?x:from,z<0?z+1.01:z,true)
   await press([z<0?'w':side===1?'a':'d'],()=>p.waitForTimeout(398))
   const hit=await read(),gap=Math.hypot(hit.x-x,hit.z-z)
   assert.ok(gap>=.585&&gap<.76,JSON.stringify({x,z,gap,hit}))
   await press([z<0?'s':side===1?'d':'a'],()=>p.waitForTimeout(268))
   const away=await read()
   assert.ok((z<0?away.z-hit.z:(away.x-hit.x)*side)>.35,JSON.stringify({x,z,hit,away}))
   rep.passage.columns.push({x,z,gap,away:[away.x,away.z]})
  }
  // 문턱에 부딪힌 뒤 반대로 나올 수 있는지와 동쪽 경계의 애니메이션을 조사한다.
  await start(schoolDoor.x,schoolDoor.z,true)
  await press(['w'],()=>p.waitForTimeout(530))
  const edge=rep.passage.steps=await read()
  assert.ok(edge.z< -3.65&&edge.z> -4.08)
  await press(['s'],()=>p.waitForTimeout(429))
  assert.ok((await read()).z>schoolDoor.z)
  for(const reduce of [false,true]){
   await p.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'})
   await start(7.68,3.68,true)
   await p.evaluate(()=>{
    const w=window.__gs2,cuts=w.game.stage.town.sun.art.cuts
    const i=cuts.wings.find(l=>l.feature.piloti).index
    w.trace=[]
    const sample=()=>{if(w.trace){w.trace.push([performance.now(),cuts.near,cuts.values[i]]);requestAnimationFrame(sample)}}
    sample()
   })
   await press(['a'],()=>p.waitForFunction(()=>window.__gs2.read().hero.x<5.56))
   await p.waitForTimeout(430)
   const trace=await p.evaluate(()=>{const w=window.__gs2,t=w.trace;w.trace=null;return t.filter((v,i)=>!i||v[1]!==t[i-1][1]||v[2]!==t[i-1][2])})
   rep.passage[reduce?'reduced':'normal']=trace
   const t=trace.find(v=>v[1]),end=trace.find(v=>v[2]===26)
   console.log('전환',reduce?'동작 줄이기':'일반',trace.length,end?.[0]-t?.[0])
   assert.equal(trace.at(-1)[2],26)
   if(reduce)assert.equal(t[2],26)
   else assert.ok(trace.some(v=>v[2]>26)&&end[0]-t[0]<520)
  }
  assert.deepEqual(errors,[])
 }
 if(flags.includes('--walk')){
  const state=()=>p.evaluate(()=>{const {zone,hero:{x,z},prompt,nav,goal,path}=window.__gs2.read();return {zone,x,z,prompt,nav,goal,path}})
  await p.waitForFunction(()=>window.__gs2.read().unlocked)
  const spawn=await state()
  console.log('마당 시작',JSON.stringify(spawn))
  await p.evaluate(()=>{
   const g=window.__gs2.game
   document.activeElement?.blur()
   g.stage.frameAnchor=undefined;g.stage.northUp=true
   g.stage.arrive({x:50,z:4},Math.PI);g.nav.set('entrance');g.nav.reset();g.stage.refocus()
  })
  await p.waitForFunction(()=>window.__gs2.read().goal?.key==='entrance'&&window.__gs2.read().path.length>0)
  const gate=await state()
  await p.screenshot({path:out+'/gate.jpg',quality:92})
  await p.keyboard.down('Space')
  try{await p.waitForFunction(()=>window.__gs2.read().prompt==='현관으로',null,{timeout:33000})}
  finally{await p.keyboard.up('Space'); console.log('안내 도착',JSON.stringify(await state()))}
  const door=await state()
  await p.screenshot({path:out+'/entrance.jpg',quality:92})
  await p.keyboard.press('e')
  await p.waitForFunction(()=>window.__gs2.read().zone==='hall'&&window.__gs2.read().unlocked)
  rep.walk={spawn,gate,door,hall:await state()}
  await p.screenshot({path:out+'/hall.jpg',quality:92})
 }
 await writeFile(out+'/results.json',JSON.stringify({...rep,errors},null,1))
 console.log('load',rep.load,'errors',errors.length,errors.slice(0,3))
}finally{await browser.close();server.kill()}
