import * as T from 'three'
import {Painted,flat,matte,mesh,disk,ring,tau} from './art'
import type {Point} from '../town'
export const bridge:Point[]=[{x:-2.64,z:1.94},{x:-2.64,z:.42},{x:-.91,z:.42},{x:-.91,z:-1.02},{x:-2.64,z:-1.02},{x:-2.64,z:-2.68}]
export const ink:Point[]=[{x:.56,z:-3.24},{x:.56,z:-2.62},{x:.56,z:-1.99}]
export const beats:Point[]=[{x:2.76,z:-1.79},{x:2.76,z:.28},{x:2.76,z:2.57}]
const honey='#ffc047',chalk='#fffce0'
export function drawing(width:number,height:number,draw:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 const c=canvas.getContext('2d')!
 draw(c)
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 tex.anisotropy=2
 return tex
}
const rect=(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string)=>{
 c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
export function boardCourse(root:T.Group){
 const tex=drawing(1024,1024,c=>{
  c.scale(128,128)
  rect(c,.07,.07,7.86,7.86,.24,'#375375')
  const band=c.createLinearGradient(0,1.1,4.6,7.7);band.addColorStop(0,'#23485d');band.addColorStop(1,'#466688')
  c.fillStyle=band;c.fillRect(.19,.29,7.59,7.44)
  c.strokeStyle='#78acba';c.lineWidth=.004
  for(let i=.32;i<7.8;i+=.235){
    c.beginPath();c.moveTo(.25,i);c.lineTo(7.73,i);c.stroke()
    c.beginPath();c.moveTo(i,.25);c.lineTo(i,7.73);c.stroke()
  }
  for(let i=0;i<72;i++){
   const x=.42+5.1*(.5+.5*Math.sin(i*42.9)),y=2.41+3.14*(.5+.5*Math.cos(i*2.97))
   c.fillStyle=i%4?'#a0dee1':'#ffec9f'
   c.beginPath();c.arc(x,y,i%4?.012:.026,0,tau);c.fill()
  }
  // 게임 속 학용품 코스의 반투명 받침과 줄 공책 경로
  const ruled=(x:number,z:number,w:number,d:number)=>{
   rect(c,x,z+.071,w,d,.14,'#ba9e6f')
   rect(c,x,z,w,d,.14,'#fffbdf')
   c.lineWidth=.009;c.strokeStyle='#c6dfde'
   for(let i=.16;i<d-.12;i+=.24){
    c.beginPath();c.moveTo(x+.046,z+i);c.lineTo(x+w-.046,z+i);c.stroke()
   }
   c.strokeStyle='#e8aa97';c.beginPath();c.moveTo(x+.32,z+.03);c.lineTo(x+.32,z+d-.03);c.stroke()
  }
  ruled(.22,.2,7.56,2.28);ruled(.2,5.43,2.73,2.32);ruled(5.85,2.25,1.94,5.49)
  c.font='.235px Jua';c.textAlign='center'
  c.save();c.scale(1/128,1/128);c.font='bold 27px Jua';c.fillStyle='#94621d'
  c.fillText('출 발',173,949);c.fillStyle='#5f387b';c.fillText('지우개',489,101);c.fillStyle='#176552';c.fillText('도 착',877,953);c.restore()
  for(const [x,y,angle] of [[1.35,6.7,0],[4.03,1.24,Math.PI/2],[6.76,3.18,Math.PI],[6.76,5.28,Math.PI]]){
   c.save();c.translate(x,y);c.rotate(angle)
   c.strokeStyle='#5baf9c';c.lineWidth=.052;c.lineCap=c.lineJoin='round'
   for(let i=0;i<2;i++){c.beginPath();c.moveTo(-.13,.11*i);c.lineTo(0,-.097+.11*i);c.lineTo(.13,.11*i);c.stroke()}
   c.restore()
  }
  for(let i=0;i<8;i++)rect(c,3.53+(i%4)*.34,6.56+Math.floor(i/4)*.36,.24,.24,.063,['#ffc971','#f08b82','#95e1c7','#acb3ff'][i%4])
 })
 const panel=mesh(root,new T.PlaneGeometry(8,8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tex,alphaTest:.4}),0,.074,0)
 const trim=new Painted()
 trim.box('#345574',0,-.053,0,7.78,.21,7.78)
 for(const d of [-1,1]){
   trim.box('#294863',d*3.93,.04,0,.114,.12,7.5)
   for(const z of [-3.75,3.75]){
    trim.rod('#df9352',d*3.77,.117,z,.107,.204,0,0,.127)
    trim.oval('#ffe5a6',d*3.77,.23,z,.147,.096,.147)
   }
 }
 for(let j=0;j<7;j++){
  trim.add(new T.TorusGeometry(.126,.033,5,10), '#91b7cf',3.9,.122,-2.7+j*.91,0,0,0)
 }
 const banner=(x:number,z:number,color:string)=>{
  trim.rod('#926046',x,.525,z,.035,.92)
  trim.oval('#fff4b3',x,1,z,.068,.068,.068)
  trim.box(color,x+.21,.812,z,.43,.237,.041)
  trim.box('#fff2c9',x+.23,.814,z+.03,.128,.128,.021,0,Math.PI/4)
 }
 banner(-3.66,2.98,'#1bb380');banner(3.21,2.75,'#f29b32')
 trim.build(root)
 return panel
}
export function rulerSegment(parent:T.Group,a:Point,b:Point){
 const group=new T.Group();parent.add(group)
 group.position.set(a.x,.119,a.z)
 group.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)
 const d=Math.hypot(b.x-a.x,b.z-a.z)
 const p=new Painted()
 p.box('#cf792b',0,0,d/2,1.03,.096,d)
 p.box('#ffce5b',0,.053,d/2,1,.026,d)
 for(let i=.06;i<d;i+=.098){
  const major=Math.round(i*10)%5===1
  p.box('#6c542c',major?-.35:-.412,.071,i,major?.26:.126,.011,.016)
 }
 p.box('#ffe9a0',.33,.071,d*.5,.044,.009,d)
 p.build(group,true)
 group.scale.z=.001;group.visible=false
 return group
}
export function circularPad(root:T.Group,p:Point,tone:string,raised=false){
 const o=new T.Group();root.add(o);o.position.set(p.x,raised?.148:.104,p.z)
 const base=mesh(o,new T.CylinderGeometry(.468,.525,.073,28),matte('#715137'))
 const rim=disk(o,.46,tone,0,.039)
 ring(o,.409,.029,chalk,0,.044)
 const inner=disk(o,.322,'#39544d',0,.046)
 const art=new Painted()
 for(let i=0;i<5;i++){
  const a=i*tau/5
  art.oval(chalk,.107*Math.sin(a),.056,.107*Math.cos(a),.07,.012,.112,0,a)
 }
 art.build(o,true)
 return {o,rim,inner}
}
export function stain(root:T.Group,k:number){
 const o=new T.Group();root.add(o);o.position.set(1.25,.088,ink[k].z)
 const b=new Painted()
 b.box('#70499b',0,.59,0,.15,1.14,.63)
 b.box('#56417d',0,.193,0,.24,.23,.654)
 for(let j=0;j<12;j++){
  const x=.107*Math.cos(1.92*j),z=.219*Math.sin(7.45*j)
  b.oval(['#583682','#714695','#46296b'][j%3],x,.21+.88*((17*j)%12)/12,z,.143,.226,.163,0,0,7)
 }
 b.oval('#633b84',0,1.16,0,.2,.167,.316)
 b.oval('#c4a6e7',-.1,1.238,.038,.047,.064,.135)
 b.oval('#352449',0,.044,0,.34,.086,.37)
 b.build(o)
 const spot=ring(root,.202,.05,'#ad6cea',.49,.124,ink[k].z)
 return {o,spot}
}
export function eraser(root:T.Group){
 const o=new T.Group();root.add(o);o.visible=false
 new Painted().box('#ffeae2',0,0,0,.29,.133,.163)
  .box('#389dd1',-.026,0,0,.193,.143,.178)
  .box('#2a658b',-.03,.074,0,.136,.013,.075)
  .box('#ff8898',.131,0,0,.06,.135,.164).build(o)
 return o
}
export function cursor(root:T.Group){
 const o=new T.Group();root.add(o)
 const p=new Painted()
 p.add(new T.OctahedronGeometry(.132),honey,0,.187,0)
 p.add(new T.OctahedronGeometry(.064),chalk,0,.371,0)
 p.build(o,true)
 return o
}
export function signal(root:T.Group,p:Point){
 const pad=circularPad(root,p,'#489caf')
 const track=ring(pad.o,.675,.074,'#1d7273',0,.042,0,.8)
 const arc=mesh(pad.o,new T.RingGeometry(.586,.7,24,1,Math.PI/2-.66,1.32),flat('#ffb718'),0,.046)
 arc.rotation.x=-Math.PI/2
 const needle=mesh(pad.o,new T.OctahedronGeometry(.117),flat('#f45537'),0,.172,0)
 return {pad,track,arc,needle}
}
