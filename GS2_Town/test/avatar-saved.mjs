// node test/one.mjs avatar-saved --stars 로 만든 일회용 저장 학급만 사용한다.
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {basename,dirname,resolve} from 'node:path'
import {harness,btn,waitState} from './driver.mjs'
import {ed,part,pick,editorReady} from './classroom.mjs'
import {rgbBase} from '../src/avatar/options.ts'

assert.match(process.env.GS2_URL??'',/^http:\/\/127\.0\.0\.1:\d+$/)
assert.equal(process.env.GS2_ROOM,'stars')
const dir=dirname(resolve(process.env.GS2_STARS_FILE??''))
assert.equal(dirname(dir),resolve(tmpdir()))
assert.match(basename(dir),/^gs2-avatar-saved-/)
const classFaces=process.argv.includes('--faces')
const hairReview=process.argv.includes('--hair')||classFaces
const h=await harness('avatar-saved',hairReview?{viewport:{width:1280,height:720}}:{})
try{
  const variants=[
    {type:1,eyes:2,brows:1,mouth:2,hair:4},
    {type:0,eyes:0,brows:0,mouth:0,hair:0},
    {type:1,eyes:1,brows:3,mouth:1,hair:1},
    {type:0,eyes:4,brows:2,mouth:3,hair:13}
  ]
  for(const [i,variant] of variants.entries()){
    if(i&&!classFaces)break
    const id='s0'+(i+1)
    const p=await h.open('student','who='+id)
    p.setDefaultTimeout(20000)
    const choose=async (field,index)=>{
      await part(p,field).click()
      await pick(p,index).click()
      await editorReady(p)
    }
    await p.locator('[data-pick=first]:visible').first().waitFor()
    if(!classFaces)await h.shot(p,'startUI',1700)
    await btn(p,'first')
    await btn(p,'setup')
    await editorReady(p)
    const {hair,...chosen}=variant
    for(const [field,value] of Object.entries(chosen))await choose(field,value)
    await part(p,'eyes').click()
    await p.locator('[data-paint=eyeColor][data-id="0"]').click()
    if(!classFaces){
      await choose('hair',12)
      await ed(p,'rear').click()
      await h.shot(p,'nape',850)
      await ed(p,'left').click()
      await h.shot(p,'neck',850)
      await ed(p,'left').click()
      await h.shot(p,'profile',850)
      await ed(p,'front').click()
    }
    await choose('hair',hair)
    await p.locator('input[data-dye=hairColor]').fill('#2a2226')
    await editorReady(p)
    if(!classFaces){
      if(hairReview)await h.shot(p,'editor-front',800)
      await ed(p,'left').click()
      await h.shot(p,hairReview?'editor':'hair',900)
    }
    await ed(p,'next').click()
    await choose('bag',3)
    await choose('top',2)
    await p.locator('input[data-dye=topColor]').fill('#833643')
    await editorReady(p)
    if(!i)await h.shot(p,'look',900)
    await ed(p,'next').click()
    const ready=()=>waitState(p,s=>s.playing&&s.unlocked&&s.look?.top===2,26000)
    await p.getByRole('button',{name:'교실 둘러보기'}).click()
    const {look}=await ready()
    assert.deepEqual(look,{...look,...chosen,face:4,nose:0,eyeColor:0,hair,hairColor:rgbBase+0x2a2226,top:2,topColor:rgbBase+0x833643,bag:3})
    const other=await h.state('student','stars','s06')
    assert.deepEqual(other.seats.find(x=>x.id===id).look,look)
    await p.reload()
    await btn(p,'continue')
    assert.deepEqual((await ready()).look,look)
    if(classFaces){
      await h.shot(p,'class'+i,1650)
      await p.close()
      console.log('교실',id,look)
      continue
    }
    if(hairReview)await h.shot(p,'classroom',1900)
    await p.keyboard.press('p')
    await waitState(p,s=>s.paused)
    await h.shot(p,'qaCard',850)
    await p.keyboard.press('Escape')
    await waitState(p,s=>!s.paused)
    assert.deepEqual(h.errors,[])
    console.log('가상 저장 학급 첫 등교 · 목 뒷면, 머리와 옷 색 직접 지정 · 친구가 받은 착장과 재등교 후 학생증 확인',look)
  }
  assert.deepEqual(h.errors,[])
}finally{await h.close()}
