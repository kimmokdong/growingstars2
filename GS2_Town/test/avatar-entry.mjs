// node test/one.mjs avatar-entry 로 시작한 전용 시험 서버에서만 실행한다.
import assert from 'node:assert/strict'
import {harness,btn,waitState} from './driver.mjs'
import {ed,part,pick,editorReady} from './classroom.mjs'
import {ensembles} from '../src/avatar/options.ts'

assert.match(process.env.GS2_URL??'',/^http:\/\/127\.0\.0\.1:\d+$/)
const h=await harness('avatar-studio/game')
try{
  const p=await h.open('student')
  p.setDefaultTimeout(16000)
  const choose=async (field,index)=>{
    await part(p,field).click()
    await pick(p,index).click()
  }
  await btn(p,'first')
  await btn(p,'setup')
  await editorReady(p)
  const chosen={type:0,hair:13,eyes:5,brows:0,mouth:2}
  for(const [field,value] of Object.entries(chosen))await choose(field,value)
  await part(p,'eyes').click()
  await p.locator('[data-paint=eyeColor][data-id="4"]').click()
  await editorReady(p)
  await h.shot(p,'face')
  await ed(p,'next').click()
  for(const top of [8,6]){
    if(top===6){
      await p.keyboard.press('b')
      await btn(p,'outfit')
      await editorReady(p)
    }
    await choose('top',top)
    await ed(p,'coordinate').click()
    await editorReady(p)
    await h.shot(p,'look-'+top,420)
    await ed(p,'next').click()
    if(top===8)await p.getByRole('button',{name:'교실 둘러보기'}).click()
    else{await p.locator('#s-overlay[data-page=bag]').waitFor();await p.keyboard.press('Escape')}
    const current=await waitState(p,s=>s.playing&&s.unlocked&&s.look?.top===top,16000)
    const look=current.look
    assert.deepEqual(look,{...look,...chosen,face:4,nose:0,eyeColor:4,top,...ensembles[top]})
    const other=await h.state('student',undefined,'s06')
    assert.deepEqual(other.seats.find(x=>x.id==='s01').look,look)
    await h.shot(p,'class-'+top,530)
  }
  assert.deepEqual(h.errors,[])
  console.log('첫 등교 · 눈동자색과 부위별 선택 · 별빛 마법사 · 가방에서 정원사로 변경 · 친구 화면의 착장 데이터 일치')
}finally{await h.close()}
