import * as THREE from 'three'
import type { TownArt } from './art'
import {Packed,Paint} from './paint'
import {followTerrain} from './terrainMesh'
import {field} from './terrain.ts'
import { landmarks,type Feature } from './map'

/** 이동하지 않는 기구는 주광 방향으로 수평면에 한 번 투영한다.
 * 중복 삼각형은 가장 진한 값만 남긴다. 화면마다 깊이 맵을 다시 그릴 필요가 없다.
 * 16m 사각형 중 그늘이 실제로 있는 칸만 단일 적색 채널 아틀라스에 저장한다.
 */
const TILE=16
const PAD=1
// 촬영 시설과 정류장만 추가로 투영해 900m 전체가 그림자 텍스처에 상주하지 않도록 한다.
const ornaments=landmarks.filter(p=>p.stop&&!p.id.startsWith('arena')).map(p=>p.photo??p)
const selected=new Set<number>()
for(const p of ornaments)for(let x=Math.floor((p.x-17)/TILE);x<=Math.floor((p.x+17)/TILE);x++){
  for(let z=Math.floor((p.z-17)/TILE);z<=Math.floor((p.z+17)/TILE);z++)selected.add(x+128*z)
}
type Cell={x:number;z:number;offset:number;data:Uint8Array}
type Scratch={pixels:Uint8Array;encoded:Uint8Array}

// 한 구획에는 대부분 쭉 이어진 바탕색과 그늘이 있다. 반복 길이와 밝기를 쌍으로
// 보관해 가장자리의 반투명 픽셀까지 보존한다. 복잡한 무늬는 원본보다 커지지 않는다.
function runs(bytes:Uint8Array,out:Uint8Array){
  let n=0
  for(let i=0;i<bytes.length;){
    const start=i,value=bytes[i++],end=Math.min(bytes.length,start+255)
    while(i<end&&bytes[i]===value)i++
    if(n+2>=bytes.length)return bytes.slice()
    out[n++]=i-start
    out[n++]=value
  }
  return out.slice(0,n)
}

function expand(data:Uint8Array,size:number){
  if(data.length===size)return data
  const pixels=new Uint8Array(size)
  for(let i=0,j=0;i<data.length;i+=2){
    const end=j+data[i]
    if(data[i+1])pixels.fill(data[i+1],j,end)
    j=end
  }
  return pixels
}

export class FixedShadows {
  private PX:number
  private WIDTH:number
  private columns:number
  private stride:number
  constructor(private whole=false){
    this.PX=whole?5:14
    this.WIDTH=this.PX*TILE
    this.columns=Math.floor(4096/(this.WIDTH+2*PAD))
    this.stride=this.columns*(this.WIDTH+2*PAD)
  }
  // 지붕의 외곽과 네 면을 함께 투영한다. 안뜰을 보존하고 창틀과 간판은 중복 투영하지 않는다.
  *buildings(features:Feature[]){
    const p=new Paint()
    for(const b of features){
      if(b.layer!=='building'||b.xy.length<3||!b.height)continue
      p.sides(b.xy,0,b.height,0)
      for(const hole of b.holes??[])p.sides(hole,0,b.height,0)
      p.poly(b.xy,b.height,0,b.holes)
      if(p.length>=1536){
        yield* this.add(p.pack(),false)
        yield
      }
    }
    if(p.length)yield* this.add(p.pack(),false)
  }
  // 공용 모형은 지형 높이를 제외한 회전·배율과 위치만 투영한다. 지면의 높이는 마지막에 한 번 더한다.
  *instances(geometry:THREE.BufferGeometry,matrices:THREE.Matrix4[]){
    const index=geometry.index?.array,p=geometry.getAttribute('position')
    if(!index)return
    const xx=new Float32Array(p.count),zz=new Float32Array(p.count)
    const pos=p instanceof THREE.BufferAttribute&&p.array instanceof Float32Array&&p.itemSize===3&&!p.normalized?p.array:undefined
    let work=0
    for(const {elements:e} of matrices){
      for(let i=0;i<p.count;i++){
        const x=pos?pos[3*i]:p.getX(i),z=pos?pos[3*i+2]:p.getZ(i),h=e[5]*(pos?pos[3*i+1]:p.getY(i))
        xx[i]=this.PX*(e[12]+e[0]*x+e[8]*z+h*(4.75/14))
        zz[i]=this.PX*(e[14]+e[2]*x+e[10]*z-h*(6.9/14))
      }
      for(let i=0;i<index.length;i+=3){
        if(++work>=4096){work=0;yield}
        const a=index[i],b=index[i+1],c=index[i+2]
        this.triangle(xx[a],zz[a],xx[b],zz[b],xx[c],zz[c])
      }
    }
  }
  private fields=new Map<number,Cell>()
  private sheet?:Uint8Array
  private lastCell?:Cell
  private cell(x:number,z:number){
    if(this.lastCell?.x===x&&this.lastCell.z===z)return this.lastCell
    const id=z*1024+x
    let c=this.fields.get(id)
    if(!c) {
      // 생성 순서가 곧 최종 아틀라스의 칸 번호다. 칸별 중간 이미지와
      // 수십만 번의 행 복사를 없애고 텍스처의 해당 위치에 바로 투영한다.
      const slot=this.fields.size%(this.columns*this.columns),band=this.WIDTH+2*PAD
      if(!slot)this.sheet=new Uint8Array(this.stride*this.stride)
      const offset=(Math.floor(slot/this.columns)*band+PAD)*this.stride+slot%this.columns*band+PAD
      c={x,z,offset,data:this.sheet!}
      this.fields.set(id,c)
    }
    this.lastCell=c
    return c
  }
  private span(l:number,r:number,z:number) {
    const WIDTH=this.WIDTH
    if(l>r){const q=l;l=r;r=q}
    const vz=Math.floor(z/WIDTH),row=(z-vz*WIDTH)*this.stride
    let x=Math.floor(l)
    const end=Math.ceil(r)
    while(x<end){
      const ux=Math.floor(x/WIDTH),stop=Math.min(end,(ux+1)*WIDTH)
      const {data:field,offset}=this.cell(ux,vz)
      let i=offset+row+x-ux*WIDTH
      if(stop-x>8){
        const first=Math.min(255,Math.max(0,(x+1-Math.max(l,x))*318))
        if(first>field[i])field[i]=first
        field.fill(255,i+1,i+stop-x-1)
        i+=stop-x-1
        x=stop-1
      }
      for(;x<stop;x++,i++){
        const k=Math.min(255,Math.max(0,(Math.min(x+1,r)-Math.max(l,x))*318))
        if(k>field[i])field[i]=k
      }
    }
  }
  private triangle(ax:number,az:number,bx:number,bz:number,cx:number,cz:number) {
    if(az>bz){const u=ax,v=az;ax=bx;az=bz;bx=u;bz=v}
    if(bz>cz){const u=bx,v=bz;bx=cx;bz=cz;cx=u;cz=v}
    if(az>bz){const u=ax,v=az;ax=bx;az=bz;bx=u;bz=v}
    if(cz-az<.13)return
    const ab=(bx-ax)/(bz-az||1),ac=(cx-ax)/(cz-az),bc=(cx-bx)/(cz-bz||1)
    const end=Math.ceil(cz-.5)
    for(let row=Math.ceil(az-.5);row<end;row++){
      const z=row+.5
      const p=ax+ac*(z-az),q=z<bz?ax+ab*(z-az):bx+bc*(z-bz)
      this.span(p,q,row)
    }
  }
  *add(g:Packed,house:boolean){
    if(house&&this.whole)return
    const {PX,WIDTH}=this
    const {min,max}=g.bounds
    if(max.y<.13||house&&min.y>3.28)return
    if(house&&(min.x+min.y*(4.75/14)>102.001||max.x+max.y*(4.75/14)<-251.001||
      min.z-max.y*(6.9/14)>89.001||max.z-min.y*(6.9/14)<-114.001))return
    const {positions:pos,index}=g,count=pos.length/3
    const xx=new Float32Array(count),zz=new Float32Array(count)
    for(let i=0;i<count;i++){
      xx[i]=PX*(pos[3*i]+pos[3*i+1]*(4.75/14))
      zz[i]=PX*(pos[3*i+2]-pos[3*i+1]*(6.9/14))
    }
    for(let i=0;i<index.length;i+=3) {
      if(i&&i%12288===0)yield
      const a=index[i],b=index[i+1],c=index[i+2]
      if(!this.whole&&(xx[a]<-251*PX||xx[a]>102*PX||zz[a]<-114*PX||zz[a]>89*PX)){
        if(house||!selected.has(Math.floor(xx[a]/WIDTH)+128*Math.floor(zz[a]/WIDTH)))continue
        if(Math.max(xx[a],xx[b],xx[c])>585.56*PX&&Math.abs(zz[a]+133*PX)<5*PX)continue
      }
      const top=Math.max(pos[3*a+1],pos[3*b+1],pos[3*c+1])
      if(top<.13||(house&&top>3.28))continue
      if(house&&Math.abs(xx[a]-xx[b])+Math.abs(zz[a]-zz[b])>6*PX)continue
      this.triangle(xx[a],zz[a],xx[b],zz[b],xx[c],zz[c])
    }
  }
  *finish(art:TownArt) {
    const tiles=[...this.fields.values()]
    if(!tiles.length)return
    if(import.meta.env.DEV)art.root.userData.shadowTiles=tiles.length
    this.fields.clear()
    this.lastCell=this.sheet=undefined
    if(this.whole&&tiles.length>16){
      // 편집 순서로 붙인 4096px 아틀라스에는 서로 먼 동네가 섞인다.
      // 16m 타일을 지리적으로 이웃한 4×4칸씩 묶어 화면에 걸친 장만 복원한다.
      const pages=new Map<number,Cell[]>()
      // 900여 장을 처리하면서 픽셀 원본과 변환 작업용 배열은 한 쌍만 쓴다.
      const size=16*(this.WIDTH+2*PAD)**2
      const scratch={pixels:new Uint8Array(size),encoded:new Uint8Array(size)}
      for(const tile of tiles){
        const id=Math.floor(tile.x/4)+Math.floor(tile.z/4)*1024
        let group=pages.get(id)
        if(!group)pages.set(id,group=[])
        group.push(tile)
      }
      let start=0
      for(const group of pages.values()){
        yield* this.page(art,group,Math.min(group.length,4),start,tiles.length,scratch)
        start+=group.length
      }
      return
    }
    // 지도의 그늘이 늘어나도 텍스처 한 변이 4096px를 넘지 않게 나눈다.
    const columns=this.columns,capacity=columns*columns
    for(let start=0;start<tiles.length;start+=capacity)
      yield* this.page(art,tiles.slice(start,start+capacity),columns,start,tiles.length)
  }
  private *page(art:TownArt,tiles:Cell[],COLUMNS:number,start:number,total:number,scratch?:Scratch){
    const WIDTH=this.WIDTH,BAND=WIDTH+2*PAD
    const texW=COLUMNS*BAND,texH=Math.ceil(tiles.length/COLUMNS)*BAND
    const sheet=tiles[0].data
    const bytes=scratch?scratch.pixels.subarray(0,texW*texH).fill(0):sheet.length===texW*texH?sheet:sheet.slice(0,texW*texH)
    const vertices:number[]=[],uv:number[]=[],index:number[]=[]
    for(let t=0;t<tiles.length;t++){
      if(t%12===0)yield .966+.034*(start+t)/total
      const {x,z,data,offset}=tiles[t]
      const a=PAD+t%COLUMNS*BAND,b=PAD+Math.floor(t/COLUMNS)*BAND
      for(let row=0;row<WIDTH;row++){
        const off=(b+row)*texW+a
        if(scratch){
          const src=offset+row*this.stride
          bytes.set(data.subarray(src,src+WIDTH),off)
        }
        bytes[off-1]=bytes[off]
        bytes[off+WIDTH]=bytes[off+WIDTH-1]
      }
      bytes.copyWithin((b-1)*texW+a-1,b*texW+a-1,b*texW+a+WIDTH+1)
      bytes.copyWithin((b+WIDTH)*texW+a-1,(b+WIDTH-1)*texW+a-1,(b+WIDTH-1)*texW+a+WIDTH+1)
      const u=t*4
      for(const [i,j] of [[0,0],[0,1],[1,1],[1,0]]){
        vertices.push((x+i)*TILE,.004,(z+j)*TILE)
        uv.push((a+i*WIDTH)/texW,(b+j*WIDTH)/texH)
      }
      index.push(u,u+1,u+2,u,u+2,u+3)
    }
    const pos=new Float32Array(vertices),tex=new Float32Array(uv)
    const base=new Packed(pos,new Int8Array(pos.length),new Uint16Array(pos.length),tex,new Uint32Array(index))
    const raised=field?yield* followTerrain(base,false,true):base
    const stream=shadowPage(raised,scratch?runs(bytes,scratch.encoded):bytes,texW,texH)
    if(scratch)art.defer(raised.bounds,stream)
    else{
      const mesh=stream.create()
      art.root.add(mesh)
      art.disposeCallbacks.push(()=>mesh.material.uniforms.mask.value.dispose())
    }
  }
}

// 생성 함수에는 원래의 큰 아틀라스나 작업 중인 타일 배열을 남기지 않는다.
function shadowPage({positions,uv,index}:Packed,mask:Uint8Array,texW:number,texH:number){
  const create=()=>{
    const map=new THREE.DataTexture(expand(mask,texW*texH),texW,texH,THREE.RedFormat)
    map.minFilter=map.magFilter=THREE.LinearFilter
    map.needsUpdate=true
    const mat=new THREE.ShaderMaterial({
      uniforms:{mask:{value:map},delta:{value:new THREE.Vector2(.84/texW,.84/texH)},ink:{value:new THREE.Color(0x36424d)}},
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 vTex; void main(){ vTex=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:[
        'uniform sampler2D mask; uniform vec2 delta; uniform vec3 ink; varying vec2 vTex;',
        'void main(){ vec2 d=delta*vec2(1.,-1.);',
        'float a=texture2D(mask,vTex).r*.4+.15*(texture2D(mask,vTex+delta).r+texture2D(mask,vTex-delta).r+texture2D(mask,vTex+d).r+texture2D(mask,vTex-d).r);',
        'if(a<.015)discard; gl_FragColor=vec4(ink,a*.32);',
        '#include <colorspace_fragment>',
        '}'
      ].join('\n')
    })
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.BufferAttribute(positions,3))
    geo.setAttribute('uv',new THREE.BufferAttribute(uv!,2))
    geo.setIndex(new THREE.BufferAttribute(index,1))
    const mesh=new THREE.Mesh(geo,mat)
    mesh.name='건물과 시설물 · 고정 그림자'
    mesh.renderOrder=-2
    return mesh
  }
  const release=(mesh:THREE.Mesh)=>{
    const mat=mesh.material as THREE.ShaderMaterial
    mat.uniforms.mask.value.dispose()
    mat.dispose()
  }
  return {create,release}
}
