import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {districts} from '../src/field/shared/districts.ts'
const school=process.argv.includes('--school')
const street=process.argv.includes('--neighborhood')
if(school&&street)throw Error('측정판을 하나만 선택해 주세요.')
const target=new URL(school?'../../학교기기_운정초새암_성능측정.html':
 street?'../evidence/renewal/devices/학교기기_한빛마을_성능측정.html':'../../학교기기_확장판_성능측정.html',import.meta.url)
const dest=fileURLToPath(new URL(school?'../evidence/hardware-school/':street?'../evidence/renewal/hardware/':'../evidence/hardware/',import.meta.url))
const outdoors=school?['yard','shops','road','brook','estate','crowd','insects','battle','foes']:['yard','park','bridge','blocks']
const ids=['five','class',...outdoors]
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
async function background(id,png){
 const ratio=await p.evaluate(async data=>{
   const image=new Image()
   image.src='data:image/png;base64,'+data
   await image.decode()
   const {width,height}=image
   const ctx=new OffscreenCanvas(width,height).getContext('2d')
   ctx.drawImage(image,0,0)
   const pixels=ctx.getImageData(0,0,width,height).data
   let count=0
   // 배경색 0xc4dfea의 각 채널에서 3 이내인 픽셀을 센다.
   for(let i=0;i<pixels.length;i+=4){
     if(Math.abs(pixels[i]-196)<=3&&Math.abs(pixels[i+1]-223)<=3&&Math.abs(pixels[i+2]-234)<=3)count++
   }
   return count/(width*height)
 },png.toString('base64'))
 result.background[id]=ratio
 check(ratio<=.001,id+' 배경색 '+(ratio*100).toFixed(4)+'%')
}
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
 if(school){
   const data=await p.locator('#stage').evaluate(el=>({...el.dataset}))
   check(data.full==='true','운정 전체 지도 활성화')
   const closed=data.closed.split(',')
   assert.deepEqual(closed,districts.filter(d=>d.id!=='school'&&d.id!=='saeam').map(d=>d.id))
   check(closed.length===5&&['schoolOpen','forestOpen','parkOpen','hillClosed','lakeClosed'].every(k=>data[k]==='true'),
    '5개 구역 닫힘 · 운정초, 새암 숲, 한빛공원 개방 · 오름공원과 호수공원 출입 제한')
   check((await p.title()).includes('운정초·새암 구역')&&await p.locator('#meter span').count()===11,'학교판 제목과 진행 막대')
 }
 await shot('pairs')
 for(const name of ['groups','single','u','pairs']){
   await p.selectOption('#layout',name)
   await p.waitForTimeout(250)
   if(name==='groups')await shot('groups')
 }
 if(!school)await p.selectOption('#season','autumn')
 for(const id of outdoors){
   await p.selectOption('#preview',id);await stable(id)
   if(id==='road'){
    await p.locator('#stage[data-moving=true]').waitFor({state:'attached'})
    check(await scene()==='road','학교 앞 큰길에서 화면 안 차량 이동')
   }
   await shot((school?'spring-':'autumn-')+id)
   check(await scene()===id&&await p.locator('#credit').isVisible(),id+' 야외 미리보기와 지도 출처')
 }
 if(!school)await p.selectOption('#season','spring')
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
   if(school)result.background={}
   const t0=Date.now()
   for(const id of ids){
     await stable(id)
     await p.waitForTimeout(4050)
     check(await scene()===id&&await p.locator('#stop').isVisible(),id+' 자동 진행')
     if(id==='road')check(await p.locator('#stage').getAttribute('data-moving')==='true','자동 측정 중 화면 안 차량 이동')
     if(school&&['insects','battle','foes'].includes(id)){
       if(id==='foes')await p.locator('#stage[data-phases*="shock"]').waitFor({state:'attached',timeout:4500})
       const data=await p.locator('#stage').evaluate(el=>({...el.dataset}))
       check(data.activity==='true',id+' 화면 안 움직임')
       if(id==='battle')check(+data.skills>0&&+data.attacks>0,'한빛 숲길에서 공격과 기술 사용')
       if(id==='foes')check(['signal','rush','shock'].every(phase=>data.phases.split(',').includes(phase)),'새암 숲에서 예고·돌진·충격 고리 '+data.phases)
     }
     const png=await shot(id)
     if(school&&outdoors.includes(id))await background(id,png)
     result.measuring.push(await p.evaluate(()=>{
       const c=document.querySelector('canvas')
       return {name:document.getElementById('number').textContent,rate:document.getElementById('rate').textContent,
        display:document.getElementById('size').textContent,resolution:c.width+'×'+c.height}
     }))
   }
   await p.locator('#table:visible').waitFor({timeout:25000})
   result.wallSeconds=(Date.now()-t0)/1000
   check(result.wallSeconds>=ids.length*10-1,'준비 포함 약 '+ids.length*10+'초 실시간 측정')
   await shot('summary')
   result.rows=await p.locator('#rows tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,c=>c.textContent)))
   check(result.rows.length===ids.length&&result.rows.slice(1).every(c=>c[0].includes('24명')),'5명과 24명의 실내·외 '+ids.length+'구간 결과')
   check(result.measuring.every(v=>v.resolution===v.display&&Number(v.rate)>0),'캔버스 실제 해상도와 표시 해상도 대조')
   const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save')])
   await download.saveAs(dest+'sample.txt')
   result.text=await readFile(dest+'sample.txt','utf8')
   if(school){
    assert.equal(download.suggestedFilename(),'그로잉스타즈2_운정초새암_기기측정.txt')
    assert.equal(result.text.replace(/^\ufeff/,'').split(/\r?\n/)[0],'그로잉스타즈 2 · 운정초·새암 구역 · 오프라인 학교 기기 측정')
    const load=result.text.split(/\r?\n/).find(line=>line.startsWith('전체 지도 준비 '))
    const memory=await p.evaluate(()=>!!performance.memory)
    assert.match(load,/^전체 지도 준비 \d+\.\d+초 · 최장 프레임 \d+\.\d+초( · JS 메모리 \d+\.\d+MB)?$/)
    assert.equal(load.includes('JS 메모리'),memory)
    check((await p.locator('#metadata').innerText()).includes(load),'전체 지도 준비 시간과 최장 프레임, 지원 기기의 JS 메모리 대조')
   }
   check(result.text.includes(result.revision)&&!/(?:\bs\d\d\b|한별|하늘|역할|Mozilla|WebGL)/.test(result.text),'예시 이름과 기기 식별 정보가 없는 결과 파일')
   const lines=result.text.split(/\r?\n/).filter(t=>t.includes('프레임 / '))
   check(lines.length===ids.length,'저장한 '+ids.length+'개 구간')
   for(const [j,line] of lines.entries()){
     const [name,fps,p95,slow,pixels,changes,people,calls,tris,distance,frames,seconds]=line.split(' / ')
     const row=result.rows[j]
     assert.deepEqual([name,fps,p95,slow,pixels],[row[0],row[1]+'fps','95% 간격 '+row[2],'33.5ms 초과 '+row[3],'내부 해상도 '+row[4]])
     assert.ok(parseFloat(seconds)>=8&&parseFloat(p95.slice(7))>0&&Math.abs(parseFloat(fps)-parseInt(frames)/parseFloat(seconds))<.07)
     assert.equal(people,j===0?'화면 안 최소 5명':'화면 안 최소 24명')
     assert.match(changes,/조정 \d+회/)
     assert.ok(parseFloat(calls.slice(7))>0&&parseFloat(tris.slice(7))>0)
     if(j<2)assert.equal(distance,'이동 0.0m')
     else if(!school||j<7)assert.ok(parseFloat(distance.slice(3))>2)
     if(school){
       const counts=line.match(/ \/ 행인 최대 (\d+)명 \/ 차량 최대 (\d+)대 \/ 곤충 최대 (\d+)마리 \/ 전투 상대 최대 (\d+)마리$/)
       assert.ok(counts,line)
       const [people,cars,bugs,foes]=counts.slice(1).map(Number)
       if(ids[j]==='crowd')check(people>=3,'행인 많은 거리에서 최대 '+people+'명')
       if(ids[j]==='insects')check(bugs===4,'꽃밭 곤충 4마리')
       if(ids[j]==='battle')check(foes>=1,'한빛 숲길 전투 상대 '+foes+'마리')
       if(ids[j]==='foes')check(foes>=3,'새암 숲 방해꾼 최대 '+foes+'마리')
     }else assert.equal(line.split(' / ').length,12)
   }
   check(true,'화면 안 학생 수와 이동 거리, fps와 95백분위, 해상도, 내보낸 수치 대조')
   await p.setViewportSize({width:390,height:800})
   await shot('summary-narrow')
   check(await p.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'좁은 화면에서 표와 파일 저장 버튼 유지')
   await p.click('#back')
   await p.click('#report')
   check(await p.locator('#rows tr').count()===ids.length,'창을 닫은 뒤 같은 측정 결과 다시 보기')
   await p.click('#back')
   await p.click('#start')
   if(school)await stable('five')
   await p.click('#stop');await p.click('#report')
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
