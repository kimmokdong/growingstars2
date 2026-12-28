import * as T from 'three'
import {createSoil,createStream} from 'gs2/gardenWater.ts'
import {parkParts} from 'gs2/park.ts'
import {finishBuild,groundY,RIVER,HALF_RIVER,CROSS_Z,CROSS_X,BRIDGE_HALF} from 'gs2/world.ts'
import {createStudent} from 'gs2/student.ts'
import {Brush} from 'gs2/gardenMesh.ts'
import {cattails,daisy,grass} from 'gs2/gardenPlants.ts'
import {seeded} from './textures.js'
const rng=seeded(20270321),pi=Math.PI
const up=new T.Vector3(0,1,0)
const trees=[
 // 큰길 건너 작은 숲
 ['oak',-8.45,-1.62,3.23,.59],['birch',-10.93,-2.53,3.37,.94],
 ['apple',-11.12,1.86,2.82,1.24],['sapling',-8.16,2.85,2.43,1.32],
 ['birch',-8.12,-4.8,3.06,.4],['oak',-10.61,-6.26,3.83,1.04],
 ['apple',-7.82,-7.6,2.84,1.82],['oak',-8.34,5.36,3.42,1.07],
 ['birch',-11.42,5.15,3.13,.51],['sapling',-9.63,7.52,3.27,.24],
 ['oak',-12.9,-.77,3.25,1.04],['sapling',-13.14,3.06,3.1,1.22],
 ['apple',-13.69,-4.55,2.81,1.15],['birch',-14.98,-2.21,3.22,.27],
 ['oak',-13.51,6.64,3.54,.13],['oak',-7.94,8.74,3.49,1.18],
 ['birch',-8.74,-10.1,3.42,.28],['oak',-13.43,-8.87,3.37,-.12],
 // 학교 숲길
 ['birch',-2.6,-3.85,2.67,1.21],['sapling',-2.57,4.45,2.38,.63],
 ['apple',1.53,-3.4,2.72,.84],['oak',4.58,-3.67,3.13,1.03],
 ['sapling',7.18,-1.64,2.91,.89],['oak',7.33,1.84,3.26,.4],
 ['birch',8.67,4.99,3.28,1.06],['apple',5.44,5.31,2.75,.93],
 ['oak',2.15,6.55,3.17,.18],['birch',.67,8.97,3.22,1.02],
 ['oak',-2.63,8.19,3.46,.74],['sapling',-3.05,-7.62,2.6,.24],
 ['oak',8.34,-4.21,3.18,.48],['birch',10.48,-2.09,3.04,.67],
 ['apple',9.55,2.36,2.92,1.68],['oak',4.39,8.84,3.62,.28],
 ['birch',-2.95,11.45,3.14,.62],['oak',-7.67,11.51,3.44,.42]
]
const den=['granite','river','split','slate','granite','river','slate','split']
const heightByName={oak:1.906,birch:1.946,apple:1.813,sapling:2.662}
function shadow(size){
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(32,32,3,32,32,32)
 gradient.addColorStop(0,'rgba(33,42,35,.52)');gradient.addColorStop(.46,'rgba(36,56,51,.28)');gradient.addColorStop(1,'rgba(42,47,49,0)')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64)
 const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),m,size)
 mesh.count=0;mesh.frustumCulled=false;return mesh
}
export function landscape(scene){
 const root=new T.Group();scene.add(root)
 const shade=createSoil(root,'C')
 const stream=createStream(root,'C')
 const park=finishBuild(parkParts('C'))
 root.add(park.root)
 const groups={},beds=new Map(),mk=(x,z)=>{
  const k=Math.floor(x/4.6)+'/'+Math.floor(z/4.6)
  if(!beds.has(k))beds.set(k,new Brush('C'))
  return beds.get(k)
 }
 function place(key,x,y,z,angle,sx,sy,sz){
   const mat=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(up,angle),new T.Vector3(sx,sy,sz))
   ;(groups[key]??=[]).push({x,y,z,mat})
 }
 function cluster(x,z,petal=0xfffbe9,scale=1){
   const b=mk(x,z)
   for(let i=0;i<4;i++){
    const dx=x+.21*Math.cos(i*1.774)*rng()*1.46,dz=z+.21*Math.sin(i*1.774)*rng()*1.46
    daisy(b,dx,dz,scale*(.73+.48*rng()),Math.floor(rng()*55677),i===0?0xffd333:petal)
    shade(dx,dz,.226,.22,.32)
   }
 }
 for(const [k,x,z,h,a] of trees){
   const s=h/heightByName[k]
   place(k,x,-.036,z,a,s*.99,s,s*1.09)
   shade(x,z,h*.49,h*.43,.38);shade(x,z,.59,.57,.84)
   for(let j=0;j<5;j++){
    const x1=x+.58*Math.cos(j*2.5),z1=z+.52*Math.sin(j*2.5)
    grass(mk(x1,z1),x1,z1,.56+.67*rng(),Math.floor(rng()*14783))
   }
   if(rng()>.37)cluster(x+.73,z+.54,rng()>.63?0xffb89c:0xfffeec,.83)
 }
 const stones=[
 ['granite',-8.36,-2.42,1.18,.63],['river',-7.47,-2.24,.79,.45],['slate',-7.81,-2.85,.74,.71],
 ['split',-9.83,-1.63,.68,.29],['slate',-9.28,-1.35,.64,1.82],
 ['river',-10.28,2.25,.82,.63],['granite',-10.45,3.01,1.32,2.45],
 ['granite',-7.97,4.38,.79,1.44],['split',-8.68,4.09,.48,.62],
 ['slate',-2.62,-2.98,.96,.74],['river',-2.16,-3.02,.48,-.22],
 ['river',2.34,-3.6,.89,1.55],['granite',3.69,-3.49,1.03,.31],['split',3.02,-3.56,.56,2.21],
 ['slate',4.15,5.59,1.33,-.35],['granite',4.1,5.07,.78,1.7],
 ['slate',-2.16,5.27,.82,1.81],['river',5.58,5.96,.85,1.1]
 ]
 for(const [key,x,z,size,rot]of stones){
   place(key,x,-.027,z,rot,size,size,size)
   shade(x,z,.78*size,.76*size,.74)
 }
 for(const dir of [-1,1]){
  const bank=RIVER+dir*HALF_RIVER
  for(let i=0;i<28;i++){
   const z=-10.1+i*.79+rng()*.19
   if(Math.abs(z-CROSS_Z)<1.04)continue
   const x=bank+dir*(rng()*.22-.14),s=.46+rng()*.47
   const k=den[(i+(dir>0?3:0))%den.length],rot=rng()*pi
   if(i%5!==2){
    place(k,x,-.084,z,rot,s,s*(k==='slate'?1.46:1.16),s)
    shade(x+.066*dir,z,.84*s,.92*s,.76)
   }
   if(i%3===0||i%5===2){
     const sx=x+dir*.23,sz=z+(i%5===2?.06:.37)
     cattails(mk(sx,sz),sx,sz,.68+rng()*.46,7876+247*i,i%3===0)
     shade(sx,sz,.54,.45,.61)
   }
   if(i%4===1)cluster(x+dir*.64,z+.29,dir>0?0xfffee8:0xf5c2be,.78)
   if(i%3===2){
     place('river',x-dir*.14,-.099,z+.27,rot+.5,.37,.44,.32)
     // 작은 모래자갈은 개별 고밀도 판석 대신 주변 풀과 같은 지형 묶음으로 그린다.
     mk(x,z).ball(x-dir*.24,-.119,z-.35,.20,.135,.22,0x849291,'pebble',rot,.14)
   }
   for(let j=0;j<4;j++){
     const px=x+dir*(rng()*.43-.41),pz=z+(rng()-.5)*.93,s=.044+rng()*.115
     mk(px,pz).ball(px,-.123,pz,s,s*.82,s*1.47,j%2?0x788889:0x879190,'jewel',rng()*pi,.28)
   }
  }
 }
 for(const [x,z,col,s] of [[-9.55,1.46,0xff9281,1.02],[-10.45,-1.54,0xffafdc,.9],[-7.34,-1.26,0xfff9e3,1.02],[-8.69,2.23,0xffae9a,.97],[-8.1,-3.79,0xf7b1d0,.98],[-7.32,-4.4,0xfffdeb,1],[-9.76,3.44,0xfffbf4,1],[-2.38,-1.68,0xfff6ca,.86],[-1.99,2.2,0xfffbe1,1.18],[2.74,-3,0xffcdd8,1.17],[4.56,-2.72,0xfff9ec,.94],[3.69,4.79,0xffd06e,1.14],[1.85,5.95,0xffe2c7,.98],[.59,-2.72,0xfffde2,.96]])cluster(x,z,col,s)
 for(let i=0;i<645;i++){
   const x=rng()*27-15,z=rng()*20-9
   if(Math.abs(x-RIVER)<1.52||Math.abs(x-CROSS_X)<.92||Math.abs(z-CROSS_Z)<.93||x>-3.8&&z<-4.68)continue
   if(rng()<.48&&x>-3.76&&x<5.47&&z>-4&&z<4.8)continue
   const s=.43+rng()*.72
   grass(mk(x,z),x,z,s,Math.round(rng()*52487))
   shade(x,z,.26*s,.29*s,.44)
   if(i%12===0)cluster(x,z,0xfffcdc,.77)
 }
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 for(const [k,b] of beds){
   const mesh=b.finish(mat,'풀밭 · '+k)
   mesh.castShadow=false;mesh.receiveShadow=true;root.add(mesh)
 }
 root.updateMatrixWorld(true)
 const parts=[]
 root.traverse(mesh=>{
   if(!mesh.isMesh||mesh.isInstancedMesh||!mesh.visible)return
   if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
   parts.push({mesh,bounds:mesh.geometry.boundingBox})
 })
 const p=new T.Matrix4(),pv=new T.Matrix4(),box=new T.Box3()
 function cull(cam,all=false){
   pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   for(const {mesh,bounds}of parts){
     p.multiplyMatrices(pv,mesh.matrixWorld)
     box.copy(bounds).applyMatrix4(p)
     mesh.visible=all||box.min.x<1.02&&box.max.x>-1.02&&box.min.y<1.02&&box.max.y>-1.02
   }
 }
 return {root,groups,stream,cull}
}
export function nature(scene,lib,groups){
 let batches=[],mode='',serial=0
 const root=new T.Group()
 scene.add(root)
 const queue=[],box=new T.Box3(),vp=new T.Matrix4(),matrix=new T.Matrix4()
 async function change(next){
  const token=++serial
  const loaded=await Promise.all(Object.keys(groups).map(async key=>[key,await lib.load(key,next)]))
  if(token!==serial)return false
  for(const {mesh}of batches){root.remove(mesh);mesh.dispose()}
  batches=[];queue.length=0;mode=next
  for(const [key,parts] of loaded){
    const points=groups[key].map(p=>{
      const rect=lib.bounds(key)
      return {...p,rect,tree:rect.max.y>1.1,visible:true}
    })
    queue.push(...points)
    for(const p of parts){
      if(p.leaf&&mode==='plain')continue
      const mesh=new T.InstancedMesh(p.geometry,p.material,points.length)
      mesh.castShadow=!p.leaf
      mesh.receiveShadow=true
      mesh.frustumCulled=false
      mesh.name=key+(p.leaf?'_leaves':'_solid')
      root.add(mesh)
      batches.push({mesh,points,key,leaf:p.leaf,tri:p.triangles})
    }
  }
  return true
 }
 function position(cam,all=false){
   const count={tree:0,stone:0,tri:0,calls:0,leaf:0}
   matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   for(const p of queue){
    box.copy(p.rect).applyMatrix4(vp.multiplyMatrices(matrix,p.mat))
    p.visible=all||box.min.x<1.01&&box.max.x>-1.01&&box.min.y<1.01&&box.max.y>-1.01
    if(p.visible){if(p.tree)count.tree++;else count.stone++}
   }
   for(const {mesh,points,tri,leaf}of batches){
     mesh.count=0
     for(const p of points)if(p.visible)mesh.setMatrixAt(mesh.count++,p.mat)
     mesh.visible=mesh.count>0
     if(mesh.visible){
       mesh.instanceMatrix.needsUpdate=true;count.calls++;count.tri+=tri*mesh.count
       if(leaf)count.leaf+=tri*mesh.count/2
     }
   }
   return count
 }
 return {change,position,root}
}
export function classroom(scene){
 const main=new T.Group(),people=[],foot=shadow(48)
 main.add(foot);scene.add(main)
 const stand=new T.Object3D()
 const small=[
  [-7.38,.36,.62],[-5.2,.38,-1.03],[-6.98,2.01,1.48],[-9.87,1.62,1.45],[-2.51,.28,-.68],
  [-.58,-2.63,1.17],[2.41,-1.87,.34],[2.83,2.03,2.43]
 ]
 const crowd=[]
 for(let j=0;j<4;j++)for(let i=0;i<6;i++){
   const x=(i-2.5)*1.18+(j%2)*.21,z=(j-1.5)*1.12
   crowd.push([1.12+x,.74+z,.72+Math.sin(i*.8+j*2.61)*.83])
 }
 let positions=[]
 function populate(many){
   positions=many?crowd:small
   while(people.length<positions.length){
    const i=people.length,p=createStudent('B',['hero','pink','blue','mint','violet'][i]||'extra',i)
    p.root.traverse(o=>{o.castShadow=false})
    people.push(p);main.add(p.root)
   }
   foot.count=0
   for(let i=0;i<people.length;i++){
    const p=people[i]
    p.root.visible=i<positions.length
    if(!p.root.visible)continue
    const [x,z,yaw]=positions[i],y=groundY(x,z)
    p.root.position.set(x,y,z);p.root.rotation.y=yaw
    const slope=Math.atan((groundY(x+.025,z)-groundY(x-.025,z))*20)
    for(const [dx,dz,w,d]of [[.08,-.17,.75,.92],[0,.02,.59,.43]]){
     stand.position.set(x+dx,y+.021+dx*Math.tan(slope),z+dz)
     stand.rotation.set(0,-.47,slope,'ZXY')
     stand.scale.set(w,1,d);stand.updateMatrix();foot.setMatrixAt(foot.count++,stand.matrix)
    }
   }
   foot.instanceMatrix.needsUpdate=true
 }
 const projected=new T.Vector3()
 function tick(time,camera){
   let n=0
   for(let i=0;i<positions.length;i++){
     const p=people[i],a=p.root.position
     const q=projected.set(a.x,a.y+.73,a.z).project(camera)
     if(Math.abs(q.x)<1&&Math.abs(q.y)<1)n++
     p.root.visible=Math.abs(q.x)<1.22&&Math.abs(q.y)<1.38
     if(p.root.visible)p.pose({time:time+.53*i,phase:.36,action:'idle',move:0,combo:0})
   }
   return n
 }
 populate(false)
 return {populate,tick,main}
}
