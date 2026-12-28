import * as T from 'three'
import { creatureNames,makeCreature,type Kind,type Phase,type State } from '../src/creatures/index.ts'
import { creatureAssets } from '../src/creatures/catalog.ts'
import { Inspector } from '../src/inspection.ts'
import '@fontsource/jua/korean-400.css'

const g=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,18)
const sun=new T.DirectionalLight(0xfff0cf,1.82)
sun.position.set(-4.75,14,6.9)
scene.add(sun,new T.HemisphereLight(0xe8f4ff,0xc6cec9,1.92))
const names=Object.keys(creatureNames) as Kind[]
const angles=[0,-.756,Math.PI*.5,Math.PI-.57,-1.033]
const phaseNames:Record<Phase,string>={watch:'대기',approach:'접근',signal:'예고',rush:'공격',rest:'회복',defeat:'물러나기'}
const idle:State={phase:'watch',time:.211,progress:0,hit:0,speed:0}
const wide:Record<Kind,number>={eraser:1.51,ink:1.68,ruler:1.946,clip:2.04,owl:3.33}
const center:Record<Kind,number>={eraser:.553,ink:.565,ruler:.489,clip:.514,owl:.882}
const floor=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{},
  vertexShader:'varying vec2 tc;void main(){tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 tc;void main(){float m=1.-smoothstep(.1,.494,length(tc-.5));gl_FragColor=vec4(.092,.173,.272,m*.236);}'
}))
floor.rotation.x=-Math.PI/2
function view(kind:Kind,yaw:number,pitch:number,span:number,ratio=1,height=center[kind]){
  const r=span/2
  cam.left=-r*ratio;cam.right=r*ratio;cam.bottom=-r;cam.top=r
  cam.position.set(Math.sin(yaw)*Math.cos(pitch)*6,height+6*Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)*6)
  cam.lookAt(0,height,0);cam.updateProjectionMatrix()
  floor.scale.set(kind==='owl'?1.72:kind==='clip'?1.5:1.14,kind==='ruler'||kind==='ink'?1.55:1.146,1)
}
const board=document.createElement('canvas'),c=board.getContext('2d')!
const beats:[Phase,number][]=[['watch',0],['signal',.95],['rush',.1],['rush',.48],['rush',.68],['rush',.9],['rest',.36],['defeat',.49]]
const pair:[Phase,number][]=[['watch',0],['approach',.61],['signal',.98],['rush',.52],['rest',.211]]
function sheet(id:string){
  const twins=id==='pair'
  const matched=names.find(k=>id===k),kinds:Kind[]=twins?['eraser','eraser']:matched?[matched]:names
  const poses=id==='poses'||!!matched
  const cols=matched?4:poses?8:5,rows=twins?2:matched?3:5
  const px=twins?284:matched?468:poses?252:362,caption=34
  board.width=cols*px;board.height=rows*(px+caption)
  g.setSize(px,px,false)
  scene.add(floor)
  for(const [row,k] of kinds.entries()){
    const actor=makeCreature(k,twins?row:0)
    scene.add(actor.root)
    const len=matched?12:cols
    for(let j=0;j<len;j++){
      const stand=!twins&&(!poses||matched&&j<4)
      const index=stand?j:j-(matched?4:0)
      const [phase,progress]=twins?pair[j]:stand?beats[0]:beats[index]
      const p={...idle,time:stand?.211:.192+progress,phase,progress,speed:twins?1.54:0,hit:twins&&j===4?.64:0}
      actor.pose(p)
      const yaw=stand?angles[j]:k==='ruler'&&phase==='rush'?.013:-.592
      const pitch=stand?j===4?.823:.226:k==='ruler'?.881:.394
      const span=k==='ruler'&&phase==='rush'?3.858:wide[k]*(stand?.963:1.057)
      view(k,yaw,pitch,span)
      g.render(scene,cam)
      const x=(j%cols)*px,y=(row+Math.floor(j/cols))*(px+caption)
      const bg=c.createLinearGradient(x,y,x,y+px)
      bg.addColorStop(0,'#bee9e6');bg.addColorStop(1,'#fff8d9')
      c.fillStyle=bg;c.fillRect(x,y,px,px)
      c.drawImage(g.domElement,x,y)
      c.fillStyle='#fffef5';c.fillRect(x,y+px,px,caption)
      c.fillStyle='#173f37';c.font='17px Jua';c.textAlign='center'
      const tip=stand?['정면','비스듬히','옆모습','뒷모습','쿼터뷰'][j]:p.hit?'피격':phaseNames[phase]+' '+Math.round(progress*100)+'%'
      c.fillText(creatureNames[k]+' · '+tip,x+px*.5,y+px+23)
    }
    actor.dispose()
  }
  scene.remove(floor)
  return board.toDataURL()
}

function measure(){
  scene.remove(floor)
  floor.geometry.dispose()
  floor.material.dispose()
  g.setSize(1024,768,false)
  view('eraser',.11,.713,4.97,4/3)
  const checks=[]
  for(let i=0;i<20;i++){
    const models=names.map((k,j)=>{
      const a=makeCreature(k,i*.514)
      a.root.position.set((j%3-1)*1.621,0,j<3?-1.21:1.19)
      a.pose({...idle,time:i*.187,phase:'approach',speed:1.131})
      scene.add(a.root)
      return a
    })
    g.render(scene,cam)
    const metric={calls:g.info.render.calls,triangles:g.info.render.triangles,active:{...g.info.memory}}
    for(const a of models)a.dispose()
    g.render(scene,cam)
    checks.push({...metric,empty:{...g.info.memory}})
  }
  return checks
}
async function inspect(){
  const sample=document.createElement('canvas')
  const inspector=new Inspector(sample,true)
  inspector.resize(252,218)
  board.width=252*5;board.height=218*4+38
  c.fillStyle='#eef4e9';c.fillRect(0,0,board.width,board.height)
  const results=[]
  for(const [i,asset] of creatureAssets.entries()){
    const model=await asset.create()
    inspector.set(asset,model)
    c.fillStyle='#173f37';c.font='17px Jua';c.textAlign='center'
    c.fillText(asset.name,252*i+126,27)
    for(let j=0;j<4;j++){
      if(j>0){inspector.yaw=(j-1)*Math.PI/2;inspector.draw()}
      c.drawImage(sample,252*i,38+218*j)
    }
    const {info,memory}=inspector.inspect()
    results.push({info,memory})
  }
  return {assets:results,photo:board.toDataURL()}
}
async function start(){
  await document.fonts.load('17px Jua','문구함 친구들')
  Object.assign(window,{creatureCheck:{sheet,measure,inspect}})
  if(location.search.includes('audit'))return
  const stage=document.querySelector<HTMLElement>('#stage')!
  stage.append(g.domElement)
  scene.add(floor)
  let kind:Kind='eraser',motion:Phase='watch',model=makeCreature(kind),yaw=.421,tilt=.379,begin=0
  scene.add(model.root)
  function choices(id:string,data:Record<string,string>,select:(key:string)=>void){
    const nav=document.getElementById(id)!
    for(const [key,label] of Object.entries(data)){
      const b=document.createElement('button');b.textContent=label
      b.setAttribute('aria-pressed',String(!nav.children.length))
      b.onclick=()=>{for(const el of nav.children)el.setAttribute('aria-pressed',String(el===b));select(key)}
      nav.append(b)
    }
  }
  choices('picks',creatureNames,key=>{model.dispose();kind=key as Kind;model=makeCreature(kind);scene.add(model.root);begin=performance.now()})
  choices('phases',phaseNames,key=>{motion=key as Phase;begin=performance.now()})
  let lastX=0,lastY=0
  stage.onpointerdown=e=>{lastX=e.clientX;lastY=e.clientY;stage.setPointerCapture(e.pointerId)}
  stage.onpointermove=e=>{
    if(!stage.hasPointerCapture(e.pointerId))return
    yaw-=(e.clientX-lastX)*.013;tilt=T.MathUtils.clamp(tilt+(e.clientY-lastY)*.009,-.342,1.4)
    lastX=e.clientX;lastY=e.clientY
  }
  window.onkeydown=e=>{if(/^[1-5]$/.test(e.key))document.querySelectorAll<HTMLButtonElement>('#picks button')[+e.key-1].click()}
  function animate(time:number){
    const w=stage.clientWidth,h=stage.clientHeight
    if(w!==g.domElement.width||h!==g.domElement.height)g.setSize(w,h,false)
    const span=kind==='ruler'&&motion==='rush'?3.87:wide[kind]
    view(kind,yaw,tilt,span/Math.min(1,w/h),w/h)
    model.pose({time:time/1000,phase:motion,progress:((time-begin)%1440)/1440,speed:1.6,hit:0})
    g.render(scene,cam)
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
}
void start()
