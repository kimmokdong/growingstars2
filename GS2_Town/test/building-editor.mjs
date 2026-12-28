// 교사용 건물 지도와 활동 구역 편집을 실제 Chrome에서 확인한다. 저장은 시험용 서버와 임시 파일에만 한다.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {mkdir,writeFile,readFile,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const at=p=>fileURLToPath(new URL(p,import.meta.url))
const out=at('../evidence/field01/editor/')
await mkdir(out,{recursive:true})
const layoutFile=out+'field-edits.json'
await rm(layoutFile,{force:true})
const srv=spawn(process.execPath,[at('../server/main.mjs')],{cwd:at('..'),env:{...process.env,GS2_PORT:'0',GS2_FIELD_FILE:layoutFile},windowsHide:true})
let info='';srv.stdout.on('data',b=>info+=b)
const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[],external=[]
try{
 for(let i=0;i<150&&!/127\.0\.0\.1:\d+/.test(info);i++)await new Promise(r=>setTimeout(r,100))
 const base=info.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];assert.ok(base,'시험용 서버')
 const open=async(url,which,options)=>{
  const p=await (await browser.newContext({acceptDownloads:true,...options})).newPage()
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>errors.push(which+' '+e.message))
  p.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('file:')&&!r.url().startsWith('blob:'))external.push(r.url().slice(0,60))})
  await p.goto(url);await p.waitForTimeout(340)
  await p.screenshot({path:out+which+'.png'})
  return p
 }
 const act=(p,a)=>p.locator('[data-act="'+a+'"]:visible').first().click()
 const spot=(p,xy)=>p.evaluate(xy=>{const [x,y]=toScreen(xy),r=map.getBoundingClientRect();return [x+r.left,y+r.top]},xy)
 const drag=async(p,a,b)=>{await p.mouse.move(...await spot(p,a));const to=await spot(p,b);await p.mouse.down();await p.mouse.move(...to,{steps:8});await p.mouse.up()}
 const field=(p,k)=>p.locator('[data-f="'+k+'"]')

 // 1. 건물: 파일로 직접 열어 고치고, 네모 상자를 놓고, 내보내고, 다른 화면에서 불러온다.
 const file=new URL('../public/building-map.html',import.meta.url).href
 const p=await open(file,'desktop',{viewport:{width:1440,height:900}})
 const total=await p.evaluate(()=>data.buildings.length)
 const target=await p.evaluate(()=>{const b=data.buildings.find(b=>b.number&&b.name.includes('한빛마을'));select(b.id,false);return b.id})
 await field(p,'levels').fill('17');await field(p,'note').fill('가상 검수 <script> & 출입구')
 await act(p,'done');await p.reload()
 assert.ok((await p.locator('#progress').textContent()).includes('1 / '+total),'새로 고친 뒤에도 확인한 건물이 남는다')
 assert.deepEqual(await p.evaluate(id=>{const b=byId.get(id);return [b.levels,b.note]},target),[17,'가상 검수 <script> & 출입구'])
 await act(p,'home');await act(p,'draw')
 const first=await p.evaluate(()=>({...box}))
 await drag(p,[first.x,first.z],[first.x+6,first.z+4])
 const moved=await p.evaluate(()=>({...box}))
 assert.ok(Math.hypot(moved.x-first.x-6,moved.z-first.z-4)<.6,'상자를 끌어 옮긴다')
 await p.screenshot({path:out+'box.png'})
 await act(p,'finish');await field(p,'name').fill('검수용 추가 건물')
 await act(p,'add');await p.locator('[data-s="name"]').first().fill('시범 문구점')
 assert.equal(await p.evaluate(()=>rows.length),total+1)
 const saving=p.waitForEvent('download');await act(p,'save');await act(p,'export')
 await (await saving).saveAs(out+'test-edits.json')
 const saved=JSON.parse(await readFile(out+'test-edits.json','utf8'))
 assert.equal(Object.keys(saved.edits).length,2)

 // 2. 태블릿에서 불러오기, 실행 취소와 다시 실행, 잘못된 파일 거부
 const tablet=await open(file,'tablet',{viewport:{width:1024,height:768},hasTouch:true,isMobile:true})
 await tablet.locator('#file').setInputFiles(out+'test-edits.json')
 await tablet.locator('button[data-act="merge"]').tap()
 const count=()=>tablet.evaluate(()=>rows.length)
 assert.equal(await count(),total+1)
 await tablet.locator('button[data-act="undo"]').tap();assert.equal(await count(),total)
 await tablet.locator('button[data-act="redo"]').tap();assert.equal(await count(),total+1)
 await tablet.locator('#file').setInputFiles({name:'malformed.json',mimeType:'application/json',buffer:Buffer.from('{"edits":{}}')})
 await tablet.waitForSelector('#modal[open]')
 assert.ok((await tablet.locator('#modalTitle').innerText()).includes('못했어요'));assert.equal(await count(),total+1)

 // 3. 휴대전화 폭
 const small=await open(file,'phone',{viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const height=()=>small.locator('#map').evaluate(c=>c.clientHeight),before=await height()
 await small.locator('#grip').tap();await small.waitForTimeout(130);assert.ok(await height()>before)

 // 4. 활동 구역: 서버에서 불러와 끌어 옮기고 저장하면 그 반의 배치가 바뀐다.
 const layout=async()=>(await fetch(base+'/api/field/layout?as=teacher&room=test')).json()
 const url=base+'/building-map.html?layer=field&room=test'
 const z=await open(url,'field',{viewport:{width:1440,height:900}})
 await z.waitForFunction(()=>inField&&fieldData)
 const arena=(await layout()).layout.arenas[0]
 await z.evaluate(id=>selectField(id),arena.id)
 const mid=arena.xy.reduce((a,q)=>[a[0]+q[0]/arena.xy.length,a[1]+q[1]/arena.xy.length],[0,0])
 await drag(z,mid,[mid[0]-1,mid[1]])
 await z.locator('#fieldName').fill('시험 마당')
 await z.screenshot({path:out+'field-moved.png'})
 await act(z,'applyField');await z.waitForFunction(()=>!fieldBusy&&(fieldError||!fieldDraft))
 assert.equal(await z.evaluate(()=>fieldError?.text??null),null)
 const now=(await layout()).layout.arenas.find(a=>a.id===arena.id)
 assert.equal(now.name,'시험 마당');assert.ok(Math.abs(now.xy[0][0]-arena.xy[0][0]+1)<.2,'경기장이 1m 옮겨졌다')
 // 게임 동네 안이면 건물 지도의 테두리 밖에도 활동 구역을 그릴 수 있어야 한다.
 const outside=await z.evaluate(()=>{for(let r=850;r>300;r-=10)for(let a=0;a<360;a+=3){const q=[r*Math.cos(a*Math.PI/180),r*Math.sin(a*Math.PI/180)];if(!inBounds(q)&&!inBounds([q[0]+12,q[1]+12]))return q}})
 if(outside){
  const n=await z.evaluate(()=>layout().areas.length)
  await act(z,'newArea');await z.evaluate(([x,y])=>{cx=x+6;cz=y+6;scale=12;paint()},outside)
  for(const [x,y] of [[0,0],[12,0],[12,12],[0,12]])await z.mouse.click(...await spot(z,[outside[0]+x,outside[1]+y]))
  await act(z,'finish');assert.equal(await z.evaluate(()=>layout().areas.length),n+1,'테두리 밖 구역 그리기')
 }
 // 동네 밖 경기장은 서버가 거절하고 이유를 보여 준다. 서버 배치는 그대로다.
 await z.evaluate(id=>{selectField(id);const e=currentField();changeField(e,fieldMove(e,-1,0,880))},arena.id)
 await act(z,'applyField');await z.waitForFunction(()=>!fieldBusy&&fieldError)
 assert.match(await z.evaluate(()=>fieldError.text),/[가-힣]/)
 assert.deepEqual((await layout()).layout.arenas.find(a=>a.id===arena.id),now)
 await act(z,'layer');assert.equal(await z.evaluate(()=>inField),false)
 assert.equal(await z.locator('#map').getAttribute('aria-label'),await p.locator('#map').getAttribute('aria-label'))
 // 학생 주소로는 활동 배치를 열 수 없다.
 const pupil=await open(url+'&as=student','pupil',{viewport:{width:1024,height:768}})
 assert.equal(await pupil.evaluate(()=>!!fieldData),false)

 assert.deepEqual(external,[]);assert.deepEqual(errors,[])
 const result={version:browser.version(),views:5,buildings:total,after:total+1,arena:now.xy,outside:!!outside,errors,external}
 await writeFile(out+'results.json',JSON.stringify(result,null,2)+'\n')
 console.log(result)
}finally{await browser.close();srv.kill();await rm(layoutFile,{force:true})}
