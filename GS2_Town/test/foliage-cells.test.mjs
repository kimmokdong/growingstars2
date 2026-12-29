import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,BoxGeometry,Color,Frustum,Matrix4,MeshLambertMaterial,Object3D,OrthographicCamera,Sphere} from 'three'
import {PlantCells,PlantWindow,plantSeed,plotIndex,step,touchesView} from '../src/town/foliageCells.ts'

function garden(count,verifyShadow=false){
  const seeds=[],rows=new Map(),original=[],geometry=new BoxGeometry(2,8,3).translate(.5,4,-.3)
  const tree=new Object3D()
  for(let i=0;i<count;i++){
    const x=(i*17.382)%160-80,z=(i*31.413)%160-80,y=Math.sin(i)*5+2
    const yaw=i*.41,k=.5+i%13*.17,v=.8+i%7*.1,color=[0xffffff,0xcaffe8,0xffd9e4][i%3]
    tree.position.set(x,y,z)
    tree.scale.set(k,k*v,k)
    tree.rotation.set(0,yaw,0)
    tree.updateMatrix()
    const seed=plantSeed(x,y,z,k,v,yaw,color)
    seeds.push(seed)
    const key=plotIndex(x)+128*plotIndex(z)
    if(!rows.has(key))rows.set(key,[])
    const mat=tree.matrix.clone()
    rows.get(key).push({mat,color})
    original.push(mat)
  }
  const cells=new PlantCells(count)
  let shadows=0
  const shadow=m=>assert.ok(m.equals(original[shadows++]))
  for(const _ of cells.pack(seeds,geometry,verifyShadow?shadow:undefined)){}
  if(verifyShadow)assert.equal(shadows,count)
  return {cells,geometry,rows}
}

test('솎은 식생을 구획별 28바이트로 압축해도 수관 회전·그림자·순서·색이 같다',()=>{
  const {cells,rows}=garden(2000,true)
  assert.equal(cells.data.byteLength,2000*28)
  assert.equal(cells.colors.length,3)
  const matrix=new Matrix4()
  for(const [key,group] of cells.rows){
    const expected=rows.get(key)
    assert.equal(group.end-group.first,expected.length*step)
    for(let i=group.first;i<group.end;i+=step){
      const {mat,color}=expected[(i-group.first)/step]
      assert.ok(cells.matrix(i,matrix).elements.every((v,j)=>v===Math.fround(mat.elements[j])))
      assert.ok(cells.colors[cells.data[i+6]].equals(new Color(color)))
    }
  }
})

test('구획 외곽 선별은 높은 지대, 회전 시점과 검수 카메라 가장자리의 나무를 누락하지 않는다',()=>{
  const {cells,geometry}=garden(2500)
  const camera=new OrthographicCamera(-13,13,6,-6,.1,150),box=new Box3(),sphere=new Sphere(),m=new Matrix4()
  const frame=new Frustum()
  let culled=0,visible=0
  for(let j=0;j<32;j++){
    const vx=Math.sin(j*.73),vz=Math.cos(j*.73),x=24*Math.sin(j),z=j-17
    const slope=(j%4)*.42,floor=j%5-2
    camera.position.set(x+vx*40,31,z+vz*40)
    camera.lookAt(x,floor,z)
    camera.updateMatrixWorld()
    frame.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const group of cells.rows.values()){
      const inBox=frame.intersectsBox(cells.bounds(group,box))
      const inView=touchesView(group,x,z,vx,vz,13,10,8,slope,floor,18*18)
      if(!inView)culled++
      for(let i=group.first;i<group.end;i+=step){
        const e=cells.matrix(i,m).elements,px=e[12],y=e[13],pz=e[14]
        if(frame.intersectsSphere(sphere.copy(geometry.boundingSphere).applyMatrix4(m)))assert.ok(inBox)
        const dx=px-x,dz=pz-z,depth=dx*vx+dz*vz-(y-floor)*slope
        if(dx*dx+dz*dz<=18*18&&Math.abs(dx*vz-dz*vx)<=13&&depth<=10&&depth>=-8){
          visible++
          assert.ok(inView)
        }
      }
    }
  }
  assert.ok(culled>0&&visible>0)
})

test('보이는 식생만큼만 늘리고 같은 선택은 재전송하지 않으며 검수 확대 뒤에도 재질을 유지한다',()=>{
  const {cells,geometry}=garden(1100)
  const material=new MeshLambertMaterial(),near=new PlantWindow(geometry,material,cells,1100)
  const {mesh}=near,matrix=new Matrix4(),expected=new Matrix4()
  mesh.userData.flora='oak'
  let released=0
  for(const item of [geometry,material])item.addEventListener('dispose',()=>released++)
  const select=(n,swap=-1)=>{
    for(let j=0;j<n;j++)near.add((j===swap?1000:j)*step)
    near.upload()
    assert.equal(mesh.visible,n>0)
    assert.equal(mesh.count,n)
  }
  assert.equal(mesh.instanceMatrix.count,32)
  select(20)
  select(41)
  assert.equal(mesh.instanceMatrix.count,64)
  select(850)
  assert.equal(mesh.instanceMatrix.count,1024)
  assert.equal(mesh.userData.flora,'oak')
  assert.equal(released,0)
  for(let j=0;j<850;j++){
    mesh.getMatrixAt(j,matrix)
    assert.ok(matrix.equals(cells.matrix(j*step,expected)))
    const color=cells.colors[cells.data[j*step+6]]
    assert.deepEqual(Array.from(mesh.instanceColor.array.subarray(j*3,j*3+3)),color.toArray().map(Math.fround))
  }
  for(const attr of [mesh.instanceMatrix,mesh.instanceColor])attr.clearUpdateRanges()
  const version=mesh.instanceMatrix.version
  select(850)
  select(0)
  select(10)
  assert.equal(mesh.instanceMatrix.version,version)
  select(10,3)
  assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:3*16,count:16}])
  assert.deepEqual(mesh.instanceColor.updateRanges,[{start:3*3,count:3}])
  select(10,4)
  assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:3*16,count:32}])
  const far=new PlantWindow(geometry,material,cells,63)
  for(let i=0;i<90;i++)far.add(i*step)
  far.upload()
  assert.equal(far.mesh.count,63)
  assert.equal(far.mesh.instanceMatrix.count,63)
})
