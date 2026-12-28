import { chromium } from 'playwright'
import {mkdir, writeFile} from 'node:fs/promises'
const host=process.env.GS2_URL||'http://127.0.0.1:5303'
const pass=process.argv.includes('--before')?'before':process.argv.includes('--after')?'after':''
const out=new URL('../evidence/town/'+(pass?pass+'/':''),import.meta.url)
await mkdir(out,{recursive:true})
const names=process.argv.slice(2)
const check=names.includes('verify')
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const issues=[]
  page.on('console',event=>{if(event.type()==='error')issues.push(event.text())})
  page.on('pageerror',err=>{issues.push(err.message); console.error(err.message.slice(0,410))})
  // 독립 캡처 도중 로컬 Vite 자동 새로고침으로 검수 장면이 초기화되는 현상을 막는다.
  await page.routeWebSocket(url=>url.host===new URL(host).host,()=>{})
  await page.goto(host+'/town/preview.html')
  await page.waitForFunction(()=>window.frame,undefined,{timeout:45000})
  const summary={browser:browser.version(),views:{}}
  summary.timings=await page.evaluate(()=>window.view.town.root.userData.timings)
  if(pass)console.log(JSON.stringify(summary.timings))
  if(check){
    const checks=await page.evaluate(()=>window.view.verify())
    const starts=checks.reports.filter(r=>r.from==='entrance').map(r=>[r.to,r.length,r.bends,r.ms])
    console.log(JSON.stringify({errors:checks.errors.slice(0,8),starts,ms:checks.elapsedMs,spaces:checks.spaces,follow:checks.follow.reduce((n,c)=>n+c.samples,0)}))
    await writeFile(new URL('walking.json',out),JSON.stringify(checks,null,2)+'\n')
    if(checks.errors.length)process.exitCode=1
  }
  const views={
    entrance:['entrance'],gate:['gate'],yard:['S'],life:['life'],quest:['quest'],battle:['battle'],
    playgrounds:['A7',125,66,14,false],campus:['S',120,53,24,false],
    Hanbit:['A7',189,32,26,false],Unjeong:['M',115,45,16,false],shops:['D',64,26,179,false],
    skyline:['W',470,45,29,false],bird:['W',620,89.99,0,false],
    school:[{x:24,z:1},21,33,23,false],street:[{x:57.7,z:-14},10,47,36,true],
    tower:[{x:-112,z:-36},13,43,45,true],trail:[{x:-61,z:9},8.5,48,45,true],
    apartment:[{x:-86,z:2},8.5,48,45,true],homeDoor:[{x:-66,z:-7},9,45,70,true],
    shopCorner:[{x:29,z:192},9.5,45,34,true],schoolFront:[{x:28,z:-.6},10,35,26,true],
    schoolSide:[{x:8,z:-1.55},9,44,38,true],roof:[{x:26,z:-12},48,61,24,false],
    cross:[{x:64.4,z:59.8},12,48,45,true],pitch:[{x:32,z:17},10,48,45,true]
  }
  for(let i=0;i<=4;i++){
    views['P'+i]=['P'+i]
    views['P'+i+'-all']=['P'+i,[12,16,30,25,22][i],53,[22,22,8,24,24][i],false]
  }
  for(const [name,args] of Object.entries(views)){
    if(names.length&&!names.includes(name)&&!names.includes('all'))continue
    const result=await page.evaluate(args=>window.view.show(...args),args)
    const png=await page.screenshot({type:'png'})
    await writeFile(new URL(name+'.png',out),png)
    summary.views[name]=result
    console.log(name,result.calls,result.triangles,result.constructionMs)
  }
  if(issues.length){
    console.log('브라우저 오류',issues.slice(0,2).map(s=>s.slice(0,1000)))
    process.exitCode=1
  }
  if(pass||!names.length||names.includes('all'))await writeFile(new URL('render.json',out),JSON.stringify({...summary,issues},null,2)+'\n')
}finally{await browser.close()}
