import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom,ActionError} from '../server/session.mjs'
import {cards,defaultLook,fixedLook,startingLook,lookHint} from '../src/avatar/options.ts'
import {Draft,EditorDrafts} from '../src/avatar/draft.ts'
import {createAvatar} from '../src/avatar/model.ts'

test('옛 얼굴형과 코는 저장값을 건드리지 않고 부드러운 턱선과 작은 코로 표시한다',()=>{
 for(const face of cards.face.keys())for(const nose of cards.nose.keys()){
  const old=Object.freeze({...defaultLook(1),face,nose,skin:5})
  const look=fixedLook(old)
  assert.deepEqual(look,{...old,face:4,nose:0,skin:1})
  assert.deepEqual(fixedLook(look),look)
  const draft=new Draft(old,true)
  draft.shuffle(()=>.99)
  assert.deepEqual([draft.look.face,draft.look.nose,draft.look.hair],[4,0,old.hair])
 }
})

test('첫 등교를 다시 열면 직접 고른 부위와 되돌리기가 남고, 완료하거나 학급을 바꾸면 비운다',()=>{
 const drafts=new EditorDrafts(),look=startingLook(0)
 const draft=drafts.open(look,true)
 draft.change('hair',0)
 draft.change('eyes',0)
 draft.change('eyeColor',4)
 draft.change('top',7)
 draft.change('topColor',256+0x123456)
 const resumed=drafts.open(look,true)
 assert.deepEqual(resumed.look,{...look,eyeColor:4,top:7,topColor:256+0x123456})
 assert.ok(resumed.isFixed('eyes')&&resumed.isFixed('eyeColor'))
 assert.equal(resumed.candidate(1).hair,0)
 assert.ok(resumed.undo())
 assert.equal(resumed.look.topColor,look.topColor)
 assert.ok(resumed.undo()&&resumed.undo())
 assert.ok(resumed.isFixed('eyes')&&!resumed.isFixed('eyeColor'))
 assert.ok(resumed.undo()&&resumed.undo())
 assert.equal(resumed.candidate(1).hair,5)
 resumed.change('mouth',3)
 drafts.clear()
 const fresh=drafts.open(startingLook(1),true)
 assert.deepEqual(fresh.look,startingLook(1))
 assert.ok(!fresh.canUndo&&!fresh.isFixed('mouth'))
 drafts.open(look,false).change('bag',4)
 assert.deepEqual(drafts.open(look,false).look,look)
})

test('첫 여학생과 머리 기본값은 긴 생머리이며 친구의 기본 조합은 다양하다',()=>{
 const peers=new Set()
 for(let i=0;i<24;i++){
  const normal=defaultLook(i),look=startingLook(i)
  if(normal.type===1)peers.add(normal.hair)
  assert.deepEqual(look,{...fixedLook(normal),hair:normal.type===1?5:normal.hair})
  const draft=new Draft(look,true)
  assert.deepEqual(draft.look,look)
  draft.change('type',1)
  assert.equal(draft.look.hair,5)
  draft.change('hair',6)
  draft.change('type',0);draft.change('type',1)
  assert.equal(draft.look.hair,6)
  draft.reset('hair')
  assert.equal(draft.look.hair,5)
 }
 assert.ok(peers.size>1)
})

test('24명이 첫 화면의 모습으로 등교해도 교실용 삼각형 예산을 지킨다',t=>{
 const counts=Array.from({length:24},(_,i)=>{
  const actor=createAvatar(startingLook(i),{lite:true})
  try{return actor.root.children[0].geometry.index.count/3}
  finally{actor.dispose()}
 })
 const average=counts.reduce((sum,n)=>sum+n)/counts.length
 t.diagnostic('첫 등교 평균 '+average+'개, 최대 '+Math.max(...counts)+'개')
 assert.ok(average<=3200&&Math.max(...counts)<=4300)
})

for(const mode of ['lesson','recall'])test(mode+' 중 첫 모습과 같은 모습으로 등교할 수 있고 외모 변경은 막는다',()=>{
 const room=new Classroom(),look={...startingLook(1),face:5,nose:3}
 let n=0
 const send=(as,type,data={})=>room.command(as,'s01',{type,id:'first-'+ ++n,epoch:room.s.epoch,data})
 const student=(type,look)=>send('student',type,{look})
 send('teacher',mode)
 student('join',look)
 assert.deepEqual(room.pupil('s01').look,look)
 const changed={...look,hair:6}
 const blocked=e=>e instanceof ActionError&&e.message===lookHint
 assert.throws(()=>student('look',look),blocked)
 assert.throws(()=>student('look',changed),blocked)
 assert.throws(()=>student('join',changed),blocked)
 assert.equal(student('join',{...look}).changed,false)
 room.disconnect('s01')
 assert.throws(()=>student('join',changed),blocked)
 assert.ok(!room.pupil('s01').online)
 student('join',Object.fromEntries(Object.entries(look).reverse()))
 assert.deepEqual(room.pupil('s01').look,look)
 const old={...look,skin:5}
 delete old.bottomColor
 delete old.shoesColor
 room.pupil('s01').look=old
 assert.equal(student('join',{...old}).changed,false)
 assert.equal(room.pupil('s01').look,old)
 send('teacher','free',{minutes:0})
 student('look',changed)
 assert.deepEqual(room.pupil('s01').look,changed)
 student('join',look)
 assert.deepEqual(room.pupil('s01').look,look)
})
