// node test/one.mjs admin-local --stars 로 연 임시 학급만 검사한다.
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright'

const base=process.env.GS2_URL
assert.ok(process.env.GS2_ROOM==='stars'&&/^http:\/\/127\.0\.0\.1:\d+$/.test(base)&&
 resolve(process.env.GS2_STARS_FILE).startsWith(resolve(tmpdir())+sep))
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const hub=await browser.newPage({viewport:{width:1024,height:768}})
 await hub.goto(base)
 const admin=hub.waitForEvent('popup')
 await hub.locator('.launch-links a[href^="/teacher"]').press('Enter')
 const p=await admin
 p.setDefaultTimeout(12000)
 await p.waitForSelector('.admin')
 assert.equal(await p.locator('#ad-grid button').count(),24)
 assert.equal(await p.locator('.ad-content').evaluate(n=>n.scrollWidth<=n.clientWidth&&n.scrollHeight<=n.clientHeight),true)
 await p.screenshot({path:'evidence/admin/local.jpg',quality:86,animations:'disabled'})
 await p.locator('#tab-today').focus()
 await p.keyboard.press('ArrowDown')
 await p.keyboard.press('ArrowDown')
 await p.locator('#ad-pupils').filter({hasText:'학생 계정은 온라인 학급'}).waitFor()
 await p.keyboard.press('ArrowDown')
 await p.keyboard.press('Tab')
 await p.keyboard.press('Tab')
 assert.equal(await p.evaluate(()=>document.activeElement.textContent),'시연 도구 모두 보기')
 await p.keyboard.press('Enter')
 await p.waitForSelector('#t-open')
 assert.equal(new URL(p.url()).search,'?room=stars')
 for(const k of ['field','campus','tv','settings'])assert.equal(await p.locator('[data-do='+k+']').count(),1)
 console.log('런처의 새 관리자 · 24자리 · 학생 안내 · 키보드로 시연 도구 복귀 통과')
}finally{await browser.close()}
