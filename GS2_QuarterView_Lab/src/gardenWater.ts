import {
  BufferGeometry, DataTexture, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Object3D, PlaneGeometry, RedFormat, RepeatWrapping, SRGBColorSpace,
} from 'three'
import { HALF_RIVER, RIVER, WATER, type Style } from './world.ts'
import { Brush, TAU, cos, floor, max, min, random, sin, type V } from './gardenMesh.ts'

const EDGE=30
const TILE=5

function repeatTexture(pixels: Uint8Array, side:number) {
  const t=new DataTexture(pixels,side,side)
  t.colorSpace=SRGBColorSpace
  t.wrapS=t.wrapT=RepeatWrapping
  t.magFilter=LinearFilter
  t.minFilter=LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.needsUpdate=true
  return t
}

function lawn(style:Style) {
  const side=style==='A' ? 128 : 256
  const rng=random(471)
  const pixels=new Uint8Array(4*side*side)
  const rgb=style==='A' ? [175,209,95] : style==='B' ? [164,198,70] : [136,179,102]
  // 서로 다른 크기의 순환 잡음을 섞어 타일 이음매가 보이지 않게 한다.
  const valueNoise=(n:number)=>{
    const lut=Float32Array.from({length:n*n},()=>rng()-.5)
    return (u:number,v:number)=>{
      const ix=floor(n*u), iz=floor(n*v), jx=(ix+1)%n, jz=(iz+1)%n
      const dx=n*u-ix, dz=n*v-iz
      const a=lut[iz*n+ix]*(1-dx)+lut[iz*n+jx]*dx
      const b=lut[jz*n+ix]*(1-dx)+lut[jz*n+jx]*dx
      return a*(1-dz)+b*dz
    }
  }
  const wide=valueNoise(4), mid=valueNoise(25), fine=valueNoise(77)
  const gain=style==='A' ? .48 : style==='B' ? 1 : 1.2
  for (let y=0;y<side;y++) for(let x=0;x<side;x++) {
    const u=x/side, v=y/side
    const luminance=(wide(u,v)*18+mid(u,v)*12+fine(u,v)*17+(rng()-.5)*14)*gain
    const k=4*(y*side+x)
    pixels[k]=rgb[0]+luminance
    pixels[k+1]=rgb[1]+luminance*.85
    pixels[k+2]=rgb[2]+luminance*.72
    pixels[k+3]=255
  }
  // C안에서는 잔디를 가는 붓터치로 겹친다.
  if(style==='C') for(let i=0;i<1720;i++){
    const x=floor(rng()*side), y=floor(rng()*side), gain=(rng()-.44)*50
    const len=2+floor(rng()*5), bend=rng()*.64-.47
    for(let j=0;j<len;j++){
      const k=4*(((y+j)%side)*side+((x+floor(j*bend)+side)%side))
      pixels[k]+=gain
      pixels[k+1]+=gain*.84
      pixels[k+2]+=gain*.43
    }
  }
  return repeatTexture(pixels,side)
}

// 지면에만 작은 접지 음영을 굽는다. 장식 수가 늘어도 매 프레임 추가 드로우가 없다.
export function createSoil(root:Group,style:Style){
  const size=512, span=35, scale=size/span
  const pixels=new Uint8Array(size*size).fill(255)
  const ao=new DataTexture(pixels,size,size,RedFormat)
  ao.channel=1
  ao.magFilter=ao.minFilter=LinearFilter
  ao.needsUpdate=true
  const m=new MeshLambertMaterial({map:lawn(style),aoMap:ao})
  for(const dir of [-1,1]){
    const bank=RIVER+dir*HALF_RIVER
    const cx=(bank+dir*EDGE)*.5
    const plane=new PlaneGeometry(Math.abs(dir*EDGE-bank),EDGE*2)
    plane.rotateX(-Math.PI/2).translate(cx,0,0)
    const p=plane.attributes.position
    const uv:number[]=[], uv1:number[]=[]
    for(let i=0;i<p.count;i++){
      uv.push(p.getX(i)/TILE,p.getZ(i)/TILE)
      uv1.push(p.getX(i)/span+.5,p.getZ(i)/span+.5)
    }
    plane.setAttribute('uv',new Float32BufferAttribute(uv,2))
    plane.setAttribute('uv1',new Float32BufferAttribute(uv1,2))
    const ground=new Mesh(plane,m)
    ground.name=dir<0?'시냇가 너머 · 숲길':'공원 · 잔디밭'
    ground.receiveShadow=true
    root.add(ground)
  }
  return (x:number,z:number,rx:number,rz:number,strength:number)=>{
    const x0=(x+span*.5)*scale, z0=(z+span*.5)*scale
    const w=rx*scale, h=rz*scale
    for(let j=max(0,floor(z0-h));j<=min(size-1,z0+h);j++) for(let i=max(0,floor(x0-w));i<=min(size-1,x0+w);i++){
      const d=((i+.5-x0)/w)**2+((j+.5-z0)/h)**2
      if(d<1) pixels[j*size+i]*=1-strength*(1-d)*(1-d)
    }
  }
}

// 수면에 흐르는 삼각형 반사광. 흔들리는 각 면을 저해상도 타일에 먼저 칠한다.
function reflectedLight(style: Style){
  const side=160, pixels=new Uint8Array(side*side*4)
  const rng=random(1062), cols=10, rows=13
  const rgb=style==='A' ? [48,191,207] : style==='B' ? [17,179,197] : [47,157,169]
  const grid=Array.from({length:rows},(_,j)=>Array.from({length:cols},(_,i)=>
    [(i+(rng()-.5)*.75)*side/cols,(j+(rng()-.5)*.74)*side/rows]))
  function point(i:number,j:number){
    const [x,y]=grid[(j+rows)%rows][(i+cols)%cols]
    return [x+floor(i/cols)*side,y+floor(j/rows)*side]
  }
  function paint(a:number[], b:number[], c:number[]){
    const xa=b[0]-a[0], ya=b[1]-a[1], xb=c[0]-a[0], yb=c[1]-a[1]
    const inv=1/(xa*yb-xb*ya)
    const light=(rng()-.43)*(style==='C' ? 21 : 32)+(rng()>.93 ? 24 : 0)
    const x0=max(0,floor(min(a[0],b[0],c[0]))), x1=min(side-1,max(a[0],b[0],c[0]))
    const y0=max(0,floor(min(a[1],b[1],c[1]))), y1=min(side-1,max(a[1],b[1],c[1]))
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
      const u=((x-a[0])*yb-(y-a[1])*xb)*inv
      const v=((y-a[1])*xa-(x-a[0])*ya)*inv
      if(u>=0 && v>=0 && u+v<=1){
        const k=(y*side+x)*4
        pixels[k]=max(0,rgb[0]+light)
        pixels[k+1]=rgb[1]+light
        pixels[k+2]=rgb[2]+light*.93
        pixels[k+3]=255
      }
    }
  }
  for(let i=-1;i<=cols;i++)for(let j=-1;j<=rows;j++){
    const a=point(i,j), b=point(i+1,j), c=point(i+1,j+1), d=point(i,j+1)
    paint(a,b,c); paint(c,d,a)
  }
  return repeatTexture(pixels,side)
}

function fishSchool(root:Group){
  const b=new Brush('B'), dark=0x034758
  b.ball(0,0,0,.073,.048,.193,dark,'pebble',0,0,.03)
  for(const sign of [-1,1]){
    b.tri([0,0,-.14],[.088*sign,.003,-.242],[0,.007,-.216],dark)
    b.tri([.043*sign,0,.07],[.105*sign,.001,-.022],[0,.009,-.016],dark)
    b.ball(.046*sign,.018,.104,.012,.012,.012,0x042e42,'jewel')
  }
  const m=new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
  const g=b.finish(m,'물고기').geometry
  const schools=[
    [.20,2.31,.86,-.10,.74],[-.18,3.11,.83,-.09,.66],[.36,5.31,1.40,.72,.45],
    [.19,-2.17,1.24,-.26,.58],[-.34,-2.76,.89,.32,.45],[.05,-5.23,1.3,1.4,.48],
    [.06,7.97,1.43,.38,.5],[-.34,9.12,1.31,.78,.48],[.12,-7.7,1.19,.12,.37],
  ]
  const fish=new InstancedMesh(g,m,schools.length)
  fish.name='수면 아래를 헤엄치는 피라미'
  fish.receiveShadow=true
  fish.frustumCulled=false
  root.add(fish)
  const temp=new Object3D()
  return (time:number)=>{
    schools.forEach(([cx,cz,reach,p,rate],i)=>{
      const t=time*rate+p
      const w=.23+.11*(i%2)
      temp.position.set(RIVER+cx+w*cos(t),WATER-.072,cz+reach*sin(t))
      temp.rotation.y=Math.atan2(-w*sin(t),reach*cos(t))+.10*sin(time*9+i)
      temp.scale.setScalar(.81+.09*((i+2)%4))
      temp.updateMatrix()
      fish.setMatrixAt(i,temp.matrix)
    })
    fish.instanceMatrix.needsUpdate=true
  }
}

export function createStream(root:Group,style:Style){
  const flow=reflectedLight(style)
  flow.repeat.set(1,EDGE*2/4.4)
  const bed=new PlaneGeometry(HALF_RIVER*2+.08,EDGE*2,12,1)
  bed.rotateX(-Math.PI/2).translate(RIVER,WATER-.195,0)
  const colors=[]
  for(let i=0;i<bed.attributes.position.count;i++){
    const x=Math.abs(bed.attributes.position.getX(i)-RIVER)/HALF_RIVER
    const dim=1-.74*x**3
    colors.push(dim,dim,dim)
  }
  bed.setAttribute('color',new Float32BufferAttribute(colors,3))
  const substrate=new Mesh(bed,new MeshLambertMaterial({map:flow,vertexColors:true}))
  substrate.name='하천 바닥 · 물결 그림자'
  substrate.receiveShadow=true
  root.add(substrate)

  // 얇고 투명한 수면이 수중 물고기의 위에 놓인다. 낚시찌의 기준면은 항상 WATER.
  const surfaceMap=flow.clone()
  surfaceMap.repeat.set(1.58,EDGE*2/2.8)
  const upper=new PlaneGeometry(HALF_RIVER*2+.04,EDGE*2)
  upper.rotateX(-Math.PI/2).translate(RIVER,WATER,0)
  const surface=new Mesh(upper,new MeshLambertMaterial({
    map:surfaceMap,transparent:true,depthWrite:false,opacity:.18,
  }))
  surface.name='별내천 수면'
  surface.receiveShadow=true
  surface.renderOrder=-2
  root.add(surface)

  // 물가의 단면. 물 너머에서 봐도 강둑과 지면 사이가 벌어지지 않게 한다.
  const soil=new Brush(style)
  for(const dir of [-1,1]){
    const x=RIVER+dir*HALF_RIVER
    const strip=(a:V,b:V,c:V,d:V,hex:number)=>{
      soil.tri(a,b,c,hex,.96,.96,.61); soil.tri(a,c,d,hex,.96,.61,.61)
    }
    const lip=style==='C'?0x8fb658:0xa7c745
    const bankPoint=(z:number):V[]=>{
      const offset=.076+.038*sin(z*5.33+dir)+.025*sin(z*11.94)+.012*sin(z*17.2+dir)
      const edge=x-dir*offset
      return [[x,0,z],[edge,-.015,z],[edge-dir*.019,-.058,z],[edge-dir*.101,-.35,z]]
    }
    let a=bankPoint(-EDGE)
    for(let z=-EDGE+.25;z<=EDGE;z+=.25){
      const b=bankPoint(z)
      strip(a[0],b[0],b[1],a[1],lip)
      strip(a[1],b[1],b[2],a[2],0x89a83d)
      strip(a[2],b[2],b[3],a[3],0xad8e62)
      a=b
    }
  }
  const bank=soil.finish(new MeshLambertMaterial({side:DoubleSide,vertexColors:true}),'잔디 둑')
  root.add(bank)

  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([
    -.072,0,0,0,0,.017,.072,0,0,0,0,-.017,0,0,.052,.014,0,0,0,0,-.052,-.014,0,0,
  ],3))
  g.setIndex([0,1,2,2,3,0,4,5,6,6,7,4])
  const glitter=new InstancedMesh(g,new MeshBasicMaterial({
    color:style==='C'?0xfffdeb:0xc2ffff,transparent:true,opacity:style==='C'?.94:.68,depthWrite:false,side:DoubleSide,
  }),style==='C'?93:37)
  glitter.name='햇볕에 반짝이는 윤슬'
  glitter.frustumCulled=false
  glitter.renderOrder=-1
  root.add(glitter)
  const swim=fishSchool(root)
  const temp=new Object3D()
  const rng=random(68433)
  const specks=Array.from({length:glitter.count},()=>[RIVER+(rng()-.5)*2.04,(rng()-.5)*21,rng()*TAU,.8+rng()*1.6])
  return (time:number)=>{
    flow.offset.y=(time*.047)%1
    surfaceMap.offset.y=(time*.112)%1
    surfaceMap.offset.x=sin(time*.89)*.056
    swim(time)
    specks.forEach(([x,z,p,s],i)=>{
      const a=p+time*s
      const size=max(0,sin(a))**3
      temp.position.set(x,WATER+.005,z-.11*cos(a))
      temp.rotation.y=i%3===1 ? .78 : 1.38
      temp.scale.set(size*s*1.17,1,size*(i%3===1?1.12:.39))
      temp.updateMatrix()
      glitter.setMatrixAt(i,temp.matrix)
    })
    glitter.instanceMatrix.needsUpdate=true
  }
}
