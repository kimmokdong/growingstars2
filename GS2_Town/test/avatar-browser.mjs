import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {defaultLook,skinTone} from '../src/avatar/options.ts'

const dest=process.env.GS2_AVATAR_DIR||'evidence/avatar/'
fs.mkdirSync(dest,{recursive:true})
const url=(process.env.GS2_URL||'http://127.0.0.1:5303')+'/test/avatar-preview.html'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[],checks=[],layouts=[],resources=[]
const report={browser:browser.version(),checks,layouts,resources,errors}
let page
try{
  page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.goto(url,{timeout:60000})
  await page.waitForFunction(()=>window.loaded)
  const button=act=>page.locator('[data-act="'+act+'"]')
  const tab=id=>page.locator('[data-tab="'+id+'"]')
  const sample=(k,i)=>page.locator('[data-paint="'+k+'"][data-id="'+i+'"]')
  const trial=id=>page.locator('[data-try="'+id+'"]')
  const selected=async selector=>Number(await page.locator(selector+'[aria-pressed="true"]').getAttribute('data-id'))
  const item=i=>page.locator('[data-act=item][data-id="'+i+'"]')
  const ready=async()=>{
    await page.waitForSelector('.gsav[data-ready=yes]')
    await page.evaluate(async()=>{
      await Promise.all(Array.from(document.images,img=>img.decode()))
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    })
  }
  const capture=async name=>{
    await ready()
    await page.evaluate(async()=>{
      const active=document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity)
      await Promise.allSettled(active.map(a=>a.finished))
    })
    await page.screenshot({path:dest+name+'.png'})
  }
  const facing=deg=>page.waitForFunction(target=>{
    const a=+document.querySelector('.gsav-area').dataset.facing
    return Math.abs(((a-target+540)%360)-180)<=1
  },deg)
  const chosen=async(k,i)=>{
    await tab(k).click()
    await item(i).click()
    assert.equal(await selected('[data-act=item]'),i)
    assert.equal(await page.locator('.gsav-grid [aria-pressed="true"] .gsav-check:visible').count(),1)
  }
  const applied=()=>page.evaluate(()=>window.applied)
  const reopen=(step='face',first=false)=>page.evaluate(([step,first])=>window.check.show(step,first),[step,first])
  const ok=message=>{checks.push(message);console.log(message)}

  await ready()
  assert.equal(await page.locator('input,textarea,select,[role=slider]').count(),0)
  await chosen('type',1)
  await tab('hair').click()
  assert.equal(await selected('[data-act=item]'),5)
  await button('rear').click()
  await facing(180)
  await capture('F01-long-hair')
  await item(5).click()
  await sample('hairColor',5).click()
  await chosen('type',0)
  await facing(0)
  assert.equal(await button('rear').isVisible(),false)
  await tab('hair').click()
  assert.equal(await selected('[data-act=item]'),5)
  assert.equal(await selected('[data-paint=hairColor]'),5)
  await chosen('type',1)
  ok('F01 · 두 유형의 기본 제안과 직접 선택한 헤어·색 유지')

  assert.deepEqual(await page.locator('[data-tab]').evaluateAll(el=>el.map(b=>b.dataset.tab)),['type','hair','eyes','brows','mouth'])
  const manual={eyes:4,brows:3,mouth:2}
  for(const [part,value] of Object.entries(manual)){
    await chosen(part,value)
    if(part==='eyes')await capture('F02-'+part)
  }
  await capture('F02-mouth')
  for(const hair of [12,13,14,15])await chosen('hair',hair)
  assert.equal(await button('shuffle').count(),0)
  await tab('eyes').click()
  await button('shuffle').click()
  await tab('hair').click()
  assert.equal(await selected('[data-act=item]'),15)
  await capture('F02-hair')
  ok('F02 · 새 짧은 머리 4종 선택과 얼굴 섞기 후 헤어 보존')
  assert.equal(skinTone,'#ffc79f')
  assert.equal(await page.locator('[data-paint=skin],[data-paint=skinColor],[data-tab=skin]').count(),0)
  await sample('hairColor',2).click()
  await button('next').click()
  await button('back').click()
  assert.equal(await selected('[data-paint=hairColor]'),2)
  await item(9).click()
  await button('reset').click()
  assert.equal(await selected('[data-act=item]'),5)
  await button('undo').click()
  assert.equal(await selected('[data-act=item]'),9)
  ok('F03 · 피부 한 색 고정, 머리색 유지, 부위 기본값과 되돌리기')

  await page.keyboard.press('q')
  await facing(-45)
  await trial('smile').click()
  await capture('F04-smile')
  await button('front').click()
  await facing(0)
  await page.keyboard.press('r')
  await facing(45)
  await trial('focus').click()
  await page.keyboard.press('r')
  await facing(90)
  await capture('F04-profile')
  await trial('joy').click()
  await button('front').click()
  await facing(0)
  await capture('F04-joy')
  ok('F04 · 정면과 좌우 45도 및 측면, Q/R·정면, 네 표정 전환')

  await button('next').click()
  await chosen('top',8)
  await button('coordinate').click()
  await capture('F05-costume')
  assert.ok(await page.locator('.gsav-scroll').evaluate(el=>el.scrollHeight<=el.clientHeight+1))
  await button('undo').click()
  await button('undo').click()
  for(let top=6;top<12;top++){
    await chosen('top',top)
    await button('coordinate').click()
    assert.equal(await selected('[data-act=item]'),top)
    await button('undo').click()
    await button('undo').click()
  }
  const gear={top:2,bottom:1,shoes:1,bag:2,weapon:1,topColor:4,bagColor:5}
  for(const [k,v] of Object.entries(gear)){
    if(k.endsWith('Color')){await tab(k.slice(0,-5)).click();await sample(k,v).click()}
    else await chosen(k,v)
  }
  await button('front').click()
  for(const id of ['walk','run','sit','attack','idle']){
    await trial(id).click()
    assert.equal(await trial(id).getAttribute('aria-pressed'),'true')
    await page.waitForTimeout(id==='sit'?460:190)
    if(id==='sit')await capture('F05-chair')
    if(id==='attack')await page.screenshot({path:dest+'F05-swing.png'})
  }
  await button('rear').click()
  await facing(180)
  await capture('F05-gear')
  ok('F05 · 전신 착장, 걸음·달리기·앉기·휘두르기·대기와 후면 확인')

  for(const [part,dye] of Object.entries({top:'#00ff39',bottom:'#000000',shoes:'#ffffff',bag:'#cd9934'})){
    await tab(part).click()
    await page.locator('input[type=color]').fill(dye)
    gear[part+'Color']=256+parseInt(dye.slice(1),16)
  }
  await button('next').click()
  const first=await applied()
  assert.deepEqual(first,{...first,...manual,...gear,face:4,nose:0,type:1,hair:9,hairColor:2,skin:1})
  const png=await page.evaluate(()=>window.check.api.portrait(window.applied))
  assert.ok(png.startsWith('data:image/png;base64,'))
  // 예전 외형의 피부 번호가 남아 있어도 카드와 학생증, 다시 적용한 외형에는 같은 기본색을 쓴다.
  const legacy=[0,1,2,3,4,5]
  report.complexion=await page.evaluate(async ([legacy,tone])=>{
    const api=window.check.api
    const rows=[]
    for(const type of [0,1]){
      const look={...window.applied,type}
      const same=await api.portrait(look)
      for(const skin of legacy)rows.push({type,skin,identical:same===await api.portrait({...look,skin})})
    }
    return {tone,rows}
  },[legacy,skinTone])
  assert.ok(report.complexion.rows.every(x=>x.identical))
  await page.evaluate(()=>window.check.show('outfit',false,{...window.applied,skin:5}))
  await ready()
  await button('next').click()
  assert.deepEqual(await applied(),first)
  ok('기본 유형 두 가지 × 이전 피부 번호 6개 학생증 일치 및 옛 값 재적용')
  fs.writeFileSync(dest+'F06-portrait.png',Buffer.from(png.split(',')[1],'base64'))
  await reopen('outfit')
  await chosen('shoes',2)
  await page.keyboard.press('Escape')
  assert.deepEqual(await applied(),first)
  await reopen('outfit')
  await tab('shoes').click()
  assert.equal(await selected('[data-act=item]'),1)
  await item(2).click()
  await button('rear').click()
  await facing(180)
  await button('next').click()
  assert.deepEqual(await applied(),{...first,shoes:2})
  ok('F06 · 등교·취소·신발 단독 변경·다시 적용, 동일 외형의 투명 PNG 생성')

  await reopen('face')
  await page.keyboard.press('ArrowRight')
  assert.equal(await tab('hair').getAttribute('aria-pressed'),'true')
  await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  assert.equal(await selected('[data-act=item]'),10)
  await page.keyboard.press('Escape')
  await reopen('face',true)
  await button('shuffle').click()
  await button('next').click()
  await button('next').click()
  const reroll=await applied()
  assert.deepEqual(reroll,{...reroll,...gear,shoes:2,hair:9,type:1})
  ok('키보드 탭·방향키·Enter·Esc와 무작위 얼굴로 등교')

  const before=await page.evaluate(()=>[window.cancels,window.applications])
  for(let i=0;i<20;i++){
    await page.evaluate(i=>window.check.show(i%2?'face':'outfit',false,window.check.api.defaultLook(i)),i)
    await ready()
    await page.keyboard.press('q')
    await facing(-45)
    const row=await page.evaluate(()=>({
      stage:window.check.stageStats(),photos:window.check.boothStats(),
      canvases:document.querySelectorAll('#host canvas').length,
      dialogs:document.querySelectorAll('#host [role=dialog]').length,
    }))
    assert.equal(row.stage.students,1)
    assert.equal(row.photos.students,0)
    assert.equal(row.photos.geometry,0)
    // 다른 캐릭터와 함께 쓰는 256² 원단·머릿결 지도 한 장은 유지된다.
    assert.equal(row.photos.textures,1)
    assert.ok(row.photos.cached<=64)
    assert.equal(row.canvases,1);assert.equal(row.dialogs,1)
    await page.keyboard.press('Escape')
    row.after=await page.evaluate(()=>window.check.stageStats())
    assert.equal(row.after.students,0)
    assert.equal(await page.locator('.gsav').count(),0)
    resources.push(row)
  }
  const after=await page.evaluate(()=>[window.cancels,window.applications])
  assert.deepEqual(after,[before[0]+20,before[1]])
  for(const [i,row] of resources.entries()){
    // 얼굴 근접 구도에서는 바닥의 접촉 그림자가 시야 밖에 있어 그리기 횟수가 하나 적다.
    assert.deepEqual(row.stage,resources[i%2].stage)
    assert.deepEqual(row.after,resources[i%2].after)
    assert.equal(row.stage.geometry-row.after.geometry,1)
    assert.equal(row.stage.textures-row.after.textures,1)
  }
  ok('F07 · 20회 열기·회전·취소, 입력 중복과 메시·본 텍스처 잔류 없음')

  await reopen('face',true)
  for(const [width,height] of [[1280,720],[1300,731],[1366,768],[1024,768],[768,1024]]){
    await page.setViewportSize({width,height})
    await ready()
    for(const step of ['face','outfit']){
      await page.locator('[data-act=step][data-step='+step+']').click()
      for(const b of await page.locator('[data-tab]').all()){
        await b.click()
        const measure=await page.evaluate(()=>{
          const panel=document.querySelector('.gsav-panel').getBoundingClientRect()
          const sc=document.querySelector('.gsav-scroll')
          const overflow=[...document.querySelectorAll('.gsav-panel button')].filter(b=>{
            const r=b.getBoundingClientRect()
            return r.width&& (r.left<panel.left||r.right>panel.right||r.top<0||r.bottom>innerHeight)
          })
          return {w:innerWidth,h:innerHeight,part:document.querySelector('.gsav').dataset.part,
            overflow:overflow.length,scroll:sc.scrollHeight-sc.clientHeight}
        })
        if(measure.part==='hair'&&[1300,1366].includes(width)){
          const photos=await page.locator('.gsav-pick img').evaluateAll(images=>images.map(img=>{
            const r=img.getBoundingClientRect()
            return r.bottom<=img.nextElementSibling.getBoundingClientRect().top?r.height:0
          }))
          assert.equal(photos.length,16)
          assert.ok(Math.min(...photos)>=56)
        }
        layouts.push(measure)
        assert.equal(measure.overflow,0)
        assert.ok(measure.scroll<=1,JSON.stringify(measure))
      }
    }
  }
  await page.setViewportSize({width:1024,height:768})
  await page.locator('[data-act=step][data-step=face]').tap()
  await tab('hair').tap()
  await item(4).tap()
  await button('front').tap()
  await facing(0)
  const cdp=await page.context().newCDPSession(page)
  for(const [type,x] of [['touchStart',198],['touchMove',298],['touchEnd',298]]){
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:340,id:1}]})
  }
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('.gsav-area').dataset.facing))>30)
  await capture('tablet-drag')
  await button('front').tap()
  await facing(0)
  await page.keyboard.press('Escape')
  ok('태블릿 터치·드래그·정면 복귀와 5개 해상도 × 10개 탭의 영역 검증')
  assert.deepEqual(errors,[])
} catch(err){
  errors.push(err.stack)
  await page?.screenshot({path:dest+'issue.png'})
  throw err
} finally {
  fs.writeFileSync(dest+'browser-results.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
