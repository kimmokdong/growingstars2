import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {create} from '../src/field/tag.ts'
import {boundary} from '../src/field/tag/art.ts'
import {disposeAll} from '../src/activities/art.ts'
import {Broadcast,clock,counts,direction,facing,framing,remaining} from '../src/field/tag/state.ts'

const arena={id:'park',name:'하늘길 놀이터',xy:[[0,0],[20,0],[20,10],[0,10]]}
const runner={id:'a',name:'해든',role:'runner',state:'free'}
const friend={id:'b',name:'새나',role:'runner',state:'ice',rescue:{by:'a',progress:.45}}
const seeker={id:'c',name:'한별',role:'seeker',state:'free'}
const play={id:'one',phase:'play',arena,endsAt:61000,minutes:1}

test('서버 시각으로 남은 시간을 계산하고 일시 정지 때 멈춰요.',()=>{
 assert.equal(clock(remaining(play,1001)),'1:00')
 assert.equal(clock(remaining(play,61010)),'0:00')
 assert.equal(remaining({...play,phase:'paused',left:25900},75500),25900)
 assert.deepEqual(counts(play,[runner,friend,seeker]),{free:1,ice:1,seekers:1})
 assert.equal(direction({x:0,z:0},{x:1,z:-1}),'오른쪽')
 assert.equal(direction({x:0,z:0},{x:-1,z:1}),'왼쪽')
 assert.equal(direction({x:0,z:0},{x:1,z:1}),'아래')
})

test('장방형과 비스듬한 경기장이 TV 화면 안에 들어와요.',()=>{
 for(const aspect of [4/3,16/9]){
  const f=framing(arena,aspect)
  for(const [x,z] of arena.xy){
   const u=(x-f.x-z+f.z)*Math.SQRT1_2,v=(x-f.x+z-f.z)*Math.SQRT1_2
   assert.ok(Math.abs(u)<f.width/2)
   assert.ok(Math.abs(v*Math.sin(f.el))<f.height/2)
  }
 }
 const root=boundary(arena)
 assert.equal(root.children.length,2)
 assert.ok(root.children.every(o=>o.geometry.attributes.color.count>0))
 disposeAll(root)
})

test('가로로 긴 TV에서는 경기장이 눕는 방향을 골라 더 크게 비춰요.',()=>{
 const lawn={id:'lawn',name:'잔디',xy:[[12,61.5],[56,61.5],[56,79.5],[12,79.5]]},aspect=3
 const az=facing(lawn,aspect),f=framing(lawn,aspect,az)
 assert.ok(f.height<framing(lawn,aspect).height*.6)
 for(const [x,z] of lawn.xy){
  assert.ok(Math.abs((x-f.x)*Math.cos(az)-(z-f.z)*Math.sin(az))<f.width/2)
  assert.ok(Math.abs(((x-f.x)*Math.sin(az)+(z-f.z)*Math.cos(az))*Math.sin(f.el))<f.height/2)
 }
})

test('TV 결과는 8초만 유지하고 새 초대나 소집이 오면 즉시 바꿔요.',()=>{
 const tv=new Broadcast(),result={...play,phase:'result',winner:'runners'}
 assert.equal(tv.current(result,1000,true),result)
 assert.equal(tv.current({phase:'none'},8999,true),result)
 assert.equal(tv.current({phase:'none'},9000,true),undefined)
 assert.equal(tv.current(result,10100,true),undefined)
 const next={...play,id:'two',phase:'invite'}
 assert.equal(tv.current(next,10200,true),next)
 assert.equal(tv.current(next,10250,false),undefined)
 assert.equal(tv.current({phase:'none'},10300,true),undefined)
})

class ElementStub extends EventTarget{
 dataset={}
 style={setProperty(){}}
 classList={toggle(){}}
 parentElement={hidden:false}
 setAttribute(){}
 querySelector(){return new ElementStub()}
 append(){}
 remove(){}
}
function setup(t,role='runner'){
 const document={createElement:()=>new ElementStub(),querySelector:()=>new ElementStub()}
 globalThis.document=document
 t.after(()=>delete globalThis.document)
 const sent=[],cards=[],messages=[]
 let now=1000,held=true
 const s={mode:'free',serverTime:now,epoch:'a',me:{id:'a',name:'해든',zone:'tag',field:{tag:{joined:true,role,state:'free'}}},field:{tag:play}}
 const hero={x:1,z:1,yaw:0,play(){}}
 const stage={scene:new Scene(),remotes:new Map([['b',{x:2,z:1}],['c',{x:4,z:3}]]),peers:new Map(),sparks:{clear(){},burst(){}}}
 const game={s,me:s.me,zone:'tag',hero,stage,link:{now:()=>now},fx:{play(){}},controls:{holding:()=>held,clear(){}},
  unlocked:true,ui:{clear(){}},courseField:{root:{}},roaming:{dispose(){}},say:msg=>messages.push(msg),float(){}}
 const field={act:async(type,data)=>{sent.push([type,data]);return {ok:true}},card:c=>cards.push(c),ring(){},hud:{clear(){}}}
 const tag=create(game,field)
 t.after(()=>tag.dispose())
 const sync=(phase,me={},extra={})=>{
  s.serverTime=now
  s.field.tag={...play,phase,...extra}
  Object.assign(s.me.field.tag,me)
  tag.sync(s)
 }
 sync('play')
 return {game,tag,s,sent,cards,messages,sync,advance:ms=>{now+=ms},release:()=>{held=false}}
}

test('J는 술래만 쓰고 준비·일시 정지 때는 움직임과 입력을 막아요.',t=>{
 const {tag,sync,sent,advance}=setup(t,'seeker')
 tag.intent('attack')
 tag.intent('attack')
 assert.deepEqual(sent,[['tag-touch',{yaw:0,x:1,z:1}]])
 assert.equal(tag.speed(),4.7*1.1)
 assert.equal(tag.ground(1,1),true)
 assert.equal(tag.ground(-.1,1),false)
 advance(1300)
 for(const phase of ['ready','paused']){
  sync(phase)
  assert.equal(tag.lock(),true)
  tag.intent('attack')
 }
 assert.equal(sent.length,1)
})

test('E를 놓으면 구출을 취소하고 얼음이 되면 자세를 유지하며 신호만 보내요.',t=>{
 const {tag,game,sync,advance,release,sent}=setup(t)
 tag.live({players:[runner,friend,seeker],left:60000},1000)
 tag.intent('interact')
 assert.equal(tag.inspect().players[1].rescue.progress,.45)
 release()
 tag.frame()
 assert.deepEqual(sent,[['tag-rescue',{to:'b',on:true}],['tag-rescue',{to:'b',on:false}]])
 const pose={action:'run',phase:.4,time:1,move:1,combo:0}
 game.stage.tagPose('a',pose)
 advance(500)
 sync('play',{state:'ice'})
 assert.equal(tag.lock(),true)
 assert.equal(game.stage.tagPose('a',{...pose,phase:.6}),pose)
 tag.intent('interact')
 tag.intent('interact')
 assert.equal(sent.at(-1)[0],'tag-call')
 assert.equal(sent.length,3)
 tag.tick(.1,{x:1,z:0})
 assert.ok(game.stage.frameAnchor.x>game.hero.x)
 game.s.mode='recall'
 tag.sync(game.s)
 assert.equal(tag.lock(),false)
 assert.equal(game.stage.frameAnchor,undefined)
 assert.equal(game.stage.tagPose,undefined)
 assert.equal(game.stage.scene.children.length,0)
})

test('결과는 한 번만 표시하며 경기 밖에서는 단축키를 가로채지 않아요.',t=>{
 const {tag,game,sync,cards}=setup(t)
 sync('result',{score:{rescues:2,ms:42500}},{winner:'runners',rescues:7})
 sync('result')
 assert.equal(cards.length,1)
 assert.match(cards[0].body,/7번.*2번.*0:43/)
 game.zone='town'
 sync('none',{joined:false})
 assert.equal(tag.intent('attack'),false)
 assert.equal(tag.speed(),undefined)
 assert.equal(tag.inspect().joined,false)
})

test('참가하지 않은 학생은 위치를 받지 않고 초대에 직접 답해요.',async t=>{
 const {tag,game,sync,sent}=setup(t)
 game.zone='town'
 sync('invite',{joined:false,invited:true})
 tag.live({players:[runner,friend,seeker],left:60000},1000)
 assert.deepEqual(tag.inspect(),{phase:'invite',joined:false})
 assert.equal(tag.lock(),false)
 game.unlocked=false
 await tag.command('tag-join')
 assert.equal(sent.length,0)
 game.unlocked=true
 await tag.command('tag-join')
 assert.deepEqual(sent,[['tag-join',{volunteer:false}]])
 sync('play',{joined:false,invited:false})
 await tag.command('tag-watch')
 assert.deepEqual(sent.at(-1),['tag-watch',{on:true}])
})

test('구출 뒤 1초간 속도가 오르고 일시 정지 때 남은 시간이 줄지 않아요.',t=>{
 const {tag,advance,sync}=setup(t)
 tag.live({players:[runner,friend,seeker],left:60000},1000)
 advance(200)
 sync('play',{}, {last:{kind:'rescue',by:'해든',to:'새나',at:1200}})
 assert.equal(tag.speed(),4.7*1.12)
 advance(300)
 sync('paused',{}, {left:59500})
 advance(3000)
 assert.equal(tag.speed(),4.7*1.12)
 assert.equal(tag.inspect().left,59500)
 sync('play',{}, {endsAt:64000})
 advance(701)
 assert.equal(tag.speed(),4.7)
})
