import * as T from 'three'
import {Painted,clamp,disposeAll,tau} from '../../activities/art.ts'
import type {PuzzleScene} from '../../stage.ts'
import {sections,offsets,base,at,reason,placements,world,step,axis,tile,type Cell,type Piece} from '../shared/puzzle.ts'
import {desk} from './desk.ts'
import {paper} from './paper.ts'
import {preview,tool,walls} from './models.ts'

const gold='#ffcb44',cream='#fff9d5',ink='#264654'
const place=(i:number,c:Cell)=>world(c.x,c.z+offsets[i])
const local=(i:number,c:Cell)=>-offsets[i]-c.z
const groundY=(i:number,p:Piece)=>Math.max(0,base(i,p.tool==='ruler'?step(p,axis(p),2):p)*.5)

function star(){
 const shape=new T.Shape()
 for(let k=0;k<10;k++){
  const a=k*tau/10,r=k%2?.46:1
  const x=Math.sin(a)*r,y=Math.cos(a)*r
  if(k)shape.lineTo(x,y)
  else shape.moveTo(x,y)
 }
 return shape
}

function bell(parent:T.Group,reduce:boolean){
 const p=new Painted()
 p.rod('#91573d',0,.075,0,.42,.15,0,0,.33)
 p.rod(gold,0,.17,0,.32,.07)
 p.rod('#ac6538',0,.77,0,.071,1.16)
 p.rod(cream,0,1.26,0,.136,.22)
 p.build(parent)
 const brass=new Painted()
 brass.rod('#ca7c2c',0,-.46,0,.4,.1)
 brass.rod(gold,0,-.228,0,.375,.41,0,0,.17)
 brass.rod('#ffeb78',0,-.41,0,.405,.056)
 brass.oval(cream,-.116,-.157,.191,.043,.143,.031,-.31)
 brass.oval('#ffa92d',0,-.571,0,.109,.125,.109)
 brass.rod('#bc752a',0,.08,0,.05,.24)
 brass.add(new T.ExtrudeGeometry(star(),{depth:.17,bevelEnabled:false}).scale(.34,.34,.34),'#fff06a',0,.43,0)
 const chime=brass.build(parent)
 chime.position.y=1.64

 const stars=new T.InstancedMesh(new T.ShapeGeometry(star()),new T.MeshBasicMaterial({side:T.DoubleSide}),16)
 const scraps=new T.InstancedMesh(new T.PlaneGeometry(.9,1.55),new T.MeshBasicMaterial({side:T.DoubleSide}),56)
 const colors=[gold,'#ff7299','#73e8c3','#fff8da','#70c7ff']
 const dot=new T.Object3D()
 parent.add(stars,scraps)
 for(const group of [stars,scraps]){
  group.frustumCulled=false
  group.visible=false
  for(let k=0;k<group.count;k++)group.setColorAt(k,new T.Color(group===stars?k%2?gold:cream:colors[k%5]))
 }
 return (u:number)=>{
  chime.rotation.z=reduce?0:.44*Math.sin(u*31)*(1-u)
  for(const group of [stars,scraps]){
   group.visible=u>0&&u<1
   if(!group.visible)continue
   for(let k=0;k<group.count;k++){
    const a=k*2.4,r=(1.5+1.3*Math.cos(k*3.7))*(reduce?.66:1)
    const t=reduce?.48:u
    dot.position.set(r*t*Math.cos(a),1.8+t*(3.3+Math.cos(k*4.7)*1.7-5.7*t),r*t*Math.sin(a))
    dot.rotation.set(t*k*.4,-.37,t*7+k)
    dot.scale.setScalar((group===stars?.17:.093)*clamp(5*(1-u)))
    dot.updateMatrix()
    group.setMatrixAt(k,dot.matrix)
   }
   group.instanceMatrix.needsUpdate=true
  }
 }
}

function markers(parent:T.Group,index:number,pieces:Piece[],next:Piece){
 const cells=placements(index,pieces,next.tool)
 if(!cells.length)return
 const p=new Painted()
 for(const c of cells){
  const h=groundY(index,c)+(c.tool==='eraser'?1.02:.054),z=local(index,c)
  for(const d of [-1,1]){
   p.box(ink,c.x+d*.33,h,z,.065,.026,.72)
   p.box(ink,c.x,h,z+d*.33,.72,.026,.065)
   p.box(cream,c.x+d*.33,h+.017,z,.036,.017,.69)
   p.box(cream,c.x,h+.017,z+d*.33,.69,.017,.036)
  }
  p.box('#3cb493',c.x,h+.029,z,.21,.027,.21,Math.PI*.25)
  p.box(cream,c.x,h+.048,z,.116,.016,.116,Math.PI*.25)
 }
 return p.build(parent,true)
}

function cursor(parent:T.Group,target:Piece,invalid:boolean){
 const p=preview(target)
 const w=target.tool==='ruler'?1.48:.49
 const h=target.tool==='pencil'?.56:target.tool==='eraser'?.34:.093
 const color=invalid?'#fa6577':'#39ba95'
 for(const d of [-1,1]){
  p.box(ink,d*.482,h,0,.078,.039,w*2)
  p.box(ink,0,h,d*w,.985,.039,.078)
  p.box(color,d*.482,h+.024,0,.048,.026,w*2)
  p.box(color,0,h+.024,d*w,.98,.026,.048)
  if(invalid)p.box('#8b2f46',0,h+.046,0,.92,.035,.083,d*.78)
 }
 const ghost=p.build(parent,true)
 ghost.rotation.y=target.across?Math.PI*.5:0
 Object.assign(ghost.material,{transparent:true,opacity:.84,depthWrite:false})
 return ghost
}

export function garden(index:number,reduce:boolean,stage?:T.Scene){
 const root=new T.Group(),land=new T.Group()
 root.add(land)
 land.rotation.y=Math.PI*.25
 const fog=stage?.fog
 if(stage)stage.fog=new T.Fog('#fff1d9',75,86)
 desk(land)
 const {flags,glint}=paper(land)
 const panels=walls(land)
 const goal=new T.Group()
 land.add(goal)
 goal.position.set(0,.5,local(3,sections[3].end))
 const ring=bell(goal,reduce)
 let placed=new T.Group()
 const overlay=new T.Group()
 land.add(placed,overlay)
 const scene:PuzzleScene={
  root,entry:{...place(index,sections[index].start),yaw:-Math.PI*.75},
  walkable:()=>false,
  dispose(){
   if(stage)stage.fog=fog??null
   root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose()})
   disposeAll(root)
  },
  tick(t){
   if(!reduce)glint(t)
   flags[index].scale.y=reduce?1:clamp(flags[index].scale.y+.045)
  }
 }
 flags.forEach((flag,i)=>flag.scale.y=i<index||reduce?1:.2)
 if(reduce)glint(0)
 let ghost:T.Mesh|undefined,marks:T.Mesh|undefined
 let current:Piece|undefined,prev:Piece[]=[]
 let play:((age:number)=>void)|undefined
 const position=(c:Cell)=>place(index,c)
 const snap=new T.Vector3()
 function section(next:number){
  if(index===next)return
  flags[index].scale.y=1
  play?.(1)
  index=next
  placed=new T.Group()
  land.add(placed)
 }
 function update(pieces:Piece[],next?:Piece){
  const changed=prev!==pieces
  const redraw=changed||current?.tool!==next?.tool
  current=next
  if(changed){
   disposeAll(placed)
   placed.clear()
   land.add(placed)
   play=undefined
   for(const w of panels)if(w.index===index){
    w.paper.visible=w.lines.visible=!at(pieces,w.cell)
    w.lines.material.opacity=1
   }
   for(const p of pieces){
    if(p.tool==='eraser')continue
    const animate=tool(placed,p,groundY(index,p),local(index,p))
    const fresh=!reduce&&!prev.includes(p)
    animate(fresh?0:1)
    if(fresh)play=animate
   }
   prev=pieces
  }
  overlay.visible=!!next
  if(redraw){
   if(marks)disposeAll(marks)
   marks=next?markers(overlay,index,pieces,next):undefined
  }
  const from=ghost?.position.clone()
  if(ghost)disposeAll(ghost)
  ghost=undefined
  if(!next)return
  const target=at(pieces,next)??next
  ghost=cursor(overlay,target,!!reason(index,pieces,next))
  const t=tile(index,target)
  const wall=t==='#'||t==='|'&&!at(pieces,target)
  const h=groundY(index,target)+(wall?1.03:.045)
  snap.set(target.x,h,local(index,target))
  ghost.position.copy(snap)
  if(from&&!reduce&&from.distanceTo(snap)<1.6)ghost.position.copy(from)
 }
 function animate(dt:number,age:number,erase:number){
  play?.(age)
  if(age>=.45)play=undefined
  if(!ghost||!current)return
  if(reduce)ghost.position.copy(snap)
  else ghost.position.lerp(snap,1-Math.exp(-dt*38))
  if(!erase)return
  const wall=panels.find(w=>w.index===index&&at([current!],w.cell))
  if(wall)wall.lines.material.opacity=clamp(erase/.6)
  if(!reduce){
   ghost.position.set(snap.x+Math.sin(erase*36)*.24,snap.y-.52+.16*Math.cos(erase*18),snap.z+.46)
   ghost.rotation.z=Math.sin(erase*36)*.16
  }
 }
 function focus(c:Cell,h:number,editing:boolean,aspect=16/9,finish=0){
  const length=sections[index].rows.length
  const z=editing?(length-1)*.5-.44:c.z+1.05
  const zoom=reduce?0:.12*Math.sin(finish*Math.PI*.5)
  const span=editing?Math.max(10.8,5.3+length*.8):Math.max(9.4,14.4/aspect)
  const center=position({x:editing?0:c.x*.46,z})
  const height=editing?.24:h+.53+zoom*2.1
  scene.focus={...center,height}
  scene.span=span*(1-zoom)
  return {...scene.focus,width:scene.span*aspect,az:T.MathUtils.degToRad(24),el:T.MathUtils.degToRad(43)}
 }
 return {scene,position,update,animate,focus,section,ring}
}
