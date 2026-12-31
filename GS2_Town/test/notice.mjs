import {harness,reset,quick,teacher,submit,btn,choose,follow,waitState,delay} from './driver.mjs'
import {send} from './classroom.mjs'
import assert from 'node:assert/strict'
const h=await harness('notice')
const q=s=>s.repeat(4)
const lesson=q('학교 주변 자연 탐구').slice(0,12)
const board=q('오늘은 함께 관찰한 것을 친구들과 나누고, 기록 중에서 기억에 남는 장면을 한 가지 골라 문장으로 써 보세요. ').slice(0,160)
const msg=q('운동장과 동네에서 발견한 모습 중에 가장 마음에 든 장소를 한 곳 골라 반에 공유해 주세요. ').slice(0,84)
const report={overflows:[],cases:[],errors:h.errors}
try{
 const t=await h.open('teacher');await reset(t)
 const v=await h.open('tv')
 const p=await h.open('student')
 const shot=async (mode,w=1366,ht=768)=>{
   await v.setViewportSize({width:w,height:ht})
   await h.shot(v,mode+'-'+w,365)
   const boxes=await v.evaluate(()=>[...document.querySelectorAll('#v-main,#v-next,#v-now,#v-info,#v-banner,#v-bottom,#v-plan,#v-plan>div,#v-goal')].filter(e=>e.offsetWidth>0).map(el=>{
     const bg=el.getBoundingClientRect()
     const kids=[...el.children].filter(c=>c.clientWidth>0).map(c=>c.getBoundingClientRect())
     return {el:el.id||el.textContent.slice(0,20),width:bg.width,height:bg.height,
       // 시계 테두리 바깥 동심원 장식은 의도적으로 잘린다. 실제 숫자와 문구의 경계는 검사한다.
       x:Math.max(el.id==='v-now'?0:el.scrollWidth-el.clientWidth,...kids.map(c=>Math.max(c.right-bg.right,bg.left-c.left))),
       y:Math.max(el.id==='v-now'?0:el.scrollHeight-el.clientHeight,...kids.map(c=>Math.max(c.bottom-bg.bottom,bg.top-c.top)))}
   }))
   const issues=boxes.filter(c=>c.x>2||c.y>2)
   report.cases.push({mode,w,ht,boxes})
   if(issues.length)report.overflows.push({mode,w,issues})
 }
 await teacher(t,'schedule')
 for(const [name,value]of Object.entries({subject0:lesson,bring0:q('자연 관찰 공책과 색연필, 필통과 작은 수첩 ').slice(0,34),menu:q('현미밥 소고기미역국 새우버섯볶음 깍두기 요구르트 사과와 배추 겉절이 ').slice(0,68),weather:q('따뜻한 봄볕과 흰 구름, 기온 18도 ').slice(0,26)}))await t.locator('[name="'+name+'"]').fill(value)
 await submit(t);await v.locator('#v-plan').getByText(lesson).waitFor()
 await shot('menu',1366,768)
 await shot('menu',1920,1080)
 await teacher(t,'board');await t.locator('[name=text]').fill(board);await submit(t)
 await v.locator('#v-bottom').getByText(board.trim()).waitFor()
 await quick(p)
 await choose(p,'board');await follow(p,17000)
 await p.keyboard.press('e')
 await p.locator('#s-panel').getByText(board.trim()).waitFor()
 await h.shot(p,'blackboard');await p.keyboard.press('Escape')
 await send(t,msg)
 await v.locator('#v-bottom').getByText(msg.trim()).waitFor()
 await h.shot(p,'long')
 for(const [w,ht] of [[1366,768],[1280,720],[1024,768],[1920,1080]])await shot('broadcast',w,ht)
 await teacher(t,'tv');await t.locator('[data-do=program][data-val=lesson]').click()
 await v.locator('[data-view=lesson]').waitFor()
 for(const [w,ht] of [[1280,720],[1024,768],[1920,1080]])await shot('lesson',w,ht)
 await t.locator('[data-do=program][data-val=auto]').click();await t.keyboard.press('Escape')
 await v.locator('[data-view=break]').waitFor()
 await shot('break',1280,720)
 await teacher(t,'recall');await waitState(p,s=>s.mode==='recall')
 await shot('return',1366,768)
 await h.shot(p,'long-return')
 const snap=await h.state('tv')
 assert.equal(snap.timetable[0].subject,lesson.trim())
 assert.equal(snap.board,board.trim())
 assert.equal(snap.broadcast.text,msg.trim())
 await reset(t)
 console.log('최대 길이 안내',report.cases.length,'화면',JSON.stringify(report.overflows).slice(0,1250))
 assert.equal(report.overflows.length,0)
 assert.deepEqual(h.errors,[])
}finally{await h.save('results',report);await h.close()}
