import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import type {FishTrait} from './fishTraits.ts'
import {fishCredits,importedFish} from './fishSources.ts'
import type {Life} from './ecology.ts'
import {immerse} from './aquaticOptics.ts'

const {abs,cos,sin,max,min,sign}=Math
const clamp=(x:number)=>max(0,min(x,1))
function ramp(from:number,to:number,x:number){
 const u=clamp((x-from)/(to-from))
 return u*u*(3-2*u)
}
type Rig={asset:number;trait?:FishTrait;weights?:number[];surface?:T.MeshPhongMaterial}
const rigs=new WeakMap<T.Group,Rig>()
export function rig(root:T.Group,asset:number,trait?:FishTrait){
 rigs.set(root,{asset,trait})
 root.userData.asset=asset
}

// 시간에 따른 회전과 휨을 분리한다. 광어의 파동은 등배축, 장어는 긴 몸 전체,
// 참치류는 좁은 꼬리자루에서 시작한다. 정점 계산은 어종별 로드할 때 한 번만 한다.
// 유영형 https://www.mdpi.com/2077-1312/8/7/479 · 잠입 https://pubmed.ncbi.nlm.nih.gov/26763759/
export function bendTargets(g:T.BufferGeometry,{asset,trait}:Rig){
 const horse=asset===importedFish.horse,ray=asset===importedFish.ray
 const shark=asset===importedFish.shark,puffer=asset===importedFish.puffer
 const flat=trait?.mode==='flat',long=trait?.mode==='eel'||asset===3333||asset===3101
 const stiff=trait?.mode==='cruise'||/Thunnus|Scomber|Katsuwonus|Euthynnus/.test(trait?.latin??'')
 const sword=asset>=3132&&asset<=3134
 const slow=trait?.mode==='hover'||asset===3386
 const flying=asset===3253
 const p=g.getAttribute('position')
 const [wave,sweep,steer,breath,fin,fringe,fan]=Array.from({length:7},()=>new T.BufferAttribute(new Float32Array(p.count*3),3))
 g.computeBoundingBox()
 const box=g.boundingBox!.max
 const amplitude=puffer?.065:flat?.066:long?.142:slow?.091:stiff?.115:.122
 const origin=long?.02:sword?.53:stiff?.41:.235
 const k=long?8.7:flat?6.4:stiff?2.85:4.7
 // 긴 수염이 가슴지느러미보다 멀리 뻗은 메기류도 있어 가슴 부분에서만 폭을 잰다.
 let chest=0
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)
  if(x>-.04&&x<.23)chest=max(chest,abs(p.getZ(i)))
 }
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  if(horse){
   // 해마는 수직 자세를 유지한다. 말린 꼬리는 아래로 갈수록 작게 흔들리고 등지느러미가 추진한다.
   const tail=ramp(-.04,-.45,y),back=ramp(-.03,-.15,x)*ramp(-.19,.02,y)*ramp(.28,.09,y)
   const cheek=ramp(.21,.34,y)*ramp(.51,.38,y)
   wave.setXYZ(i,.009*tail,0,.017*tail)
   sweep.setXYZ(i,0,.012*tail,.008*tail)
   steer.setXYZ(i,0,0,.024*tail)
   breath.setXYZ(i,0,.003*cheek,z*.061*cheek)
   fin.setXYZ(i,0,0,.025*back)
   fringe.setXYZ(i,-.009*back,0,.017*back*sin(y*29))
   fan.setXYZ(i,.031*tail,.014*tail,0)
   continue
  }
  if(ray){
   // 가오리는 양쪽 가슴지느러미에 같은 방향의 파동이 머리부터 뒤로 전달된다.
   const u=.5-x,rim=ramp(.08,.36,abs(z)),tail=ramp(.58,.99,u)
   const lift=.074*rim,angle=8.6*u
   wave.setXYZ(i,0,lift*cos(angle),tail*.052)
   sweep.setXYZ(i,0,lift*sin(angle),tail*.024)
   steer.setXYZ(i,0,z*.11,tail*.11)
   breath.setXYZ(i,0,.009*ramp(.06,.24,u)*ramp(.48,.28,u),0)
   fin.setXYZ(i,0,.011*rim,0)
   fringe.setXYZ(i,0,.009*rim*cos(angle*2),0)
   fan.setXYZ(i,0,.055*rim,-z*rim*.043)
   continue
  }
  // 정규화된 입에서 꼬리까지의 거리. 투영 길이 변화로 꼬리자루가 늘어나는 현상을 줄인다.
  const u=clamp(.5-x),s=clamp((u-origin)/(1-origin))
  const d=amplitude*s**(long?1.38:stiff?2.26:1.77)
  const lateral=flat?y:z,edge=flat?z:y
  const deriv=s===0?0:d*(long?1.38:stiff?2.26:1.77)/(s*(1-origin))
  const phase=k*u
  for(const [attr,c,f] of [[wave,cos(phase),-sin(phase)],[sweep,sin(phase),cos(phase)]] as const){
   const bend=d*c,dx=lateral*(deriv*c+d*k*f)
   attr.setXYZ(i,dx,flat?bend:0,flat?0:bend)
  }
  const bend=s*s*(flat?.032:stiff?.053:.128)
  steer.setXYZ(i,z*s*.21,0,bend)
  // 관찰 시 보이는 아가미뚜껑 팽창과 주둥이, 양쪽 가슴지느러미의 젓기.
  const face=sword?.32:0
  const gill=ramp(face+.095,face+.2,u)*ramp(face+.33,face+.23,u)
  const jaw=sword?0:ramp(.112,.011,u)*ramp(.01,-.038,y)
  breath.setXYZ(i,jaw*.004,-jaw*(shark?.019:.008),gill*z*.058)
  const outer=ramp(.52,.97,abs(z)/box.z)
  const paddle=ramp(.2,.32,u)*ramp(.63,.38,u)*ramp(.64,.99,abs(z)/max(.001,chest))
  const rays=ramp(.58,.96,abs(edge)/(flat?box.z:box.y))*ramp(.135,.46,u)
  const width=flat?.32:flying?1.7:slow?1.18:.76
  fin.setXYZ(i,-paddle*.023*width,paddle*.032*width,sign(z)*paddle*.017*width)
  fringe.setXYZ(i,0,flat?rays*.021*cos(u*11):0,flat?0:rays*.017*cos(u*8))
  if(puffer){
   const belly=ramp(.05,.29,u)*ramp(.79,.5,u)
   fan.setXYZ(i,(x-.14)*belly*.08,(y-.08)*belly*.52,z*belly*.53)
  }else if(flying){
   // 날치의 긴 가슴지느러미를 수중에서는 꼬리 쪽으로 모았다가 활공할 때 옆으로 펼친다.
   const span=max(0,abs(z)-.097)*ramp(-.03,.1,x)
   fan.setXYZ(i,-span*.87,-span*.68,-sign(z)*span*.75)
  }else if(asset===3133){
   const sail=max(0,y-.017)*ramp(.24,.076,x)
   fan.setXYZ(i,-sail*.39,-sail*.59,0)
  }else if(asset===3381){
   fan.setXYZ(i,-outer*.045,0,-z*outer*.37)
  }else fan.setXYZ(i,0,flat?0:edge*rays*.12,flat?edge*rays*.1:sign(z)*outer*.015)
 }
 g.morphTargetsRelative=true
 g.morphAttributes.position=[wave,sweep,steer,breath,fin,fringe,fan]
 g.computeBoundingSphere()
}

// 3D 모델의 포즈는 같은 종이어도 개체별로 독립적이다. 텍스처와 정점 버퍼만 공유한다.
export function pose(root:T.Group,phase:number,gain:number,action:number,time:number,turn:number){
 const target=rigs.get(root),w=target?.weights
 if(!w||!target)return false
 const {trait,asset}=target
 const rest=trait?.move==='settle'?1-.65*action:1
 const stroke=gain*rest*(trait?.move==='drift'?1-action*.46:1)
 w[0]=cos(phase)*stroke
 w[1]=sin(phase)*stroke
 w[2]=max(-1,min(1,turn*.36))
 w[3]=.5+.5*sin(time*(3.1+(asset%7)*.33)+phase*.119)
 w[4]=sin(phase*1.23+time*1.1)*(.47+.53*gain)
 w[5]=cos(phase*.85-time*.7)*(.43+.57*gain)
 w[6]=action*(trait?.move==='display'||asset===3326||asset===3383?1:.28)+.16*sin(phase*.61)
 if(asset===3253||asset===3133||asset===3381)w[6]=(1-action)*(.87+.11*sin(phase*.22))
 if(asset===importedFish.puffer||asset===importedFish.ray)w[6]=action
 if(asset===importedFish.horse){
  w[0]=.73*sin(time*1.82)
  w[1]=.55*cos(time*1.43)
  w[6]=action
 }
 if(asset===importedFish.shark)w[3]+=.9*action
 if(trait?.id==='snakehead')w[3]+=action*.68
 return true
}

// 따라보기에서 선택한 개체 바로 앞을 가로막은 물고기만 잠시 흐리게 보인다.
const line=new T.Vector3(),toFish=new T.Vector3()
export function sightLine(actors:Life['actors'],camera:T.Camera,index:number,dt:number){
 const subject=actors[index]
 const distance=subject?line.subVectors(subject.root.position,camera.position).length():0
 if(distance)line.multiplyScalar(1/distance)
 for(const fish of actors){
  const m=rigs.get(fish.root)?.surface
  if(!m)continue
  let opacity=1
  if(subject&&subject!==fish&&distance){
   toFish.subVectors(fish.root.position,camera.position)
   const depth=line.dot(toFish)
   if(depth>0&&depth<distance-.15*subject.radius){
    const gap=toFish.addScaledVector(line,-depth).length()
    const margin=.71*fish.radius+.55*subject.radius*depth/distance
    opacity=.08+.92*ramp(margin*.52,margin,gap)
   }
  }
  if(opacity===1&&m.opacity===1)continue
  m.opacity+=(opacity-m.opacity)*(1-Math.exp(-dt*13))
  if(m.opacity>.998&&opacity===1)m.opacity=1
  const transparent=m.opacity<1
  if(m.transparent!==transparent){
   m.transparent=transparent
   m.depthWrite=!transparent
   m.needsUpdate=true
  }
 }
}

async function decode(asset:number,signal:AbortSignal){
 // 단일 파일 교실 검수본은 파일 URL의 로드 제한을 피하도록 원본 바이트를 내장한다.
 const embedded=document.getElementById('fish-'+asset)?.textContent
 if(embedded){
  const data=atob(embedded),buf=new Uint8Array(data.length)
  for(let i=0;i<data.length;i++)buf[i]=data.charCodeAt(i)
  return buf.buffer
 }
 const file=await fetch(import.meta.env.BASE_URL+'fish/'+asset+'.glb',{signal})
 if(!file.ok)throw Error('물고기 모형 '+asset+' · '+file.status)
 return file.arrayBuffer()
}

// 같은 수조에 사는 표본들만 가져온다. 교실로 돌아갔거나 수조가 바뀐 뒤 도착한
// 비트맵은 새 장면에 넣지 않고 해제한다.
export async function loadFish(actors:Life['actors'],signal:AbortSignal){
 const groups=new Map<number,T.Group[]>()
 for(const {root} of actors){
  const spec=rigs.get(root)
  if(!spec)continue
  const list=groups.get(spec.asset)??[]
  list.push(root)
  groups.set(spec.asset,list)
 }
 const loader=new GLTFLoader()
 const failed:number[]=[]
 await Promise.all([...groups].map(async ([asset,roots])=>{
  try{
   const data=await decode(asset,signal)
   if(signal.aborted)return
   const gltf=await loader.parseAsync(data,'')
   const original=gltf.scene.children[0] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
   const g=original.geometry,texture=original.material.map!
   original.material.dispose()
   texture.addEventListener('dispose',()=>{
    const image=texture.image
    if(typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap)image.close()
   })
   if(signal.aborted){texture.dispose();g.dispose();return}
   texture.anisotropy=4
   const spec=rigs.get(roots[0])!
   bendTargets(g,spec)
   const external=Object.keys(importedFish).find(key=>importedFish[key]===asset)
   const material=new T.MeshPhongMaterial({map:texture,specular:0x526c7c,shininess:46,side:external?T.DoubleSide:T.FrontSide})
   // 역광의 얇은 반사광과 물결을 머리부터 꼬리까지 일관되게 유지한다.
   material.onBeforeCompile=shader=>{
    immerse(shader)
    shader.fragmentShader=shader.fragmentShader.replace('outgoingLight*=mix(vec3(.80)',`float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    outgoingLight+=seaHigh*edge*.22;
    outgoingLight*=mix(vec3(.80)`)
   }
   for(const root of roots){
    const surface=root===roots[0]?material:material.clone()
    surface.onBeforeCompile=material.onBeforeCompile
    const mesh=new T.Mesh(g,surface)
    mesh.name=(external?fishCredits.get(external)!.artist:'dogfooter')+' · '+asset
    mesh.castShadow=true
    mesh.receiveShadow=true
    root.add(mesh)
    rigs.get(root)!.weights=mesh.morphTargetInfluences!
    rigs.get(root)!.surface=surface
    root.userData.loaded=asset
   }
  }catch(error){
   if(!signal.aborted){console.warn('관찰 모형을 가져오지 못했어요.',asset,error);failed.push(asset)}
  }
 }))
 return failed
}
