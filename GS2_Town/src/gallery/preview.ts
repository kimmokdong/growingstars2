import '@fontsource/jua/korean-400.css'
import * as T from 'three'
import { createGallery,type Exhibit } from './index.ts'
import { at } from '../town/map.ts'
import { createAvatar,defaultLook } from '../avatar/index.ts'
import { groundShade,mesh,disposeAll } from '../activities/art.ts'

const options=new URLSearchParams(location.search)
const qa=options.has('qa')
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
renderer.outputColorSpace=T.SRGBColorSpace
const scene=new T.Scene(), camera=new T.OrthographicCamera(-7,7,4,-4,.1,175)
const sun=new T.DirectionalLight(0xfff0cf,1.82)
sun.position.set(-4.75,14,6.9)
scene.add(sun,new T.HemisphereLight(0xe8f4ff,0xc6cec9,1.92))
const view=(x:number,y:number,z:number,span:number,az:number,el:number)=>{
  const a=canvas.width/canvas.height
  camera.left=-span*a/2;camera.right=span*a/2;camera.bottom=-span/2;camera.top=span/2
  const center=new T.Vector3(x,y,z)
  camera.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(72).add(center)
  camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
}
type SetName='empty'|'legacy'|'full'|'one'|'crowd'|'none'
const samples:Exhibit[]=[]
async function prepare() {
  await document.fonts.load('400 26px Jua','교실');await document.fonts.ready
  if(!options.has('no-photos')) {
    // 학생 자료 없이 게임용 동네 장면을 직접 찍어 공개 이미지 형식만 재현한다.
    const {createTown}=await import('../town/index.ts')
    const town=await createTown()
    scene.background=new T.Color(0xc4dfea)
    scene.add(town.root);town.setRange(1.65)
    renderer.setSize(480,292,false)
    for(const point of ['P9','P7','P8','P1','P5','P10','P2','P6']){
      const site=at(point),p=site.photo??site
      town.tick(1.51,p)
      const az=site.azimuth==null?(site.face??-Math.PI*.75)+Math.PI:T.MathUtils.degToRad(site.azimuth)
      const el=site.elevation==null?.87:T.MathUtils.degToRad(site.elevation)
      view(p.x,.51,p.z,site.span??16.6,az,el)
      renderer.render(scene,camera)
      samples.push({item:'explore',point,photo:canvas.toDataURL('image/jpeg',.815),ts:samples.length})
    }
    town.root.removeFromParent();town.dispose()
  }
  for (const fish of ['silver','koi','loach','sunny']) samples.push({item:'fish',fish,ts:samples.length})
  for (const arena of ['battle','arena1','arena2','arena3','arena4','arena5']) samples.push({item:'battle',arena,ts:samples.length})
  for (const variant of ['butterfly-0','stag-0']) samples.push({item:'life',variant,ts:samples.length})
  for (let i=0;i<11;i++) samples.push({item:'quest',ts:samples.length})
}
function rows(mode:SetName):Exhibit[] {
  if(mode==='empty'||mode==='none')return []
  if(mode==='full')return samples
  const sets=[...new Set(samples.map(q=>q.item))]
  return sets.flatMap(item=>{
    const entries=samples.filter(x=>x.item===item)
    if(mode==='legacy') return [{item,ts:0,photo:entries[0].photo}]
    if(mode==='one')return [entries[0]]
    return Array.from({length:24},(_,i)=>({...entries[i%entries.length],ts:i}))
  })
}
async function start(){
  await prepare()
  const resize=()=>{
    renderer.setPixelRatio(Math.min(1.35,devicePixelRatio))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize();window.addEventListener('resize',resize)
  scene.background=new T.Color(0xc4dfea)
  const shade=options.has('shadow')
  sun.castShadow=shade;renderer.shadowMap.enabled=shade;renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFShadowMap; renderer.shadowMap.needsUpdate=true
  sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-8.2,right:8.2,top:8.2,bottom:-8.2,near:1,far:36})
  sun.shadow.normalBias=.014;sun.shadow.bias=-.00045
  const avatar=createAvatar(defaultLook(0)),cast=new T.Group()
  avatar.root.traverse(o=>{o.castShadow=false})
  mesh(cast,new T.PlaneGeometry(.892,.683).rotateX(-Math.PI*.5),groundShade(),0,.024,0)
  scene.add(avatar.root,cast)
  let filter:SetName='empty',gallery:ReturnType<typeof createGallery>|undefined
  const focus=['room','explore','fish','battle','quest','life','exit','entry','aisle','behind']
  let index=0, offset=0
  function show(mode:SetName) {
    filter=mode
    if(mode==='none'){
      gallery?.dispose();gallery=undefined
    }else if(gallery)gallery.update(rows(mode))
    else{
      gallery=createGallery(rows(mode))
      scene.add(gallery.root)
      renderer.shadowMap.needsUpdate=true
    }
  }
  const choose=(name:string)=>index=Math.max(0,focus.indexOf(name))
  show((options.get('set')||'full') as SetName)
  choose(options.get('focus')||'room')
  const start=performance.now()
  const frames:number[]=[]
  let prev=0,stop=false
  const draw=(now:number)=>{
    if(stop)return
    const t=offset+(now-start)/1000, a=innerWidth/innerHeight
    const spot=gallery?.spots.find(s=>s.id===focus[index])
    const origin=index===9?{x:2.362,z:-.984}:index===8?{x:-.41,z:.293}:gallery?.entry??{x:0,z:0}
    const h=spot?spot.stand:origin
    avatar.root.visible=cast.visible=!!gallery && (!spot||options.has('hero'))
    avatar.root.position.set(h.x,0,h.z);cast.position.set(h.x,0,h.z)
    avatar.root.rotation.y=spot?Math.atan2(spot.x-h.x,spot.z-h.z):Math.PI*.246
    avatar.pose({action:'idle',time:t,move:0,combo:0,phase:t%1})
    gallery?.tick(t,h)
    const az=Math.PI/4,el=48*Math.PI/180
    if(spot&&options.has('hud')) {
      const {focus:q,az,el}=spot,portrait=a<=1
      const span=Math.max(spot.span/(portrait?.55:.94),spot.width/(a*(portrait?.91:.607)))
      const right=portrait?0:span*a*.18,down=portrait?span*.205:0
      view(q.x+right*Math.cos(az)+down*Math.sin(az)*Math.sin(el),q.y-down*Math.cos(el),
        q.z-right*Math.sin(az)+down*Math.cos(az)*Math.sin(el),span,az,el)
    }
    else if(spot) view(spot.focus.x,spot.focus.y,spot.focus.z,Math.max(spot.span,spot.width/a),spot.az,spot.el)
    else if(index) view(.205*h.x,.86,.205*h.z,Math.max(9.56,12.05/a),az,el)
    else view(0,1.644,0,Math.max(13.796,13.817/a),az,el)
    renderer.render(scene,camera)
    if(prev)frames.push(now-prev);prev=now
    if(frames.length>480)frames.shift()
    requestAnimationFrame(draw)
  }
  const snapshot=()=>{
    const i=renderer.info,m=i.memory,g=renderer.getContext()
    const latest=frames.slice(-180).sort((a,b)=>a-b)
    const average=latest.reduce((n,x)=>n+x,0)/latest.length
    return {view:focus[index],filter,public:rows(filter).length,triangles:i.render.triangles,calls:i.render.calls,geo:m.geometries,
      textures:m.textures,programs:i.programs?.length,frames:latest.length,fps:Math.round(10000/average)/10,
      ms95:latest[Math.floor(.95*latest.length)],error:g.getError(),lost:g.isContextLost()}
  }
  if(qa){
    document.querySelector('footer')!.hidden=true
    const tiny=document.createElement('canvas')
    tiny.width=80;tiny.height=56
    const probe=tiny.getContext('2d',{willReadFrequently:true})!
    const sample=()=>{
      const wall=gallery?.root.getObjectByName('공개한 탐험 사진') as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>|undefined
      const surface=wall?.material.map?.image as HTMLCanvasElement|undefined
      if(!surface)return []
      probe.drawImage(surface,0,0,tiny.width,tiny.height)
      return Array.from(probe.getImageData(0,0,tiny.width,tiny.height).data)
    }
    Object.assign(window,{__gallery:{snapshot,choose,show,sample,reset:()=>{frames.length=0},seek:(time:number)=>{offset=time-(performance.now()-start)/1000}}})
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat)return
    if (/^Digit[0-9]$/.test(e.code))index=+e.code.slice(-1)
    else if(e.code==='KeyE')show(filter==='empty'?'full':'empty')
  })
  requestAnimationFrame(draw)
  document.getElementById('state')!.hidden=true
  window.addEventListener('pagehide',()=>{
    stop=true;gallery?.dispose();avatar.dispose();disposeAll(cast);sun.shadow.dispose();renderer.dispose()
  },{once:true})
}
start().catch(e=>{console.error(e);document.getElementById('state')!.textContent='미리보기 준비를 마치지 못했어요.'})
