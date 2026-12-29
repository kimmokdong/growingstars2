// 개발 서버의 조경 인스턴스가 결정되는 지점에서 실제 배치 좌표와 모형 바닥을 읽는다.
// 검수 창 한 곳만 계측하며 패키지에 검수용 코드를 추가하지 않는다.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
const dir=await mkdtemp(join(tmpdir(),'gs2-plant-survey-'))
const server=spawn(process.execPath,['server/main.mjs','--dev'],{windowsHide:true,env:{...process.env,GS2_PORT:'0',GS2_STARS_FILE:join(dir,'class.json')}})
let browser
try{
 const base=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('개발 서버 응답 시간 초과')),20000)
  server.stderr.on('data',b=>console.error(String(b).slice(-250)))
  server.stdout.on('data',b=>{
   const url=String(b).match(/http:\/\/127\.0\.0\.1:\d+/)
   if(url){clearTimeout(timer);resolve(url[0])}
  })
 })
 browser=await chromium.launch({channel:'chrome'})
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400))})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,250))})
 await page.route(/\/src\/town\/environment\.ts(\?|$)/,async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace(/cells\.add\(count\+\+,\s*m\)/,match=>[
   'if(!count)model.computeBoundingBox();',
   '(window.plotSurvey??=[]).push([kind,x,z,m.elements[13]+model.boundingBox.min.y*k-riseAt(x,z),angle,k]);',
   match].join('\n'))
  await route.fulfill({response,body})
 })
 await page.goto(base+'/student?room=stars&exportGround=1')
 await page.getByRole('button',{name:'체험 이어하기'}).click()
 await page.waitForFunction(()=>window.__starsProps?.length>10000,null,{timeout:45000}).catch(async e=>{
  console.error(await page.evaluate(()=>[document.body.innerText.slice(-240),window.plotSurvey?.length]))
  throw e
 })
 assert.deepEqual(errors,[])
 const results=await page.evaluate(()=>{
  const rows=window.plotSurvey
  if(!rows?.length)throw Error('조경 배치 계측 지점 확인 필요')
  const byKind={},floating=[],duplicates=[],centres=new Map(),nearby=[],cells=new Map()
  for(const [kind,x,z,bottom,angle,k] of rows){
   byKind[kind]=(byKind[kind]??0)+1
   const id=[kind,x,z,angle,k].join('/')
   if(centres.has(id))duplicates.push(id)
   centres.set(id,true)
   if(kind!=='lotus'&&bottom>.10)floating.push({kind,x,z,bottom})
   // 회전이 다른 시설물이 같은 위치에 있는지도 확인한다. 군락 식재와 수면은 제외.
   if(!['light','lantern','bench','car','truck','van','tea','bike','shade','rest','planter','market'].includes(kind))continue
   const i=Math.floor(x),j=Math.floor(z)
   for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)
    for(const other of cells.get(u+','+v)??[])if(Math.hypot(other.x-x,other.z-z)<.35)nearby.push([{kind,x,z},other])
   const key=i+','+j
   if(!cells.has(key))cells.set(key,[])
   cells.get(key).push({kind,x,z})
  }
  return {total:rows.length,byKind,floating,duplicates,nearby}
 })
 await mkdir('evidence/school-plot',{recursive:true})
 await writeFile('evidence/school-plot/ground.json',JSON.stringify(results,null,2))
 for(const [k,v] of Object.entries(results))console.log(k,Array.isArray(v)?[v.length,...v.slice(0,2)]:v)
}finally{await browser?.close();server.kill()}
