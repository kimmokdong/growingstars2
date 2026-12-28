import assert from 'node:assert/strict'
import {harness,reset,quick,btn,teacher,delay,press,read,waitState} from './driver.mjs'
import {send,free} from './classroom.mjs'
const h=await harness('shared')
const log={browser:h.browser.version(),checks:[],errors:h.errors}
const ok=(x,n)=>{assert.ok(x,n);log.checks.push(n);console.log('✓',n)}
let teacherPage,other,p1,p2,duplicate
try{
 teacherPage=await h.open('teacher');await reset(teacherPage)
 other=await h.open('teacher','&room=test2');await reset(other)
 const first=await h.open('student');p1=first
 await quick(first)
 p2=await h.open('student','&who=s06');await quick(p2)
 const together=await waitState(p1,s=>s.peers.length===5)
 await delay(840)
 await h.shot(p1,'one-before')
 ok((await h.state()).count===6,'한별과 솔빛, 모의 네 명')
 const before=(await read(p1)).peers.find(x=>x.id==='s06')
 await press(p2,'ArrowRight',440);await delay(395)
 const moved=await read(p1),own=await read(p2),remote=moved.peers.find(q=>q.id==='s06')
 const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
 ok(dist(remote,own.hero)<.12&&dist(before,remote)>.5,'솔빛 이동을 한별 화면에서 관찰')
 await h.shot(p1,'one-after');await h.shot(p2,'two')
 await press(p1,'w',314);await delay(510)
 const own1=await read(p1),friend=(await read(p2)).peers.find(x=>x.id==='s01')
 ok(dist(own1.hero,friend)<.14,'한별 이동을 솔빛 화면에서 관찰')
 log.positions={before,remote,hero:{x:own.hero.x,z:own.hero.z},friend}
 await send(other,'테스트 옆 반에만 보내는 방송')
 await delay(220)
 ok((await h.state()).broadcast===null&&(await p2.locator('#s-broadcast').isHidden()),'다른 학급의 방송 미수신')
 await send(teacherPage,'두 친구 모두 함께 만나요.')
 await Promise.all([p1,p2].map(p=>p.getByText('두 친구 모두 함께 만나요.').waitFor()))
 ok((await h.state('teacher','test2')).count===0,'다른 반 인원 유지')
 duplicate=await h.open('student')
 await btn(duplicate,'continue')
 await duplicate.locator('[data-pick="other-student"]').waitFor()
 ok(!(await read(duplicate)).playing,'다른 창에서 등교한 학생의 중복 조작 차단')
 ok((await h.state()).count===6&&(await h.state()).logs.filter(r=>r.kind==='presence').length===2,'같은 학생 창 재실행 후 중복 등교 없음')
 await duplicate.close();await delay(6010)
 ok((await h.state()).count===6,'같은 학생의 남은 창 접속 유지')
 await p1.context().setOffline(true)
 await p1.waitForTimeout(1210)
 await teacher(teacherPage,'clear');await send(teacherPage,'연결을 되살리면 이 방송이 보여요.')
 await p1.context().setOffline(false)
 await p1.locator('#s-broadcast').getByText('연결을 되살리면 이 방송이 보여요.').waitFor({timeout:11000})
 ok((await h.state()).count===6,'연결 복구와 방송 동기화')
 await teacher(teacherPage,'recall')
 await waitState(p1,s=>s.mode==='recall')
 await teacher(teacherPage,'keep')
 await waitState(p2,s=>s.mode==='free')
 ok((await h.state()).returnAt===0,'교사 복귀 취소와 양방향 반영')
 await p2.close();await delay(6100)
 ok((await h.state()).count===5,'가상 둘째 학생 종료 후 실제 반영')
 await reset(teacherPage)
 const empty=await waitState(p1,s=>!s.playing)
 ok(!empty.bag.length&&empty.peers.length===0&&(await h.state()).count===0,'연결된 시연 학급만 초기화')
 ok((await h.state('teacher','test2')).broadcast.text==='테스트 옆 반에만 보내는 방송','초기화의 다른 반 침범 없음')
 ok(h.errors.every(e=>e.includes('ERR_INTERNET_DISCONNECTED')),'예정한 네트워크 단절 이외 오류 없음')
}catch(e){
 if(p1)await h.shot(p1,'failure')
 log.failure=e.message
 throw e
}finally{await h.save('results',log);await h.close()}
