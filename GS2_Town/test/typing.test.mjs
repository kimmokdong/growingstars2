import test from 'node:test'
import assert from 'node:assert/strict'
import { Classroom, ActionError } from '../server/session.mjs'
import {
  beginTyping, correction, typingLetters, typingLength, typingMatch,
  typingMinimum, validTypingFinish,
} from '../src/field/shared/typing.ts'

test('한글 조합 중인 자음과 모음은 보류하고 확정된 첫 오타를 표시한다', () => {
  const target = '우리 반 꽃이 피었어'
  for (const value of ['ㅇ','우ㄹ','우리 ㅂ','우리 바','우리 반 꼬']) {
    assert.equal(typingMatch(target, value, true).wrong, false)
  }
  assert.equal(typingMatch(target, '우리반', true).wrong, false)
  assert.equal(typingMatch(target, '우리반ㄲ', true).wrong, true)
  assert.deepEqual(typingMatch(target, '우리 반 꼬'), {matched:5,wrong:true,complete:false})
  assert.deepEqual(typingMatch(target, target.normalize('NFD')), {matched:target.length,wrong:false,complete:true})
  assert.equal(typingMatch(target, target + ' ').complete, false)
})

test('교정할 글자와 빠진 띄어쓰기의 정확한 위치를 구한다', () => {
  assert.deepEqual(correction('우리 반','우리반'), [2,2])
  assert.deepEqual(correction('우리 반','우리 밤'), [3,4])
  assert.deepEqual(correction('우리 반','우리 반 '), [4,5])
  const wrong = '우리 밤'.normalize('NFD')
  assert.deepEqual(correction('우리 반',wrong), ['우리 '.normalize('NFD').length,wrong.length])
})

test('편지마다 정해진 세 줄만, 시작 확인 후 실제 작성이 가능한 시간에 받는다', () => {
  for (const letter of [null, -1, typingLetters.length, '0', .5, NaN]) {
    assert.equal(beginTyping(letter, 'run-id', 4000), null)
  }
  for (const [letter, original] of typingLetters.entries()) {
    assert.equal(original.lines.length, 3)
    assert.ok(typingLength(letter) >= 24)
    const run = beginTyping(letter, 'run-id', 4000)
    const finished = 4000 + typingMinimum(letter)
    const data = {run:run.id,lines:[...original.lines]}
    assert.equal(validTypingFinish(run, data, finished), true)
    assert.equal(validTypingFinish(run, data, finished-1), false)
    assert.equal(validTypingFinish(null, data, finished), false)
    assert.equal(validTypingFinish(run, {...data,run:'old-id'}, finished), false)
    for (const lines of [null, [], data.lines.join(''), data.lines.slice(0,2), [...data.lines,''], [...data.lines].reverse(), ['임의 문장',...data.lines.slice(1)]]) {
      assert.equal(validTypingFinish(run, { ...data, lines }, finished), false)
    }
  }
})

function classroom() {
  const time = Date.UTC(2026,11,29,2)
  const room = new Classroom(time)
  let seq = 0
  const send = (type, data, id='letter-'+ ++seq, ms=0, as='student') =>
    room.command(as,'s01',{type, data, id, epoch:room.s.epoch},time+ms)
  send('join',{})
  return {room,send,time}
}

test('재전송·재도전에도 하루에 한 번 지급하고 친구와 TV에는 개인 타자 기록을 보내지 않는다', () => {
  const {room,send,time} = classroom()
  const book = () => room.snapshot('student','s01').me.journal
  const data = {run:'run-01',lines:typingLetters[0].lines}
  send('typing-start',{letter:0}, data.run)
  assert.throws(() => send('typing-finish',{...data, lines:['오타']}, 'finish-0', 5000), ActionError)
  send('typing-finish',data,'finish-1',5000)
  assert.ok(send('typing-finish',data,'finish-1',5100).duplicate)
  assert.throws(() => send('typing-finish',data,'finish-2',5300), ActionError)
  assert.equal(book().xp, 2)
  send('typing-start',{letter:1},'run-02',6000)
  send('typing-finish',{run:'run-02',lines:typingLetters[1].lines},'finish-3',12000)
  assert.equal(book().xp, 2)
  assert.deepEqual(book().stamps, ['typing'])
  for (const snapshot of [room.snapshot('student','s06'),room.snapshot('tv')]) {
    assert.doesNotMatch(JSON.stringify(snapshot), /run-01|finish-1|오타|별빛 타자|우리 반 꽃이 피었어/)
  }
  const day = 86400000
  room.tick(time+day,false)
  send('typing-start',{letter:2},'run-03',day)
  send('typing-finish',{run:'run-03',lines:typingLetters[2].lines},'finish-4',day+5000)
  assert.equal(book().xp, 4)
})

test('교실 밖에서는 시작할 수 없고 복귀·수업·연결 종료 후에는 이전 편지를 보낼 수 없다', () => {
  for (const action of ['recall','lesson','disconnect','hall']) {
    const {room,send,time} = classroom()
    send('typing-start',{letter:0},'run-01')
    if (action === 'disconnect') {
      room.disconnect('s01',time+1000)
      send('join',{},'rejoin-1',2000)
    } else if (action === 'hall') {
      send('zone',{zone:'hall'},'tohall',1000)
      assert.throws(() => send('typing-start',{letter:0},'run-02',1500), ActionError)
      send('zone',{zone:'class'},'toclass',2000)
    } else {
      send(action,{},'change-mode',1000,'teacher')
      assert.throws(() => send('typing-start',{letter:0},'run-02',1500), ActionError)
      send('free',{minutes:5},'change-free',2000,'teacher')
    }
    assert.throws(() => send('typing-finish',{run:'run-01',lines:typingLetters[0].lines},'finish-2',5000), ActionError)
    assert.equal(room.pupil('s01').journal.xp, 0)
  }
})
