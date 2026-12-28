import test from 'node:test'
import assert from 'node:assert/strict'
import {Surfaces,exposed} from '../src/town/surfaces.ts'
import {markedPaths} from '../src/town/junctions.ts'
import {sharedLane} from '../src/town/pilotDistrict.ts'
import {railPath,railLanes,districtEnd} from '../src/town/railDeck.ts'
const lane=(id,xy,width=6.3)=>({id,xy,width,layer:'road',kind:'secondary',bounds:[-100,-100,100,100]})
const east=lane(1,[[-30,0],[30,0]],11),north=lane(2,[[0,-30],[0,30]])

test('사거리 중앙·가장자리 노면 표시를 차도 밖에서 끊는다',()=>{
 assert.deepEqual(markedPaths(north,[east,north]),[[[0,-30],[0,-6]],[[0,6],[0,30]]])
 const [left,right]=markedPaths(east,[north,east])
 assert.ok(left.at(-1)[0]<-3.15&&right[0][0]>3.15)
})
test('도로가 교차점에서 분절돼도 T자와 비스듬한 접근부를 모두 비운다',()=>{
 const road=lane(3,[[0,0],[5,10],[20,40]])
 const pieces=markedPaths(road,[east,road])
 assert.equal(pieces.length,1)
 assert.ok(pieces[0][0][1]>6)
 assert.deepEqual(pieces[0].at(-1),[20,40])
})
test('맞은편 연속 도로, 지하차도, 고가차도는 지상의 표시를 자르지 않는다',()=>{
 const parts=markedPaths(east,[east,{...north,tunnel:true},{...north,bridge:true},lane(4,[[30,0],[40,0]])])
 assert.deepEqual(parts,[east.xy])
})
test('보행로로 바꾸는 골목과 보호할 공식 도로를 구분한다',()=>{
 const alley={...north,kind:'residential',name:'한빛길',lanes:'1'}
 assert.ok(sharedLane(alley))
 for(const o of [{lanes:'2'},{bridge:true},{restricted:true},{width:7},{name:'와석순환로'}])assert.equal(sharedLane({...alley,...o}),false)
})
test('점선 경계 안에서 과선교 난간이 끝나며 기존 지도의 길이는 유지된다',()=>{
 for(const lane of railLanes){
  assert.equal(railPath(lane,0,districtEnd)[1][0],639.1)
  assert.equal(railPath(lane)[1][0],645.1)
 }
})

function stripes(...features){
 const plan=new Surfaces({features,trails:[]}),marks=[]
 for(const f of features)plan.paint({stripe:(a,b,y,w,color)=>marks.push({id:f.id,a,b,y,w,color})},f)
 return marks
}
test('좁은 간격을 두고 이어진 두 포장 사이의 도색 경계를 복원한다',()=>{
 const parts=[]
 exposed([0,0],[30,0],x=>x>5&&x<10||x>12&&x<20,(a,b)=>parts.push([Math.round(a[0]),Math.round(b[0])]))
 assert.deepEqual(parts,[[0,5],[10,12],[20,30]])
})
test('같은 이름의 완만한 분기에서도 포장 안쪽 경계선이 교차하지 않는다',()=>{
 const f={...lane(51,[[0,0],[45,0]],10),name:'동서대로'}
 const g={...lane(52,[[0,0],[45,12]],6),name:'동서대로'}
 const marks=stripes(f,g).filter(m=>m.w===.119&&m.id===g.id)
 assert.ok(marks.length>0)
 for(const {a,b} of marks)assert.ok(Math.abs(a[1])>=5&&Math.abs(b[1])>=5)
})
test('도로가 좁아지면 바깥쪽 흰 선을 좁은 쪽으로 모으고 점선을 끊는다',()=>{
 const [a,b]=[lane(71,[[-50,0],[0,0]],11),lane(72,[[0,0],[40,0]],6.3)]
 const marks=stripes(a,b).filter(m=>m.id===71)
 assert.ok(marks.some(m=>m.w===.119&&m.a[1]>5&&m.b[1]<3&&m.b[1]>2.7))
 assert.ok(!marks.some(m=>m.w===.12&&m.b[0]>-4))
})
test('지상 차도에서 터널·고가의 교차 폭만큼 선을 지우지 않는다',()=>{
 const marks=stripes(east,{...north,tunnel:true},{...north,id:9,bridge:true})
 assert.ok(marks.some(m=>m.id===east.id&&m.w===.14&&m.a[0]===-30&&m.b[0]===30))
})
test('경의로 양쪽과 지하차도 진입로의 포장 네 개에 중앙선은 한 쌍만 나타난다',()=>{
 const road=(id,x,dir,name)=>({...lane(id,[[x,-dir*30],[x,dir*30]],12.4),name})
 const marks=stripes(road(1,-10,1,'경의로'),road(2,10,-1,'경의로'),road(3,-4,1,'한빛지하도로'),road(4,4,-1,'한빛지하도로'))
 const center=marks.filter(m=>m.color===0xffcf5a&&Math.min(m.a[1],m.b[1])<1&&Math.max(m.a[1],m.b[1])>1)
 assert.equal(center.length,2)
 assert.ok(center.every(m=>Math.abs(m.a[0])<.2))
 assert.ok(marks.filter(m=>m.w===.119).every(m=>Math.abs(m.a[0])>15))
})
