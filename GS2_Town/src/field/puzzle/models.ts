import * as T from 'three'
import {Painted,clamp} from '../../activities/art.ts'
import {base,offsets,sections,tile,type Cell,type Piece} from '../shared/puzzle.ts'

const cream='#fff4d3',ink='#3b485a',gold='#ffcd4a'

function cover(p:Painted,x:number,h:number,z:number){
 p.box('#e7c096',x,h+.51,z,.85,.96,.73)
 for(let i=0;i<5;i++)p.box(cream,x,h+.16+i*.175,z,.87,.078,.74)
 for(const side of [-1,1]){
  p.box('#394e70',x,h+.51,z+side*.39,.96,1.018,.098)
  p.box('#697cb0',x,h+.53,z+side*.44,.844,.896,.032)
  p.box('#efd38d',x+.054,h+.63,z+side*.465,.5,.32,.02)
  p.box('#fff9e1',x+.054,h+.63,z+side*.48,.43,.246,.02)
  for(const d of [-1,1])p.box('#847569',x+.06,h+.63+d*.052,z+side*.496,.27,.026,.014)
  p.box('#efb95b',x+.05,h+.22,z+side*.467,.41,.032,.019)
 }
 p.box('#31445f',x-.418,h+.51,z,.135,1.036,.89)
 for(const d of [-1,1])p.box(gold,x-.42,h+.51+d*.364,z,.148,.052,.908)
 p.box('#dc5b62',x+.2,h+1.018,z,.117,.035,.68)
 p.box('#c04c52',x+.2,h+.967,z+.4,.122,.15,.04)
}

export function walls(parent:T.Group){
 const covers=new Painted()
 const panels:{index:number;cell:Cell;paper:T.Mesh;lines:ReturnType<Painted['build']>}[]=[]
 for(const [index,s] of sections.entries())for(const cell of s.cells){
  const t=tile(index,cell)
  if(t!=='#'&&t!=='|')continue
  const x=cell.x,z=-offsets[index]-cell.z,h=base(index,cell)*.5
  if(t==='#'){
   cover(covers,x,h,z)
   continue
  }
  const paper=new Painted(),lines=new Painted()
  paper.box('#dfb26e',0,.055,0,.956,.11,.56)
  paper.box(cream,0,.504,0,.917,.908,.47)
  paper.box('#fffcf1',0,.955,0,.905,.044,.45)
  for(const side of [-1,1]){
   paper.box('#e7ce9e',side*.453,.5,0,.025,.91,.48)
   paper.box('#f8cf97',0,.09,side*.28,.916,.12,.033)
   paper.box('#f9dcab',-.377,.871,side*.24,.141,.157,.024,0,.39)
   for(let k=-2;k<=2;k++){
    lines.box('#514c55',k*.145,.514,side*.248,.054,.785,.018,0,-.35)
    lines.box('#93847b',k*.145+.04,.522,side*.245,.015,.718,.018,0,-.35)
   }
   for(let k=-1;k<=1;k++)lines.add(new T.PlaneGeometry(.044,.74),'#6a6064',side*.47,.52,k*.121,.22,Math.PI*.5)
  }
  for(let k=-2;k<=2;k++)lines.box('#72686a',k*.14,.983,0,.045,.018,.398,.35)
  const panel={index,cell,paper:paper.build(parent),lines:lines.build(parent,true)}
  panel.paper.position.set(x,h,z)
  panel.lines.position.copy(panel.paper.position)
  Object.assign(panel.lines.material,{transparent:true,depthWrite:false})
  panels.push(panel)
 }
 covers.build(parent)
 return panels
}

function ruler(part:number){
 const p=new Painted()
 p.box('#cd8532',0,-.082,0,.844,.14,.985)
 p.box('#ffd353',0,-.023,0,.82,.054,.972)
 p.box('#fff0a4',-.186,.009,0,.32,.012,.954)
 for(let j=0;j<10;j++){
  const w=j%5?.12:.27
  p.box('#6d482c',.394-w*.5,.012,j*.1-.45,w,.015,.019)
 }
 if(!part)for(const k of [-.5,.5]){
  p.box('#925035',0,.011,k,.855,.049,.083)
  for(const x of [-.31,.31])p.rod('#fff3b1',x,.038,k,.052,.032)
 }
 return p
}

function platform(){
 const p=new Painted()
 p.box('#ac7149',0,.207,0,.925,.414,.92)
 p.box('#edbf89',0,.112,0,.943,.118,.935)
 p.box('#fbda9e',0,.38,0,.945,.092,.941)
 p.box('#ffcb5c',0,.462,0,.954,.08,.952)
 p.box('#ffeb96',0,.505,0,.88,.019,.88)
 for(const d of [-1,1]){
  p.box(ink,0,.245,d*.465,.72,.027,.02)
  p.box(cream,0,.34,d*.474,.78,.038,.02)
 }
 for(let k=-3;k<=3;k++)p.box('#d2964d',0,.518,k*.105,.76,.009,.016)
 return p
}

function eraser(){
 const p=new Painted()
 p.box('#f8798d',0,.12,0,.65,.24,.37)
 p.box('#ffd1c1',0,.22,0,.654,.045,.375)
 p.box('#fff6dc',.106,.12,0,.32,.26,.39)
 p.box('#558ed4',.145,.12,0,.19,.28,.4)
 return p
}

export function preview(piece:Piece){
 const p=piece.tool==='pencil'?platform():piece.tool==='eraser'?eraser():new Painted()
 if(piece.tool==='ruler')for(const k of [-1,0,1]){
  p.box('#ffce48',0,-.016,k,.84,.1,.99)
  for(let j=0;j<5;j++)p.box('#905931',.29,.04,k+j*.2-.4,.2,.02,.022)
 }
 return p
}

export function tool(parent:T.Group,piece:Piece,y:number,z:number){
 const root=new T.Group()
 parent.add(root)
 root.position.set(piece.x,y,z)
 root.rotation.y=piece.across?Math.PI*.5:0
 if(piece.tool==='ruler'){
  ruler(0).build(root)
  const ends=[-1,1].map(d=>{
   const hinge=new T.Group()
   root.add(hinge)
   hinge.position.z=d*.5
   ruler(d).build(hinge).position.z=d*.5
   return hinge
  })
  return (age:number)=>{
   ends.forEach((hinge,i)=>{
    const u=clamp((age-i*.13)/.27)
    hinge.rotation.x=(i?1:-1)*Math.PI*.92*(1-u)**2
   })
  }
 }
 const block=platform().build(root)
 const stroke=new Painted()
 for(let side=0;side<4;side++){
  const a=side*Math.PI*.5,dx=Math.sin(a),dz=Math.cos(a)
  for(let k=0;k<9;k++){
   const r=(k-4)*.1
   stroke.box(ink,dx*.44+r*dz,.036,dz*.44-r*dx,.105,.025,.044,a)
  }
 }
 const line=stroke.build(root,true)
 return (age:number)=>{
  const u=clamp((age-.2)/.25)
  line.geometry.setDrawRange(0,36*Math.floor(36*clamp(age/.2)))
  line.visible=u<.25
  block.visible=u>0
  block.scale.y=u+.14*Math.sin(Math.PI*u)
 }
}
