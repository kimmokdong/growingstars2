import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene, SkinnedMesh, Vector3, WebGLRenderer } from 'three'
import { HARD,SKIN } from './shape.ts'
import { createAvatar } from './model.ts'
import { fixedLook, idle, type Look, type Part, type Tool } from './options.ts'

// 미리보기, 학생증, 카드에 같은 광원을 쓴다. 게임 월드의 조명·카메라는 만지지 않는다.
export function sunlight(scene:Scene){
  const hemi=new HemisphereLight(0xfffbef,0xfadbbd,1.82)
  const key=new DirectionalLight(0xfff9e8,2.08)
  key.position.set(-4,7,5)
  const rim=new DirectionalLight(0xc3f7ff,.69)
  rim.position.set(2,3,-5)
  scene.add(hemi,key,rim)
}

export function frame(camera:OrthographicCamera, span:number, height:number, pitch:number, aspect=1, shift=0){
  const half=span*.5
  camera.left=-half*aspect; camera.right=half*aspect
  camera.bottom=-half; camera.top=half
  camera.position.set(shift,height+4*Math.sin(pitch),4*Math.cos(pitch))
  camera.rotation.set(-pitch,0,0)
  camera.updateProjectionMatrix()
}

type Format = Part | 'portrait' | 'preset'
type Crop = [span:number,height:number,yaw?:number,pitch?:number,x?:number]
const crops: Record<Format,Crop>={
  portrait:[.58,1.181,-.081,.019],
  preset:[.62,1.157,0,.037],
  type:[.618,1.165,0,.034],
  face:[.518,1.232],
  eyes:[.142,1.209,-.15,.001,.04],
  brows:[.147,1.247,-.109,.001,.043],
  nose:[.112,1.166,-1.39,.003,-.182],
  mouth:[.111,1.134],
  hair:[.693,1.204,-.466],
  top:[.649,.769,-.192,.086],
  bottom:[.688,.377,-.259,.12],
  shoes:[.471,.148,-.44,.336,-.019],
  bag:[.67,.78,Math.PI-.298,.137,.033],
  weapon:[.719,.744,-.457,.137],
}

// 옷걸이 카드에는 실제 장착된 부위만 남긴다. 새 모델을 따로 만들거나 이미지를 덧씌우지 않는다.
const apparel:Partial<Record<Format,string[]>>={
  top:['상체','소매','팔꿈치'],bottom:['허리','주름치마','허벅지','종아리'],
  bag:['책가방'],shoes:['운동화'],weapon:['혜성 연필','파도 자'],
}
function isolate(mesh:SkinnedMesh,look:Look,names:string[],yaw:number,pitch:number):Crop{
  const g=mesh.geometry,index=g.index!
  const a=g.attributes
  const head=names.includes('머리')
  const visible=mesh.skeleton.bones.map(b=>names.includes(b.name)&&(b.name!=='종아리'||(look.bottom===1||look.bottom===3)))
  const next:number[]=[],p=new Vector3()
  let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity
  for(let i=0;i<index.count;i++){
    const vertex=index.getX(i),joint=a.skinIndex.getX(vertex)
    const collar=mesh.skeleton.bones[joint].name==='종아리'&&a.finishType.getX(vertex)===HARD
    if(!(collar?names.includes('운동화'):visible[joint])||(!head&&a.finishType.getX(vertex)===SKIN))continue
    if(!head)next.push(vertex)
    p.fromBufferAttribute(a.position,vertex).applyMatrix4(mesh.skeleton.bones[joint].matrixWorld)
    const y=p.y*Math.cos(pitch)-p.z*Math.sin(pitch)
    left=Math.min(left,p.x);right=Math.max(right,p.x)
    bottom=Math.min(bottom,y);top=Math.max(top,y)
  }
  // 헤어는 머리 범위로 구도만 잡고 목이 옷깃에 이어지는 부분도 함께 보여준다.
  if(!head)g.setIndex(next)
  // 허리까지 내려오는 머리는 어깨 아래에서 잘라 다른 카드와 얼굴 크기를 맞춘다.
  if(head&&look.hair===5)bottom=Math.max(bottom,top-.51)
  const span=Math.max(right-left,top-bottom)*(head?1.114:1.138)
  return [span,(bottom+top)*.5/Math.cos(pitch)-(head?.014:0),yaw,pitch,(left+right)*.5]
}

function photoBooth(){
  const renderer=new WebGLRenderer({antialias:true,alpha:true})
  const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.01,10)
  renderer.setClearColor(0x000000,0)
  renderer.setSize(288,288,false)
  sunlight(scene)
  // 이 캐시는 작은 PNG만 보유한다. 카드에 썼던 메시·본 텍스처는 매번 즉시 해제한다.
  const images=new Map<string,string>()
  const draw=(look:Look,format:Format)=>{
    // 머리 모양을 가리는 코스튬 모자와 배낭은 제외하고 모든 헤어에 같은 맨투맨을 입힌다.
    if(format==='hair')look={...look,top:1,topColor:5,bag:3,weapon:2}
    const include=look.weapon===2&&format==='weapon'||look.bag===3&&format==='bag'
    const names=include?undefined:apparel[format]
    const key=format+'|'+JSON.stringify(names?[look[format as Part],format==='top'?look.topColor:format==='bag'?look.bagColor:format==='bottom'?[look.bottomColor,look.shoes]:format==='shoes'?look.shoesColor:0]:look)
    const cached=images.get(key)
    if(cached)return cached
    let [span,height,yaw=0,pitch=0,x=0]=crops[format]
    if([8,10,11].includes(look.top)&&['type','portrait','preset','face'].includes(format)){
      span=Math.max(span,.724)
      height=1.242
    }
    if(look.hair===8&&(format==='type'||format==='portrait'))span=.76
    if(look.hair===4&&format==='hair')yaw=-1.037
    if(look.hair===5&&format==='hair')yaw=-.96
    if(look.hair===6){
      if(format==='portrait')span=.711
      if(format==='hair')yaw=-.244
    }
    if(names&&format==='weapon'){yaw=-.764;pitch=.12}
    const actor=createAvatar(look,{studio:true})
    try {
      actor.root.rotation.y=yaw
      actor.pose({...idle,armed:format==='weapon'&&look.weapon!==2})
      scene.add(actor.root)
      const parts=format==='hair'?['머리','묶음머리','긴 머리']:names
      if(parts){
        actor.root.updateMatrixWorld(true)
        ;[span,height,,,x=0]=isolate(actor.root.children[0] as SkinnedMesh,look,parts,yaw,pitch)
      }
      frame(camera,span,height,pitch,1,x)
      renderer.render(scene,camera)
      const png=renderer.domElement.toDataURL('image/png')
      if(images.size>=64)images.delete(images.keys().next().value!)
      images.set(key,png)
      return png
    } finally {
      actor.dispose()
      renderer.renderLists.dispose()
    }
  }
  const stats=()=>({geometry:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
    students:scene.children.filter(o=>o.type==='Group').length,cached:images.size})
  // 가방과 학생증도 같은 촬영실을 빌린다. 전신은 현재 차림의 다섯 자세까지만 둔다.
  let outfit=''
  const poses=new Map<Tool|'wave',string>()
  function cutout(look:Look,pose:Tool|'wave'){
    const key=JSON.stringify(look)
    if(key!==outfit){poses.clear();outfit=key}
    const saved=poses.get(pose)
    if(saved)return saved
    const actor=createAvatar(look,{studio:true})
    try {
      const wave=pose==='wave',net=pose==='net'
      actor.root.rotation.y=wave?.33:.49
      actor.pose({...idle,expression:'smile',...(wave?{photo:'wave' as const}:{tool:pose})})
      scene.add(actor.root)
      renderer.setSize(550,500,false)
      frame(camera,net?2.29:wave?1.72:1.83,net?1.035:.76,.109,1.1)
      renderer.render(scene,camera)
      const png=renderer.domElement.toDataURL('image/png')
      poses.set(pose,png)
      return png
    } finally {
      actor.dispose()
      renderer.renderLists.dispose()
      renderer.setSize(288,288,false)
    }
  }
  return {draw,stats,cutout}
}

let booth:ReturnType<typeof photoBooth>|undefined
export function cardImage(look:Look,format:Format){
  booth??=photoBooth()
  return booth.draw(fixedLook(look),format)
}
export function studentCutout(look:Look,pose:Tool|'wave'){
  booth??=photoBooth()
  return booth.cutout(fixedLook(look),pose)
}
export function boothStats(){return booth?.stats()}
export async function portrait(look:Look):Promise<string>{
  return cardImage(look,'portrait')
}
