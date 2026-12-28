import test from 'node:test'
import assert from 'node:assert/strict'
import {pictureWriter} from '../server/frames.mjs'
import {PhotoStream} from '../src/photo-stream.ts'
import {Classroom} from '../server/session.mjs'
const fake=(r,g)=>'data:image/webp;base64,'+Buffer.alloc(33882,r).toString('base64')+Buffer.from(g).toString('base64')
const clone=x=>JSON.parse(JSON.stringify(x))

test('연결 직후와 사진 교체·삭제·재배열 이후에도 원본과 같고 권한이 다른 방에 재사용하지 않는다',()=>{
 const room=new Classroom(1000,true),s=room.s
 const a=fake(1,'abc'),b=fake(2,'bcd'),c=fake(3,'cde')
 s.pupils[0].photos={P1:a,P2:b,P3:c}
 s.pupils[0].display='explore'
 s.pupils[0].exhibitPoint='P2'
 s.shares=[{item:'explore',owner:'s01',photo:a,ts:1,point:'P1'}]
 const streams=['teacher','student','tv'].map(role=>({role,pack:pictureWriter(),read:new PhotoStream()}))
 function round(expected){
   for(const {role,pack,read} of streams){
     const frame=room.snapshot(role,'s01'),orig=clone(frame)
     const wire=clone(pack(frame))
     assert.equal(wire.pictures.filter(pic=>typeof pic==='string').length,expected[role],role)
     assert.deepEqual(orig,clone(frame),'원본 변경 금지')
     if(role==='tv'||role==='teacher')assert.ok(!JSON.stringify(wire).includes(c))
     if(role==='tv')assert.ok(!JSON.stringify(wire).includes(b))
     assert.deepEqual(read.read(wire),orig,role)
   }
 }
 round({student:3,teacher:1,tv:1})
 round({student:0,teacher:0,tv:0})
 s.pupils[0].photos={P1:a,P3:c,P2:b}
 s.pupils[0].exhibitPoint='P3'
 round({student:0,teacher:0,tv:0})
 s.pupils[0].photos={P1:a};s.pupils[0].exhibitPoint='P1'
 round({student:0,teacher:0,tv:0})
 s.pupils[0].photos.P2=b
 round({student:1,teacher:0,tv:0})
 s.epoch='new'
 round({student:2,teacher:1,tv:1})
 const source=room.snapshot('student','s01')
 const reconnect=clone(pictureWriter()(source))
 assert.ok(reconnect.pictures.every(p=>typeof p==='string'))
 assert.deepEqual(streams[1].read.read(reconnect),clone(source))
})

test('가상 엽서 24장과 공지를 함께 보낼 때 사진 재전송과 중복 복사를 줄인다',t=>{
 const room=new Classroom(1000,true)
 for(const [i,p] of room.s.pupils.entries()){
   p.online=true
   p.photos.P1=fake(i,'abc');p.exhibitPoint='P1';p.display='explore'
   room.s.shares.push({owner:p.id,ts:1,item:'explore',photo:p.photos.P1,point:'P1'})
 }
 const pack=pictureWriter(),read=new PhotoStream()
 const entry=room.snapshot('student','s01')
 const start=pack(entry)
 assert.equal(start.pictures.length,24)
 assert.deepEqual(read.read(clone(start)),clone(entry))
 room.s.broadcast={text:'이제 모여요.',at:2000}
 const raw=room.snapshot('student','s01'),second=pack(raw)
 const before=Buffer.byteLength(JSON.stringify(raw)),cold=Buffer.byteLength(JSON.stringify(start)),warm=Buffer.byteLength(JSON.stringify(second))
 t.diagnostic(`동일한 33,885바이트 모의 엽서 24장 조건에서 기존 ${before}B, 첫 연결 ${cold}B, 공지 갱신 ${warm}B`)
 assert.ok(cold/before<.55)
 assert.ok(warm/before<.015)
 assert.deepEqual(read.read(clone(second)),clone(raw))
})

test('정상 통신에서 사진 코드와 원본 이미지가 섞이지 않는다',()=>{
 const read=new PhotoStream()
 assert.throws(()=>read.read({state:{shares:[{photo:1}],seats:[]},pictures:[]}))
 assert.deepEqual(read.read({state:{shares:[],seats:[]},pictures:[]}),{shares:[],seats:[]})
})
