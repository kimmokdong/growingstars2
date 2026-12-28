import * as THREE from 'three'
import type { TownArt } from './art'
import {Packed} from './paint'
import {followTerrain} from './terrainMesh'
import {field} from './terrain.ts'
import { landmarks } from './map'

/** 이동하지 않는 기구는 주광 방향으로 수평면에 한 번 투영한다.
 * 중복 삼각형은 가장 진한 값만 남긴다. 화면마다 깊이 맵을 다시 그릴 필요가 없다.
 * 16m 사각형 중 그늘이 실제로 있는 칸만 단일 적색 채널 아틀라스에 저장한다.
 */
const TILE=16
const PX=14
const WIDTH=TILE*PX
const PAD=1
const BAND=WIDTH+2*PAD
const COLUMNS=16
// 촬영 시설과 정류장만 추가로 투영해 900m 전체가 그림자 텍스처에 상주하지 않도록 한다.
const ornaments=landmarks.filter(p=>p.stop&&!p.id.startsWith('arena')).map(p=>p.photo??p)
const selected=new Set<number>()
for(const p of ornaments)for(let x=Math.floor((p.x-17)/TILE);x<=Math.floor((p.x+17)/TILE);x++){
  for(let z=Math.floor((p.z-17)/TILE);z<=Math.floor((p.z+17)/TILE);z++)selected.add(x+128*z)
}
type Cell={x:number;z:number;data:Uint8Array}

export class FixedShadows {
  private fields=new Map<number,Cell>()
  private cell(x:number,z:number){
    const id=z*128+x
    let c=this.fields.get(id)
    if(!c) {
      c={x,z,data:new Uint8Array(WIDTH*WIDTH)}
      this.fields.set(id,c)
    }
    return c
  }
  private span(l:number,r:number,z:number) {
    if(l>r){const q=l;l=r;r=q}
    const vz=Math.floor(z/WIDTH),row=(z-vz*WIDTH)*WIDTH
    let x=Math.floor(l)
    const end=Math.ceil(r)
    while(x<end){
      const ux=Math.floor(x/WIDTH),stop=Math.min(end,(ux+1)*WIDTH)
      const field=this.cell(ux,vz).data
      let i=row+x-ux*WIDTH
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
  add(g:Packed,house:boolean){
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
      const a=index[i],b=index[i+1],c=index[i+2]
      if(xx[a]<-251*PX||xx[a]>102*PX||zz[a]<-114*PX||zz[a]>89*PX){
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
    const texW=COLUMNS*BAND,texH=Math.ceil(tiles.length/COLUMNS)*BAND
    const bytes=new Uint8Array(texW*texH)
    const vertices:number[]=[],uv:number[]=[],index:number[]=[]
    for(let t=0;t<tiles.length;t++){
      if(t%12===0)yield .966+.034*t/tiles.length
      const {x,z,data}=tiles[t]
      const a=PAD+t%COLUMNS*BAND,b=PAD+Math.floor(t/COLUMNS)*BAND
      for(let row=0;row<WIDTH;row++){
        const off=(b+row)*texW+a
        bytes.set(data.subarray(row*WIDTH,(row+1)*WIDTH),off)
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
    this.fields.clear()
    const map=new THREE.DataTexture(bytes,texW,texH,THREE.RedFormat)
    map.minFilter=map.magFilter=THREE.LinearFilter
    map.needsUpdate=true
    const mat=new THREE.ShaderMaterial({
      uniforms:{mask:{value:map},ink:{value:new THREE.Color(0x36424d)}},
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 vTex; void main(){ vTex=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:[
        'uniform sampler2D mask; uniform vec3 ink; varying vec2 vTex;',
        'void main(){ float a=texture2D(mask,vTex).r; if(a<.015)discard; gl_FragColor=vec4(ink,a*.26);',
        '#include <colorspace_fragment>',
        '}'
      ].join('\n')
    })
    const geo=new THREE.BufferGeometry()
    const pos=new Float32Array(vertices),tex=new Float32Array(uv)
    if(field){
      const raised=followTerrain(new Packed(pos,new Int8Array(pos.length),new Uint16Array(pos.length),tex,new Uint32Array(index)))
      geo.setAttribute('position',new THREE.BufferAttribute(raised.positions,3))
      geo.setAttribute('uv',new THREE.BufferAttribute(raised.uv!,2))
      geo.setIndex(new THREE.BufferAttribute(raised.index,1))
    }else{
      geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
      geo.setAttribute('uv',new THREE.BufferAttribute(tex,2))
      geo.setIndex(index)
    }
    const mesh=new THREE.Mesh(geo,mat)
    mesh.name='운동장과 놀이기구 · 정적 그림자'
    mesh.renderOrder=-2
    art.root.add(mesh)
    art.disposeCallbacks.push(()=>map.dispose())
  }
}
