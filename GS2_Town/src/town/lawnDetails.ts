import * as T from 'three'
import type {TownArt} from './art'
import {Paint,type V} from './paint'
import {breeze} from './pilotWind'
import {random,TAU,type MapData} from './map.ts'
import {plantingClearance} from './understory.ts'
import {inPlaySite} from './playSites.ts'
import {inParking} from './parkingPlan.ts'
import {inDrive} from './estateDrive.ts'
import {onLilyDeck} from './planting.ts'
import {gradeX,gradeZ,riseAt} from './terrain.ts'
import type {Season} from './seasons'

const trees=new Set(['oak','cherry','birch','sapling','apple'])
const tone:Record<Season,number[]>={
 spring:[0x90ab56,0xb8cf6e,0x7eb965,0x8fb163],
 summer:[0x509552,0x50934d,0x68b866,0x9cc64f],
 autumn:[0xbca053,0xa8af58,0xd9be65,0x9eaf63],
 winter:[0x8aab8c,0xc4ca9c,0x97bdaa,0x9eae83]
}
const red=[0xdf7133,0xf39243,0xc84d31,0xefa63a,0xd19235]
const yellow=[0xfbc64b,0xe6a134,0xffcd5d,0xe3a232,0xb67b30]
const pink=[0xffccdb,0xffe4d8,0xffc4d1,0xffede7,0xffb4bf]

// 배경의 잔디에 발밑 크기의 여러 가닥을 더한다. 뿌리에서 짙고 끝으로 갈수록 빛이 든다.
function tuft(){
 const p=new Paint(),r=random(8641)
 for(let i=0;i<13;i++){
  const a=r()*TAU,x=r()*.32-.16,z=r()*.29-.145
  const u=Math.cos(a),v=Math.sin(a),w=.015+r()*.019,h=.058+r()*.147
  const tip:V=[x+v*h*.57,h,z+u*h*.57]
  const b=r()<.5?0xd3dfba:0xb6ca9b
  p.tri([x-u*w,-.048,z+v*w],[x+u*w,-.048,z-v*w],tip,b,[b,b,0xfffcea])
 }
 return p
}
function flowers(){
 const p=new Paint()
 for(const [x,z,h] of [[0,0,.185],[.12,.03,.113],[-.096,-.08,.147]]){
  p.tri([x-.013,-.048,z],[x+.013,-.048,z],[x,h,z+.021],0x559552)
  for(let j=0;j<5;j++){
   const a=j*TAU/5+z
   const pt=(u:number,v:number):V=>[x+Math.sin(a)*u+Math.cos(a)*v,h+.32*u,z+.021+Math.cos(a)*u-Math.sin(a)*v]
   p.tri(pt(.017,-.023),pt(.065,0),pt(.017,.023),0xfffae7)
  }
  p.disk(x,h+.009,z+.021,.026,.026,0xffbd31,5)
 }
 return p
}
function leaves(){
 const p=new Paint()
 for(const s of [-1,1])p.quad([0,.005,-.082],[s*.046,.015,-.011],[s*.035,.019,.042],[0,.012,.065],s>0?0xfff6e2:0xf4f2ee)
 p.tri([-.005,.01,.027],[.006,.01,.027],[.009,.019,.105],0xbba58a)
 return p
}
function grate(){
 const p=new Paint()
 p.disk(0,0,0,.608,.608,0x667973,20)
 p.disk(0,.003,0,.563,.563,0x394c50,20)
 p.disk(0,.008,0,.286,.286,0x6f5845,18)
 for(let i=0;i<24;i++){
  const a=i*TAU/24
  p.floor(.426*Math.sin(a),.011,.426*Math.cos(a),i%4?.039:.071,.274,0x738981,a)
 }
 p.post(0,0,.008,.008,.309,0x566664,18)
 p.disk(0,.019,0,.255,.255,0x695744,18)
 return p
}

/** 현재 눈에 들어온 가까운 나무와 주위 잔디만 사용한다. 나무와 길의 배치 자료에는 쓰지 않는다. */
export function lawnDetails(art:TownArt,data:MapData){
 const sun=art.sun!
 const near=art.root.children.filter((m):m is T.InstancedMesh=>m instanceof T.InstancedMesh&&trees.has(m.userData.flora)&&!m.userData.far)
 const hard=plantingClearance(data,data.features,art),solid=art.walk.solid
 hard.box(20,-3.48,44,5.94)
 const group=new T.Group(),layers:T.InstancedMesh[]=[]
 group.name='계절에 따라 달라지는 발밑';art.root.add(group)
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 // 얇은 잎 뒷면으로 들어오는 빛도 남긴다.
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   normal=normalize(normal*.43+mat3(viewMatrix)*vec3(0.,.69,0.));
  `)
 }
 sun.bind(mat,'bare')
 breeze(art,[{mat,motion:'herb'}])
 function layer(name:string,p:Paint,n:number,material:T.Material=mat){
  const m=new T.InstancedMesh(p.build(),material,n)
  m.name=name;m.count=0;m.frustumCulled=false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(m);layers.push(m)
  return m
 }
 const blades=layer('풀잎',tuft(),970)
 const daisies=layer('들꽃',flowers(),160)
 const ring=layer('가로수 보호판',grate(),92,art.material('solid'))
 const fallen=layer('꽃잎과 낙엽',leaves(),1750)
 const matrix=new T.Matrix4(),color=new T.Color(),scale=new T.Vector3()
 function put(m:T.InstancedMesh,x:number,z:number,y:number,yaw:number,size:number,tint?:number){
  const i=m.count
  if(i>=m.instanceMatrix.count)return
  matrix.makeRotationY(yaw).scale(scale.setScalar(size))
  const e=matrix.elements,a=gradeX(x,z),b=gradeZ(x,z)
  e[1]=a*e[0]+b*e[2];e[9]=a*e[8]+b*e[10]
  matrix.setPosition(x,riseAt(x,z)+y,z)
  m.setMatrixAt(i,matrix)
  if(tint!==undefined)m.setColorAt(i,color.setHex(tint))
  m.count++
 }
 function walkway(x:number,z:number){
  return art.walk.preferred.contains(x,z,.29)||art.shopPaving.contains(x,z,.24)||art.yardPaving?.contains(x,z,.25)
 }
 function includesPath(x:number,z:number){
  return art.paving.contains(x,z,.4)||hard.contains(x,z,.24)||walkway(x,z)||inDrive(x,z,1.6)||inParking(x,z,.25)||inPlaySite(x,z,.25)||onLilyDeck(x,z,.28)
 }
 // 발밑 낙엽을 만들 때 살펴본 나무 중 가장 가까운 곳과 주변 수관 밀도를 소리에도 쓴다.
 const grove={x:0,z:0,cover:0,time:0}
 let cx=Infinity,cz=Infinity,prev='',lastRange=0
 art.animators.push((t,p)=>{
  grove.time=t%12000
  group.visible=art.range<=2.51
  if(!group.visible){prev='';grove.cover=0;return}
  const {season,snow}=sun.sky
  const x=Math.round(p.x/3)*3,z=Math.round(p.z/3)*3
  const key=season+(snow?'*':'')
  if(cx===x&&cz===z&&prev===key&&lastRange===art.range)return
  cx=x;cz=z;prev=key;lastRange=art.range
  for(const m of layers)m.count=0
  const palette=tone[season],radius=art.range<=1.25?15:22
  const stride=art.range>1.25?2:1
  for(let i=x-radius;i<x+radius;i++)for(let j=z-radius;j<z+radius;j++){
   if((i+j)%stride)continue
   const r=random(Math.imul(i,73856093)^Math.imul(j,19349663))
   const u=i+r(),v=j+r(),patch=Math.sin(u*.778+v*.35)+Math.sin(v*.617-u*.21)+r()*1.47
   if((u-x)**2+(v-z)**2>radius*radius)continue
   if(patch<.69||includesPath(u,v)||solid.contains(u,v,.157))continue
   const size=(.51+r()*.46)*Math.min(1.5,.67+patch*.28)
   const tint=palette[Math.floor(r()*palette.length)]
   put(blades,u,v,-.028,r()*TAU,snow?size*.58:size,tint)
   if(patch>1.58){
    if(!includesPath(u+.26,v-.08)&&!solid.contains(u+.26,v-.08,.2))put(blades,u+.26,v-.08,-.028,r()*TAU,size*.74,tint)
    const meadow=Math.sin(u*.44+v*.32)+Math.cos(v*.51-u*.16)
    if(!snow&&season!=='winter'&&meadow>.75&&r()<.62){
     const flower=meadow>1.55?0xffd769:0xfffcef
     for(let k=0;k<4;k++){
      const a=r()*TAU,d=.16+r()*.72,px=u+Math.cos(a)*d,pz=v+Math.sin(a)*d
      if(includesPath(px,pz)||solid.contains(px,pz,.24))continue
      put(daisies,px,pz,-.032,r()*TAU,size*(.76+r()*.46),flower)
     }
    }
   }
  }
  let nearest=16*16
  grove.cover=0
  for(const tree of near){
   if(!tree.visible)continue
   const a=tree.instanceMatrix.array,name=tree.userData.flora
   for(let j=0;j<tree.count;j++){
    const u=a[j*16+12],v=a[j*16+14],k=a[j*16+5]
    if(Math.abs(u-x)>radius+3||Math.abs(v-z)>radius+3)continue
    const d2=(x-u)**2+(z-v)**2
    if(d2<nearest){nearest=d2;grove.x=u;grove.z=v}
    if(d2<256)grove.cover=Math.min(1,grove.cover+.42*(1-d2/256)**2)
    // 쉼터나 관찰 지점도 식재를 비우지만, 나무 보호판은 보행로와 보도에만 놓는다.
    if((walkway(u,v)||hard.contains(u,v)&&solid.road.contains(u,v,2.3))&&!solid.road.contains(u,v,.72)&&!solid.water.contains(u,v,.71))
     put(ring,u,v,.008,0,Math.max(.64,Math.min(1,k*.46)))
    if(snow||season==='winter')continue
    const flowers=season==='spring'&&(name==='cherry'||name==='apple')
    const autumn=season==='autumn'
    const palette=flowers?pink:autumn?name==='birch'?yellow:red:tone[season]
    const r=random(Math.imul(Math.floor(u*139),38053)^Math.imul(Math.floor(v*139),71777))
    const total=flowers?44:autumn?29:6
    for(let i=0;i<total;i++){
     const a=r()*TAU,d=(.27+Math.pow(r(),.68)*2.87)*Math.min(1.12,.33+k*.31)
     const tx=u+.37+Math.cos(a)*d,tz=v+Math.sin(a)*d
     if(solid.water.contains(tx,tz,.08)||solid.road.contains(tx,tz,.28)||solid.rails.contains(tx,tz,.17))continue
     const c=palette[Math.floor(r()*palette.length)]
     put(fallen,tx,tz,.002,r()*TAU,(.65+r()*.6)*(flowers?.76:autumn?1.11:.64),c)
    }
   }
  }
  for(const m of layers){
   m.visible=m.count>0
   if(!m.visible)continue
   for(const attr of [m.instanceMatrix,m.instanceColor])if(attr){
    attr.clearUpdateRanges();attr.addUpdateRange(0,m.count*attr.itemSize);attr.needsUpdate=true
   }
  }
 })
 return grove
}
