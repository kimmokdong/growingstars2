import { mkdir,writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

// 학급에 접속하지 않는 3D 모형 전용 검수 페이지. 미리보기에는 공개·개인 기록이 없다.
const base=process.env.GS2_URL||'http://127.0.0.1:5304'
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
const health=await (await fetch(base+'/api/health',{redirect:'error'})).json()
assert.ok(health.port===Number(new URL(base).port)&&health.dev&&health.app==='gs2-town')
const dir=fileURLToPath(new URL('../evidence/specimen/',import.meta.url))
await mkdir(dir,{recursive:true})
const mode=process.argv[2]??'look'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']})
const isTouch=mode==='touch'
const p=await browser.newPage({viewport:isTouch?{width:768,height:1024}:{width:1024,height:768},hasTouch:isTouch,deviceScaleFactor:isTouch?2:1})
const data={mode,version:browser.version(),health,screens:{},errors:[],warnings:[],updates:0,started:new Date()}
await p.routeWebSocket(/^ws:\/\/127\.0\.0\.1:\d+\/\?token=/,socket=>{
  const server=socket.connectToServer()
  server.onMessage(msg=>{
    if(typeof msg==='string' && /^\{"type":"(full-reload|update)"/.test(msg)){data.updates++;return}
    socket.send(msg)
  })
})
p.on('pageerror',e=>{console.error(e.stack);data.errors.push(e.stack)})
p.on('console',m=>{
  if(m.type()==='error'){console.error(m.text().slice(0,540));data.errors.push(m.text())}
  if(m.type()==='warning'&&!data.warnings.includes(m.text()))data.warnings.push(m.text())
})
const call=(name,...params)=>p.evaluate(([method,argv])=>window.__specimen[method](...argv),[name,params])
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const status=()=>call('status')
const ready=()=>p.waitForFunction(()=>window.__specimen?.status()?.frame>=1,undefined,{timeout:8000})
const panel=p.locator('section')
const capture=async(label,full=false)=>{
  data.screens[label]=await status()
  await (full?p:panel).screenshot({path:dir+mode+'-'+label+'.png',timeout:4200})
}
async function look(keys){
  await capture('overview',true)
  for(const key of keys){
    await p.selectOption('select',key)
    await ready();await sleep(84)
    const s=await status()
    assert.equal(s.key,key)
    assert.ok(s.calls>2&&s.calls<20)
    console.log(key,s.calls,s.triangles,s.textures,s.geometries,s.serial)
    await capture(key)
    await p.click('#play')
    const q=key==='creature-clip'?.744:.574
    await p.waitForFunction(q=>window.__specimen.status().action>q,q,{timeout:5000})
    await capture(key+'-action')
  }
}
async function interact(){
  const key='creature-ruler'
  await call('open',key)
  await ready()
  const canvas=p.locator('canvas')
  await canvas.focus()
  const a=await status()
  await p.keyboard.press('ArrowLeft')
  await sleep(470)
  const b=await status()
  assert.ok(Math.abs(a.angle-b.angle-Math.PI/6)<.013)
  await p.click('#right')
  await sleep(470)
  const c=await status()
  assert.ok(Math.abs(a.angle-c.angle)<.013)
  await canvas.focus();await p.keyboard.press('Space')
  await p.waitForFunction(()=>window.__specimen.status().action>.39)
  const box=await canvas.boundingBox()
  const x=box.x+box.width*.301,y=box.y+box.height*.43
  if(isTouch){
    const dev=await p.context().newCDPSession(p)
    const ev=(type,touchPoints)=>dev.send('Input.dispatchTouchEvent',{type,touchPoints})
    await ev('touchStart',[{x,y,id:1}])
    for(let i=1;i<=9;i++)await ev('touchMove',[{x:x+i*14,y:y+i*4,id:1}])
    await ev('touchEnd',[])
    await dev.detach()
  }else{
    await p.mouse.move(x,y);await p.mouse.down()
    await p.mouse.move(x+126,y+36,{steps:9});await p.mouse.up()
  }
  const d=await status()
  assert.ok(d.angle-a.angle>1.53)
  assert.ok(d.pitch>a.pitch+.055)
  await capture('turn',true)
  await canvas.focus();await p.keyboard.press('Home')
  await sleep(185)
  const e=await status()
  assert.ok(Math.abs(a.angle-e.angle)<.001&&Math.abs(a.pitch-e.pitch)<.001)
  data.navigation=[a,b,c,d,e]
  await call('size',216,226)
  await call('open','creature-owl')
  await ready();await sleep(130)
  await capture('compact')
  await call('size',466,202)
  await call('open','fish-koi')
  await ready();await sleep(130)
  await capture('wide')
}
async function repeat(keys){
  const initial=await status()
  data.switches=[]
  for(let loop=0;loop<4;loop++){
    for(const key of keys){
      await call('open',key,loop%2===1)
      await ready()
      const s=await status()
      assert.equal(s.key,key)
      assert.equal(s.serial,initial.serial)
      if(loop) {
        const again=data.switches.find(v=>v.key===key)
        assert.equal(again.textures,s.textures)
        assert.equal(again.geometries,s.geometries)
      }
      data.switches.push(s)
    }
    console.log('한 바퀴',loop+1,data.switches.length)
  }
  await call('hide',true);await sleep(200)
  const a=await status()
  await sleep(260)
  const b=await status()
  assert.ok(!a.running&&a.frame===b.frame)
  await call('hide',false);await sleep(210)
  const c=await status()
  assert.ok(c.running&&c.frame>b.frame)
  data.visibility=[a,b,c]
  await call('remove');await sleep(205)
  assert.equal(await status(),null)
  await call('open','bug-butterfly-0-42',true);await ready()
  await p.click('#play');await sleep(173);await call('abort')
  assert.equal(await status(),null)
  await sleep(686)
  await call('open','creature-clip',true);await ready()
  const reopened=await status()
  assert.equal(reopened.serial,initial.serial+1)
  data.restart=reopened
  await p.emulateMedia({reducedMotion:'reduce'})
  await sleep(250)
  const reduced=await status()
  assert.ok(!reduced.running)
  await p.click('#play');await sleep(410)
  const playing=await status()
  assert.ok(playing.running&&playing.action>.082)
  await sleep(2560)
  const ended=await status()
  assert.equal(ended.action,0);assert.equal(ended.running,false)
  data.reduced=[reduced,playing,ended]
  await p.click('#exit')
  assert.equal(await status(),null)
}
// 각 정점이 수평 한 바퀴 돌 때 가질 수 있는 최대 반경과 높이를 측정한다.
// 세로·가로 비율이 어떤 값이든 수평/수직 두 조건을 모두 만족하면 화면 안에 남는다.
async function fit(keys){
  data.bounds=[]
  for(const key of keys){
    const out=await p.evaluate(async key=>{
      const {specimen,frameFor}=await import('/src/specimen/models.ts')
      const actor=specimen(key),v=actor.root.position.clone()
      const o={key,width:0,height:0,vertices:0}
      const rounds=actor.family==='book'?2:5
      for(let i=0;i<13+61*rounds;i++){
        const u=i<13?0:((i-13)%61)/60
        actor.pose(i<13?i*.3:3.91+2.14*u+.749*Math.floor((i-13)/61),u)
        actor.root.updateMatrixWorld(true)
        const envelope=new Map()
        actor.root.traverseVisible(m=>{
          if(!m.isMesh||m.material.transparent) return
          const n=m.geometry.attributes.position.count
          o.vertices+=n
          for(let j=0;j<n;j++){
            m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld)
            const r=Math.sqrt(v.x*v.x+v.z*v.z),band=Math.round(v.y*1000)
            if((envelope.get(band)??0)<r)envelope.set(band,r)
          }
        })
        for(let a=0;a<=12;a++){
          const tilt=.103+((actor.family==='book'?.49:1.153)-.103)*a/12
          const {width,height,center}=frameFor(actor,tilt,u)
          const c=Math.cos(tilt),s=Math.sin(tilt)
          for(const [mm,r] of envelope){
            const x=2*r/width,y=mm*.001-center
            const z=2*((Math.abs(y)+.0005)*c+r*s)/height
            if(x>o.width){o.width=x;o.horiz={r,width,u}}
            if(z>o.height){o.height=z;o.vert={y:y+center,r,height,u,tilt}}
          }
        }
      }
      actor.dispose()
      return o
    },key)
    data.bounds.push(out)
    console.log(key,out.width.toFixed(3),out.height.toFixed(3),out.width>.976?out.horiz:'',out.height>.976?out.vert:'')
  }
// 양쪽 날개 무늬마다 중심을 지나는 세로선과 날개 삼각형이 실제로 만나는지 확인한다.
  data.spots=await p.evaluate(async()=>{
    const {insect,disposeAll}=await import('/src/activities/art.ts')
    const list=[]
    for(const kind of [0,1]){
      const bug=insect(kind)
      for(const wing of bug.root.children.filter(o=>o.isGroup)){
        const {position:p,color:c}=wing.children[0].geometry.attributes
        const cream=i=>c.getX(i)>.63&&c.getY(i)>.86&&c.getZ(i)>.41
        const dots=[]
        for(let i=0;i<p.count;i++)if(cream(i))dots.push(i)
        if(dots.length%6)throw new Error('날개 점 수가 맞지 않습니다.')
        const n=dots.length/6
        for(let d=0;d<6;d++){
          let x=0,z=0,low=1,high=-1
          for(const i of dots.slice(d*n,(d+1)*n)){
            x+=p.getX(i)/n;z+=p.getZ(i)/n
            low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i))
          }
          let surface=-1
          for(let j=0;j<p.count;j+=3)if(!cream(j)){
            const ax=p.getX(j),az=p.getZ(j)
            const ux=p.getX(j+1)-ax,uz=p.getZ(j+1)-az
            const vx=p.getX(j+2)-ax,vz=p.getZ(j+2)-az
            const det=ux*vz-uz*vx
            if(Math.abs(det)<1e-10)continue
            const u=((x-ax)*vz-(z-az)*vx)/det,v=((z-az)*ux-(x-ax)*uz)/det
            if(u<0||v<0||u+v>1)continue
            surface=Math.max(surface,p.getY(j)*(1-u-v)+p.getY(j+1)*u+p.getY(j+2)*v)
          }
          list.push({kind,d,low,high,surface})
        }
      }
      disposeAll(bug.root)
    }
    return list
  })
  assert.equal(data.spots.length,24)
  assert.ok(data.spots.every(s=>s.low<=s.surface&&s.surface<s.high))
  assert.ok(data.bounds.every(b=>b.width<.981&&b.height<.981))
}
// 학생 서버에 접속하지 않고 본편 상세 양식과 글꼴 크기를 가져와 실제 남는 렌더 영역을 검사한다.
// 동작 줄이기에서 임시 모형이 그려진 뒤에야 실제 파일이 도착하는 상황을 재현한다.
async function delayed(){
  await p.emulateMedia({reducedMotion:'reduce'})
  for(const [file,key] of [['ff-4119ac29','bug-ff-4119ac29-0-110'],['betta','fish-betta']]){
    let release
    const gate=new Promise(resolve=>{release=resolve})
    await p.route('**/wild/'+file+'.bin',async r=>{await gate;await r.continue()},{times:1})
    try{
      await call('open',key)
      await p.waitForFunction(()=>{const s=window.__specimen?.status();return s?.frame>0&&!s.running},null,{timeout:8000})
      const before=await status()
      release()
      await p.waitForFunction(n=>{const s=window.__specimen?.status();return s?.triangles>n&&!s.running},before.triangles,{timeout:12000})
      const after=await status()
      assert.equal(after.key,key)
      await sleep(160)
      assert.equal((await status()).frame,after.frame)
      await capture(file)
    }finally{release()}
  }
}
// 서버의 학생 자료 없이 본게임의 전체 채집 목록을 가방 → 관찰 기록 → 화면까지 따라간다.
async function collection(){
  await p.emulateMedia({reducedMotion:'reduce'})
  data.collection=await p.evaluate(async()=>{
    const {species,variant}=await import('/src/field/shared/bugs.ts')
    const {allFish,fishName}=await import('/src/river/species.ts')
    const {sampleAction}=await import('/src/artworks.ts')
    const {detail}=await import('/src/fieldbook.ts')
    const {specimen}=await import('/src/specimen/models.ts')
    const book={},catchBook={},samples={life:[],fish:[],battle:[]}
    const queue=[]
    for(const [id,info] of Object.entries(species)){
      const patterns=info.patterns.map((_,i)=>i)
      book[id]={best:info.mm,patterns,count:patterns.length}
      for(const pattern of patterns){
        const value=variant({species:id,pattern})
        samples.life.push(value)
        queue.push(['life',value,'bug-'+value+'-'+info.mm,info.name,info.model])
      }
    }
    for(const fish of allFish){
      catchBook[fish.id]={count:1,best:23}
      samples.fish.push(fish.id)
      queue.push(['fish',fish.id,'fish-'+fish.id,fishName(fish.id),fish.waterway&&fish.id])
    }
    const me={bag:['life','fish'],samples,field:{bugs:{book,box:[]}},catchBook,battleLog:{}}
    const student={mode:'free',enabled:{life:true,fish:true,battle:true},me}
    const view=window.__specimen,panel=document.createElement('div'),rows=[]
    for(const [type,value,key,name,file] of queue){
      if(sampleAction(me,type,value)!=='specimen:'+key)throw Error('가방에서 열 수 없음 '+key)
      panel.innerHTML=detail(student,key)
      if(panel.querySelector('canvas')?.dataset.specimen!==key||!panel.textContent.includes(name))throw Error('관찰 기록 불일치 '+key)
      // 파일의 모형이 준비된 뒤 그린 면 수와 비교해 임시 모형으로 끝난 경우를 찾는다.
      const model=specimen(key)
      let faces=0
      try{
        await model.ready
        if(file&&model.root.userData.loaded!==file)throw Error('모형 파일 불일치 '+key)
        model.root.traverseVisible(part=>{
          if(part.isMesh)faces+=(part.geometry.index?.count??part.geometry.attributes.position.count)/3
        })
      }finally{model.dispose()}
      view.open(key)
      const until=performance.now()+8000
      while(!view.status()?.frame||view.status().running){
        if(performance.now()>until)throw Error('관찰 모형 대기 시간 초과 '+key)
        await new Promise(requestAnimationFrame)
      }
      const s=view.status()
      if(s.key!==key||!faces||s.triangles<faces*.92)throw Error('완성된 모형이 보이지 않음 '+key)
      rows.push({key,name,faces,triangles:s.triangles})
    }
    view.close()
    return rows
  })
  assert.equal(new Set(data.collection.map(row=>row.key)).size,257)
  assert.equal(new Set(data.collection.map(row=>row.name)).size,107)
  console.log('가방의 곤충 무늬 200개와 물고기 57종 관찰 기록 및 모형 확인')
}
async function details(keys){
  await p.evaluate(async()=>{
    window.__specimen.close()
    document.querySelector('head style:not([data-vite-dev-id])')?.remove()
    await import('/src/common.css?import')
    await import('/src/student.css?import')
    const {detail}=await import('/src/fieldbook.ts')
    const {icon}=await import('/src/icons.ts')
    const {coverArt,skinFor,sticker}=await import('/src/student-art.ts')
    await import('/src/student-art/theme.css?import')
    await import('/src/student-art/windows.css?import')
    await import('/src/student-art/studio.css?import')
    const {mountSpecimen,specimenMeter}=await import('/src/specimen/index.ts')
    const mock={mode:'free',enabled:{fish:true,life:true,battle:true},me:{
      samples:{life:['butterfly-0','stag-0'],battle:['battle']},
      field:{bugs:{book:{butterfly:{patterns:[0],best:42},stag:{patterns:[0],best:52}}}},
      catchBook:Object.fromEntries(['koi','silver','loach','sunny'].map(id=>[id,{count:8,best:25}])),
      battleLog:Object.fromEntries([1,2,3,4,5].map(id=>['arena'+id,{wins:2,fastest:38.9,clean:0}]))
    }}
    document.body.innerHTML='<main id="app" class="student"><div id="s-overlay" class="fb-modal" data-page="specimen" data-skin="'+skinFor('specimen')+'"><section id="s-panel"></section></div></main>'
    const panel=document.querySelector('#s-panel')
    let handle
    window.__layout=key=>{
      handle?.dispose()
      panel.innerHTML='<header><h2 id="s-panel-title">'+coverArt('specimen','book')+'내 관찰 수첩</h2><span class="s-charm" aria-hidden="true">'+sticker('charm')+'</span><button class="s-cross" aria-label="닫기">'+icon('close')+'</button></header><div class="s-body">'+detail(mock,key)+'</div>'
      const subject=panel.querySelector('canvas')
      subject.focus({preventScroll:true})
      handle=mountSpecimen(subject,key)
      window.__specimen.status=()=>specimenMeter(subject)
    }
  })
  data.layout=[]
  for(const [width,height,shot] of [[1366,768,'creature-owl'],[1024,768,'fish-koi'],[768,1024,'bug-butterfly-0-42'],[844,390,'creature-ruler'],[667,375,'bug-stag-0-52'],[390,844,'bug-butterfly-0-42']]) {
    await p.setViewportSize({width,height})
    for(const key of keys){
      await p.evaluate(id=>window.__layout(id),key)
      await ready()
      await sleep(85)
      const layout=await p.evaluate(()=>{
        const rect=selector=>document.querySelector(selector).getBoundingClientRect()
        const c=rect('canvas'),control=rect('.fb-controls'),root=rect('.s-body')
        return {w:c.width,h:c.height,overlap:c.bottom>control.top+.01,clip:c.top<root.top-.01||c.bottom>root.bottom+.01}
      })
      data.layout.push({key,width,height,...layout})
      if(key===shot)await capture(key+'-'+width,true)
    }
  }
  for(const scene of data.layout) {
    assert.ok(scene.w>120&&scene.h>115)
    assert.ok(!scene.overlap&&!scene.clip)
  }
}
try {
  await p.goto(base+'/src/specimen/preview.html?qa=1',{waitUntil:'domcontentloaded'})
  await ready()
  const keys=await p.evaluate(()=>window.__specimen.keys)
  assert.equal(new Set(keys).size,12)
  if(mode==='panel')await details(keys)
  else if(mode==='delayed')await delayed()
  else if(mode==='collection'){await delayed();await collection()}
  else if(mode==='fit')await fit(keys)
  else if(mode==='repeat')await repeat(keys)
  else if(mode==='touch'||mode==='mouse')await interact()
  else await look(keys)
  assert.equal(data.errors.length,0)
}catch(e){
  process.exitCode=1
  data.error=e.stack;console.error(e.stack)
  await p.screenshot({path:dir+mode+'-failed.png'}).catch(()=>{})
}finally{
  data.finished=new Date()
  await writeFile(dir+mode+'.json',JSON.stringify(data,null,2))
  await browser.close()
}
