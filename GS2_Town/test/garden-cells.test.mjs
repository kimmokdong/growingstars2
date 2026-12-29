import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GardenCells,gardenCell,gardenView,showGarden} from '../src/town/gardenCells.ts'
import {northView,quarterView,elevation} from '../src/town/compass.ts'

const pose=(x,y,z,k=1,angle=0)=>new T.Matrix4().makeRotationY(angle)
 .scale(new T.Vector3(k,k,k)).setPosition(x,y,z)
const camera=(x,y,z,az,el,span,aspect)=>{
 const half=span*.5,w=half*aspect
 const c=new T.OrthographicCamera(-w,w,half,-half,.1,900)
 c.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(420).add(new T.Vector3(x,y,z))
 c.lookAt(x,y,z);c.updateMatrixWorld()
 return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
}
function make(poses,model=new T.BoxGeometry(2,5,1).translate(.41,2.48,-.13)){
 const cells=new GardenCells(poses.length,model)
 const near=new T.InstancedMesh(model,new T.MeshBasicMaterial(),poses.length)
 const groups=new Map(),m=new T.Matrix4()
 for(const [i,p] of poses.entries()){
  cells.add(i,m.copy(p))
  const key=gardenCell(p.elements[12],p.elements[14])
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(p)
 }
 return {near,cells,groups}
}
const uploaded=(mesh,n)=>mesh.instanceMatrix.array.slice(0,n*16)
const packed=poses=>Float32Array.from(poses.flatMap(m=>m.elements))

test('자유 카메라에서 경계에 걸친 수관·비탈·회전 시설의 표시 순서와 행렬이 전체 검사와 같다',()=>{
 const poses=[pose(-32.01,-3,-64.01,2.1,1.7),pose(-32,9,-64),pose(-31.9,0,-63.9,1.34,.2)]
 for(let i=0;i<3500;i++)poses.push(pose((i*107)%1181-581,9*Math.sin(i),((i*149)%791)-481,.43+(i%13)*.1,i*.77))
 const {cells,near,groups}=make(poses)
 assert.equal(cells.packedBytes,poses.length*52)
 const ordered=Array.from(groups.values()).flat(),sphere=near.geometry.boundingSphere
 for(const [x,z,az,tilt,span] of [[-32,-64,0,.43,13],[0,0,-.86,.83,110],[123,17,1.89,1.56,120],[0,0,.04,.91,1900]]){
  const frame=camera(x,3,z,az,tilt,span,1.6)
  const expected=ordered.filter(m=>frame.intersectsSphere(sphere.clone().applyMatrix4(m)))
  let probes=0
  const intersects=frame.intersectsSphere.bind(frame)
  frame.intersectsSphere=s=>{probes++;return intersects(s)}
  const n=cells.inspect(near,frame)
  assert.deepEqual(uploaded(near,n),packed(expected))
  if(span<150)assert.ok(probes<poses.length*.25,'먼 구역까지 개별 행렬을 모두 복원함')
 }
})

test('북쪽·쿼터뷰와 세로·가로 화면에서 보이는 부분은 남기고 반경 안의 화면 밖 조경은 덜 올린다',()=>{
 const poses=[]
 for(let i=-22;i<=22;i+=2)for(let j=-22;j<=22;j+=2)if(i*i+j*j<=23**2)
  poses.push(pose(i-32,2+Math.sin(i*.27)*3,j+64,.4+(j+22)/34,i+j))
 const {near,cells}=make(poses)
 for(const view of [northView,quarterView])for(const aspect of [.54,1.33,1.78,2.4]){
  const span=Math.max(8.35,Math.min(13.7,14.4/aspect))
  const n=cells.nearby(near,-32,64,23,1024,gardenView(view,aspect,2.79))
  assert.ok(n<poses.length*.9)
  const ids=new Set(),buffer=near.instanceMatrix.array
  for(let i=0;i<n;i++)ids.add([buffer[16*i+12],buffer[16*i+14]].join())
  for(const offset of [-1.6,0,1.6]){
   const frame=camera(-32+offset,2.79,64,view.az,elevation,span,aspect)
   for(const m of poses){
    if(!frame.intersectsSphere(near.geometry.boundingSphere.clone().applyMatrix4(m)))continue
    const e=m.elements
    assert.ok(ids.has([e[12],e[14]].join()),'화면 가장자리 누락')
   }
  }
 }
})

test('제자리 회전·셔틀 이동·자유 카메라·전망·복귀 시 근경과 원경을 올바르게 교체한다',t=>{
 const poses=[pose(12,0,0),pose(0,0,0),pose(200,2,100),pose(240,0,100)]
 const {near,cells}=make(poses,new T.BoxGeometry(.1,.1,.1))
 const far=new T.InstancedMesh(near.geometry,near.material,poses.length)
 const art={animators:[],range:1,focus:{y:.84}}
 t.mock.method(near,'setMatrixAt')
 globalThis.innerWidth=1280;globalThis.innerHeight=720
 t.after(()=>{delete globalThis.innerWidth;delete globalThis.innerHeight})
 showGarden(art,[{near,far,cells}])
 const update=art.animators[0],p={x:0,z:0}
 update(1,p,northView)
 assert.equal(near.count,1)
 update(2,p,northView)
 assert.equal(near.setMatrixAt.mock.callCount(),1)
 update(3,p,quarterView)
 assert.equal(near.count,2)
 Object.assign(p,{x:200,z:100})
 update(4,p,quarterView)
 assert.deepEqual(uploaded(near,near.count),packed([poses[2]]))
 art.range=3
 update(5,p,quarterView)
 assert.ok(!near.visible&&far.visible)
 assert.deepEqual(uploaded(far,far.count),packed(poses.slice(2)))
 art.inspection=camera(0,0,0,0,.52,7,1)
 update(6,p,northView)
 assert.ok(!far.visible&&near.visible)
 assert.deepEqual(uploaded(near,near.count),packed([poses[1]]))
 art.inspection=undefined;art.range=1
 update(7,p,northView)
 assert.deepEqual(uploaded(near,near.count),packed([poses[2]]))
})
