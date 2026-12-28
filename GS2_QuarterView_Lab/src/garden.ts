import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial,
} from 'three'
import {
  BUSH, CROSS_X, CROSS_Z, DISCOVERY, FISHER, FLOWERS, GATE_Z, HALF_RIVER, LIMITS, PATH_WIDTH, RIVER,
  finishBuild, type Obstacle, type Scenery, type Style,
} from './world.ts'
import { Brush, TAU, abs, cos, floor, random, sin } from './gardenMesh.ts'
import { cattails, daisy, grass, shrub, tree } from './gardenPlants.ts'
import { createSoil, createStream } from './gardenWater.ts'

type Spot = [x:number,z:number,scale:number]
type Shadow = ReturnType<typeof createSoil>

const grove: Spot[] = [
  [-7.84,1.78,.58],[-8.22,-1.42,1.06],[-2.55,8.96,.99],[2.8,11.5,1.02],
  [9.32,-.90,1.12],[8.76,1.69,1.06],[8.07,-5.05,.94],
  [6.45,5.69,1.08],[4.78,7.82,.92],[2.42,7.9,.95],[.92,9.16,.91],
  [-8.94,5.77,.95],[-7.86,7.5,1.1],[-10.61,3.23,.85],[-11.85,1.89,1.09],
  [-11.16,-1.43,1.04],[-9.81,-3.09,1.12],[-7.67,-4.96,.94],
  [-8.72,-6.78,1.13],[-11.45,-6,1.03],[3.28,-6.47,.61],[-8.78,3.35,.91],
]

const meadow: Spot[]=[
  [-3.14,-3.75,1.06],[-2.02,-4.11,1.13],[-2.53,-2.32,1.22],[-2.74,-.91,.98],
  [.43,-2.24,.91],[2.63,-4.51,1.09],[4.33,-5.05,.88],[2.84,-1.29,1.16],
  [.05,1.94,1.15],[.98,1.98,1.02],[.12,3.73,1.13],[.17,6.04,.95],
  [-2.75,2.21,1.04],[-2.63,4.74,.74],[5.24,-.83,1.09],[-2.49,5.65,.88],
  [6.22,-3.9,.84],[-7.38,1.65,.65],[-7.93,-1.1,.64],
  [-3.57,4.58,.95],[-3.5,2.07,.85],
]

// 강둑에 드나들 수 있는 빈 곳을 남긴다. 반대편 다리 옆은 파란 모자 친구의 자리.
const bankRocks: [number,number,number][] = [
  [-1,-4.24,.43],[-1,-3.56,.32],[-1,-2.45,.47],[-1,-1.73,.38],[-1,-.71,.44],
  [-1,1.43,.29],[-1,5.47,.32],[-1,3.08,.31],[-1,3.86,.46],[-1,4.58,.32],
  [1,-5.46,.43],[1,-4.85,.31],[1,-4.04,.39],[1,-3.45,.36],[1,-1.39,.42],[1,-.96,.27],
  [1,1.48,.32],[1,3.87,.44],[1,4.93,.44],[1,5.57,.31],
]
const reeds: [number,number,number][]=[
  [-1,-2.96,.92],[-1,-1.18,1.02],[-1,5.04,1.08],[-1,3.48,.94],[-1,4.33,.79],
  [1,-4.42,.96],[1,-2.99,1.06],[1,-.74,.91],
  [1,1.99,1.03],[1,3.33,.71],[1,4.38,1.13],[1,5.31,.79],
]

function berries(root:Group,style:Style,material:MeshLambertMaterial,shade:Shadow) {
  const {x,z}=BUSH
  const leaves=new Brush(style)
  shrub(leaves,x,z,1.01,460,true)
  root.add(leaves.finish(material,'빨간 열매 관목'))
  shade(x,z,.86,.80,.84)
  const ripe=new Brush(style)
  const berries: Spot[]=[[.24,.56,.34],[.16,.69,.15],[.41,.48,.18]]
  for(const [dx,h,dz] of berries){
    ripe.stem([x+dx,h,z+dz],[x+dx-.03,h+.14,z+dz],.014,.011,0x616425)
    ripe.ball(x+dx,h,z+dz,.102,.113,.102,0xf51128,style==='B'?'crown':'round',0,.19,.26)
    ripe.ball(x+dx+.014,h+.074,z+dz+.068,.021,.02,.025,0xffedc9,'jewel')
    ripe.leaf([x+dx-.025,h+.12,z+dz],-.32,.006,.096,.036,0x579331)
  }
  const fruit=ripe.finish(material,'채집할 열매 세 개')
  fruit.castShadow=false
  root.add(fruit)
  const g=new BufferGeometry()
  const p=[0,0,0], i:number[]=[]
  for(let j=0;j<16;j++){
    const q=TAU*j/16
    const radius=j%4===0 ? 1 : j%2?.31:.22
    p.push(cos(q)*radius*.121,sin(q)*radius*.168,0)
    i.push(0,j+1,(j+1)%16+1)
  }
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setIndex(i)
  const star=new Mesh(g,new MeshBasicMaterial({color:0xffffed,side:DoubleSide}))
  star.name='열매가 익었어요'
  star.rotation.order='YXZ'
  star.rotation.set(-48*Math.PI/180,Math.PI/4,0)
  root.add(star)
  return (t:number,picked:boolean)=>{
    fruit.visible=star.visible=!picked
    star.position.set(x+.35,.94+.043*sin(t*3.3),z-.36)
    star.scale.setScalar(.81+.24*cos(t*5.3))
  }
}

export function createGarden(style:Style):Scenery {
  return finishBuild(gardenParts(style))
}

// 난수 순서를 보존하면서 수관, 강둑, 풀밭을 나누어 조립한다.
export function* gardenParts(style:Style):Generator<void,Scenery> {
  const root=new Group()
  root.name='별내천과 공원 · '+style
  const obstacles:Obstacle[]=[BUSH]
  const occluders:Scenery['occluders']=[]
  const shade=createSoil(root,style)
  yield
  const stream=createStream(root,style)
  yield
  const material=new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
  const harvest=berries(root,style,material,shade)
  const beds=new Map<string,Brush>()
  function patch(x:number,z:number) {
    const key=floor(x/5.4)+','+floor(z/5.4)
    let b=beds.get(key)
    if(!b){ b=new Brush(style); beds.set(key,b) }
    return b
  }
  for(const [j,[x,z,s]] of grove.entries()){
    if(j%3===0)yield
    const b=new Brush(style)
    tree(b,x,z,s,1007+j*649,j===15 || j===16)
    shade(x,z,1.18*s,1.18*s,.62)
    const canopy=b.finish(material.clone(),'숲길 나무 '+(j+1))
    root.add(canopy)
    occluders.push(canopy)
    if(x<LIMITS.right+.4 && z<LIMITS.bottom+.4)obstacles.push({x,z,r:.236*s})
  }
  yield

  const rng=random(981)
  function bankRock(dir:number,z:number,s:number){
    const x=RIVER+dir*(HALF_RIVER-.084+rng()*.11)
    const w=.9*s,h=(.76+.24*rng())*s,d=1.08*s
    const hex=style==='A' ? 0xbfb3a5 : style==='B' ? 0xb4a8aa : 0x8c9695
    const b=patch(x,z), spin=rng()*TAU
    b.ball(x,-.065,z,w,h,d,hex,style==='A'?'marble':style==='B'?'pebble':'crown',spin,rng()*.47,.33)
    if(style==='C'){
      b.ball(x+dir*.28*w,h*.64-.035,z-.24*d,w*.56,h*.24,d*.34,0x799045,'pebble',spin,-dir*.18)
    }
    shade(x+dir*.13,z,.61*s,.96*s,.55)
    if(z>LIMITS.top-.64 && z<LIMITS.bottom+.64)obstacles.push({x,z,r:s*.86})
    if(rng()>.4 && !(dir<0 && z>1 && z<2)){
      b.ball(x-dir*.14,-.127,z+s*.86,s*.49,s*.52,s*.59,hex,undefined,spin+.7,.19)
    }
  }
  function waterPlant(dir:number,z:number,s:number,seed:number){
    const x=RIVER+dir*(HALF_RIVER+.137)
    cattails(patch(x,z),x,z,s,seed,s>.89)
    shade(x,z,s*.47,s*.43,.50)
  }
  bankRocks.forEach(([d,z,s])=>bankRock(d,z,s))
  yield
  // 물에 반쯤 잠긴 작은 자갈. 강둑을 따라 낚시하는 길은 계속 열어 둔다.
  const gravel=random(780)
  for(const dir of [-1,1]){
    for(let j=0;j<47;j++){
      const z=-9.6+j*.41+gravel()*.23, x=RIVER+dir*(HALF_RIVER-.08-gravel()*.14)
      const s=.081+gravel()*.126
      patch(x,z).ball(x,-.139,z,s,s*.71,s*1.3,style==='C'?0x718686:0xa69c9a,
        style==='A'?'marble':'jewel',gravel()*TAU,gravel()*.40)
    }
  }
  reeds.forEach(([d,z,s],i)=>waterPlant(d,z,s,i*7331+725))
  for(const dir of [-1,1]) for(const way of [-1,1]){
    yield
    for(let i=0;i<12;i++){
      const z=way*(5.95+i*.75+rng()*.28)
      bankRock(dir,z,.24+rng()*.25)
      if(i%3!==1)waterPlant(dir,z+.36,.72+rng()*.38,100+i*495)
    }
  }

  function grassPatch(x:number,z:number,s:number,seed:number){
    grass(patch(x,z),x,z,s,seed)
    shade(x,z,.285*s,.24*s,.39)
  }
  function daisies(x:number,z:number,s:number,seed:number,accent:number,more=false){
    const r=random(seed)
    const offsets: Spot[]=[[0,0,.88],[-.24,-.09,1.14],[-.11,.18,.88]]
    if(more)offsets.push([.18,-.13,.72],[-.32,.11,.71])
    for(const [dx,dz,size] of offsets){
      const px=x+dx*s,pz=z+dz*s
      daisy(patch(x,z),px,pz,size*s,floor(r()*9051),size>1?accent:undefined)
      shade(px,pz,.20*s,.18*s,.38)
    }
  }
  meadow.forEach(([x,z,s],i)=>grassPatch(x,z,s,i*12439+556))
  yield
  daisies(FLOWERS.x+.012,FLOWERS.z-.17,1.22,1549,0xfffdec)
  const stem=new Brush(style)
  daisy(stem,FLOWERS.x+.094,FLOWERS.z+.156,1.33,1471,0xfff8df)
  const flower=stem.finish(material,'채집할 들꽃')
  flower.castShadow=false
  root.add(flower)
  daisies(-2.11,4.63,1.10,705,0xfffdec)
  daisies(-3.06,-2.35,1.19,417,0xffdc22,true)
  yield
  daisies(-8.82,-.97,1.14,590,0xff947d,true)
  daisies(-9.89,1.68,1.02,673,0xf3a9db,true)
  daisies(2.86,4.12,.96,564,0xffcb2e,true)
  yield
  daisies(4.63,5.37,1.05,691,0xff9f7e)
  daisies(6.87,-3.77,1.12,201,0xffd643)

  function open(x:number,z:number){
    return abs(x-RIVER)>HALF_RIVER+.42 && abs(x-CROSS_X)>PATH_WIDTH*.5+.24 &&
      abs(z-CROSS_Z)>PATH_WIDTH*.5+.25 && !(x>-3.8 && z<GATE_Z) &&
      Math.hypot(x-FISHER.x,z-FISHER.z)>.74 && Math.hypot(x-DISCOVERY.x,z-DISCOVERY.z)>1.26
  }
  // 바깥길에는 큰 무리와 여백을 번갈아 두어 전투 잔디밭이 열린 채로 남는다.
  for(let i=0;i<405;i++){
    if(i%50===0)yield
    const x=rng()*30-17,z=rng()*23-11
    if(!open(x,z) || (x>-7.6 && x<6.65 && z<5.25 && z>-6.4))continue
    if(i%11===0)daisies(x,z,.74+.23*rng(),254*i,0xffce40)
    else grassPatch(x,z,.65+.56*rng(),971*i+11)
  }
  const farGrove:Spot[]=[...grove]
  for(let i=0;i<430;i++){
    if(i%32===0)yield
    const x=rng()*33-18,z=rng()*26-12
    if(!open(x,z) || (x>LIMITS.left-.25 && x<LIMITS.right+.25 && z>LIMITS.top-.25 && z<LIMITS.bottom+.25))continue
    const s=.72+rng()*.58
    const far=x<LIMITS.left-2 || x>LIMITS.right+2 || z<LIMITS.top-2 || z>LIMITS.bottom+2
    if(farGrove.some(([px,pz,ps])=>Math.hypot(px-x,pz-z)<.86*(s+ps)))continue
    if(far && i%4===0 && abs(x-CROSS_X)>2.14 && abs(z-CROSS_Z)>1.83){
      tree(patch(x,z),x,z,s,117*i,i%17===2,true)
      farGrove.push([x,z,s])
    }
    else if(i%3===0){
      shrub(patch(x,z),x,z,s,697*i)
      shade(x,z,s*.92,s*.83,.72)
    }
  }
  let bedCount=0
  for(const [key,b] of beds){
    if(bedCount++%4===0)yield
    root.add(b.finish(material,'풀과 바위 · '+key))
  }

  const update=(time:number,harvested:boolean,_found=false,picked=false)=>{
    flower.visible=!picked
    stream(time)
    harvest(time,harvested)
  }
  update(0,false)
  return {root,obstacles,occluders,update}
}
