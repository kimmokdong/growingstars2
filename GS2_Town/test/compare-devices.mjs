import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const street=process.argv.includes('--neighborhood')
const pageUrl=new URL(street?'../evidence/renewal/devices/학교기기_한빛마을_결과비교.html':'../../학교기기_측정결과_모아보기.html',import.meta.url)
const folder=fileURLToPath(new URL(street?'../evidence/renewal/compare/':'../evidence/devices/',import.meta.url))
const sample=String(await readFile(new URL(street?'../evidence/renewal/hardware/sample.txt':'../evidence/hardware/sample.txt',import.meta.url),'utf8')).replace(/^\ufeff/,'').trim()
const txt=sample.split(/\r?\n/)
await mkdir(folder,{recursive:true})
const status=[
 '24명 장면 모두 평균 30fps 이상이고 95% 프레임 간격이 34ms 이내였습니다.',
 '일부 장면에서 평균 30fps에 미치지 못했습니다. 다른 탭을 닫거나 창을 줄여 비교해 보세요.',
 '24명 장면 모두 평균 30fps 이상입니다. 일부 구간에서 95% 프레임 간격이 34ms를 넘었습니다.',
 '일부 화면에 학생 중심점이 모두 들어오지 않았어요. 가로 화면으로 바꿔 다시 비교해 보세요.'
]
// 테스트용 숫자다. 학교 실측이나 학생 자료를 넣지 않는다.
const synth=(n,options={})=>{
 const {edition='a'.repeat(14),setting='4인 모둠 · 여름',size='1366×768',few=false,stable=false,edge=false}=options
 const custom=txt.slice()
 custom[1]='측정판 '+edition
 custom[2]=setting+' · 화면 '+size+' · 장면당 8초 · 24명 중 화면 안 최소 '+(few?22:24)+'명'
 const low=n%5===0&&!edge
 const late=n%4===0&&!edge
 custom[3]=status[few?3:low?1:late?2:0]
 for(let i=0;i<6;i++){
   const parts=custom[6+i].split(' / ')
   const cool=i===3&&low,lag=(i===4&&late||i===5&&low)
   const frames=edge?240:cool?208+n%8:i===0?432+n:344+(i===1?0:n%8)
   const fps=frames/8
   const slow=cool?Math.ceil(frames*.8):lag?Math.ceil(frames*.22):edge?Math.ceil(frames*.07):0
   const adjust=!stable&&!edge&&i===1&&n%2===0
   parts[1]=fps.toFixed(1)+'fps'
   parts[2]='95% 간격 '+(edge?'34.0':cool?'49.1':lag?'41.4':'26.3')+'ms'
   parts[3]='33.5ms 초과 '+(100*slow/frames).toFixed(1)+'%'
   parts[4]='내부 해상도 '+(adjust?'1024×576 ~ ':'')+size
   parts[5]='조정 '+(adjust?1:0)+'회'
   parts[6]='화면 안 최소 '+(few&&i===1?22:i===0?5:24)+'명'
   parts[10]=frames+'프레임'
   parts[11]='8.000초'
   custom[6+i]=parts.join(' / ')
 }
 return custom.join('\r\n')
}
const synthetic=Array.from({length:24},(_,i)=>synth(i))
const sampleOnly=process.argv.includes('--sample-only')
const profile=sampleOnly?'refresh':'results'
const result={ok:false,real:{kind:'기존 PC의 단일 저장 자료',edition:txt[1].split(' ')[1]},simulated:{kind:'가상 입력, 성능 관측값 아님'},checks:[],errors:[],outbound:[]}
const check=(found,label)=>{assert.ok(found,label);result.checks.push(label);console.log(label)}
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'})
p.setDefaultTimeout(6000)
result.browser=browser.version()
p.on('pageerror',e=>result.errors.push(e.message.slice(0,260)))
p.on('console',e=>{if(e.type()==='error')result.errors.push(e.text().slice(0,260))})
p.on('request',r=>{if(!r.url().startsWith('data:')&&r.url()!==pageUrl.href)result.outbound.push(r.resourceType())})
p.on('websocket',()=>result.outbound.push('socket'))
const shot=async(name,all=false)=>{
 const fake=name.startsWith('sim-')
 if(fake)await p.evaluate(()=>{
   const tag=document.createElement('div')
   tag.id='testMark'
   tag.style.cssText='font:14px Jua,sans-serif;text-align:center;color:#784320;background:#ffedc7;padding:4px'
   tag.textContent='검증용 가상 입력 · 실측 자료 아님'
   document.body.prepend(tag)
 })
 await p.screenshot({path:resolve(folder,name+'.png'),fullPage:all})
 if(fake)await p.evaluate(()=>document.getElementById('testMark')?.remove())
}
const text=async id=>(await p.locator('#'+id).innerText()).trim()
const columns=async()=>p.locator('#detailsTable tbody tr').evaluateAll(rows=>rows.map(tr=>[...tr.cells].map(td=>td.innerText)))
const visible=async id=>p.locator('#'+id).isVisible()
const fit=async()=>p.evaluate(()=>({
 width:innerWidth,scroll:document.documentElement.scrollWidth,
 over:[...document.querySelectorAll('main,header,.paper,section,button,select,table,td')].filter(q=>q.offsetWidth&&q.getBoundingClientRect().right>innerWidth+1).map(q=>q.id||q.nodeName)
}))
const ensureWidth=async(width,tag,full=true)=>{
 await p.setViewportSize({width,height:width===390?844:768})
 await p.evaluate(()=>document.fonts.ready)
 const box=await fit()
 if(box.width!==box.scroll||box.over.length)console.log(box)
 await shot(tag,full)
 check(box.width===box.scroll&&!box.over.length,'가로 넘침 없음 '+tag)
}
const data=values=>values.map((x,i)=>({name:'DO_NOT_RECORD_'+i+'.txt',mimeType:'text/plain',buffer:Buffer.from(x)}))
async function enter(values,count){
 await p.locator('#files').setInputFiles(data(values))
 await p.waitForFunction(()=>document.body.dataset.done!=null)
 const value=Number(await p.locator('body').getAttribute('data-done'))
 if(value!==count)console.log('실제 반영',value,(await text('issues')).slice(0,370))
 assert.equal(value,count)
 assert.equal(await p.locator('#files').inputValue(),'')
 assert.doesNotMatch(await p.locator('body').innerText(),/DO_NOT_RECORD/)
}
const reset=async()=>{
 await p.locator('#clear').click()
 check(await visible('empty')&&!await visible('results')&&!await visible('issues')&&
    !await text('signal')&&!await p.locator('#item option').count()&&!await p.locator('#detailsTable td').count(),'초기화 후 기록 제거')
}
try{
 await p.context().setOffline(true)
 await p.goto(pageUrl.href)
 await p.evaluate(()=>document.fonts.ready)
 result.reference=await p.locator('meta[name=measurement-revision]').getAttribute('content')
 if(!sampleOnly)await ensureWidth(1366,'open',false)
 await enter([sample],1)
 result.real.matches=(result.real.edition===result.reference)
 result.real.rows=await columns()
 check(result.real.rows.length===6&&result.real.rows.every((row,i)=>row[2]+'fps'===txt[i+6].split(' / ')[1]),'저장된 실제 TXT 1건의 장면 6개 평균값 대조')
 check((await text('revision'))===result.real.edition,'측정판 번호 확인')
 await shot(sampleOnly?'local-latest':'local-one',true)
 if(!sampleOnly){
   await enter(synthetic,24)
   result.simulated.count=24
   result.simulated.stats=await p.locator('#chart .strip').evaluateAll(list=>list.map(el=>el.getAttribute('aria-label')))
   const labels=result.simulated.stats
   check((await p.locator('#group option').count())===1&&labels.length===5,'합성 자료 24건 같은 묶음')
   check(labels[2].includes('평균 미달 5건')&&labels[3].includes('간격 초과만 6건')&&labels[4].includes('간격 초과만 5건'),'장면별 평균 미달과 95% 초과 구분')
   const first=(await columns())[1]
   await p.selectOption('#item','1')
   const second=(await columns())[1]
   check(first[2]===second[2]&&first[5].includes('1024×576')&&first[6]==='1회'&&second[6]==='없음','같은 fps의 서로 다른 내부 해상도와 조정 횟수')
   await p.selectOption('#item','0')
   await ensureWidth(1366,'sim-24',false)
   await p.locator('#all summary').click()
   await p.locator('#listTable button').nth(22).click()
   check((await text('detailsMeta')).includes('23번'),'순서대로 기록 23번 세부 보기')
   await p.evaluate(()=>scrollTo(0,0))
   await ensureWidth(1024,'sim-1024')
   await ensureWidth(768,'sim-tablet')
   await ensureWidth(390,'sim-phone')
   await p.setViewportSize({width:1366,height:768})
   await p.emulateMedia({media:'print'})
   await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')))
   const printed=await p.locator('#listTable tbody tr:visible').count()
   check(printed===24&&!await visible('commands'),'인쇄시 선택된 묶음의 번호표 24개와 요약만 표시')
   await shot('sim-print',true)
   await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')))
   await p.emulateMedia({media:'screen'})
   const mixed=[synth(1),synth(2,{edition:'f'.repeat(14)}),synth(3,{setting:'짝꿍 자리 · 여름'}),
      synth(4,{setting:'4인 모둠 · 겨울'}),synth(5,{size:'1280×720',stable:true}),synth(6,{few:true}),synth(7,{edge:true})]
   await enter(mixed,mixed.length)
   check((await p.locator('#group option').count())===5&&(await text('signal')).includes('측정판 2종'),'다른 측정판·자리·계절·화면 조건 5개로 분리')
   check((await text('chart')).includes('인원 부족 1건'),'화면에 24명이 다 보이지 않은 장면 분리')
   await p.selectOption('#item','2')
   check((await columns())[1][1]==='두 기준 충족','평균 30.0fps와 95% 간격 34.0ms 경계 포함')
   await ensureWidth(390,'sim-mixed-phone')
   await p.selectOption('#group','1')
   check((await text('revision'))==='f'.repeat(14)&&(await p.locator('#item option').count())===1,'묶음 전환 시 다른 조건 제외')
   await p.setViewportSize({width:1366,height:768})
   await shot('sim-groups')
   const edge=synth(7,{edge:true})
   await enter([edge.replace(status[0],status[2])],1)
   check((await columns()).slice(1).every(row=>row[1]==='경계값 확인'),'34.0ms 반올림으로 늦은 장면을 특정하지 못하면 확인 보류')
   const tie=synth(1).replace('내부 해상도 1366×768','내부 해상도 1024×576')
   await enter([tie],1)
   const fixed=(await columns())[0]
   check(fixed[5].includes('화면보다 작게')&&fixed[6]==='없음','측정 시작 전부터 낮은 내부 해상도인 경우도 구분')
   await enter([...synthetic,synth(24)],25)
   check((await p.locator('#item option').count())===25,'24건 초과 처리')
   const one=synthetic[1]
   const invalid=['',one.replace('900m','300m'),'<script>DO_NOT_RECORD</script>',one.replace('43.0fps','NaNfps'),
     one.replace('43.0fps','72.0fps'),one.replace('26.3ms','0.0ms'),one.replace('0.0%','105.0%'),
     one.replace('조정 0회','조정 5회'),one.replace('최소 5명','최소 25명'),one.replace('장면당 8초','장면당 6초'),
     one.replace(status[0],status[1]),one.replace('5명 교실','24명 교실'),one.split('\r\n').slice(0,-2).join('\r\n'),
     'x'.repeat(17000),Buffer.from([255,254,2,92])]
   await enter([one,'\ufeff'+one.replace(/\r/g,''),...invalid],1)
   check((await text('reasons')).includes('01번과 내용이 같아')&&(await p.locator('#reasons li').count())===invalid.length+1,'중복·다른 판·입력 오류와 누락 제외')
   result.simulated.excluded=invalid.length+1
   await shot('sim-invalid')
   await enter(invalid,0)
   check(!await visible('results')&&await visible('issues')&&!await visible('print'),'잘못된 입력으로 교체할 때 이전 결과를 남기지 않음')
   await reset()
   await p.evaluate(async raw=>{
     let complete
     const first={size:2048,arrayBuffer:()=>new Promise(resolve=>{complete=resolve})}
     const active=readAll([first])
     document.querySelector('#clear').click()
     complete(new TextEncoder().encode(raw).buffer)
     await active
   },synthetic[1])
   check(!await visible('results')&&!await text('signal'),'읽는 도중 초기화한 자료가 뒤늦게 나타나지 않음')
   await p.evaluate(raw=>{
     const file=new File([raw],'DO_NOT_RECORD.txt',{type:'text/plain'})
     const d=new DataTransfer();d.items.add(file)
     window.dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))
   },synthetic[0])
   await p.waitForFunction(()=>document.body.dataset.done==='1')
   check(await visible('results')&&!await visible('issues'),'파일 끌어 놓기')
   await reset()
   await ensureWidth(390,'open-phone')
 }
 check(!result.errors.length&&!result.outbound.length,'오프라인 실행 중 외부 요청·페이지 오류 없음')
 check(await p.evaluate(()=>!localStorage.length&&!sessionStorage.length&&!document.querySelector('input').value),'브라우저 저장소와 파일 입력 비어 있음')
 result.ok=true
}catch(e){
 console.log(result.errors)
 await shot('diagnostic').catch(()=>{})
 throw e
}finally{
 await writeFile(resolve(folder,profile+'.json'),JSON.stringify(result,null,2)+'\n')
 await browser.close()
}
