import {riseAt} from '../town/terrain.ts'
import * as T from 'three'
import {Painted,mesh,flat} from '../activities/art.ts'
import {picture} from '../icons.ts'
import {bins,litter} from './shared/litter.ts'
import type {Bin} from './shared/ground'

const pale='#fff9e5',metal='#c4d6da',ink='#315057'

export function model(kind:string,parent:T.Object3D){
 const p=new Painted()
 if(kind==='paper'){
  p.add(new T.DodecahedronGeometry(.22).scale(1,.7,.92),pale)
  p.box('#e5ddc7',-.075,.09,.08,.21,.035,.16,.45,.8)
  p.box('#fffefe',.065,.135,-.04,.15,.03,.19,-.4,-.67)
  p.box('#c5ccca',.13,.014,.10,.13,.04,.09,.47,-.16)
 }else if(kind==='pet'){
  p.rod('#a1e5f3',0,-.115,0,.116,.31).rod('#ccf7ff',0,.091,0,.116,.103,0,0,.05)
  p.rod('#4582cc',0,.199,0,.056,.07).rod('#d8faff',0,.154,0,.05,.026)
  p.rod('#4180d4',0,-.053,0,.12,.106).rod(pale,0,-.043,0,.123,.025)
  for(const y of [-.21,-.161,.028])p.rod('#67bdda',0,y,0,.118,.013)
  const glass=p.build(parent)
  glass.material.transparent=true
  glass.material.opacity=.8
  glass.material.depthWrite=false
  return glass
 }else if(kind==='can'){
  p.rod('#e25641',0,-.115,0,.129,.13,0,0,.115)
  p.rod('#fa8364',0,.077,0,.09,.178,0,0,.135)
  p.rod('#b8493e',0,-.025,0,.115,.05,0,0,.09)
  for(const y of [-.18,.17])p.rod(metal,0,y,0,.14,.022)
  p.rod('#879b9e',0,.183,0,.108,.008).box(pale,.02,.19,0,.09,.012,.049,.4)
  p.box(pale,0,.078,.114,.135,.038,.033,0,.32)
 }else if(kind==='wrap'){
  p.box('#a774da',0,0,0,.36,.37,.125,0,-.05)
  for(const y of [-.19,.19]){
   p.box('#ffca42',0,y,0,.41,.076,.082,0,.08)
   p.box('#ffec98',0,y+.022,.04,.403,.013,.011,0,.08)
  }
  p.oval('#ffd45c',.03,-.017,.067,.107,.074,.025,.49)
  p.box(pale,-.1,.061,.065,.028,.127,.014,0,-.46)
  p.box('#f7dcff',-.048,.1,.065,.018,.064,.014,0,-.46)
 }else{
  p.rod(pale,0,0,0,.109,.391,0,0,.158)
  for(const y of [-.072,.047])p.rod('#45af87',0,y,0,.14+y*.13,.049,0,0,.147+y*.13)
  p.rod('#f8f8ef',0,.19,0,.166,.031).rod('#b09f8b',0,.208,0,.139,.009)
  p.rod('#ddd3c3',0,-.197,0,.112,.017)
 }
 return p.build(parent)
}

const width=.43
const offset=(i:number)=>(i-2)*width

function labels(root:T.Group){
 const canvas=document.createElement('canvas')
 canvas.width=1000
 canvas.height=240
 const c=canvas.getContext('2d')!
 c.fillStyle=pale
 c.fillRect(0,0,canvas.width,canvas.height)
 c.textAlign='center'
 c.font='bold 39px "Malgun Gothic",sans-serif'
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 bins.forEach((bin,i)=>{
  const x=100+200*i
  c.fillStyle=bin.color
  c.fillRect(x-100,0,200,15)
  c.fillStyle=ink
  c.fillText(bin.name,x,221,184)
  const img=new Image()
  img.onload=()=>{
   c.drawImage(img,x-77,19,154,154)
   tex.needsUpdate=true
  }
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(picture('litter-'+bin.id).replace('<svg','<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"'))
 })
 const sign=mesh(root,new T.PlaneGeometry(width*5,.516),new T.MeshBasicMaterial({map:tex}),0,.81,.226)
 sign.rotation.x=-.66
}

export function station(parent:T.Group,bin:Bin){
 const root=new T.Group()
 root.position.set(bin.center[0],riseAt(...bin.center),bin.center[1])
 root.rotation.y=bin.yaw
 parent.add(root)
 const p=new Painted()
 p.box(ink,0,.06,0,width*5,.12,.48)
 bins.forEach((b,i)=>{
  const x=offset(i)
  p.box('#edf2e6',x,.47,0,.402,.81,.412)
  p.box(b.color,x,.19,0,.407,.19,.425)
  p.box(ink,x,.883,0,.407,.074,.45)
  p.box('#203738',x,.928,0,.306,.024,.26)
 })
 p.build(root)
 labels(root)
 const lids=new T.InstancedMesh(new T.BoxGeometry(.407,.068,.425),flat(0xffffff),bins.length)
 const mat=new T.Matrix4()
 function lid(i:number,angle:number){
  mat.makeRotationX(-angle).setPosition(offset(i),.978+.2*Math.sin(angle),-.2+.2*Math.cos(angle))
  lids.setMatrixAt(i,mat)
  lids.instanceMatrix.needsUpdate=true
 }
 bins.forEach((b,i)=>{lids.setColorAt(i,new T.Color(b.color));lid(i,0)})
 root.add(lids)
 function mouth(i:number){return root.localToWorld(new T.Vector3(offset(i),1,0))}
 return {bin,root,lid,mouth}
}

export const item=(kind:string)=>litter.find(k=>k.id===kind)!
