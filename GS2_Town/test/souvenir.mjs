import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {harness,btn,quick,teacher,reset,read,delay,walk,waitState} from './driver.mjs'
import {reach} from './routes.mjs'
const h=await harness('souvenir')
const {open,shot,state,save}=h
const report={checks:[],responsive:[],downloads:[],resources:[],places:[]}
let p
const lens='canvas[data-shot-view]'
const ready=async id=>p.locator(lens+'[data-view="'+id+'"]').waitFor({timeout:22000})
const keyButton=async id=>{
  const locator=p.locator('[data-pick="'+id+'"]:visible')
  await locator.waitFor()
  for(let i=0;i<23;i++){
    if(await locator.evaluate(b=>document.activeElement===b)){await p.keyboard.press('Enter');return}
    await p.keyboard.press('Tab')
  }
  throw Error(id+' 버튼 접근 불가')
}
const mark=s=>{report.checks.push(s);console.log(s)}
const control=(k,touch=false)=>p.locator('[data-shot="'+k+'"]')[touch?'tap':'click']()
const layout=async(stage,width,height)=>{
 await p.setViewportSize({width,height})
 await shot(p,stage+'-'+width,280)
 const metrics=await p.locator('.snap-layout').evaluate(el=>{
   const nodes=['#s-panel','.s-body','.snap-window','.snap-palette','.snap-place','.snap-poses','.snap-tune']
   const overflow=nodes.map(v=>[v,document.querySelector(v)]).filter(([,e])=>e?.clientHeight).map(([v,e])=>[v,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])
   const buttons=Array.from(el.querySelectorAll('button')).filter(b=>b.offsetWidth&&!b.disabled)
   const hidden=buttons.filter(b=>{const r=b.getBoundingClientRect();return !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}).map(b=>b.dataset.shot)
   const view=el.querySelector('canvas').getBoundingClientRect()
   return {width:innerWidth,height:innerHeight,overflow,hidden,buttons:buttons.length,w:view.width,h:view.height}
 })
 report.responsive.push({stage,...metrics})
 if(metrics.hidden.length||metrics.overflow.some(([s,x,y])=>x>2||y>2))console.log('배치',metrics)
}
try{
 const t=await open('teacher')
 await reset(t)
 const tv=await open('tv')
 p=await open('student','',{hasTouch:true,acceptDownloads:true})
 await quick(p)
 const start=await read(p),events=h.calls.length
 await p.keyboard.press('i');await keyButton('souvenir')
 await ready('entrance')
 assert.equal((await read(p)).paused,true)
 assert.equal(await p.locator('[data-shot="next"]').count(),0)
 await p.locator(lens).focus()
 await p.keyboard.press('ArrowRight')
 await p.locator(lens+'[data-turn="20"]').waitFor()
 await p.keyboard.press('Home')
 await p.locator(lens+'[data-turn="0"]').waitFor()
 for(const [w,z] of [[1366,768],[1280,720],[1024,768],[768,1024],[844,390],[390,844],[360,740]])await layout('frame',w,z)
 await p.setViewportSize({width:1280,height:720})
 for(const mood of ['smile','wave','cheer','hello']){
    await control(mood,true)
    await p.locator(lens+'[data-mood="'+mood+'"]').waitFor()
    await shot(p,'pose-'+mood)
 }
 const cdp=await p.context().newCDPSession(p)
 const {x,y,width,height}=await p.locator(lens).boundingBox()
 const point={x:x+width*.38,y:y+height*.52,id:1,radiusX:4,radiusY:4}
 const touch=(type,v=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:v})
 await touch('touchStart',[point])
 await touch('touchMove',[{...point,x:point.x+54}])
 await p.locator(lens+'[width="640"][height="400"]').waitFor()
 await shot(p,'turning',60)
 await touch('touchEnd')
 await p.locator(lens+'[width="1280"][height="800"]').waitFor()
 await delay(450)
 assert.ok(+(await p.locator(lens).getAttribute('data-turn'))>8)
 await control('reset',true)
 await control('mirror',true)
 await control('distance',true);await shot(p,'near')
 await p.locator(lens).focus();await p.keyboard.press('Space')
 await p.locator('.snap-done').waitFor()
 for(const [w,z] of [[1366,768],[1024,768],[768,1024],[844,390],[390,844]])await layout('taken',w,z)
 await p.setViewportSize({width:1280,height:720})
 const download=p.waitForEvent('download')
 await control('download')
 const card=await download
 const path=h.out+'/my-card.png'
 await card.saveAs(path)
 const buf=await readFile(path)
 assert.deepEqual([buf.readUInt32BE(16),buf.readUInt32BE(20)],[1344,936])
 assert.ok(buf.length>90000)
 report.downloads.push([card.suggestedFilename(),buf.length])
 await control('again');await btn(p,'close');await waitState(p,q=>q.unlocked)
 mark('기념사진 키보드 선택, 터치 회전, 네 포즈, 근접, 기기 안에 1344×936 PNG 저장')
 for(let j=0;j<6;j++){
   await p.keyboard.press('i');await btn(p,'souvenir');await ready('entrance')
   await p.keyboard.press('Escape')
   await btn(p,'close')
   await delay(185)
   const q=await read(p)
   report.resources.push([q.stats.geo,q.stats.textures])
 }
 assert.deepEqual(report.resources.at(-1),report.resources.at(-3))
 const q=await read(p)
 assert.equal(q.hero.x,start.hero.x)
 assert.equal(q.hero.z,start.hero.z)
 assert.equal(q.zone,start.zone)
 assert.equal(h.calls.length,events)
 assert.deepEqual((await state('tv')).shares,[])
 mark('여섯 차례 사진을 다시 열어도 자원·좌표·전시·서버 명령 불변')
 if(!process.argv.includes('--short')){
   await reach(p,'P9')
   const clue=await waitState(p,v=>v.trail&&!v.path.length)
   await walk(p,clue.trail,1.14,8600);await waitState(p,v=>v.point==='P9')
   await p.keyboard.press('e')
   await p.locator('#s-receipt').waitFor({timeout:10000})
   assert.equal((await p.evaluate(()=>window.__gs2.read())).paused,false)
   await p.keyboard.press('r')
   await waitState(p,v=>v.photos.includes('P9')&&v.paused,8200)
   const seen=await state('student')
   await btn(p,'souvenir:P9');await ready('P9')
   await control('wave');await shot(p,'library')
   await control('prev');await ready('entrance')
   await control('next');await ready('P9')
   await teacher(t,'settings')
   await t.locator('[data-do="season"][data-val="winter"]').click()
   await waitState(p,q=>q.season==='winter')
   await shot(p,'winter')
   await t.keyboard.press('Escape')
   await btn(p,'close');await waitState(p,q=>q.unlocked)
   const end=await state('student')
   assert.deepEqual(end.me.photos,seen.me.photos);assert.deepEqual(end.me.bag,seen.me.bag)
   assert.deepEqual((await state('tv')).shares,[])
   await p.keyboard.press('i');await btn(p,'album');await btn(p,'photo:P9')
   await btn(p,'souvenir:P9');await ready('P9')
   await control('cheer',true);await control('take',true)
   await shot(p,'winter-postcard')
   report.places=['entrance','P9']
   mark('도서관 발견, 사진 장소 전환, 실시간 계절, 원래 탐험 엽서와 공유 유지, 앨범에서 재촬영')
 }else{
   await p.keyboard.press('i');await btn(p,'souvenir');await ready('entrance')
 }
 await teacher(t,'recall')
 await waitState(p,q=>q.mode==='recall')
 assert.equal(await p.locator(lens).count(),0)
 await shot(p,'recall')
 await waitState(p,q=>q.mode==='lesson'&&q.zone==='class'&&q.unlocked,14000)
 await shot(p,'class')
 assert.equal((await state('tv')).shares.length,0)
 mark('교사 복귀 신호 즉시 촬영 해제 및 정리 시간 뒤 내 자리 복귀')
 assert.deepEqual(h.errors,[])
 assert.ok(report.responsive.every(q=>!q.hidden.length&&q.overflow.every(([,x,y])=>x<=2&&y<=2)),'화면 배치 확인')
 report.passed=true
} catch(e){
 if(p)await shot(p,'issue').catch(()=>{})
 throw e
}finally{await save('results',report);await h.close()}
