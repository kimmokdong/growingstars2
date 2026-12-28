import * as THREE from 'three'
import { type MapData, type Point } from './map'
import { type Walking } from './walk'
import { Paint } from './paint'
import { Letters, makeTexture, repeat, type MaterialKey } from './textures'
import { FixedShadows } from './shadows'

type Region = { obj:THREE.Object3D; bounds:THREE.Box3; reach:number }
type Draw = { batch:Paint; key:MaterialKey; size:number }

/** 지면·식생·건물의 공유 재질, 정적 메시 병합과 카메라 가림을 한곳에서 관리한다. */
export class TownArt {
  readonly root = new THREE.Group()
  private bank?:Letters
  get letters(){return this.bank??=new Letters()}
  readonly focus = new THREE.Vector2()
  architecture=false
  readonly animators: ((t:number,p:Point)=>void)[]=[]
  readonly disposeCallbacks:(()=>void)[]=[]
  private areas=new Map<string,Draw>()
  private regions:Region[]=[]
  private materials=new Map<MaterialKey,THREE.Material>()
  private lastX=Infinity
  private lastZ=Infinity
  private reach=1
  get range(){return this.reach}
  readonly timings:Record<string,number>={}
  constructor(readonly data:MapData,readonly walk:Walking,readonly sample=false) {
    this.root.name='운정초와 한빛마을'
  }

  /** 카메라 공간에서 인물보다 가까운 조각만 잘라낸다. 지면·등 뒤 배경까지 사라지지 않는다. */
  occluder(mat:THREE.Material,facade=false){
    if(this.sample)return mat
    mat.customProgramCacheKey=()=> facade?'gs2-town-facade-v3':'gs2-town-view-v3'
    mat.onBeforeCompile=shader=>{
      shader.uniforms.townPlayer={value:this.focus}
      shader.vertexShader='uniform vec2 townPlayer;\nvarying vec2 townFrame;\nvarying vec3 townDelta;\n'+shader.vertexShader
        .replace('#include <project_vertex>',String.raw`#include <project_vertex>
          townDelta = mvPosition.xyz - ( viewMatrix * vec4( townPlayer.x, .84, townPlayer.y, 1.0 ) ).xyz;
          townFrame = vec2(1./projectionMatrix[0][0],1./projectionMatrix[1][1]);
        `)
      shader.fragmentShader=(facade?'#define TOWN_WALL\n':'')+'varying vec2 townFrame;\nvarying vec3 townDelta;\n'+shader.fragmentShader
        .replace('#include <clipping_planes_fragment>',String.raw`#include <clipping_planes_fragment>
          #ifdef TOWN_WALL
          // 건물 전체를 숨기지 않고, 카메라와 플레이어 사이로 솟은 층만 자른다.
          if(townFrame.y < 23. && townDelta.z > 3.35) {
            float h = dot( townDelta, viewMatrix[1].xyz ) + 0.84;
            float facing = townDelta.z - (h - .84) * viewMatrix[1].z;
            float side = max(0.,abs(townDelta.x) / townFrame.x - .70);
            float ground = facing / max(.1,length(vec2(viewMatrix[0].z,viewMatrix[2].z)));
            float front = ground - abs(townDelta.x) * smoothstep(.19,.42,abs(viewMatrix[0].z));
            float limit = 1.25 + side*side*42. + max(0.,1.12-front)*9.2;
            if (h > limit) discard;
          }
          #endif
          if (townDelta.z > 0.055 && townFrame.y < 23.) {
            float depth = smoothstep(2.7, 9.0, townDelta.z);
            float radial = length( townDelta.xy / mix(vec2(0.60,0.83), vec2(2.45,1.95), depth) );
            if(radial < 1.25){
              float dither = fract(52.982 * fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
              if(smoothstep(0.80,1.25,radial) < dither + .001) discard;
            }
          }
        `)
    }
    return mat
  }
  material(key:MaterialKey) {
    const previous=this.materials.get(key)
    if(previous)return previous
    const start=performance.now()
    const colorOnly=key==='solid'||key==='bare'||key==='building'
    const map=colorOnly?null:key==='ink'||key==='fascia'?this.letters.map:makeTexture(key)
    const options={vertexColors:true,map,side:THREE.DoubleSide}
    let mat:THREE.Material
    if(key==='shade'||key==='leaves'){
      mat=new THREE.MeshBasicMaterial({...options,transparent:true,opacity:key==='shade'?.38:.34,
        depthWrite:false,forceSinglePass:true})
    } else if(key==='ink'||key==='fascia'){
      mat=this.occluder(new THREE.MeshBasicMaterial({...options,alphaTest:.28}),key==='fascia')
    } else {
      mat=new THREE.MeshLambertMaterial(options)
      if(key==='solid'||key==='building'||key==='windows'||key==='glass'||key==='masonry'||key==='stonework'||key==='roof')
        this.occluder(mat,key!=='solid')
    }
    mat.name='마을 · '+key
    this.materials.set(key,mat)
    if(import.meta.env.DEV)this.timings[key]=performance.now()-start
    return mat
  }
  brush(x:number,z:number,key:MaterialKey='solid',size=18){
    if(this.architecture)key=key==='bare'||key==='solid'?'building':key==='ink'?'fascia':key
    const id=[key,size,Math.floor(x/size),Math.floor(z/size)].join('/')
    let d=this.areas.get(id)
    if(!d) {
      d={batch:new Paint(repeat[key]||0,key!=='bare'&&key!=='solid'&&key!=='building'),key,size}
      this.areas.set(id,d)
    }
    return d.batch
  }
  /** 발밑의 얕은 접지 음영. 나뭇잎 그늘은 조금 더 넓은 지면으로 보낸다. */
  shadow(x:number,z:number,rx:number,rz:number,yaw=0,tree=false) {
    if(this.sample)return
    this.brush(x,z,tree?'leaves':'shade',32).floor(x,.002,z,rx*2,rz*2,tree?0x42664c:0x354144,yaw)
  }
  sign(txt:string,x:number,y:number,z:number,w:number,h:number,yaw=0,clr=0xfffaf3) {
    this.brush(x,z,'ink',36).panel(x,y,z,w,h,yaw,clr,this.letters.uv(txt))
  }
  add(obj:THREE.Object3D,reach=19){
    this.root.add(obj)
    if(reach<Infinity) {
      const bounds=new THREE.Box3().setFromObject(obj)
      this.regions.push({obj,bounds,reach})
    }
  }
  bake() {
    const shadows=new FixedShadows()
    let casting=0
    for(const [name,{batch,key}] of this.areas){
      if(!batch.length)continue
      const mesh=new THREE.Mesh(batch.build(),this.material(key))
      if(!this.sample&&(key==='solid'||key==='building')){
        const t=performance.now()
        shadows.add(mesh.geometry,key==='building')
        casting+=performance.now()-t
      }
      mesh.name=name
      mesh.matrixAutoUpdate=false
      mesh.receiveShadow=true
      if(key==='shade'||key==='leaves')mesh.renderOrder=-1
      this.add(mesh,21)
    }
    this.areas.clear()
    shadows.finish(this)
    if(import.meta.env.DEV)this.timings.staticShadows=casting
  }
  setRange(factor:number) {
    this.reach=factor
    this.lastX=Infinity
  }
  tick=(t:number,p:Point)=>{
    this.focus.set(p.x,p.z)
    if(Math.abs(this.lastX-p.x)+Math.abs(this.lastZ-p.z)>.65) {
      this.lastX=p.x;this.lastZ=p.z
      const half=Math.max(9.02,4.3*window.innerWidth/Math.max(1,window.innerHeight)+1.09)
      for(const {obj,bounds,reach} of this.regions) {
        const pad=reach*this.reach
        obj.visible= p.x>=bounds.min.x-pad&&p.x<=bounds.max.x+pad&&p.z>=bounds.min.z-pad&&p.z<=bounds.max.z+pad
        if(!obj.visible||this.reach>1)continue
        const left=((bounds.min.x-p.x)-(bounds.max.z-p.z))*.707107
        const right=((bounds.max.x-p.x)-(bounds.min.z-p.z))*.707107
        const far=((bounds.max.x-p.x)+(bounds.max.z-p.z))*.707107
        const near=((bounds.min.x-p.x)+(bounds.min.z-p.z))*.707107
        obj.visible=left<=half&&right>=-half&&far>=-8.34&&near<=Math.min(14.5,5.88+bounds.max.y)
          &&bounds.min.y<=9.32
      }
    }
    for(const f of this.animators)f(t,p)
  }
  dispose=()=>{
    const mats=new Set<THREE.Material>(this.materials.values())
    const geoms=new Set<THREE.BufferGeometry>()
    this.root.traverse(obj=>{
      if(!(obj instanceof THREE.Mesh))return
      geoms.add(obj.geometry)
      if(obj instanceof THREE.InstancedMesh)obj.dispose()
      if(Array.isArray(obj.material))for(const m of obj.material)mats.add(m)
      else mats.add(obj.material)
    })
    for(const g of geoms)g.dispose()
    const maps=new Set<THREE.Texture>(this.bank?[this.bank.map]:[])
    for(const m of mats){
      const map=(m as THREE.MeshBasicMaterial).map
      if(map)maps.add(map)
      m.dispose()
    }
    for(const t of maps)t.dispose()
    for(const f of this.disposeCallbacks)f()
    this.root.clear()
    this.regions.length=0
    this.animators.length=0
    this.disposeCallbacks.length=0
    this.materials.clear()
  }
}
