import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {Group,InstancedMesh} from 'three'
import {ClosedPaths,spans,hatch} from '../src/field/closed.ts'
import {makeGround} from '../src/field/shared/ground.ts'

const base=JSON.parse(readFileSync(new URL('../server/field/layout.json',import.meta.url),'utf8'))
const area={id:'park',name:'공원',open:false,xy:[[0,0],[8,0],[8,6],[0,6]]}
const ground=makeGround({areas:[area],habitats:[],bins:[]})
const clear=()=>true

test('교사 배치와 지도 편집기의 활동 수정본을 같은 형식으로 읽는다',async t=>{
 globalThis.location={search:'?room=studio'}
 t.after(()=>{delete globalThis.location})
 const {layoutFile,readLayoutFile}=await import('../src/teacher-zones.ts')
 const layout={...base,areas:[area],digs:[{id:'seed',x:2,z:3}],litter:{off:['paper']}}
 const field=layoutFile({base,layout,revision:1})
 assert.deepEqual(field,{schema:base.schema,mapVersion:base.mapVersion,areas:layout.areas,digs:layout.digs,litter:layout.litter})
 const read=value=>readLayoutFile(JSON.stringify(value),base)
 assert.deepEqual(read(field),field)
 assert.deepEqual(read({schema:'건물',edits:{},field}),field)
 assert.deepEqual(read({schema:'건물',edits:{},field:{areas:[area]}}),{schema:base.schema,mapVersion:base.mapVersion,areas:[area]})
 assert.deepEqual(read(layoutFile({base,layout:base,revision:0})),{schema:base.schema,mapVersion:base.mapVersion})
 assert.throws(()=>read({...field,mapVersion:'다른 지도'}),/다른 지도/)
 assert.throws(()=>read({schema:'건물',edits:{}}),/활동 구역/)
 assert.throws(()=>read({...field,edits:[]}),/활동 구역/)
})

test('정방향과 역방향 경계에서 걸어갈 수 있는 부분만 잇는다',()=>{
 const walkable=(x,z)=>z<=0&&x>=1&&x<3
 for(const xy of [area.xy,area.xy.slice().reverse()]){
  const paths=spans([{...area,xy}],ground,walkable)
  assert.equal(paths.length,1)
  const {a,b}=paths[0]
  assert.equal(a.z,0);assert.equal(b.z,0)
  assert.ok(Math.abs(Math.abs(a.x-b.x)-2)<.01)
 }
 assert.deepEqual(spans([area],ground,()=>false),[])
 assert.deepEqual(spans([{...area,open:true}],ground,clear),[])
})

test('닫힌 길을 향해 밀 때만 안내하고 20초 뒤에 다시 보여 준다',()=>{
 const closed=new ClosedPaths()
 const push=(x,dx,dz,now,walkable=clear)=>closed.push({x,z:3},dx,dz,now,ground,walkable)
 push(-2.01,1,0,1000)
 push(-1,0,1,1000)
 push(-1,-1,0,1000)
 push(-1,1,0,1000,x=>x<-.5)
 assert.equal(closed.message(1000),'')
 push(-2,1,0,1000)
 assert.equal(closed.message(1000),'지금은 닫힌 길이에요. 선생님이 열면 갈 수 있어요.')
 push(-1,1,0,20999)
 assert.equal(closed.message(20999),'')
 push(-1,1,0,21000)
 assert.ok(closed.message(21000))
 closed.update([],ground)
 assert.equal(closed.message(21000),'')
})

test('말뚝과 줄, 팻말은 세 묶음으로 그리며 구역을 열면 모두 제거한다',t=>{
 const words=[]
 const ctx={fillRect(){},beginPath(){},arc(){},fill(){},fillText(text){words.push(text)}}
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 t.after(()=>{delete globalThis.document})
 const town={root:new Group(),walkable:clear},closed=new ClosedPaths()
 closed.update([area],ground,town)
 const models=town.root.children[0].children
 assert.equal(models.length,3)
 assert.ok(models.every(m=>m instanceof InstancedMesh&&m.count>0))
 assert.deepEqual(words,['쉬는 길'])
 const disposed=[]
 for(const m of models)m.addEventListener('dispose',()=>disposed.push(m))
 closed.update([{...area,open:true}],ground,town)
 assert.deepEqual(disposed,models)
 assert.equal(town.root.children.length,0)
})

test('긴 권역 경계는 접근한 구간만 만들고 멀어지거나 다시 열면 해제한다',t=>{
 const ctx={fillRect(){},beginPath(){},arc(){},fill(){},fillText(){}}
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 t.after(()=>{delete globalThis.document})
 const paths=new ClosedPaths(),layout={areas:[],habitats:[],bins:[],closedDistricts:['south']}
 const g=makeGround(layout),root=new Group()
 let checks=0
 const town={root,walkable:()=>{checks++;return true}}
 paths.update([],g,town)
 paths.approach({x:0,z:-500},g,town)
 assert.equal(checks,0)
 const near={x:0,z:96}
 paths.approach(near,g,town)
 assert.ok(checks>0&&checks<700)
 assert.equal(root.children.length,1)
 const models=root.children[0].children
 assert.equal(models.length,3)
 assert.ok(models[0].count<90)
 paths.approach({x:2,z:94},g,town)
 assert.equal(root.children[0].children,models)
 paths.approach({x:0,z:0},g,town)
 assert.equal(root.children.length,0)
 paths.approach(near,g,town)
 paths.update([],makeGround({...layout,closedDistricts:[]}),town)
 assert.equal(root.children.length,0)
})

test('지도 빗금은 보이는 닫힌 구역의 경계 안에만 그린다',()=>{
 const calls=[]
 const c={canvas:{width:100}}
 for(const key of ['save','restore','beginPath','moveTo','lineTo','closePath','fill','stroke','clip']){
  c[key]=()=>calls.push(key)
 }
 hatch(c,[{...area,open:true},area],({x,z})=>({x:x+10,y:z+10}))
 assert.equal(calls.filter(k=>k==='clip').length,1)
 assert.ok(calls.indexOf('moveTo')>calls.indexOf('clip'))
 assert.equal(calls.at(-1),'restore')
})
