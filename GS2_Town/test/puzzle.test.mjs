import test from 'node:test'
import assert from 'node:assert/strict'
import {sections,tools,placements,solve,change,reason,walkable,height,remaining,reachable,same,advance,grid,safe} from '../src/field/shared/puzzle.ts'

const piece=(tool,x,z,across=false)=>({tool,x,z,across})
const key=pieces=>pieces.map(p=>p.tool+p.x+','+p.z).sort().join(' ')
const solutions=[
 [[piece('ruler',1,4)]],
 [[piece('pencil',0,2)]],
 [[piece('eraser',0,2)]],
 [[piece('eraser',-1,2),piece('ruler',-1,5)],[piece('pencil',1,2),piece('ruler',1,5)]]
]

for(const [i,section] of sections.entries())test((i+1)+'구간의 모든 배치와 회수 경로를 검사한다',()=>{
 const states=new Map([['',[]]]),links=new Map(),won=new Set()
 for(const [id,pieces] of states){
  if(solve(i,pieces))won.add(id)
  const next=[]
  for(const tool of tools){
   assert.ok(remaining(i,pieces,tool)>=0)
   for(const p of placements(i,pieces,tool))next.push(change(i,pieces,p))
  }
  for(const p of pieces)next.push(change(i,pieces,p))
  links.set(id,next.map(key))
  for(const v of next)if(!states.has(key(v)))states.set(key(v),v)
 }
 assert.equal(won.has(''),false)
 const minimal=[...won].filter(id=>!links.get(id).some(k=>won.has(k)&&states.get(k).length<states.get(id).length))
 assert.deepEqual(minimal.sort(),solutions[i].map(key).sort())
 for(const id of won)assert.ok(solutions[i].some(path=>path.every(p=>states.get(id).some(v=>key([p])===key([v])))))
 const canWin=new Set(won)
 for(const id of canWin)for(const [from,linksTo] of links)if(linksTo.includes(id))canWin.add(from)
 assert.equal(canWin.size,states.size)
 assert.ok(reachable(i,[]).some(c=>same(c,section.start)))
})

test('물길 너비와 받침, 웅덩이, 꽃밭, 벽을 구별한다',()=>{
 assert.equal(reason(0,[],piece('ruler',1,4,true)),'한쪽 끝이 허공이에요.')
 assert.equal(reason(0,[],piece('ruler',-1,4)),'한쪽 끝이 허공이에요.')
 assert.equal(reason(1,[],piece('pencil',-2,2)),'웅덩이에는 그릴 수 없어요.')
 assert.equal(reason(1,[],piece('pencil',-1,2)),'꽃밭은 비워 둬요.')
 assert.equal(reason(1,[],piece('pencil',0,0)),'깃발과 종 앞은 비워 둬요.')
 assert.equal(reason(3,[],piece('pencil',0,4)),'먼저 땅이 필요해요.')
 assert.equal(reason(2,[],piece('eraser',1,2)),'이건 지워지지 않는 벽이에요.')
 assert.equal(placements(2,[],'eraser').length,3)
 assert.equal(solve(2,[piece('eraser',-2,2)]),false)
 assert.equal(solve(2,[piece('eraser',2,2)]),false)
})

test('한 단만 걸어 오르고 자 끝을 골라도 자 전체를 회수한다',()=>{
 const a={x:0,z:2},b={x:0,z:3}
 assert.equal(walkable(1,[],a,b),false)
 assert.equal(walkable(1,[piece('pencil',0,2)],a,b),true)
 const ruler=solutions[0][0]
 assert.equal(height(0,ruler,{x:1,z:3}),0)
 assert.deepEqual(change(0,ruler,piece('ruler',1,3)),[])
 assert.equal(height(0,[],{x:1,z:3}),-1)
})

import {Classroom,ActionError} from '../server/session.mjs'

function lesson(){
 const room=new Classroom(1000)
 let id=0
 const command=(type,data={},who='s01',as='student')=>room.command(as,who,{type,data,id:'event-'+ ++id,epoch:room.s.epoch},1000)
 const act=(type,data={},now=1000,who='s01',key='test-'+ ++id)=>room.fieldAct(who,{type,data,id:key,epoch:room.s.epoch},now)
 command('join')
 command('join',{},'s06')
 const p=room.pupil('s01')
 room.position(p.id,{x:1,z:2,yaw:.3,zone:'class',warp:p.warp})
 return {room,command,act,p}
}
const result=run=>({run,route:'left',seconds:12,tools:5,retries:1})

test('개인 모험은 다른 학생과 분리하고 완주 기록과 배지는 한 번만 반영한다',()=>{
 const {room,act,p,command}=lesson()
 const start=act('puzzle-start',{},1000,'s01','enter')
 assert.equal(start.ok,true)
 assert.deepEqual(act('puzzle-start',{},1000,'s01','enter'),start)
 assert.equal(p.zone,'puzzle')
 assert.equal(p.activity.site,'paths')
 assert.equal(act('puzzle-start').ok,false)
 assert.equal(act('puzzle-finish',result(start.run),13000,'s06').ok,false)
 assert.throws(()=>command('finish',{run:start.run}),ActionError)
 assert.throws(()=>command('cancel',{run:start.run}),ActionError)
 assert.equal(room.position(p.id,{x:4,z:5,yaw:0,zone:'puzzle',warp:p.warp}),undefined)
 for(const patch of [{seconds:1},{seconds:55},{retries:-1},{tools:1},{route:'up'},{run:'other'}]){
  assert.equal(act('puzzle-finish',{...result(start.run),...patch},13000).ok,false)
 }
 assert.equal(p.bag.length,0)
 const won=act('puzzle-finish',result(start.run),13000,'s01','end')
 assert.equal(won.ok,true)
 assert.equal(won.record.fresh,true)
 assert.deepEqual(act('puzzle-finish',result(start.run),14000,'s01','end'),won)
 assert.equal(p.zone,'class')
 assert.equal(p.position.x,1)
 assert.equal(p.position.z,2)
 assert.equal(p.position.yaw,.3)
 assert.equal(act('puzzle-start',{last:true,run:'wrong'},14000).ok,false)
 const again=act('puzzle-start',{last:true,run:start.run},14000)
 assert.equal(again.last,true)
 assert.equal(act('puzzle-leave',{run:start.run},14001).ok,false)
 const both=act('puzzle-finish',{...result(again.run),seconds:7,tools:2,route:'right'},21000)
 assert.deepEqual(both.record.paths,['left','right'])
 assert.equal(both.record.fresh,false)
 assert.deepEqual(p.bag,['quest'])
 assert.equal(room.snapshot('student','s06').me.field.puzzle.record,undefined)
 assert.deepEqual(room.snapshot('tv').field.puzzle,{})
 assert.deepEqual(room.snapshot('teacher').desk.puzzle,{})
 const full=act('puzzle-start',{},23000)
 assert.equal(act('puzzle-finish',{...result(full.run),seconds:11},34000).record.previous,12)
})

test('포기, 닫힘, 새로고침, 소집 때 자리와 진행 상태를 정리한다',()=>{
 const {room,act,command,p}=lesson()
 act('puzzle-start')
 assert.equal(act('puzzle-leave').ok,true)
 assert.equal(p.position.x,1)
 act('puzzle-start')
 command('toggle',{item:'quest',enabled:false},'s01','teacher')
 assert.equal(p.zone,'class')
 assert.equal(p.activity,null)
 assert.equal(act('puzzle-start').ok,false)
 command('toggle',{item:'quest',enabled:true},'s01','teacher')
 act('puzzle-start')
 assert.equal(room.field.modules.puzzle.reopen(p),true)
 assert.equal(p.position.z,2)
 act('puzzle-start')
 room.disconnect('s01')
 command('join')
 assert.equal(p.position.x,1)
 assert.equal(room.field.modules.puzzle.reopen(p),false)
 act('puzzle-start')
 room.recall()
 room.tick(11001)
 assert.equal(p.zone,'class')
 assert.equal(p.activity,null)
 assert.equal(p.position,null)
 assert.equal(p.returnNo,1)
})

test('화면 방향을 격자에 맞추고 물가에서 천천히 걸으면 멈춘다',()=>{
 const dir=grid(-Math.SQRT1_2,-Math.SQRT1_2)
 assert.equal(dir.x,0)
 assert.ok(Math.abs(dir.z-1)<1e-9)
 const feet={cell:{x:1,z:2},pos:{x:1,z:2}}
 const edge=advance(0,[],feet,{x:0,z:.7},false)
 assert.equal(edge.fall,false)
 assert.equal(advance(0,[],edge,{x:0,z:.1},false).fall,true)
 const slow=advance(0,[],feet,{x:0,z:1},true)
 assert.equal(slow.fall,false)
 assert.equal(slow.pos.z,2.49)
 const bridge=advance(0,solutions[0][0],feet,{x:0,z:4},false)
 assert.equal(bridge.cell.z,6)
 assert.equal(bridge.fall,false)
 assert.equal(safe(0,solutions[0][0],{x:1,z:4}),false)
 assert.equal(reason(3,solutions[3][0],piece('pencil',-1,3)),'자가 받쳐진 칸이에요.')
})

test('두 단 턱은 막히고 발판을 놓으면 같은 방향으로 올라간다',()=>{
 const cell={x:0,z:2},feet={cell,pos:cell}
 const blocked=advance(1,[],feet,{x:0,z:1},false)
 assert.equal(blocked.high,true)
 assert.deepEqual(blocked.cell,cell)
 assert.deepEqual(advance(1,solutions[1][0],feet,{x:0,z:1},false).cell,{x:0,z:3})
})
