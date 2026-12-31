import assert from 'node:assert/strict'
import {harness,reset,teacher,delay,room} from './driver.mjs'
assert.equal(room,'test')
const h=await harness('tv-day')
const report={browser:h.browser.version(),zone:'Asia/Seoul',cases:[],errors:h.errors,ok:false}
const t=await h.open('teacher')
await reset(t)
const v=await h.open('tv','',{viewport:{width:1920,height:1080}})
async function inspect(at,now,name,expected,stamp,day=2){
 const dt=new Date('2027-03-0'+day+'T'+at+':25+09:00')
 await v.clock.setFixedTime(dt)
 await v.waitForFunction(q=>document.querySelector('#v-clock')?.textContent===q,at)
 const data=await v.evaluate(()=>{
  const txt=q=>document.querySelector(q)?.textContent.trim()
  return {date:txt('#v-date'),mode:txt('#v-mode'),label:txt('#v-now span'),caption:txt('#v-next span'),subject:txt('#v-next strong'),bring:txt('#v-next p b'),clock:txt('#v-clock'),
    current:txt('#v-plan .v-current b'),active:document.querySelectorAll('#v-plan .v-current').length,overflow:document.documentElement.scrollWidth-innerWidth}
 })
 report.cases.push({at,...data})
 if(stamp)await h.shot(v,stamp,160)
 assert.ok(data.date.includes('3월 '+day+'일'))
 assert.equal(data.clock,at)
 assert.equal(data.label,now==='점심'?'점심시간':expected?now+' '+expected:now)
 if(at==='14:00'||at==='14:40'||at==='23:59')assert.equal(data.caption,'다음 등교일')
 assert.equal(data.subject,name)
 assert.equal(data.active,expected?1:0)
 assert.equal(data.current,expected)
 assert.equal(data.overflow,0)
 assert.ok(data.bring?.trim())
 console.log(at,now,data.caption,data.subject,data.bring)
}
try{
 await v.locator('#v-number').waitFor()
 await delay(510)
 await inspect('08:59','등교 전','국어',undefined,'gate')
 await inspect('09:00','1교시','수학','국어','period1')
 await inspect('09:39','1교시','수학','국어')
 await inspect('09:40','쉬는 시간','수학',undefined,'rest')
 await inspect('09:50','2교시','과학','수학')
 await inspect('10:39','쉬는 시간','과학',undefined)
 await inspect('10:40','3교시','체육','과학')
 await inspect('11:30','4교시','점심','체육')
 await inspect('12:10','점심','미술','점심','lunch')
 await inspect('13:10','5교시','창체','미술')
 await inspect('14:00','6교시','국어','창체','late')
 await inspect('14:40','오늘 수업 끝','국어',undefined,'after')
 await inspect('23:59','오늘 수업 끝','국어',undefined)
 await inspect('00:00','등교 전','국어',undefined,'midnight',3)
 assert.equal((await h.state()).count,0)
 // 교사 메시지가 오면 서버 시간으로 보정하므로 보정이 끝난 다음에 새 시험 시각을 적용한다.
 await teacher(t,'tv');await t.locator('[data-do=program][data-val=lesson]').click()
 await v.locator('[data-view=lesson]').waitFor()
 await t.keyboard.press('Escape')
 await v.locator('#v-mode').getByText('칠판 안내',{exact:true}).waitFor()
 await v.clock.setFixedTime(new Date())
 await v.reload()
 await v.locator('[data-view=lesson] #v-number').waitFor()
 await delay(330)
 await inspect('09:09','1교시','국어','국어','lesson')
 assert.equal(report.cases.at(-1).caption,'이번 시간')
 assert.equal((await h.state()).count,0)
 assert.deepEqual(h.errors,[])
 report.ok=true
}finally{
 await h.save('results',report)
 await reset(t)
 await h.close()
}
