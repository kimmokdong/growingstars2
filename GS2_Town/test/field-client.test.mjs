import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,Vector3} from 'three'
import {createAvatar,defaultLook} from '../src/avatar/index.ts'
import {idle} from '../src/avatar/options.ts'
import {Controls} from '../src/controls.ts'
import {northView,quarterView,screenSide} from '../src/town/compass.ts'
import {FieldPlay} from '../src/field/index.ts'
import {started,peerPose} from '../src/field/motion.ts'
import {request} from '../src/field/request.ts'
import {Targets} from '../src/field/targets.ts'
import {TVField,screens} from '../src/tv-field.ts'

test('응답이 사라져도 같은 번호로 두 번만 다시 보내고 거절 사유는 바로 돌려준다',async()=>{
 const ids=[],link={state:{epoch:'one'},async act(type,data,id){
  ids.push(id)
  if(ids.length<3)throw Error('응답이 끊겼어요.')
  return {ok:false,reason:'지금은 수업 중이에요.'}
 }}
 assert.deepEqual(await request(link,'tool',{tool:'net'}),{ok:false,reason:'지금은 수업 중이에요.'})
 assert.equal(ids.length,3)
 assert.equal(new Set(ids).size,1)
 link.act=async()=>{link.state.epoch='two';throw Error()}
 assert.equal((await request(link,'tool',{tool:'weapon'})).ok,false)
})

test('응답이 멈춘 요청도 같은 번호로 다시 보내고 세 번에서 멈춘다',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const ids=[],link={state:{epoch:'one'},act(type,data,id){
  ids.push(id)
  return new Promise(()=>{})
 }}
 const pending=request(link,'tool',{tool:'net'})
 for(let i=0;i<3;i++){
  assert.equal(ids.length,i+1)
  t.mock.timers.tick(2500)
  await new Promise(resolve=>setImmediate(resolve))
 }
 assert.equal((await pending).ok,false)
 assert.equal(ids.length,3)
 assert.equal(new Set(ids).size,1)
})

test('바라보는 쪽을 먼저 고르고 직접 고른 대상은 사라질 때까지 유지한다',()=>{
 const targets=new Targets(),hero={x:0,z:0,yaw:0}
 const front={key:'a',text:'나비',point:{x:0,z:1.3},range:1.3}
 const back={key:'b',text:'꽃',point:{x:0,z:-.9},range:.9}
 assert.equal(targets.choose(hero,[back,front]),front)
 assert.equal(targets.choose(hero,[back,front],1),back)
 assert.equal(targets.choose(hero,[front,{...back}]).key,back.key)
 assert.equal(targets.choose(hero,[front]),front)
 assert.equal(targets.choose(hero,[]),null)
 assert.equal(targets.count,0)
})

test('친구가 보낸 동작은 서버 시각으로 진행하고 끝난 동작은 반복하지 않는다',()=>{
 for(const [name,duration] of [['gather',700],['dig',1100],['pick',450],['pierce',500]]){
  const remote={tool:'net',act:started(name,1000,0)}
  const pose=peerPose({...idle},remote,1000+duration/2)
  assert.equal(pose.tool,'net')
  assert.equal(pose.action,name)
  assert.equal(pose.phase,.5)
  assert.equal(peerPose({...idle},remote,1000+duration).action,'idle')
 }
 const attack=started('attack',1000,1)
 assert.equal(peerPose({...idle},{act:attack},1230).combo,1)
 assert.equal(peerPose({...idle},{act:attack},999).action,'idle')
 assert.equal(started('tool',1000,0),undefined)
})

test('24명이 탐지기를 들어도 삼각형 증가가 5% 이내이고 도구는 한 손에 하나만 보인다',()=>{
 for(const lite of [true,false]){
  let base=0,withTool=0
  for(let i=0;i<24;i++){
   const a=createAvatar(defaultLook(i),{lite}),mesh=a.root.children[0]
   const count=()=>mesh.geometry.drawRange.count/3
   base+=count()
   a.pose({...idle,tool:'finder'})
   withTool+=count()
   const net=a.root.getObjectByName('포충망'),finder=a.root.getObjectByName('보물 탐지기')
   assert.ok(net.scale.x<.001&&finder.scale.x===1)
   assert.ok(a.tip.getWorldPosition(new Vector3()).z>.7)
   a.pose({...idle,tool:'net',action:'walk',move:1})
   assert.ok(finder.scale.x<.001&&net.scale.x===1)
   assert.ok(a.tip.getWorldPosition(new Vector3()).y>1.5)
   const netEnd=mesh.geometry.drawRange.count
   a.pose({...idle,tool:'lens'})
   const lensEnd=Math.min(mesh.geometry.drawRange.count,mesh.geometry.index.count)
   assert.ok(lensEnd>netEnd&&net.scale.x<.001&&finder.scale.x<.001)
   assert.equal(a.tip.position.z,.328)
   a.pose({...idle,tool:'weapon'})
   assert.ok(mesh.geometry.drawRange.count<netEnd)
   for(const action of ['dig','pick','pierce']){
    a.pose({...idle,action,phase:.46,tool:'finder'})
    assert.ok(a.tip.getWorldPosition(new Vector3()).toArray().every(Number.isFinite))
   }
   a.dispose()
  }
  assert.ok(withTool>base&&withTool<=base*1.05)
 }
})

test('방송·복귀·수업이 활동 화면보다 앞서고 우선순위가 높은 화면 하나만 열린다',t=>{
 const log=[],main={},screen={replaceChildren(){}}
 const make=(key,rank)=>({key,rank,active:()=>true,mount:()=>log.push(key),update:(s,data)=>log.push(data.a),unmount:()=>log.push('닫기')})
 screens.push(make('낮음',1),make('높음',2))
 t.after(()=>screens.length=0)
 const tv=new TVField(screen,main)
 const s={mode:'free',program:'auto',epoch:'one'}
 tv.update(s,{a:3})
 tv.update(s,{b:4})
 assert.deepEqual(log,['높음',3,3])
 assert.equal(main.hidden,true)
 for(const override of [{broadcast:{}},{mode:'recall'},{mode:'lesson'},{program:'lesson'}]){
  tv.update({...s,...override})
  assert.equal(main.hidden,false)
  assert.equal(log.at(-1),'닫기')
  tv.update(s)
 }
 tv.dispose()
})

// DOM 없이 키 입력과 도구 트레이를 연결하기 위한 최소한의 화면 대역이다.
class ElementStub extends EventTarget{
 dataset={}
 style={setProperty(){}}
 setAttribute(){}
 querySelector(){return new ElementStub()}
 querySelectorAll(){return [new ElementStub(),new ElementStub(),new ElementStub()]}
 append(){}
 prepend(){}
 insertAdjacentHTML(){}
 remove(){}
}

test('48도 동네 시점을 바꿔도 이동 키와 길 안내가 같은 화면 방향을 가리킨다',()=>{
 const input=Object.create(Controls.prototype)
 Object.assign(input,{x:0,y:0,keys:new Set(['KeyW']),slow:false})
 for(const view of [northView,quarterView]){
  const up=input.read(view)
  assert.equal(up.x+view.x,0)
  assert.equal(up.z+view.z,0)
  assert.equal(screenSide(up.x,up.z,view),'위')
  input.keys.add('ArrowRight')
  const diagonal=input.read(view)
  assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z)-1)<1e-10)
  assert.equal(screenSide(diagonal.x,diagonal.z,view),'오른쪽 위')
  input.keys.delete('ArrowRight')
 }
 assert.equal(screenSide(0,-1,northView),'위')
 assert.equal(screenSide(0,-1,quarterView),'오른쪽 위')
})

test('키를 계속 누른 채 화면을 바꾸거나 글자를 조합해도 새 동작을 시작하지 않는다',t=>{
 const win=new EventTarget(),doc=new ElementStub()
 Object.assign(globalThis,{window:win,document:doc,Element:ElementStub})
 t.after(()=>{delete globalThis.window;delete globalThis.document;delete globalThis.Element})
 const actions=[],input=new Controls(doc,()=>true,a=>actions.push(a))
 const key=(code,repeat=false)=>win.dispatchEvent(Object.assign(new Event('keydown'),{code,repeat}))
 key('KeyW')
 assert.equal(input.read().speed,1)
 win.dispatchEvent(new Event('blur'))
 key('KeyW',true)
 assert.equal(input.read().speed,0)
 win.dispatchEvent(new Event('compositionstart'))
 key('KeyP')
 win.dispatchEvent(new Event('compositionend'))
 key('KeyP')
 input.clear()
 key('KeyP',true)
 key('KeyI')
 key('Digit2')
 key('Digit4')
 assert.deepEqual(actions,['profile','skill2','tool2','tool4'])
})

test('잠자리채와 탐지기의 J 동작은 한 번씩만 실행되고 같은 도구를 다시 고르면 무기로 돌아온다',async t=>{
 const doc=new ElementStub()
 doc.createElement=()=>new ElementStub()
 globalThis.document=doc
 t.after(()=>delete globalThis.document)
 const sent=[],actions=[],s={mode:'free',epoch:'one',enabled:{life:true},me:{zone:'town',field:{tool:'weapon'}}}
 const game={playing:true,zone:'town',s,me:s.me,controls:{},hero:{x:0,z:0,yaw:0,play:(...a)=>actions.push(a)},fx:{play(){}},float(){},
  stage:{scene:new Group(),sparks:{burst(){}}},link:{state:s,now:()=>1000,act:async(type,data)=>{sent.push([type,data.tool??data.at]);return {ok:true}}}}
 const field=new FieldPlay(game)
 field.sync(s)
 assert.deepEqual(Object.keys(field.modules),['foes','bugs','outings','litter','finder','terrarium','puzzle','tag','neighborhood'])
 field.intent('tool2',{})
 field.intent('slow',{})
 assert.equal(game.controls.slow,true)
 assert.equal(field.intent('attack',{}),true)
 field.intent('tool3',{})
 assert.equal(game.controls.slow,false)
 assert.equal(field.intent('attack',{}),true)
 field.intent('tool3',{})
 assert.equal(field.tool,'weapon')
 field.intent('tool4',{})
 assert.equal(field.equipped,'lens')
 field.intent('tool4',{})
 assert.equal(field.tool,'weapon')
 assert.equal(field.intent('attack',{}),false)
 assert.deepEqual(actions,[['gather',.7],['tool',.42]])
 await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(sent,[['tool','net'],['swing',1000],['tool','finder'],['tool','weapon'],['tool','lens'],['tool','weapon']])
 field.dispose()
})
