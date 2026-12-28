import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { MeshoptSimplifier as M } from 'meshoptimizer'
import { mineralGrain, leafAtlas, clamp, seeded } from './textures.js'
import { projectStone } from './project.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const {Vector3:V,Color:C}=T, ldr=new GLTFLoader(), exporter=new GLTFExporter()
const vec=(buf,i)=>new V().fromArray(buf,i*3)
const grade=(a,b,w)=>a+(b-a)*clamp(w)
function sampleMap(img){
 const c=document.createElement('canvas'); c.width=img.width;c.height=img.height
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(img,0,0)
 const pixels=ctx.getImageData(0,0,img.width,img.height).data
 return (u,v)=>{
  const k=4*(Math.floor(clamp(v,0,.999999)*img.height)*img.width+Math.floor(clamp(u,0,.999999)*img.width))
  return [pixels[k],pixels[k+1],pixels[k+2]]
 }
}
// 텍스처 경계를 따라 분리된 정점을 합칠 때 인접 면 안쪽에서 색을 얻는다.
function sampleMesh(g,tex){
 const xyz=[],rgb=[],hits=[],map=new Map(),indices=[]
 const pos=g.attributes.position,uv=g.attributes.uv
 const sample=sampleMap(tex.image)
 for(let j=0;j<g.index.count;j+=3){
  const ii=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)]
  const mid=ii.map(i=>new T.Vector2().fromBufferAttribute(uv,i)).reduce((a,b)=>a.add(b)).multiplyScalar(1/3)
  for(const i of ii){
   const p=new V().fromBufferAttribute(pos,i),key=p.toArray().map(v=>Math.round(v*10000)).join()
   let ix=map.get(key)
   if(ix===undefined){ix=hits.length;map.set(key,ix);xyz.push(...p.toArray());rgb.push(0,0,0);hits.push(0)}
   const v=new T.Vector2().fromBufferAttribute(uv,i).lerp(mid,.52),px=sample(v.x,v.y)
   for(let k=0;k<3;k++)rgb[3*ix+k]+=px[k]
   hits[ix]++;indices.push(ix)
  }
 }
 return {xyz:new Float32Array(xyz),rgb:Float32Array.from(rgb,(v,i)=>v/(hits[Math.floor(i/3)]*255)),indices:new Uint32Array(indices)}
}
function triData(geo,i){
 const a=new V().fromBufferAttribute(geo.attributes.position,geo.index.getX(i)), b=new V().fromBufferAttribute(geo.attributes.position,geo.index.getX(i+1)), c=new V().fromBufferAttribute(geo.attributes.position,geo.index.getX(i+2))
 const cross=b.clone().sub(a).cross(c.clone().sub(a))
 return {a,b,c,n:cross.clone().normalize(),area:cross.length()*.5,p:a.clone().add(b).add(c).multiplyScalar(1/3)}
}
const palette={
 oak:['185e45','518d40','a5c958'],
 birch:['236955','67a448','bfda6d'],
 apple:['1d6144','469447','a7ce4b'],
 sapling:['1b624d','438f4f','a6d85c']
}
function shade(key,lum,h=0){
 const [a,b,c]=palette[key]
 const t=clamp(lum)
 return t<.5?new C('#'+a).lerp(new C('#'+b),t*2):new C('#'+b).lerp(new C('#'+c),t*2-1)
}
function build(source,m){
 const tree=m.kind==='tree',key=m.key,rng=seeded(m.seed+5034)
 const {indices,xyz,rgb}=sampleMesh(source.geometry,source.material.map)
 const [simplified,error]=M.simplifyWithAttributes(indices,xyz,3,rgb,3,tree?[.033,.038,.031]:[.013,.013,.013],null,m.goal*3,.12,['Prune','Regularize'])
 const copy=simplified.slice(),[remap,count]=M.compactMesh(copy)
 const pos=new Float32Array(count*3),colors=new Float32Array(count*3)
 for(let j=0;j<remap.length;j++){
   const i=remap[j];if(i>=count)continue
   pos.set(xyz.subarray(j*3,j*3+3),i*3);colors.set(rgb.subarray(j*3,j*3+3),i*3)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(new T.BufferAttribute(new Uint16Array(copy),1))
 geo.computeVertexNormals();geo.computeBoundingBox()
 const normal=geo.attributes.normal.clone()
 const size=geo.boundingBox.getSize(new V()),height=size.y,minY=geo.boundingBox.min.y
 if(tree){
   for(let i=0;i<count;i++){
     const y=pos[i*3+1],amount=clamp((.13-y)/.13)
     if(amount>0){pos[i*3]*=1+.19*amount;pos[i*3+2]*=1+.19*amount}
   }
 }
 const leaf=[],fruit=[],lt=[],allCenters=[],color=new Float32Array(count*3),texCoord=new Float32Array(count*2)
 for(let i=0;i<count;i++){
   const [r,g,b]=vec(colors,i).toArray()
   const point=vec(pos,i),{x,y,z}=point,h=(y-minY)/height
   const n=new V().fromBufferAttribute(normal,i)
   const lum=(r*.26+g*.58+b*.16)
   const sprig=tree && h>.22 && (g>r*1.015 && g>b*1.04 || h>.44 && (g>r*.87&&g>b*1.07 || g>=r*.992 && g>.15))
   const red=key==='apple' && h>.26&&r>g*1.41&&r>b*1.43&&r>.38
   leaf.push(sprig);fruit.push(red)
   let col
   if(tree){
    if(sprig){
      const bright=clamp((lum-.27)*1.08+(h-.49)*.52+.39+n.y*.08+(rng()-.5)*.1)
      col=shade(key,bright).multiplyScalar(1.18)
      lt.push(point);allCenters.push({point,n,bright})
    }else if(red){
      col=shade(key,.29+h*.32)
    }else{
      const birch=key==='birch'
      const light=clamp((lum-.14)*1.58+h*.33+.02+(rng()-.5)*.075)
      col=new C(birch?0x73594c:0x56332e).lerp(new C(birch?0xf3edd5:0xba7750),light)
    }
   }else{
     let t=clamp((lum-.28)*1.16+.21+n.y*.17+h*.2+(rng()-.5)*.09)
     col=new C(key==='slate'?0x485764:0x515765).lerp(new C(key==='granite'?0xc6c0a6:0xbdc6bd),t)
     const moss=clamp((g-b)*6.5+(g-r)*1.8-.25)*clamp(h*2)*.84
     col.lerp(new C(0x8d994e),moss)
     col.multiplyScalar(.89+.19*clamp(h*2.6))
   }
   col.toArray(color,3*i)
   if(tree&&!sprig){texCoord[i*2]=(x*.71+z*.94)*7.6;texCoord[i*2+1]=y*1.23+x*.21}
    else {texCoord[i*2]=(x+z*.33+y*.17)*1.38;texCoord[i*2+1]=(z-x*.19-y*.81)*1.38}
 }
 geo.setAttribute('color',new T.BufferAttribute(color,3))
 geo.setAttribute('uv',new T.BufferAttribute(texCoord,2))
 // 줄기와 돌은 바깥 면을 조금 살리고, 수관은 부드러운 그라데이션으로 묶는다.
 const non=geo.toNonIndexed()
 const hard=non.attributes.normal.clone()
 non.computeVertexNormals()
 const nn=non.attributes.normal
 for(let i=0;i<nn.count;i++){
   const j=copy[i], v=new V().fromBufferAttribute(hard,i)
   const f=new V().fromBufferAttribute(nn,i)
   if(f.dot(v)<0)f.negate()
   v.lerp(f,tree?(leaf[j]?.23:.32):.79).normalize()
   nn.setXYZ(i,v.x,v.y,v.z)
   if(tree){
     const k=i-i%3,j0=copy[k],j1=copy[k+1],j2=copy[k+2]
     const y0=(pos[3*j0+1]+pos[3*j1+1]+pos[3*j2+1])/3
     const bark=y0<height*.67 && ![j0,j1,j2].some(u=>leaf[u]||fruit[u])
     const [x,y,z]=vec(pos,j).toArray(),h=(y-minY)/height
     const x1=clamp(.5+.45*(x*.96+z*.56)/(Math.max(size.x,size.z)*.62))
     const t=bark?clamp((x*.81+z*.65)*1.53+.5,.02,.98):x1
     if(bark&&key==='birch')non.attributes.uv.setXY(i,.525+t*.45,.026+.91*clamp(h*1.31))
     else if(bark)non.attributes.uv.setXY(i,.021+t*.455,.022+.44*clamp(h*1.39))
     else {
       const coord=u=>[pos[3*u]+.33*pos[3*u+2]+.17*pos[3*u+1],pos[3*u+2]-.19*pos[3*u]-.81*pos[3*u+1]]
       const tri=[coord(j0),coord(j1),coord(j2)]
       const q=[0,1].map(d=>{
         const p=tri.map(c=>c[d]*2.3),lo=Math.min(...p),hi=Math.max(...p)
         const range=Math.max(1,hi-lo)
         const bias=Math.max(0,1-(hi-lo))*.5
         return .025+(.45*((p[i%3]-lo)/range+bias))
       })
       non.attributes.uv.setXY(i,q[0],.5+q[1])
     }
   }
 }
 const root=new T.Group()
 const map=tree?mineralGrain():projectStone(source,non,m)
 const rock=new T.Mesh(non,new T.MeshStandardMaterial({map,vertexColors:true,roughness:1,metalness:0,side:T.DoubleSide}))
 rock.material.name=map.name;rock.name=tree?'branch_crown':'river_rock'
 root.add(rock)
 let fruitCount=0
 if(key==='apple'){
   // 선택한 열매가 녹색 표면과 섞이지 않도록 자체 면을 두고 가지 끝에 노출한다.
   const collection=[non],anchors=[]
   const selected=fruit.map((r,j)=>r?vec(pos,j):null).filter(Boolean).sort((a,b)=>Math.hypot(b.x,b.z)-Math.hypot(a.x,a.z))
   for(const p of selected){
     if(anchors.length>=15)break
     if(anchors.some(q=>q.distanceTo(p)<.268))continue
     const dir=new V(p.x,.03,p.z).normalize()
     const c=p.clone().addScaledVector(dir,-.018);c.y+=.021
     const radius=.066+rng()*.021
     const sphere=new T.IcosahedronGeometry(radius,0)
     const col=[]
     for(let i=0;i<sphere.attributes.position.count;i++){
       const n=new V().fromBufferAttribute(sphere.attributes.position,i).normalize()
       const v=clamp(.45+n.y*.39-n.x*.22)
       const px=new C(0x9c1237).lerp(new C(0xff4824),v).multiplyScalar(1.32)
       if(v>.92)px.lerp(new C(0xffb266),.48)
       col.push(...px.toArray())
       sphere.attributes.normal.setXYZ(i,n.x,n.y,n.z)
     }
     sphere.setAttribute('color',new T.Float32BufferAttribute(col,3))
     for(let z=0;z<sphere.attributes.uv.count;z++)sphere.attributes.uv.setXY(z,.22,.81)
     sphere.scale(1,1.036,1);sphere.translate(c.x,c.y,c.z);anchors.push(p)
     collection.push(sphere)
   }
   fruitCount=anchors.length
   rock.geometry=mergeGeometries(collection,false)
 }
 if(tree){
   const candidates=[]
   const q=(i,arr)=>Number(arr[copy[i]])+Number(arr[copy[i+1]])+Number(arr[copy[i+2]])
   for(let i=0;i<copy.length;i+=3){
    if(q(i,leaf)<2 || q(i,fruit)>0)continue
    const {a,b,c,n,area,p}=triData(geo,i)
    if(n.y<-.73 || area<.00002)continue
    const center=new V(0,height*.66,0)
    const up=p.clone().sub(center).normalize()
    if(up.dot(n)<-.35)continue
    const wt=.8+Math.max(0,n.y)*.6+Math.max(0,n.dot(up))*.57
    for(let j=0;j<1+Math.min(6,Math.floor(area*168));j++){
     const u=Math.sqrt(rng()),v=rng()
     const point=a.clone().multiplyScalar(1-u).addScaledVector(b,u*(1-v)).addScaledVector(c,u*v)
     candidates.push({point,n,score:wt*(.3+rng())})
    }
   }
   const centers=[],phis=[],verts=[],col=[],uv=[],idx=[],norm=[]
   const ideal={oak:108,birch:96,apple:80,sapling:70}[key],s=height/1.91
   candidates.sort((a,b)=>b.score-a.score)
   for(const spacing of [.141,.103,.078,.053]){
    for(const ca of candidates){
      if(centers.length>=ideal)break
      const {point:p,n}=ca
      const gap=spacing*s*(key==='sapling'?.6:1)
      if(centers.some(prev=>prev.distanceToSquared(p)<gap*gap))continue
      centers.push(p);phis.push(n)
    }
   }
   centers.forEach((p,i)=>{
     const h=p.y/height
     const out=p.clone().sub(new V(0,height*.68,0)).normalize()
     const direction=phis[i].clone().multiplyScalar(.49).addScaledVector(out,.29).add(new V((rng()-.5)*.77,.73+rng()*.28,(rng()-.5)*.77)).normalize()
     if(direction.y<.23)direction.y=.23;direction.normalize()
     const u=new V(1,0,0).cross(direction).normalize().applyAxisAngle(direction,rng()*Math.PI*2)
     const v=direction.clone().cross(u).normalize()
     const width=(.155+rng()*.112)*s*(key==='sapling'?.61:key==='birch'?.87:key==='apple'?.91:1)
     const a=Math.floor(rng()*4),u0=.5*(a%2),v0=.5*Math.floor(a/2)
     const tone=clamp(.37+(h-.4)*.56+(rng()-.5)*.38+phis[i].y*.1)
     const c=shade(key,tone).multiplyScalar(1.43)
     const n=direction.clone().lerp(new V(0,1,0),.32).normalize()
     const core=p.clone().addScaledVector(phis[i],.027*s).addScaledVector(out,.023*s)
     for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       const point=core.clone().addScaledVector(u,width*x).addScaledVector(v,width*y*.84)
       verts.push(...point.toArray());norm.push(...n.toArray())
       col.push(...c.clone().multiplyScalar(.98+y*.06).toArray())
       uv.push(u0+.25+.239*x,v0+.25+.239*y)
     }
     const k=i*4
     idx.push(k,k+1,k+2,k,k+2,k+3)
   })
   const cg=new T.BufferGeometry()
   for(const [name,buf,dim] of [['position',verts,3],['color',col,3],['uv',uv,2],['normal',norm,3]])cg.setAttribute(name,new T.Float32BufferAttribute(buf,dim))
   cg.setIndex(idx)
   const cm=new T.MeshStandardMaterial({map:leafAtlas(),vertexColors:true,side:T.DoubleSide,alphaTest:.48,depthWrite:true,metalness:0,roughness:1})
   cm.name='GS2_Leaf256'
   const extras=new T.Mesh(cg,cm);extras.name='leaf_cards'
   root.add(extras)
 }
 root.name='GrowingStars2_'+key
 root.userData={author:'dogfooter',source:m.src,variant:'GS2 D',notice:'출처 dogfooter · AI 학습용 사용 금지'}
 const stats={error,body:rock.geometry.attributes.position.count/3,cards:(root.children[1]?.geometry.index.count||0)/6,conv:rock.geometry.attributes.position.count/3+(root.children[1]?.geometry.index.count||0)/3,fruitCount,height,tex:[source.material.map.image.width,source.material.map.image.height]}
 return {root,stats}
}
window.bake=async function(m,b64){
 await M.ready
 const parsed=await ldr.parseAsync(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer,'')
 const source=parsed.scene.getObjectByProperty('isMesh',true)
 if(source.geometry.index.count/3!==m.tris)throw new Error(m.key+' 원본 삼각형 수 불일치')
 const {root,stats}=build(source,m)
 const glb=await exporter.parseAsync(root,{binary:true,onlyVisible:false})
 const data=new Uint8Array(glb)
 let result=''
 for(let i=0;i<data.length;i+=32768)result+=String.fromCharCode(...data.subarray(i,i+32768))
 return {stats:{...stats,size:data.length},data:btoa(result)}
}
