import {chromium} from 'playwright'
import fs from 'node:fs/promises'
const base=process.env.GS2_URL||'http://127.0.0.1:5303'
const dir=process.env.GS2_EVIDENCE||'evidence/screens'
await fs.mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const pages=new Map(),errors=[]
try{
 const open=async name=>{
   const p=await browser.newPage({viewport:{width:1366,height:768}})
   pages.set(name,p)
   p.on('pageerror',e=>errors.push(name+' '+e.stack))
   p.on('console',m=>{if(m.type()==='error')errors.push(name+' '+m.text())})
   await p.goto(base+'/'+name+'?room=test2')
   return p
 }
 const [t,v]=await Promise.all(['teacher','tv'].map(open))
 const click=async sel=>t.locator(sel).first().click({timeout:3500})
 const go=(name)=>click('[data-do="'+name+'"]')
 const submit=()=>click('#t-submit')
 const shot=async (p,name)=>{await p.waitForTimeout(230);await p.screenshot({path:dir+'/'+name+'.png'})}
 await go('reset');await t.locator('[name=ok]').check();await submit()
 await v.waitForSelector('#v-room');await v.waitForTimeout(770)
 await shot(v,'home');await shot(t,'seats')
 const student=await open('student')
 await student.locator('[data-pick=continue]:visible').first().click()
 await v.locator('[data-view=break]').waitFor();await shot(v,'break')
 await go('broadcast')
 await t.locator('[name=text]').fill('오늘은 교실 뒤 전시대를 살펴보세요.')
 await submit()
 await v.getByText('선생님 방송').waitFor()
 await shot(t,'teacher-broadcast');await shot(v,'tv-broadcast')
 await go('recall')
 await shot(v,'recall');await shot(t,'teacher-recall')
 await go('keep');await go('clear')
 await go('tv');await click('[data-do=program][data-val=lesson]');await shot(v,'board')
 await t.waitForTimeout(600);await shot(t,'preview');await go('close')
 await go('schedule');await shot(t,'schedule');await go('close')
 await t.locator('#t-layout').selectOption('groups');await shot(t,'groups')
 await t.locator('#t-layout').selectOption('u');await shot(t,'u')
 await go('reset');await t.locator('[name=ok]').check();await submit()
 console.log('교사와 TV 검증 완료',dir)
}finally{
 console.log('오류',errors)
 await fs.writeFile(dir+'/result.json',JSON.stringify({errors},null,2))
 if(errors.length)process.exitCode=1
 await browser.close()
}
