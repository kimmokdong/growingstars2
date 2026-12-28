import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const street=process.argv.includes('--neighborhood')
const target=new URL(street?'../evidence/renewal/devices/학교기기_한빛마을_성능측정.html':'../../학교기기_확장판_성능측정.html',import.meta.url)
const dest=fileURLToPath(new URL(street?'../evidence/renewal/hardware/':'../evidence/hardware/',import.meta.url))
const quick=process.argv.includes('--preview')
await mkdir(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true})
const result={browser:browser.version(),errors:[],outbound:[],checks:[],ok:false}
p.on('pageerror',e=>result.errors.push(e.message.slice(0,230)))
p.on('console',m=>{if(m.type()==='error')result.errors.push(m.text().slice(0,400))})
p.on('request',r=>{if(!/^(file:|data:|blob:)/.test(r.url()))result.outbound.push(r.url())})
p.on('websocket',ws=>result.outbound.push(ws.url()))
const check=(condition,label)=>{assert.ok(condition,label);result.checks.push(label);console.log(label)}
const shot=async name=>p.screenshot({path:dest+name+'.png'})
const scene=()=>p.locator('#number').getAttribute('data-scene')
const stable=async name=>{
 await p.waitForFunction(name=>document.getElementById('number').dataset.scene===name&&document.getElementById('rate').textContent!=='―',name,{timeout:27000})
}
const widthFits=async()=>p.evaluate(()=>{
 const a=document.querySelector('footer').getBoundingClientRect()
 const b=document.querySelector('aside').getBoundingClientRect()
 const c=document.querySelector('header').getBoundingClientRect()
 return document.documentElement.scrollWidth<=innerWidth&&a.left>=0&&a.right<=innerWidth&&c.right<=b.left
})
p.setDefaultTimeout(18000)
try{
 await p.context().setOffline(true)
 await p.goto(target.href)
 await p.waitForFunction(()=>!document.querySelector('#start').disabled||document.querySelector('#panel').open,undefined,{timeout:45000})
 if(await p.locator('#panel').isVisible())throw Error(await p.locator('#status').textContent())
 result.revision=await p.locator('meta[name=app-revision]').getAttribute('content')
 await stable('class')
 check(await p.locator('#number').textContent()==='24명 교실','네트워크를 끈 상태에서 24명 교실 초기화')
 await shot('pairs')
 for(const name of ['groups','single','u','pairs']){
   await p.selectOption('#layout',name)
   await p.waitForTimeout(250)
   if(name==='groups')await shot('groups')
 }
 await p.selectOption('#season','autumn')
 for(const id of ['yard','park','bridge','blocks']){
   await p.selectOption('#preview',id);await stable(id)
   await shot('autumn-'+id)
   check(await scene()===id&&await p.locator('#credit').isVisible(),id+' 가을 야외 미리보기와 지도 출처')
 }
 await p.selectOption('#season','spring')
 if(street){
   result.shops=[]
   for(const id of ['paper','eight']){
    await p.selectOption('#preview',id)
    await stable(id)
    const checks=[]
    for(let j=0;j<6;j++){
      await p.waitForTimeout(740)
      const info=await p.locator('#note').textContent()
      assert.ok(info.includes('화면 안 24명'),id+' 화면 밖 인원 확인 '+info)
      checks.push(Number(await p.locator('#rate').textContent()))
      if(j===5)await shot(id)
    }
    check(checks.every(x=>x>0),id+' 상가 미리보기 · 24명 화면 내 표시')
    result.shops.push({id,checks})
   }
 }
 await p.selectOption('#preview','class')
 await stable('class')
 await p.click('#report')
 await shot('guide')
 await p.click('#back')
 await p.click('#start')
 await stable('five')
 check(await p.locator('#number').textContent()==='5명 교실','5명 교실로 측정 시작')
 await p.setViewportSize({width:1024,height:768})
 await p.locator('#start:enabled').waitFor()
 check((await p.locator('#note').textContent()).includes('다시'),'창 크기 변경 시 측정 초기화')
 await p.click('#start');await p.click('#stop')
 check((await p.locator('#note').textContent()).includes('중단')&&!await p.locator('#save').isVisible(),'중단 시 불완전한 결과 비공개')
 await p.setViewportSize({width:2160,height:1260})
 await p.waitForFunction(()=>{
   const c=document.querySelector('#stage')
   return c.clientWidth===2160&&c.width>1350&&document.querySelector('#size').textContent===c.width+'×'+c.height
 })
 result.adaptive=await p.locator('#stage').evaluate(c=>({css:[c.clientWidth,c.clientHeight],resolution:[c.width,c.height]}))
 check(result.adaptive.resolution[0]<2160&&result.adaptive.resolution[1]<1260&&result.adaptive.resolution[0]>0,'큰 창에서 게임의 자동 해상도 상한 적용')
 for(const [width,height] of [[390,800],[768,1024],[1024,600]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(350)
   await shot('width-'+width)
   check(await widthFits(),width+'px에서 상단 정보와 하단 버튼 유지')
 }
 await p.setViewportSize({width:1366,height:768})
 await p.waitForTimeout(650)
 if(!quick){
   await p.click('#start')
   result.measuring=[]
   const t0=Date.now()
   for(const id of ['five','class','yard','park','bridge','blocks']){
     await stable(id)
     await p.waitForTimeout(4050)
     check(await scene()===id&&await p.locator('#stop').isVisible(),id+' 자동 진행')
     await shot(id)
     result.measuring.push(await p.evaluate(()=>{
       const c=document.querySelector('canvas')
       return {name:document.getElementById('number').textContent,rate:document.getElementById('rate').textContent,
        display:document.getElementById('size').textContent,resolution:c.width+'×'+c.height}
     }))
   }
   await p.locator('#table:visible').waitFor({timeout:25000})
   result.wallSeconds=(Date.now()-t0)/1000
   check(result.wallSeconds>=59,'준비 포함 약 60초 실시간 측정')
   await shot('summary')
   result.rows=await p.locator('#rows tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,c=>c.textContent)))
   check(result.rows.length===6&&result.rows.slice(1).every(c=>c[0].includes('24명')),'5명과 24명의 실내·외 여섯 구간 결과')
   check(result.measuring.every(v=>v.resolution===v.display&&Number(v.rate)>0),'캔버스 실제 해상도와 표시 해상도 대조')
   const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save')])
   await download.saveAs(dest+'sample.txt')
   result.text=await readFile(dest+'sample.txt','utf8')
   check(result.text.includes(result.revision)&&!/(?:\bs\d\d\b|한별|하늘|역할|Mozilla|WebGL)/.test(result.text),'예시 이름과 기기 식별 정보가 없는 결과 파일')
   const lines=result.text.split(/\r?\n/).filter(t=>t.includes('프레임 / '))
   check(lines.length===6,'저장한 6개 구간')
   for(const [j,line] of lines.entries()){
     const [name,fps,p95,slow,pixels,changes,people,calls,tris,distance,frames,seconds]=line.split(' / ')
     const row=result.rows[j]
     assert.deepEqual([name,fps,p95,slow,pixels],[row[0],row[1]+'fps','95% 간격 '+row[2],'33.5ms 초과 '+row[3],'내부 해상도 '+row[4]])
     assert.ok(parseFloat(seconds)>=8&&parseFloat(p95.slice(7))>0&&Math.abs(parseFloat(fps)-parseInt(frames)/parseFloat(seconds))<.07)
     assert.equal(people,j===0?'화면 안 최소 5명':'화면 안 최소 24명')
     assert.match(changes,/조정 \d+회/)
     assert.ok(parseFloat(calls.slice(7))>0&&parseFloat(tris.slice(7))>0)
     assert.ok(j<2?distance==='이동 0.0m':parseFloat(distance.slice(3))>2)
   }
   check(true,'화면 안 학생 수와 이동 거리, fps와 95백분위, 해상도, 내보낸 수치 대조')
   await p.setViewportSize({width:390,height:800})
   await shot('summary-narrow')
   check(await p.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'좁은 화면에서 표와 파일 저장 버튼 유지')
   await p.click('#back')
   await p.click('#report')
   check(await p.locator('#rows tr').count()===6,'창을 닫은 뒤 같은 측정 결과 다시 보기')
   await p.click('#back')
   await p.click('#start');await p.click('#stop');await p.click('#report')
   check(!await p.locator('#save').isVisible()&&(await p.locator('#rows tr').count()===0)&&
     (await p.locator('#title').textContent()).includes('어떨까요'),'재측정 중단 시 이전 결과와 안내 분리')
 }
 check(!result.outbound.length&&!result.errors.length,'오프라인 외부 요청·웹소켓·콘솔 오류 0건')
 result.ok=true
}catch(e){
 console.log(result.errors)
 if(result.text)console.log(result.text)
 await shot('failure')
 throw e
}finally{
 await browser.close()
 await writeFile(dest+(quick?'preview.json':'results.json'),JSON.stringify(result,null,2)+'\n')
}
