// node test/one.mjs open-air [--source] [--before] [--class] [--audio] [--long] [--crowd] [--film] [--cpu4] [장면 이름 ...]
// 실제 빌드는 그대로 두고 검수 탭 안에서만 시각과 위치를 정한다.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const base=process.env.GS2_URL
assert.ok(base&&new URL(base).hostname==='127.0.0.1'&&process.env.GS2_STARS_FILE)
const args=process.argv.slice(2),before=args.includes('--before')
const slow=args.includes('--cpu4')
const out='output/playwright/open-air/'+(before?'before':'after')+(slow?'-cpu4':'')
const selection=args.filter(k=>!k.startsWith('-'))
const film=args.includes('--film')
const monitor=args.includes('--audio')||film
const realClass=args.includes('--class')
const duration={lake:4700,brook:3800,pier:3800,walk:4000,shower:4900,night:4300,headlights:4800,autumn:4000,snowWalk:4100,tracks:6900,trainNight:6900}
const sites=[
 ['entrance',29,1],['walk',42.1,-104.9],['gate',62.8,39],
 ['cross',65,3,31],['park',389,-1114],['lake',320.5,-1157.7],
 ['shops',-701,-395],['school',28,5,95],['plaza',-168,-859,102],
 ['cafe',313.5,-281.6],['fruit',44.8,-886.5],['shopNight',-701,-395,0,21],
 ['bakery',517.4,-510.7],['snack',80.23,-70.1],['flowers',534.7,-273.8],
 ['canopy',17.31,.441,0,14,'비'],['outside',17.31,2.73,0,14,'비'],
 ['pavilion',408,-1152,0,14,'비'],['northRain',42.1,-104.9,0,14,'비'],
 ['dusk',42.1,-104.9,0,18],['evening',42.1,-104.9,0,21],
 ['shower',42.1,-104.9,0,14,'소나기'],['rain',63.1,10,0,14,'비'],
 ['headlights',65,3,24,21,'비'],['night',42.1,-104.9,0,21,'비'],
 ['pond',391,-1125.6,0,14,'비'],['north',320.5,-1157.7,0,16],
 ['autumn',62.8,39,0,15,'맑음','autumn'],
 ['fallPark',389,-1114,0,15,'맑음','autumn'],['orchard',24.37,1.6],['summer',389,-1114,0,13,'맑음','summer'],
 ['snow',62.8,39,0,10,'눈','winter'],['yard',29,2,0,11,'눈','winter'],
 ['winter',28,5,95,11,'눈','winter'],['blocks',-168,-859,102,11,'눈','winter'],
 ['station',661,-562,112],['tracks',627,-250,46],['train',627,-208,35],
 ['arrival',651,-513,37],['platform',665,-576,41],['trainNight',627,-250,46,21,'비'],
 ['viaduct',628,392,92],['signal',621,-220],['overpass',627,-247.5],
 ['river',589,-133,22,16],['avenue',-787,-231,39,15],
 ['brook',111.2,-187.7],['pier',585.1,-133],['lakeNight',320.5,-1157.7,0,20],
 ['lakeSnow',320.5,-1157.7,0,11,'눈','winter'],
 ['morning',45,6,0,8],['trees',7,23.7],['lamp',7,23.7,0,20],
 ['snowWalk',29,19,0,11,'눈','winter'],['sand',29,19],['rainWalk',29,6,0,14,'비'],
 ['stillRain',42.1,-104.9,0,14,'비'],['dryAgain',42.1,-104.9],['tools',42.1,-104.9,0,14,'비']
].filter(([k])=>!selection.length||selection.includes(k))
assert.ok(sites.length)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[],views=[]
 const sources=new Set()
 if(monitor){
  p.on('response',r=>{
   if(!r.url().includes('/sound/')&&/\.mp3$/.test(r.url())&&r.ok()&&r.headers()['content-type']==='audio/mpeg')sources.add(r.url().split('/').pop().split('-')[0])
  })
  await p.addInitScript(film=>{
   // 이 검사는 날씨·교통 환경음만 측정한다. 배경음악은 별도의 소리 설정 검사에서 확인한다.
   localStorage.setItem('gs2.audio.v1',JSON.stringify({musicMuted:true}))
   // 출력으로 가는 오디오 노드 옆에만 측정기를 붙인다. 시스템 음량·마이크에는 접근하지 않는다.
   const connect=AudioNode.prototype.connect,active=new Set(),edges=[],steps=[]
   let meter,mix,calls=0
   AudioNode.prototype.connect=function(to,...args){
    if(to===this.context.destination){
     if(!meter){meter=this.context.createAnalyser();meter.fftSize=8192}
     connect.call(this,meter)
     if(film){
      if(!mix){
       // 주변에 소리 나는 물체가 없을 때도 녹화 트랙의 시간이 영상과 함께 흐르게 한다.
       mix=this.context.createMediaStreamDestination()
       const silence=this.context.createConstantSource()
       silence.offset.value=0
       connect.call(silence,mix)
       silence.start()
      }
      connect.call(this,mix)
      window.worldSound=mix.stream
     }
    }
    return connect.call(this,to,...args)
   }
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.loop){
     const y=this.buffer.getChannelData(0)
     const block=Math.round(this.buffer.sampleRate*.06)
     let floor=Infinity
     for(let j=0;j+block<=y.length;j+=block){
      let sum=0
      for(let i=j;i<j+block;i++)sum+=y[i]**2
      floor=Math.min(floor,Math.sqrt(sum/block))
     }
     edges.push({duration:this.buffer.duration,edge:Math.abs(y[0]-y.at(-1)),floor,peak:y.reduce((a,b)=>Math.max(a,Math.abs(b)),0)})
     active.add(this)
     this.addEventListener('ended',()=>active.delete(this))
    }else if(args.length===3&&this.buffer){
     if(this.buffer.duration>4&&this.buffer.duration<4.2)calls++
     if(Math.abs(this.buffer.duration-2.16)<.03)steps.push(Math.round(args[1]/.36))
    }
    return start.apply(this,args)
   }
   window.airMeter=()=>{
    const y=new Float32Array(8192)
    meter?.getFloatTimeDomainData(y)
    return {rms:Math.sqrt(y.reduce((a,b)=>a+b*b,0)/y.length),peak:y.reduce((a,b)=>Math.max(a,Math.abs(b)),0),loops:active.size,calls,steps:steps.splice(0),edges}
   }
  },film)
 }
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 p.on('console',m=>{
  if(m.type()==='error'&&errors.length<5){errors.push(m.text().slice(0,2300));console.error(errors.at(-1))}
 })
 await p.route(/\/assets\/student-[^/]+\.js$/,async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace('"__gs2",{value:{read:', '"__gs2",{value:{game:this,read:')
  await route.fulfill({response,body})
 })
 await p.goto(base+'/student?room=stars&who=s01&qa=1')
 await p.locator('[data-pick="continue"]').click()
 await p.waitForFunction(()=>window.__gs2?.read().playing)
 const start=Date.now()
 if(realClass){
  // 여기서는 위치·시각·날씨를 덮어쓰지 않는다. 교무실과 학생 사이 기존 전송 경로를 사용한다.
  await p.locator('#s-campus').click()
  await p.locator('[data-pick="go:garden"]:visible').click()
  for(const [re,zone] of [[/복도로/,'hall'],[/운동장으로/,'yard']]){
   await p.keyboard.down('Space')
   try{await p.locator('#s-interact:visible').filter({hasText:re}).waitFor({timeout:24000})}
   finally{await p.keyboard.up('Space')}
   await p.keyboard.press('e')
   await p.waitForFunction(z=>{const s=window.__gs2.read();return s.zone===z&&s.unlocked},zone,{timeout:54000})
  }
 }else await p.evaluate(async()=>{
  const g=window.__gs2.game
  await g.portalTo('hall')
  await g.portalTo('yard')
 })
 await p.waitForFunction(()=>window.__gs2.read().townProgress===100)
 console.log('운동장 진입',Date.now()-start)
 if(realClass){
  const t=await browser.newPage({viewport:{width:1380,height:920}})
  t.setDefaultTimeout(9000)
  t.on('pageerror',e=>errors.push(e.message))
  await t.goto(base+'/teacher?room=stars')
  const change=async(value,season,name)=>{
   await t.bringToFront()
   await t.locator('[data-do=settings]:visible').click()
   await t.locator('[data-do=season][data-val='+season+']').click()
   await t.locator('[data-do=season][data-val='+season+'][aria-pressed=true]').waitFor()
   await t.keyboard.press('Escape')
   await t.locator('#t-dialog').waitFor({state:'hidden'})
   await t.locator('[data-do=schedule]:visible').first().click()
   await t.locator('[name=weather]').fill(value)
   await t.locator('#t-submit').click()
   await t.locator('#t-dialog').waitFor({state:'hidden'})
   await p.bringToFront()
   await p.waitForFunction(([w,s])=>{
    const g=window.__gs2.game,sky=g.stage.town.sun.sky
    return g.s.weather===w&&sky.season===s&&sky.rain===(w==='비')&&sky.snow===(w==='눈')
   },[value,season],{timeout:10000})
   await p.waitForTimeout(550)
   const umbrella=await p.evaluate(()=>!!window.__gs2.game.stage.avatar.root.getObjectByName('동네 우산')?.visible)
   assert.equal(umbrella,value==='비')
   await p.screenshot({path:out+'/class-'+name+'.jpg',quality:93})
   console.log('교사 → 학생',value,season,'우산',umbrella)
  }
  await change('비','summer','rain')
  await p.keyboard.down('Space')
  try{
   await p.waitForFunction(()=>{const s=window.__gs2.read();return s.zone==='town'&&Math.hypot(s.hero.x-63.1,s.hero.z-27)<.55},null,{timeout:48000})
  }finally{await p.keyboard.up('Space')}
  await p.screenshot({path:out+'/class-garden.jpg',quality:93})
  await change('눈','winter','winter')
  await change('맑음','autumn','autumn')
  await change('맑음 · 낮 18℃','spring','clear')
  await t.close()
  assert.deepEqual(errors,[])
  console.log('교실 → 복도 → 운동장 → 마을 정원 실제 이동 및 날씨 전환 통과')
 }
 // 로딩이 끝난 학생 탭의 CPU만 늦춘다. GPU, 서버와 다른 학생은 이 PC 성능 그대로다.
 if(slow){
  const session=await p.context().newCDPSession(p)
  await session.send('Emulation.setCPUThrottlingRate',{rate:4})
  console.log('운동장 진입 이후 학생 탭 CPU 4배 감속')
 }
 for(const [name,x,z,width,hour=13,weather='맑음',season='spring'] of sites){
  await p.emulateMedia({reducedMotion:name==='stillRain'?'reduce':'no-preference'})
  const pos=await p.evaluate(({name,x,z,width,hour,weather,season,film})=>{
   const g=window.__gs2.game,s=g.stage,t=s.town,sun=t.sun
   const at=Date.UTC(2026,6,1,hour-9)
   const offset=({train:2600,signal:2800,tracks:-1300,overpass:-1300,trainNight:-1300,
    platform:-41600,station:17100,arrival:17500,viaduct:-15800})[name]??0
   window.strollAt=0
   const dt=()=>window.strollAt?performance.now()-window.strollAt:0
   const trains=film&&(name==='tracks'||name==='trainNight')
   sun.prepare=(time,_,__,___,key,sky)=>{
    Object.getPrototypeOf(sun).prepare.call(sun,time,at,weather,season,key,sky)
    sun.now+=(trains?-4860:offset)+dt()
   }
   t.setSeason(season)
   t.traffic.sample=()=>({now:at+dt(),clock:{at,elapsed:film?4420:7000,lanes:{}}})
   const safe={train:[621,z],station:[636,-576],platform:[652,-591],arrival:[641,-508],viaduct:[615,z],tracks:[627,-247.5],trainNight:[627,-247.5]}[name]
   const [cx,cz]=film&&name==='snowWalk'?[23,11]:safe??[x,z]
   let q={x:cx,z:cz}
   for(let i=1;i<=6500&&!s.can(q.x,q.z);i++){
    const d=.52*Math.sqrt(i)
    q={x:cx+d*Math.cos(i*2.4),z:cz+d*Math.sin(i*2.4)}
   }
   if(!s.can(q.x,q.z))throw Error('보행 위치를 찾지 못함 '+name)
   g.nav.set('none')
   s.arrive(q,Math.PI/4)
   s.northUp=['north','snack','northRain'].includes(name)
   s.frameAnchor=width?{x,z,width,el:.78,height:width>80?7:1.5}:undefined
   t.setRange(width?Math.max(1.4,(width*.68+16)/20):1)
   s.refocus()
   return q
  },{name,x,z,width,hour,weather,season,film})
  await p.waitForTimeout(480)
  if(name==='tools'){
   await p.waitForFunction(()=>window.__gs2.read().zone==='town'&&window.__gs2.read().unlocked)
   await p.keyboard.press('2')
   await p.waitForFunction(()=>window.__gs2.read().tool==='net',null,{timeout:3000})
  }
  const timing=await p.evaluate(async count=>{
   const a=[],gl=window.__gs2.game.stage.renderer
   const start=performance.now()
   let frame=gl.info.render.frame
   while(a.length<count+5){
    const now=await new Promise(resolve=>requestAnimationFrame(resolve))
    if(now-start>30000)throw Error('그리기 중단')
    if(gl.info.render.frame===frame)continue
    frame=gl.info.render.frame;a.push(now)
   }
   const times=a.slice(5).map((v,i)=>v-a[i+4]).sort((x,y)=>x-y)
   return {ms:times[count>>1],p95:times[Math.floor(count*.95)],fps:1000*count/(a.at(-1)-a[4])}
  },args.includes('--long')?120:18)
  if(film&&duration[name]){
   await p.evaluate(()=>{
    const stream=window.__gs2.game.stage.renderer.domElement.captureStream(30)
    const sound=window.worldSound?.getAudioTracks()[0]
    if(sound)stream.addTrack(sound)
    const movie=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:16000000,audioBitsPerSecond:160000})
    const chunks=[]
    movie.ondataavailable=e=>chunks.push(e.data)
    window.finishTake=()=>new Promise(resolve=>{
     movie.onstop=()=>{
      stream.getVideoTracks()[0].stop()
      const file=new FileReader()
      file.onload=()=>resolve(file.result.split(',')[1])
      file.readAsDataURL(new Blob(chunks))
     }
     movie.stop()
    })
    window.strollAt=performance.now()
    movie.start()
   })
   if(name==='snowWalk'){
    await p.waitForTimeout(330)
    await p.keyboard.down('Shift');await p.keyboard.down('d')
    await p.waitForTimeout(duration[name]-980)
    await p.keyboard.up('d');await p.keyboard.up('Shift')
    await p.waitForTimeout(650)
   }else await p.waitForTimeout(duration[name])
   const bytes=Buffer.from(await p.evaluate(()=>window.finishTake()),'base64')
   assert.ok(bytes.length>1024,name+' 영상 데이터 없음')
   await writeFile(out+'/'+name+'.webm',bytes)
   console.log('촬영',name,duration[name])
  }else if(['snowWalk','sand','rainWalk'].includes(name)){
   await p.keyboard.down('d')
   await p.waitForTimeout(942)
   await p.keyboard.up('d')
  }
  const metrics=await p.evaluate(()=>{
   const s=window.__gs2.game.stage,t=s.town
   const {calls,triangles,geo,textures,scale}=s.stats
   const countOf=name=>{const obj=t.root.getObjectByName(name);return obj?.visible?obj.count:0}
   const u=t.sun.surfaces?.uniforms
   const umbrella=s.avatar.root.getObjectByName('동네 우산')
   const train=t.root.getObjectByName('운전실')
   if(train&&!train.geometry.boundingBox)train.geometry.computeBoundingBox()
   return {calls,triangles,geo,textures,scale,
    rain:t.root.getObjectByName('소나기')?.visible,umbrella:!!umbrella?.visible,shelter:t.sun.roofs?.contains(s.hero.x,s.hero.z),
    tool:s.hero.tool,top:train?.geometry.boundingBox.max.y,
    mirror:u?.mirrorBox.value.w,roof:u?.roofBox.value.w,motion:u?.weather.value.w,
    shop:countOf('진열창과 현관에 비친 저녁빛'),steam:countOf('따뜻한 찻잔'),motors:countOf('차량 · 전조등과 제동등'),
    traces:countOf('발자국과 물방울'),shadows:countOf('걸음에 따른 햇그늘'),
    coaches:t.root.getObjectByName('야당역과 경의선')?.visible?countOf('객실 창'):0,
    lawn:countOf('풀잎'),leaves:countOf('꽃잎과 낙엽'),petals:countOf('흩날리는 벚꽃'),grates:countOf('가로수 보호판'),fish:countOf('얕은 물의 물고기 떼'),
    sky:t.sun.sky,cars:t.traffic.cars.length}
  })
  assert.equal(metrics.sky.hour,hour)
  assert.equal(metrics.sky.season,season)
  assert.equal(metrics.sky.snow,weather==='눈')
  assert.equal(metrics.sky.rain,weather==='비'||weather==='소나기')
  if(!before){
   assert.ok(metrics.top>2.4&&metrics.top<2.432)
   if(!width)assert.equal(metrics.roof,Number(metrics.sky.snow||metrics.sky.rain))
   if(!width&&metrics.sky.rain)assert.equal(metrics.mirror,1)
   if(['rainWalk','snowWalk','sand'].includes(name))assert.ok(metrics.traces>0&&metrics.traces<=108,name)
   if(['tracks','train','trainNight','overpass','arrival'].includes(name))assert.ok(metrics.coaches>0,name)
   if(name==='park'||name==='fallPark')assert.ok(metrics.shadows>0&&metrics.lawn>0&&metrics.leaves>0)
   if(['cross','headlights'].includes(name))assert.ok(metrics.motors>0)
   if(['night','evening'].includes(name))assert.ok(metrics.shop>0)
   if(['cafe','fruit','snack'].includes(name))assert.ok(metrics.steam>0)
   if(['night','shopNight','stillRain'].includes(name))assert.equal(metrics.steam,0)
   if(['canopy','pavilion','outside','northRain'].includes(name)){
    assert.equal(metrics.shelter,name==='canopy'||name==='pavilion',name)
    assert.equal(metrics.umbrella,!metrics.shelter,name)
   }
   if(name==='stillRain'){
    assert.equal(metrics.motion,0);assert.ok(!metrics.rain&&!metrics.traces)
   }
   if(['shower','night','rainWalk','stillRain','tools','dryAgain'].includes(name))
    assert.equal(metrics.umbrella,metrics.sky.rain&&name!=='tools',name)
   if(name==='dryAgain')assert.ok(!metrics.rain&&!metrics.shop&&!metrics.roof&&!metrics.mirror)
   if(name==='snow')assert.equal(metrics.leaves,0)
   if(season!=='spring'||metrics.sky.rain||metrics.sky.snow)assert.equal(metrics.petals,0)
   if(['lake','pier','river','brook'].includes(name))assert.ok(metrics.fish>=4,name)
   if(['lakeSnow','walk'].includes(name))assert.equal(metrics.fish,0,name)
  }
  console.log(name,Math.round(timing.ms),metrics.calls,metrics.triangles,metrics.traces,metrics.umbrella,metrics.coaches,metrics.shop,metrics.steam)
  views.push({name,...pos,...timing,...metrics})
  if(!film)await p.screenshot({path:out+'/'+name+'.jpg',quality:93})
  assert.deepEqual(errors,[])
  if(monitor&&!film){
   const sound=await p.evaluate(()=>window.airMeter())
   views.at(-1).sound=sound
   console.log('음향',name,sound.loops,sound.rms.toFixed(5),sound.peak.toFixed(4))
   assert.ok(sound.peak<.89&&sound.edges.every(v=>v.peak<1&&v.edge<.06&&v.floor>.0015))
   if(['shower','trainNight','rainWalk','autumn'].includes(name))assert.ok(sound.loops>0&&sound.rms>.0002,name)
   if(name==='snowWalk'||name==='rainWalk'){
    assert.ok(new Set(sound.steps).size>=2,name+' 발소리 변화')
    assert.ok(sound.steps.every(i=>name==='snowWalk'?i>=3&&i<6:i>=0&&i<3))
   }
   if(name==='shower'){
    const toggle=async()=>{
     await p.keyboard.press('Escape')
     await p.getByRole('button',{name:/효과음/}).click({timeout:4000})
     await p.getByRole('button',{name:/계속하기/}).click({timeout:4000})
     await p.waitForTimeout(640)
     return p.evaluate(()=>window.airMeter())
    }
    const muted=await toggle()
    assert.ok(!muted.loops&&muted.peak<.000001)
    const resumed=await toggle()
    assert.ok(resumed.loops&&resumed.rms>.0002)
    console.log('효과음 끄기·복귀 통과')
   }
  }
  if(name==='tools'){
   await p.keyboard.press('2')
   await p.waitForFunction(()=>window.__gs2.read().tool==='weapon'&&window.__gs2.game.stage.avatar.root.getObjectByName('동네 우산')?.visible)
  }
 }
 if(monitor&&!film){
  console.log('환경음 응답',[...sources])
  if(!selection.length){
   assert.deepEqual([...sources].sort(),['brook','leaves','motor','rail','rain','road','sparrow','steps'])
   assert.ok(views.at(-1).sound.calls>0,'새소리 재생')
  }
 }
 if(!film)await writeFile(out+'/results'+(selection.length?'-sample':'')+'.json',JSON.stringify(views,null,2))
 if(args.includes('--crowd')){
  await (await import('./open-air-crowd.mjs')).crowd(p,base,out)
  assert.deepEqual(errors,[])
 }
}finally{await browser.close()}
