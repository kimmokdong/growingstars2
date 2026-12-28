const {root,path,save,read,fs,browserJob}=require('./common.cjs')
const {pathToFileURL,fileURLToPath}=require('node:url'),assert=require('node:assert/strict')
const local=f=>pathToFileURL(path.join(root,f)).href
const logs=[],errors=[],urls=new Set()
for(const item of JSON.parse(read('models/manifest.json'))){
 const glb=fs.readFileSync(path.join(root,item.file))
 assert.equal(glb.readUInt32LE(0),0x46546c67)
 assert.equal(glb.readUInt32LE(4),2);assert.equal(glb.readUInt32LE(8),glb.length)
 const g=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)))
 let tris=0
 for(const mesh of g.meshes)for(const p of mesh.primitives){
   const n=g.accessors[p.attributes.POSITION].count
   for(const name of ['NORMAL','TEXCOORD_0','COLOR_0'])assert.equal(g.accessors[p.attributes[name]].count,n)
   const num=p.indices===undefined?n:g.accessors[p.indices].count
   assert.equal(num%3,0);tris+=num/3
   if(p.indices!==undefined)assert.ok(g.accessors[p.indices].max[0]<n)
 }
 assert.equal(tris,item.conv)
 assert.ok(g.images.every(i=>i.uri==null&&i.bufferView!=null))
 if(item.kind==='tree')assert.ok(g.materials.some(m=>m.alphaMode==='MASK'))
}
logs.push('독립 경량 GLB 8종 구조 및 삼각형 수·내장 텍스처 검사')
function monitor(page){
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,150))})
 page.on('request',req=>{if(/^https?:/i.test(req.url()))urls.add(req.url())})
}
async function capture(page,name){save('test/'+name+'.png',await page.screenshot())}
const wait=(page,k,v)=>page.waitForFunction(([k,v])=>!!window.art&&art.snapshot()[k]===v&&!art.snapshot().busy,[k,v],{timeout:10000})
const state=page=>page.evaluate(()=>art.snapshot())
const load=async p=>{monitor(p);await p.goto(local('index.html'));await p.waitForFunction(()=>!!window.art,null,{timeout:15000})}
async function layout(p){
 const out=await p.evaluate(()=>{
   const els=['brand','mode','tools','places','zooms','caption'].map(i=>document.getElementById(i)).filter(e=>e.offsetWidth)
   const reports=[]
   els.forEach((e,i)=>{
    const b=e.getBoundingClientRect()
    if(b.left<-.1||b.right>innerWidth+.1||b.top<0||b.bottom>innerHeight)reports.push('화면밖 '+e.id)
    for(const e2 of els.slice(i+1)){
     const c=e2.getBoundingClientRect()
     if(Math.min(b.right,c.right)>Math.max(b.left,c.left)&&Math.min(b.bottom,c.bottom)>Math.max(b.top,c.top))reports.push('겹침 '+e.id+' '+e2.id)
    }
   })
   return reports
 })
 if(out.length)errors.push([p.viewportSize(),out])
}
browserJob(async(page,browser)=>{
 await load(page)
 const initial=await state(page);assert.equal(initial.mode,'d')
 for(const [key,m]of [['1','raw'],['2','plain'],['3','d']]){
  await page.keyboard.press(key);await wait(page,'mode',m)
  assert.deepEqual((await state(page)).focus,initial.focus)
 }
 logs.push('숫자키 1·2·3 전환과 동일 시점 유지')
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(140);await page.keyboard.up('ArrowRight')
 assert.notEqual((await state(page)).focus[0],initial.focus[0])
 await page.keyboard.press('r')
 await page.mouse.move(300,322);await page.mouse.down();await page.mouse.move(580,350,{steps:7});await page.mouse.up()
 assert.notEqual((await state(page)).focus[0],initial.focus[0])
 await page.mouse.wheel(0,-140);await page.waitForFunction(()=>art.snapshot().zoom>1)
 await page.keyboard.press('r')
 await page.keyboard.press('f');await wait(page,'stats',true)
 await page.keyboard.press('h');await wait(page,'photo',true)
 await page.mouse.click(400,420);await wait(page,'photo',false)
 await page.keyboard.press('l');await wait(page,'width',960)
 await page.keyboard.press('l');await wait(page,'width',1280)
 logs.push('방향키·드래그·휠·시점 복귀·통계·화면 정리·저해상도 전환')
 await page.locator('#power').click();await wait(page,'width',960)
 await page.locator('#power').click();await wait(page,'width',1280)
 const origin=await state(page)
 await page.locator('#compare').click()
 await wait(page,'people',24)
 await page.waitForFunction(()=>document.querySelector('#summary').textContent.includes('평균 FPS')&&!document.querySelector('#ui').classList.contains('testing'),null,{timeout:27000})
 const restored=await state(page)
 assert.equal(restored.view,origin.view);assert.equal(restored.mode,origin.mode);assert.equal(restored.zoom,origin.zoom)
 assert.deepEqual(restored.focus,origin.focus)
 console.log(await page.locator('#summary').innerText())
 await capture(page,'local-check')
 await page.locator('#compare').click();await wait(page,'people',24)
 await page.keyboard.press('Escape')
 await page.waitForFunction(()=>!document.querySelector('#ui').classList.contains('testing') && document.querySelector('#summary').textContent.includes('중단'))
 logs.push('24명 자동 비교 6회 완료 및 원래 시점 복귀·취소·절전 버튼')
 for(const view of ['bank','trail','study','school','class']){
  await page.locator('[data-view='+view+']').click();await wait(page,'view',view)
  const snapshot=await state(page)
  if(view==='class')assert.equal(snapshot.people,24)
 }
 await page.waitForTimeout(860)
 await capture(page,'24-students')
 await page.locator('#meter').click()
 for(const [width,height]of [[1366,768],[1280,720],[1024,768],[820,600],[768,1024],[667,375],[390,844],[360,780]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(60);await layout(page)
 }
 logs.push('5개 시점과 8개 화면 크기에서 조작 패널 배치 확인')
 const tab=await browser.newPage({hasTouch:true,isMobile:true,offline:true,viewport:{width:1024,height:768}})
 await load(tab)
 await tab.locator('button[data-mode=raw]').tap();await wait(tab,'mode','raw')
 await tab.locator('button[data-mode=d]').tap();await wait(tab,'mode','d')
 await tab.locator('button[data-view=class]').tap();await wait(tab,'people',24)
 await capture(tab,'touch-1024')
 const t0=await state(tab),tc=await tab.context().newCDPSession(tab)
 const touch=(type,pts)=>tc.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))})
 await touch('touchStart',[[375,388]]);await touch('touchMove',[[480,360]]);await touch('touchEnd',[])
 await tab.waitForTimeout(80);assert.notEqual((await state(tab)).focus[0],t0.focus[0])
 await touch('touchStart',[[420,360],[620,360]])
 await touch('touchMove',[[350,360],[690,360]])
 await touch('touchEnd',[])
 await tab.waitForTimeout(90);assert.ok((await state(tab)).zoom>1.1)
 await tab.locator('#reset').tap()
 logs.push('가상 태블릿 1024×768에서 터치 전환·드래그·두 손가락 확대와 24명 표시')
 await tab.close()
 await page.setViewportSize({width:1440,height:980})
 await page.locator('#tools a').click()
 await page.waitForURL(local('catalog.html'))
 await page.waitForSelector('#extra article')
 const images=()=>page.evaluate(async()=>{await Promise.all([...document.images].map(im=>im.decode()));return document.images.length})
 assert.equal(await images(),30)
 await capture(page,'catalog-start')
 const files=await page.evaluate(()=>[...document.querySelectorAll('a[href]')].map(a=>a.href))
 for(const f of files){
  const u=new URL(f)
  assert.equal(u.protocol,'file:');u.hash=''
  assert.ok(fs.existsSync(fileURLToPath(u)),u.href)
 }
 for(const m of ['raw','plain','d']){
   await page.locator('[data-t='+m+']').click();await images()
   assert.equal(await page.locator('#selected article').count(),8)
 }
 for(const v of ['bank','trail','study','class']){
   await page.locator('[data-v='+v+']').click()
   for(const m of ['plain','raw']){
     await page.locator('[data-b='+m+']').click();await images()
     assert.ok((await page.locator('#before').getAttribute('src')).endsWith(v+'-'+m+'.png'))
   }
 }
 await page.locator('#drag').focus();await page.keyboard.press('ArrowRight');assert.equal(await page.locator('#drag').inputValue(),'43')
 let seen=0
 for(const g of [0,1,2,3]){
   await page.locator('[data-g="'+g+'"]').click();await images()
   seen+=await page.locator('#extra article').count()
 }
 assert.equal(seen,20)
 await page.locator('[data-g="-1"]').click();await images()
 await page.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';document.querySelector('#core').scrollIntoView()})
 await capture(page,'selected')
 await page.evaluate(()=>document.querySelector('#candidates').scrollIntoView())
 await capture(page,'extras')
 for(const width of [1024,768,390,360]){
   await page.setViewportSize({width,height:812})
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'도감 가로 폭 '+width)
 }
 logs.push('도감의 로컬 링크 '+files.length+'개, 미리보기 30개, 비교 슬라이더·시점·범주 필터')
 assert.equal(urls.size,0,'외부 HTTP 요청');logs.push('오프라인 파일로 구동, 외부 HTTP 요청 없음')
 save('test/verification.json',JSON.stringify({logs,errors,network:[...urls]},null,2))
 console.log({logs,errors})
 assert.equal(errors.length,0)
}).catch(e=>{console.log('확인 필요',e.message.slice(0,540),logs,errors);process.exitCode=1})
