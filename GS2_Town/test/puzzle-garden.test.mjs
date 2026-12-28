import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Controls} from '../src/controls.ts'
import {createAvatar,defaultLook} from '../src/avatar/index.ts'
import {create} from '../src/field/puzzle.ts'
import {garden} from '../src/field/puzzle/garden.ts'
import {tool} from '../src/field/puzzle/models.ts'
import {directions,grid,offsets,sections,step,world} from '../src/field/shared/puzzle.ts'

const drive=key=>Controls.prototype.read.call({keys:new Set([key]),held:new Map(),x:0,y:0})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8)

test('화살표, 격자, 캐릭터 방향과 기울어진 화면에서의 이동이 일치한다',()=>{
 const stage=new T.Scene(),view=garden(0,false,stage)
 const land=view.scene.root.children[0]
 view.scene.root.updateMatrixWorld()
 for(const [i,s] of sections.entries()){
  view.section(i)
  const c=s.start
  const camera=view.focus(c,0,false,4/3)
  const delta=camera.az-land.rotation.y
  assert.ok(Math.abs(delta)>=Math.PI/10&&Math.abs(delta)<=Math.PI*24/180)
  const right=new T.Vector3(Math.cos(camera.az),0,-Math.sin(camera.az))
  const up=new T.Vector3(-Math.sin(camera.az),0,-Math.cos(camera.az))
  for(const [j,key] of ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].entries()){
   const input=drive(key),dir=directions[j],d=grid(input.x,input.z)
   close(d.x,dir.x)
   close(d.z,dir.z)
   const next=step(c,dir),point=view.position(next)
   const model=land.localToWorld(new T.Vector3(next.x,0,-offsets[i]-next.z))
   assert.deepEqual(point,world(next.x,offsets[i]+next.z))
   close(model.x,point.x)
   close(model.z,point.z)
   const v=model.sub(land.localToWorld(new T.Vector3(c.x,0,-offsets[i]-c.z)))
   const yaw=Math.atan2(input.x,input.z)
   close(v.x,Math.sin(yaw))
   close(v.z,Math.cos(yaw))
   assert.ok(v.dot(j%2?right:up)*(j<2?1:-1)>.9)
  }
 }
 view.scene.dispose()
})

test('자가 차례대로 펴지고 연필 선이 먼저 그려진 뒤 발판이 솟는다',()=>{
 const root=new T.Group()
 const fold=tool(root,{x:1,z:4,tool:'ruler'},0,-4)
 const [,first,last]=root.children[0].children
 fold(.1)
 assert.ok(Math.abs(first.rotation.x)<Math.abs(last.rotation.x))
 fold(.4)
 close(first.rotation.x,0)
 close(last.rotation.x,0)
 const draw=tool(root,{x:0,z:2,tool:'pencil'},0,-2)
 const [block,line]=root.children[1].children
 draw(.1)
 assert.equal(block.visible,false)
 assert.ok(line.geometry.drawRange.count>0)
 assert.ok(line.geometry.drawRange.count<line.geometry.attributes.position.count)
 draw(.45)
 assert.equal(block.visible,true)
 assert.equal(line.visible,false)
 close(block.scale.y,1)
})

test('배치, 회수, 완주 중에도 전체 정원과 기본 캐릭터가 그리기 한도 안에 있다',()=>{
 const stage=new T.Scene(),view=garden(0,false,stage)
 stage.add(view.scene.root,createAvatar(defaultLook(1)).root)
 const check=()=>{
  let calls=0,triangles=0
  stage.traverseVisible(o=>{
   if(!o.isMesh)return
   calls++
   const count=(o.geometry.index??o.geometry.attributes.position).count
   triangles+=count/3*(o.isInstancedMesh?o.count:1)
  })
  assert.ok(calls<=90&&triangles<=120000)
 }
 const path=[[['ruler',1,4]],[['pencil',0,2]],[['eraser',0,2]],[['pencil',1,2],['ruler',1,5]]]
 for(const [i,steps] of path.entries()){
  view.section(i)
  let pieces=[]
  for(const [tool,x,z] of steps){
   const next={tool,x,z}
   view.update(pieces,next)
   check()
   view.animate(.1,.1,.3)
   if(tool==='eraser'){
    const fading=[]
    stage.traverseVisible(o=>{if(o.material?.opacity===.5)fading.push(o)})
    assert.equal(fading.length,1)
   }
   pieces=[...pieces,next]
   view.update(pieces)
   view.animate(.1,.1,0)
   check()
   view.animate(.4,.5,0)
   view.update(pieces,next)
   view.update(pieces.slice(0,-1))
   check()
   view.update(pieces)
   view.animate(.5,.5,0)
  }
 }
 view.ring(.4)
 check()
 view.scene.dispose()
 assert.equal(stage.fog,null)
 assert.equal(stage.children.length,1)
})

function play(t,reduce=false){
 const node={style:{removeProperty(){},setProperty(){}},dataset:{},firstChild:{},
  querySelector(){return node},querySelectorAll(){return []},addEventListener(){},append(){},remove(){}}
 globalThis.document={createElement:()=>node,querySelector:()=>node}
 globalThis.matchMedia=()=>({matches:reduce})
 const stage={scene:new T.Scene(),aspect:16/9,refocus(){},sparks:{clear(){},burst(){}}}
 const me={zone:'puzzle',activity:{id:'run',started:1000},field:{puzzle:{last:true}}}
 const game={zone:me.zone,me,stage,s:{me,mode:'free'},controls:{clear(){}},fx:{play(){}},float(){},
  hero:{place(p,yaw){Object.assign(this,p,{yaw})},play(){}},link:{now:()=>now}}
 const requests=[]
 let now=1000
 const puzzle=create(game,{act(type){requests.push(type);return new Promise(()=>{})}})
 puzzle.sync(game.s)
 const scene=stage.createPuzzle()
 t.after(()=>{scene.dispose();delete globalThis.document;delete globalThis.matchMedia})
 function tick(ms,key){
  now+=ms
  puzzle.tick(ms/1000,drive(key))
 }
 tick(150)
 puzzle.intent('tool1')
 assert.equal(puzzle.note(),'놓을 칸을 골라요.')
 puzzle.intent('attack')
 assert.equal(puzzle.note(),'한쪽 끝이 허공이에요.')
 puzzle.intent('menu')
 tick(190,'ArrowRight')
 close(game.hero.yaw,Math.PI*.75)
 tick(190,'ArrowUp')
 close(game.hero.yaw,-Math.PI*.75)
 puzzle.intent('tool2')
 puzzle.intent('attack')
 tick(130)
 tick(380,'ArrowUp')
 puzzle.intent('tool1')
 puzzle.key(true)
 tick(50,'ArrowUp')
 puzzle.intent('attack')
 tick(130)
 tick(1100,'ArrowUp')
 tick(190,'ArrowLeft')
 assert.equal(puzzle.note(),'별 종이 울렸어요!')
 return {game,puzzle,requests,tick}
}

test('종을 울리고 1.6초 뒤에만 한 번 완료 요청을 보낸다',t=>{
 const {game,requests,tick}=play(t)
 const width=game.stage.frameAnchor.width
 tick(1599)
 assert.deepEqual(requests,[])
 assert.ok(game.stage.frameAnchor.width<width)
 tick(1)
 tick(100)
 assert.deepEqual(requests,['puzzle-finish'])
})

test('움직임 줄이기에서는 카메라가 당겨지지 않고 소집되면 완료 요청을 취소한다',t=>{
 const {game,puzzle,requests,tick}=play(t,true)
 const width=game.stage.frameAnchor.width
 tick(900)
 assert.equal(game.stage.frameAnchor.width,width)
 game.s.mode='recall'
 puzzle.clear()
 tick(900)
 assert.equal(game.stage.frameAnchor,undefined)
 assert.deepEqual(requests,[])
})
