import {field,riseAt} from './terrain.ts'
import {SurfacePlan} from './surfacePlan'
import {synchronous} from './plantingSteps'
import {RegionIndex} from './regionIndex'
import {followTerrain,terrainPatches} from './terrainMesh'
import * as THREE from 'three'
import { type MapData, type Point, type Feature, type Pair } from './map'
import { BuildingCover, type SightLine, wallCutout,closedCover } from './cover'
import {northView,quarterView} from './compass'
import { Space, type Walking } from './walk'
import { Paint, ring, point, mix, offset, corners, type Packed, type UV, type V } from './paint'
import { paneParts } from './facade'
import { Letters, makeTexture, repeat, turfColor, type MaterialKey } from './textures'
import { FixedShadows } from './shadows'
import { Sunlight } from './sunlight'
import { deckHeight } from './railDeck'

type Surface = { batch:Packed; key:MaterialKey; name:string; mat:THREE.Material }
type Stream = {create:()=>THREE.Mesh; release?:(mesh:THREE.Mesh)=>void}
type Region = { obj?:THREE.Object3D; pending?:Surface; owned?:THREE.BufferGeometry; bounds:THREE.Box3; reach:number; stream?:Stream }
type Draw = { batch:Paint; key:MaterialKey; size:number }

// 지면에 놓인 포장만 한 도형씩 기록한다. 삼각분할과 통행 판정은 그대로 둔다.
const paved=new Set<MaterialKey>(['pavers','tile','brick','concrete','road','planks','timber','rubber','solid'])
const atGrade=(y:number)=>y>=-.05&&y<.2
class Paving extends Paint {
  constructor(private space:Space,key:MaterialKey){
    super(key==='road'?0:repeat[key]||0,key!=='solid')
  }
  override poly(points:Pair[],y:number,color:number,holes:Pair[][]=[]){
    if(atGrade(y))this.space.polygon(points,0,holes)
    super.poly(points,y,color,holes)
  }
  override floor(x:number,y:number,z:number,w:number,d:number,col:number,yaw=0,uv?:UV[]){
    if(atGrade(y)){
      // 가느다란 판재는 선분 한 개로 충분하다.
      if(Math.min(w,d)<.5){
        const u=w>=d?w*.5:0,v=w>=d?0:d*.5
        this.space.segment(offset(x,z,-u,-v,yaw),offset(x,z,u,v,yaw),Math.min(w,d)*.5)
      }else this.space.polygon(corners(x,z,w,d,yaw),0)
    }
    super.floor(x,y,z,w,d,col,yaw,uv)
  }
  override disk(x:number,y:number,z:number,w:number,d:number,col:number,n=16,yaw=0){
    if(w!==d)return super.disk(x,y,z,w,d,col,n,yaw)
    if(atGrade(y))this.space.dot(x,z,w)
    super.poly(ring(x,z,w,d,n,yaw),y,col)
  }
}

// 테두리와 바탕은 계절과 경사에 따라 함께 물든다.
class Lawn extends Paint {
  private patch(rim:Pair[],x:number,y:number,z:number,color:number){
    const center:V=[x,y,z],points=rim.map(p=>point(p,y))
    const tone=[mix(turfColor,color,.65),turfColor,turfColor]
    for(let i=0;i<points.length;i++)this.tri(center,points[i],points[(i+1)%points.length],color,tone)
  }
  override floor(x:number,y:number,z:number,w:number,d:number,col:number,yaw=0,uv?:UV[]){
    if(uv)return super.floor(x,y,z,w,d,col,yaw,uv)
    this.patch(corners(x,z,w,d,yaw),x,y,z,col)
  }
  override disk(x:number,y:number,z:number,w:number,d:number,col:number,n=16,yaw=0){
    // 나비정원의 주황·보라 꽃밭은 원색을 지킨다.
    if((col>>8&255)<Math.max(col>>16,col&255))return super.disk(x,y,z,w,d,col,n,yaw)
    this.patch(ring(x,z,w,d,n,yaw),x,y,z,col)
  }
}
const project=synchronous(followTerrain)

function plannedSurface(plan:SurfacePlan,key:MaterialKey,name:string,mat:THREE.Material){
  const build=plan.finish()
  const terrain=plan.followsGround
  return ()=>{
    const raw=build()
    return surface({batch:terrain?project(raw):raw,key,name,mat})
  }
}

function surface({batch,key,name,mat}:Surface){
  const mesh=new THREE.Mesh(batch.build(),mat)
  mesh.name=name
  mesh.matrixAutoUpdate=false
  mesh.userData.sunCast=Sunlight.casts(key)
  mesh.receiveShadow=true
  if(key==='plantShade'||key==='shade'||key==='leaves')mesh.renderOrder=-1
  return mesh
}

/** 지면·식생·건물의 공유 재질, 정적 메시 병합과 카메라 가림을 한곳에서 관리한다. */
export class TownArt {
  readonly sun?:Sunlight
  readonly root = new THREE.Group();
  // 가까운 상가의 창틀·차양은 별도 묶음으로 들어온다. 비와 그림자에 같은 외곽을 쓴다.
  *lightBlockers(){
    for(const obj of this.root.children){
      if(!obj.visible)continue
      if(obj.userData.sunCast)yield obj
      if(obj.userData.fronts)for(const m of obj.children)if(m.visible&&m.userData.sunCast)yield m
    }
  }
  private bank?:Letters
  get letters():Letters{return this.parent?this.parent.letters:this.bank??=new Letters()}
  // 조경에서만 쓰는 포장 영역이다. 학생 보행과 길찾기를 막지 않는다.
  readonly shopPaving = new Space()
  readonly paving = new Space()
  yardPaving?:Space
  readonly lobbies: {front:[number,number];sides:[number,number][]}[]=[]
  readonly parkDoors: {at:[number,number];width:number}[]=[]
  // 돌출 간판은 시야만 가린다. 보행용 장애물에는 등록하지 않는다.
  readonly hangingSigns: {x:number;z:number;half:number;base:number;top:number;label:string;floor:number}[]=[]
  // 처마·놀이대처럼 비어 있는 아래쪽과 외곽을 가진 시설은 통행과 시야 경계를 따로 둔다.
  readonly shelters: {x:number;z:number;rx:number;rz:number;top:number}[]=[]
  readonly focus = new THREE.Vector3()
  readonly cover={value:true}
  architecture=false
  private cuts?:BuildingCover
  private owner=0
  footprint(b?:Feature){
    const host=this.parent??this
    this.owner=b&&!host.sample?(host.cuts??=new BuildingCover()).register(b):0
  }
  readonly animators: ((t:number,p:Point,view:SightLine)=>void)[]=[]
  readonly lawns: THREE.BufferGeometry[]=[]
  readonly disposeCallbacks:(()=>void)[]=[]
  private areas=new Map<string,Draw>()
  private regions:Region[]=[]
  private regionIndex=new RegionIndex<Region>();
  *indexRegions(){
    if(this.data.boundary&&!this.parent&&!this.sample)yield* this.regionIndex.prepare(this.regions)
  }
  // 다시 경계 안으로 들어오면 기존 정점 배열로 즉시 복구한다. 공유 모델은 이 캐시에 넣지 않는다.
  private idleGeometry=new Set<Region>()
  private materials=new Map<MaterialKey,THREE.Material>()
  private lastX=Infinity
  private lastZ=Infinity
  private lastView?:SightLine
  private lastAspect=0
  private reach=1
  get range(){return this.reach}
  readonly timings:Record<string,number>={}
  constructor(readonly data:MapData,readonly walk:Walking,readonly sample=false,readonly parent?:TownArt) {
    this.root.name='운정초와 한빛마을'
    if(data.boundary&&!sample&&!parent)this.sun=new Sunlight(this)
  }

  /** 카메라 공간에서 인물보다 가까운 조각만 잘라낸다. 지면·등 뒤 배경까지 사라지지 않는다. */
  occluder(mat:THREE.Material,facade=false){
    if(this.sample)return mat
    const roofs=facade?(this.cuts??=new BuildingCover()):undefined
    mat.customProgramCacheKey=()=> roofs?(closedCover?'gs2-town-height-v1':wallCutout?'gs2-town-facade-v5':'gs2-town-closed-v1'):'gs2-town-view-v5'
    mat.onBeforeCompile=shader=>{
      shader.uniforms.townPlayer={value:this.focus}
      shader.uniforms.townCover=this.cover
      if(roofs)shader.uniforms.townMasks={value:roofs.switches}
      const flags=roofs?'attribute float townLot;\nuniform sampler2D townMasks;\nvarying float townFade;\nvarying float townY;\n':''
      shader.vertexShader=flags+'uniform vec3 townPlayer;\nvarying vec2 townFrame;\nvarying vec3 townDelta;\n'+shader.vertexShader
        .replace('#include <project_vertex>',String.raw`#include <project_vertex>
          ${roofs?'townY = position.y; townFade = texelFetch(townMasks,ivec2(int(townLot),0),0).r;':''}
          townDelta = mvPosition.xyz - ( viewMatrix * vec4( townPlayer, 1.0 ) ).xyz;
          townFrame = vec2(1./projectionMatrix[0][0],1./projectionMatrix[1][1]);
        `)
      shader.fragmentShader=(roofs?'#define TOWN_WALL\nvarying float townFade;\nvarying float townY;\n':'')+'uniform bool townCover;\nvarying vec2 townFrame;\nvarying vec3 townDelta;\n'+shader.fragmentShader
        .replace('#include <clipping_planes_fragment>',String.raw`#include <clipping_planes_fragment>
          #ifdef TOWN_WALL
          // 동일한 건물의 창문, 간판, 벽, 지붕에 같은 화면 좌표의 전환 무늬를 적용한다.
          // 뒤쪽 벽이 남거나 창문 사이로 바닥이 비치지 않는다.
          if(townFade>.001){
            if(townFade>.998)discard;
            ${closedCover?'#define SEALED_ROOF':''}
            #ifdef SEALED_ROOF
            if(townY > townFade*25.5-.025)discard;
            #else
            float grain=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
            if(grain<townFade)discard;
            #endif
          }
          #endif
          ${roofs&&!wallCutout?'#if 0':''}
          if (townCover && townDelta.z > 0.055 && townFrame.y < 23.) {
            float depth = smoothstep(2.7, 9.0, townDelta.z);
            float radial = length( townDelta.xy / mix(vec2(0.60,0.83), vec2(2.45,1.95), depth) );
            if(radial < 1.25){
              float dither = fract(52.982 * fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
              if(smoothstep(0.80,1.25,radial) < dither + .001) discard;
            }
          }
          ${roofs&&!wallCutout?'#endif':''}
        `)
    }
    return mat
  }
  material(key:MaterialKey,ready?:THREE.Texture):THREE.Material {
    if(this.parent)return this.parent.material(key)
    const previous=this.materials.get(key)
    if(previous)return previous
    const start=performance.now()
    const colorOnly=key==='solid'||key==='bare'||key==='building'
    const map=colorOnly?null:key==='ink'||key==='fascia'?this.letters.map:ready??makeTexture(key)
    const options={vertexColors:true,map,side:THREE.DoubleSide}
    let mat:THREE.Material
    if(key==='plantShade'||key==='shade'||key==='leaves'){
      mat=new THREE.MeshBasicMaterial({...options,transparent:true,opacity:key==='plantShade'?.68:key==='leaves'?.34:this.data.boundary?.54:.38,
        depthWrite:false,forceSinglePass:true})
    } else if(key==='ink'||key==='fascia'){
      mat=this.occluder(new THREE.MeshBasicMaterial({...options,alphaTest:.28}),key==='fascia')
    } else {
      mat=new THREE.MeshLambertMaterial(options)
      if(key==='solid'||key==='building'||key==='windows'||key==='glass'||key==='masonry'||key==='stonework'||key==='schoolwood'||key==='roof')
        this.occluder(mat,key!=='solid')
    }
    mat.name='마을 · '+key
    // 띠의 UV는 가장자리까지의 거리로 쓰고 그림은 월드 좌표에서 읽는다.
    if(this.sun&&(key==='grass'||key==='road'||key==='concrete')){
      mat.customProgramCacheKey=()=> 'gs2-ground-world-'+key
      mat.onBeforeCompile=shader=>{
        // 밝은 경계석은 주변 보도와 같은 따뜻한 모래색으로 누른다.
        if(key==='concrete'){
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
            vec3 stone=mix(vColor.rgb,vec3(.71,.57,.39),smoothstep(.8,.95,vColor.r*.3+vColor.g*.7));
            diffuseColor.rgb*=stone;
          `)
          return
        }
        const uv=`(cityPos.xz*vec2(1.,-1.)/${repeat[key]})`
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          THREE.ShaderChunk.map_fragment.replace('vMapUv',uv))
        // 무채색 포장은 한 재료로 잇고 유색 주차 표시는 따로 남긴다.
        if(key==='road'){
          shader.uniforms.asphalt={value:new THREE.Color(0x7e8d90)}
          shader.fragmentShader='uniform vec3 asphalt;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            float chroma=max(vColor.r,max(vColor.g,vColor.b))-min(vColor.r,min(vColor.g,vColor.b));
            diffuseColor.rgb*=mix(asphalt,vColor.rgb,smoothstep(.11,.18,chroma));
          `)
        }
      }
    }
    this.sun?.bind(mat,key==='pavers'?'tile':key)
    if(this.sun&&key==='pavers'){
      // 필로티 실내 보도블록만 윗층이 걷힌 만큼 채광한다. 실외 고정 그림자와 날씨 처리는 유지한다.
      const compile=mat.onBeforeCompile,keyBase=mat.customProgramCacheKey()
      mat.customProgramCacheKey=()=>keyBase+'-school-passage'
      mat.onBeforeCompile=(shader,r)=>{
        compile.call(mat,shader,r)
        shader.uniforms.schoolOpen=(this.cuts??=new BuildingCover()).schoolOpen
        shader.fragmentShader='uniform float schoolOpen;\n'+shader.fragmentShader.replace('vec2 cloud=',
          'if(cityPos.y>.0048)dim*=1.-.87*schoolOpen*(1.-smoothstep(1.65,4.1,cityPos.x));\n    vec2 cloud=')
      }
    }
    this.materials.set(key,mat)
    if(import.meta.env.DEV)this.timings[key]=performance.now()-start
    return mat
  }
  brush(x:number,z:number,key:MaterialKey='solid',size=18){
    if(this.architecture)key=key==='bare'||key==='solid'?'building':key==='ink'?'fascia':key
    const id=[key,size,Math.floor(x/size),Math.floor(z/size)].join('/')
    let d=this.areas.get(id)
    if(!d) {
      // 건물의 고정 그림자는 외곽선으로 이미 계산한다. 충돌·간판 등록은 이 시점에
      // 끝내고, 실제 건물과 식생 그늘의 세부 정점만 시야에 닿을 때 만든다.
      const lazy=this.data.boundary&&!this.sample&&!this.parent&&(key==='building'||key==='plantShade')
      const Brush=lazy?SurfacePlan:Paint
      const batch=this.sun&&key==='grass'?new Lawn(0,true):
        this.sun&&paved.has(key)?new Paving(this.paving,key):
        new Brush(repeat[key]||0,key!=='bare'&&key!=='solid'&&key!=='building')
      d={batch,key,size}
      this.areas.set(id,d)
    }
    if(this.owner||this.architecture)d.batch.lot(this.owner)
    return d.batch
  }
  /** 발밑의 얕은 접지 음영. 나뭇잎 그늘은 조금 더 넓은 지면으로 보낸다. */
  shadow(x:number,z:number,rx:number,rz:number,yaw=0,tree=false) {
    if(this.sample)return
    this.brush(x,z,tree?'leaves':'shade',32).floor(x,.002,z,rx*2,rz*2,tree?0x42664c:0x354144,yaw)
  }
  sign(txt:string,x:number,y:number,z:number,w:number,h:number,yaw=0,clr=0xfffaf3) {
    const p=this.brush(x,z,'ink',36)
    if(!txt.trim())return
    // 아틀라스의 좌우 여백 5px은 번짐 방지용이다. 글자 사이는 1px만 더한다.
    const glyphs=Array.from(txt.trim(),c=>{
      if(c===' ')return {uv:null,ratio:.32}
      const uv=this.letters.uv(c)
      const du=uv[1][0]-uv[0][0],dv=uv[2][1]-uv[1][1]
      return {uv,ratio:du/dv-9/57}
    })
    const total=glyphs.reduce((sum,g)=>sum+g.ratio,0)+9/57
    const height=Math.min(h*57/47,w/total)
    let cursor=-(height*total)/2
    for(const {uv,ratio} of glyphs){
      if(uv){
        const span=(ratio+9/57)*height,u=cursor+span*.5
        p.panel(x+Math.cos(yaw)*u,y,z-Math.sin(yaw)*u,span,height,yaw,clr,uv)
      }
      cursor+=height*ratio
    }
  }
  add(obj:THREE.Object3D,reach=19){
    if(this.sample||reach===Infinity){this.root.add(obj);return}
    const bounds=new THREE.Box3().setFromObject(obj)
    this.regions.push({obj,bounds,reach})
  }
  // 일반 지형과 같은 시야 판정으로 구획을 열되, 멀어지면 CPU의 정점 배열도 놓아준다.
  // 공유 재질은 마을이, 이 구획만 쓰는 텍스처 등은 release가 정리한다.
  defer(bounds:THREE.Box3,stream:Stream){
    this.regions.push({bounds,reach:21,stream})
  }
  private unload(region:Region){
    const mesh=region.obj as THREE.Mesh
    region.stream!.release?.(mesh)
    mesh.geometry.dispose()
    region.obj=undefined
  }
  bake() {
    for(const _ of this.bakeParts()){}
  }
  readonly casters=new Map<THREE.BufferGeometry,THREE.Matrix4[]>()
  cast(geometry:THREE.BufferGeometry,matrix:THREE.Matrix4){
    if(!this.data.boundary||this.sample)return
    let placements=this.casters.get(geometry)
    if(!placements)this.casters.set(geometry,placements=[])
    placements.push(matrix)
  }
  *bakeParts(features=this.data.features) {
    const whole=!!this.data.boundary&&!this.sample
    const shadows=new FixedShadows(whole)
    if(whole){
      yield* shadows.buildings(features)
      for(const [geometry,positions] of this.casters){
        yield* shadows.instances(geometry,positions)
        this.casters.delete(geometry)
        yield
      }
    }
    let casting=0
    let at=0
    for(const [name,{batch,key}] of this.areas){
      if(++at%8===1||batch.length>4000)yield .965*at/this.areas.size
      if(!batch.length)continue
      if(!this.parent&&!this.sample&&!this.materials.has(key)){
        yield
        const start=performance.now()
        const ready=key==='windows'||key==='glass'?yield* paneParts(key==='windows'):undefined
        this.material(key,ready)
        if(import.meta.env.DEV)this.timings[key]=performance.now()-start
        yield
      }
      if(batch instanceof SurfacePlan){
        const bounds=batch.bounds.expandByScalar(.001)
        const {min,max}=bounds
        if(batch.followsGround&&field?.touches(min.x,min.z,max.x,max.z)){
          min.y+=field.lowest
          max.y+=field.highest
        }
        this.defer(bounds,{create:plannedSurface(batch,key,name,this.material(key))})
        continue
      }
      const packed=batch.pack()
      if(!this.sample&&(key==='solid'||key==='building'&&!closedCover)){
        let t=performance.now()
        for(const _ of shadows.add(packed,key==='building')){
          casting+=performance.now()-t
          yield
          t=performance.now()
        }
        casting+=performance.now()-t
      }
      const terrain=this.data.boundary&&!this.sample&&!packed.lots
        ?yield* followTerrain(packed,key==='grass'):packed
      const parts=terrain!==packed?yield* terrainPatches(terrain):[terrain]
      for(const part of parts){
        const pending={batch:part,key,name,mat:this.material(key)}
        if(this.sample||this.parent||key==='grass'){
          const mesh=surface(pending)
          if(key==='grass')this.lawns.push(mesh.geometry)
          if(this.parent||this.sample)this.root.add(mesh)
          else this.regions.push({obj:mesh,owned:mesh.geometry,bounds:part.bounds,reach:21})
        }else{
          this.regions.push({pending,bounds:part.bounds,reach:21})
        }
      }
    }
    this.areas.clear()
    yield .966
    yield* shadows.finish(this)
    if(import.meta.env.DEV)this.timings.staticShadows=casting
  }
  inspection?:THREE.Frustum
  private sphere=new THREE.Sphere()
  inFrame(geometry:THREE.BufferGeometry,matrix:THREE.Matrix4){
    if(!this.inspection)return true
    if(!geometry.boundingSphere)geometry.computeBoundingSphere()
    return this.inspection.intersectsSphere(this.sphere.copy(geometry.boundingSphere!).applyMatrix4(matrix))
  }
  setRange(factor:number,camera?:THREE.OrthographicCamera) {
    if(!camera&&!this.inspection&&this.reach===factor)return
    camera?.updateMatrixWorld()
    this.inspection=camera?new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)):undefined
    this.root.userData.inspection=!!camera
    this.reach=factor
    this.cover.value=factor<1.1
    this.lastX=Infinity
  }
  tick=(t:number,p:Point,view:SightLine=quarterView)=>{
    // 과선교에서는 발밑의 보도와 옆 차도를 가림 대상으로 잘라내지 않는다.
    this.focus.set(p.x,.84+riseAt(p.x,p.z)+deckHeight(p.x,p.z),p.z)
    this.cuts?.update(p,this.cover.value,this.root,()=>this.material('roof'),view)
    // 고정 시점은 제자리에서 전환해도 한 번 갱신한다. 편집기의 자유 회전은 기존대로 갱신한다.
    const fixed=view===quarterView||view===northView
    const aspect=window.innerWidth/Math.max(1,window.innerHeight)
    if(!this.inspection&&(!fixed||this.lastView!==view||aspect!==this.lastAspect)||Math.abs(this.lastX-p.x)+Math.abs(this.lastZ-p.z)>.65) {
      this.lastX=p.x;this.lastZ=p.z;this.lastView=view;this.lastAspect=aspect
      const half=Math.max(9.02,4.3*aspect+1.09)
      // 보이지 않는 구역은 등록 정보만 남긴다. 매 프레임 수천 개의 월드 행렬을 갱신하지 않는다.
      const floor=riseAt(p.x,p.z)
      const depth=Math.max(8.34,Math.min(11,7.7/Math.max(.6,aspect)))
      const narrow=!this.inspection&&this.reach<=1&&(fixed||Math.abs(view.x-.7071)<.001&&Math.abs(view.z-.7071)<.001)
      for(const region of this.regionIndex.select(this.regions,p.x,p.z,!!this.inspection,this.reach)) {
        const {bounds,reach}=region
        const pad=reach*this.reach
        let active=this.inspection?this.inspection.intersectsBox(bounds):p.x>=bounds.min.x-pad&&p.x<=bounds.max.x+pad&&p.z>=bounds.min.z-pad&&p.z<=bounds.max.z+pad
        if(active&&narrow){
          const left=(bounds.min.x-p.x)*view.z-(bounds.max.z-p.z)*view.x
          const right=(bounds.max.x-p.x)*view.z-(bounds.min.z-p.z)*view.x
          const far=(bounds.max.x-p.x)*view.x+(bounds.max.z-p.z)*view.z
          const near=(bounds.min.x-p.x)*view.x+(bounds.min.z-p.z)*view.z
          // 경계에서 한두 발 왕복할 때 같은 메시를 즉시 버렸다 다시 만들지 않는다.
          const slack=region.stream&&region.obj?2:0
          active=left<=half+slack&&right>=-half-slack&&far>=-depth+.85*(bounds.min.y-floor)-slack&&near<=Math.min(16.6,depth+.94*(bounds.max.y-floor))+slack
        }
        if(active&&!region.obj&&region.stream)region.obj=region.stream.create()
        if(active&&!region.obj&&region.pending){
          const mesh=surface(region.pending)
          region.obj=mesh
          region.owned=mesh.geometry
        }
        const obj=region.obj
        if(active&&obj&&!obj.parent){
          if(region.owned)this.idleGeometry.delete(region)
          this.root.add(obj)
        }else if(!active&&obj?.parent===this.root){
          this.root.remove(obj)
          if(region.stream)this.unload(region)
          else if(region.owned)this.idleGeometry.add(region)
        }
      }
      // 시야 경계에서 자주 왕복하는 구역만 남기고 오래된 GPU 버퍼는 반환한다.
      for(const region of this.idleGeometry){
        if(this.idleGeometry.size<=128)break
        this.idleGeometry.delete(region)
        region.owned!.dispose()
        if(region.pending)region.obj=region.owned=undefined
      }
    }
    for(const f of this.animators)f(t,p,view)
  }
  dispose=()=>{
    this.cuts?.dispose()
    for(const region of this.regions)if(region.stream&&region.obj){
      region.obj.removeFromParent()
      this.unload(region)
    }
    const mats=new Set<THREE.Material>(this.materials.values())
    const geoms=new Set<THREE.BufferGeometry>()
    const collect=(obj:THREE.Object3D)=>{
      if(!(obj instanceof THREE.Mesh))return
      geoms.add(obj.geometry)
      if(obj instanceof THREE.InstancedMesh)obj.dispose()
      if(Array.isArray(obj.material))for(const m of obj.material)mats.add(m)
      else mats.add(obj.material)
    }
    this.root.traverse(collect)
    for(const {obj} of this.regions)if(obj&&!obj.parent)obj.traverse(collect)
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
    this.regionIndex.clear()
    this.idleGeometry.clear()
    this.lawns.length=0
    this.animators.length=0
    this.disposeCallbacks.length=0
    this.materials.clear()
  }
}
