import * as T from 'three'
import {Painted,flat,mesh,ring,tau,clamp} from './art'
import type {Point} from '../town'
export const bridge:Point[]=[{x:-2.64,z:1.94},{x:-2.64,z:.42},{x:-.91,z:.42},{x:-.91,z:-1.02},{x:-2.64,z:-1.02},{x:-2.64,z:-2.68}]
export const ink:Point[]=[{x:.56,z:-3.24},{x:.56,z:-2.62},{x:.56,z:-1.99}]
export const beats:Point[]=[{x:2.76,z:-1.79},{x:2.76,z:.28},{x:2.76,z:2.57}]
const honey='#ffca49',chalk='#fff5cd',chalkboard='#174f45'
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

const signs=[
 {x:-4.46,z:2.04,title:'접이식 자',tint:'#f4b442'},
 {x:.59,z:-4.33,title:'잉크 지우기',tint:'#db8f9e'},
 {x:4.51,z:-1.62,title:'별빛 신호',tint:'#55b899'},
]
const signW=2.04,signH=.68,signY=.981,lean=-.53
export const beatRadius=.118
const panelLift=.055
const first=bridge[0]
function star2D(c:CanvasRenderingContext2D,x:number,y:number,r:number,tint:string){
 c.fillStyle=tint
 c.beginPath()
 for(let i=0;i<10;i++){
  const a=i*tau/10,d=i%2?r*.53:r
  c.lineTo(x+d*Math.sin(a),y-d*Math.cos(a))
 }
 c.closePath();c.fill()
}

function starMesh(r:number,h:number){
 const s=new T.Shape()
 for(let i=0;i<10;i++){
  const a=i*tau/10,d=i%2?r*.535:r
  if(!i)s.moveTo(0,d);else s.lineTo(d*Math.sin(a),d*Math.cos(a))
 }
 s.closePath()
 return new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelSegments:1,bevelThickness:r*.038,bevelSize:r*.044})
}

// 교실 칠판과 같은 흰 분필 글씨, 겹나무 테두리, 색연필 이정표를 잔디길에 세운다.
function schoolSigns(parent:T.Group,wood:Painted){
 const map=drawing(768,768,c=>{
  for(const [i,s] of signs.entries()){
   c.save();c.translate(0,i*256)
   const frame=c.createLinearGradient(0,0,0,256)
   frame.addColorStop(0,'#ffe6ad');frame.addColorStop(.22,'#e4af76')
   frame.addColorStop(.87,'#d69459');frame.addColorStop(1,'#bb764b')
   c.fillStyle=frame;c.fillRect(0,0,768,256)
   for(let j=0;j<99;j++){
    const y=256*(.5+.49*Math.sin(61.88*j))
    c.strokeStyle=j%3?'#97542c42':'#fff7bb5e';c.lineWidth=j%4?.87:2.5
    c.beginPath();c.moveTo(0,y)
    c.bezierCurveTo(180,y+16*Math.sin(j),445,y-14*Math.cos(j),768,y+9*Math.sin(j*4))
    c.stroke()
   }
   rect(c,21,22,726,214,16,'#995432')
   rect(c,25,25,718,202,12,chalk)
   rect(c,32,32,704,188,9,chalkboard)
   c.fillStyle='#ffffff0a'
   for(let j=0;j<310;j++){
    const x=38+628*(.5+.5*Math.sin(7.463*j)),y=38+165*(.5+.5*Math.cos(9.122*j))
    c.fillRect(x,y,60,3)
   }
   star2D(c,130,128,94,'#865629')
   star2D(c,130,121,91,'#ffe071')
   star2D(c,130,120,78,honey)
   star2D(c,675,87,25,'#ffd966')
   star2D(c,649,149,12,'#ffeac0')
   c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
   c.font='900 70px "Nunito Variable",sans-serif';c.fillStyle='#744720'
   c.fillText(String(i+1),130,126)
   c.font='bold 84px Jua,"Malgun Gothic",sans-serif'
   c.strokeStyle='#13382d';c.lineWidth=8;c.strokeText(s.title,419,135,409)
   c.fillStyle='#fffad9';c.fillText(s.title,419,131,409)
   c.restore()
  }
 })
 const pos:number[]=[],uv:number[]=[],indices:number[]=[]
 for(const [i,s] of signs.entries()){
  const {x,z}=s
  const sl=Math.sin(lean),co=Math.cos(lean)
  // 표지판 세 장의 글씨와 나뭇결은 한 장의 텍스처를 나눠 쓴다.
  for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){
   pos.push(x+signW*(u-.5),signY+signH*(v-.5)*co-.069*sl,z+signH*(v-.5)*sl+.069*co)
   uv.push(.001+.998*u,1-(i+.005+.99*(1-v))/3)
  }
  const n=i*4
  indices.push(n,n+1,n+2,n+2,n+1,n+3)
  wood.add(new T.BoxGeometry(signW+.038,signH+.036,.126),'#965538',x,signY,z,lean)
  for(const d of [-1,1]){
   const px=x+.78*d
   wood.rod('#93623d',px,.485,z-.03,.077,1.04)
    .rod('#74583c',px,.083,z-.03,.109,.17)
    .rod('#c6985e',px,.177,z-.03,.087,.045)
    .add(new T.BoxGeometry(signW+.092,.043,.206),d<0?'#ffe6ac':'#e3ac69',x,signY+d*.351*co,z+d*.351*sl,lean)
   for(const e of [-1,1])wood.oval('#ffedbd',x+.985*d,signY+e*.301*co-.075*sl,z+e*.301*sl+.075*co,.019,.019,.019)
  }
  const x0=x+(i===2?.877:-.877)
  // 짧은 색연필, 금속띠, 코르크 발받침과 작은 데이지.
  wood.rod('#b36c41',x0,.055,z+.38,.116,.143)
   .rod(s.tint,x0,.276,z+.38,.093,.411)
   .rod('#fff4cd',x0,.105,z+.38,.1,.035)
   .rod('#ecc898',x0,.552,z+.38,.093,.14,0,0,.029)
   .rod('#524033',x0,.637,z+.38,.032,.051,0,0,.003)
  for(const d of [-1,1])for(let f=0;f<3;f++){
   const px=x+d*(.57+f*.181),pz=z+.396+.087*Math.sin(f*5.3+d)
   wood.oval('#658b49',px,.045,pz,.19,.073,.083,.09,d*.75)
   wood.oval('#8db660',px,.065,pz,.096,.066,.157,.03,d*.92)
   if(f===2)continue
   for(let j=0;j<5;j++)wood.oval(chalk,px+.066*Math.sin(j*tau/5),.137,pz+.066*Math.cos(j*tau/5),.039,.027,.049)
   wood.oval('#f6b228',px,.149,pz,.047,.032,.047)
  }
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geom.setIndex(indices)
 mesh(parent,geom,new T.MeshBasicMaterial({map}))
}

export function boardCourse(root:T.Group){
 const trim=new Painted()
 schoolSigns(root,trim)
 // 잔디를 가리지 않는다. 표지 그림자, 발자국, 분필 화살표만 땅에 놓는다.
 const tex=drawing(1024,1024,c=>{
   c.translate(512,512);c.scale(80,80)
   c.lineCap=c.lineJoin='round'
   const shade=(x:number,z:number,w:number,d:number,opacity=.26)=>{
     c.save();c.translate(x+.078,z+.041);c.scale(w,d)
     const alpha=c.createRadialGradient(0,0,.14,0,0,1)
     alpha.addColorStop(0,'rgba(54,59,32,'+opacity+')');alpha.addColorStop(.75,'rgba(54,59,32,'+.74*opacity+')')
     alpha.addColorStop(1,'rgba(53,59,32,0)')
     c.fillStyle=alpha;c.fillRect(-1,-1,2,2);c.restore()
   }
   for(const p of signs){
    shade(p.x,p.z,1.34,.57,.4)
    c.fillStyle='#4e492e47'
    c.beginPath();c.moveTo(p.x-.82,p.z);c.lineTo(p.x-.16,p.z-.74)
    c.lineTo(p.x+1.76,p.z-.8);c.lineTo(p.x+1.52,p.z-.5);c.lineTo(p.x+.81,p.z);c.fill()
   }
   for(const p of bridge)shade(p.x,p.z,.632,.607,.39)
   for(const p of beats)shade(p.x,p.z,.821,.801,.3)
   shade(1.24,-2.62,.67,1.259,.37)
   const dash=(a:Point,b:Point,w:number,color:string)=>{
    const s=Math.hypot(b.x-a.x,b.z-a.z)
    c.save();c.translate(a.x,a.z);c.rotate(Math.atan2(b.x-a.x,a.z-b.z))
    c.lineWidth=w;c.strokeStyle=color;c.setLineDash([w*1.16,w*1.62])
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-s);c.stroke();c.restore()
   }
   const arrow=(x:number,z:number,angle=0)=>{
    c.save();c.translate(x,z);c.rotate(angle)
    for(let i=0;i<2;i++){
     c.lineWidth=.075;c.strokeStyle=i?'#fff8da':'#feca52'
     c.beginPath();c.moveTo(-.182,.101+i*.18);c.lineTo(0,-.036+i*.18);c.lineTo(.182,.101+i*.18);c.stroke()
    }
    c.restore()
   }
   for(let i=0;i<bridge.length-1;i++){
    const a=bridge[i],b=bridge[i+1]
    dash(a,b,.076,'#fff6ce')
   }
   const last=bridge[bridge.length-1]
   dash(last,{x:.57,z:-2.68},.064,'#fcf4cd')
   dash({x:1.49,z:-2.7},{x:2.76,z:-2.65},.064,'#fbf1bc')
   dash({x:2.76,z:-2.65},beats[2],.066,'#fff1cd')
   for(const q of [-1,1]){
    dash({x:first.x+.61*q,z:2.45},{x:first.x+.61*q,z:3.9},.069,'#fff9d9')
    star2D(c,first.x+.61*q,2.461,.12,honey)
   }
   arrow(first.x,3.08);arrow(-.894,-2.69,Math.PI/2)
   arrow(2.1,-2.65,Math.PI/2)
   arrow(2.76,-.72,Math.PI);arrow(2.76,1.47,Math.PI)
   for(let i=0;i<2;i++)for(let j=0;j<10;j++){
     c.fillStyle=(j+i)%2?'#fff7ce':'#256850'
     c.fillRect(1.91+j*.17,3.443+i*.17,.172,.171)
   }
 })
 trim.build(root)
 const material=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false})
 const path=mesh(root,new T.PlaneGeometry(12.8,12.8).rotateX(-Math.PI/2),material,0,.005,0)
 path.renderOrder=-1
 return path
}

export function rulerSegment(parent:T.Group,a:Point,b:Point){
 const group=new T.Group();parent.add(group)
 group.position.set(a.x,panelLift,a.z)
 group.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)
 const d=Math.hypot(b.x-a.x,b.z-a.z)
 const length=(d-.732)/4
 const p=new Painted()
 p.box('#c37a38',0,0,0,1.03,.037,length-.004)
  .box('#ffcc59',0,.019,0,1.014,.01,length-.013)
  .box('#fff0a1',.284,.025,0,.049,.004,length-.01)
  .box('#ffec9b',.394,.025,0,.012,.004,length-.01)
  .box('#8c6431',-.337,.025,0,.243,.004,.017)
 for(const d of [-1,1]){
  p.box('#946336',-.396,.025,d*length*.31,.123,.004,.013)
  // 회전축과 나사의 방향은 접히는 판을 따라간다.
  p.rod('#97532c',d*.39,0,-length*.5,.027,.213,Math.PI*.5)
  p.rod('#ffe6a3',d*.516,0,-length*.5,.018,.018,Math.PI*.5)
  p.rod('#99642d',d*.144,.027,0,.026,.008)
  p.rod('#fff2b6',d*.144,.031,0,.016,.006)
 }
 const sample=p.build(group);sample.removeFromParent()
 const leaves=new T.InstancedMesh(sample.geometry,sample.material,4)
 // 도감에서 견본의 전용 형상을 정리할 때 인스턴스 행렬 버퍼도 함께 해제한다.
 sample.geometry.addEventListener('dispose',()=>leaves.dispose())
 leaves.instanceMatrix.setUsage(T.DynamicDrawUsage)
 group.add(leaves)
 const mx=new T.Matrix4()
 let opened=-1,high=0,span=length
 function setOpen(value:number){
  const fraction=clamp(value)
  if(fraction===opened)return
  opened=fraction
  // 네 판의 길이는 일정하다. 서로 반대 방향으로 회전시켜 닿는 경첩을 공유한다.
  const angle=1.295*(1-fraction)
  const rise=Math.sin(angle)*length,run=Math.cos(angle)*length
  high=rise;span=run
  for(let j=0;j<4;j++){
   mx.makeRotationX(j%2?angle:-angle).setPosition(0,rise*.5,.366+(j+.5)*run)
   leaves.setMatrixAt(j,mx)
  }
  leaves.instanceMatrix.needsUpdate=true
  leaves.computeBoundingSphere()
 }
 setOpen(1)
 function heightAt(distance:number){
  const t=(distance-.366)/span
  return t<0||t>4?0:panelLift+.024+high*(1-Math.abs(t%2-1))
 }
 return Object.assign(group,{setOpen,heightAt})
}

export function circularPad(root:T.Group,p:Point,tone:string,signalPad=false){
 const o=new T.Group();root.add(o);o.position.set(p.x,0,p.z)
 const b=new Painted()
 const body=new T.LatheGeometry([
  new T.Vector2(.484,-.032),new T.Vector2(.515,.009),
  new T.Vector2(.515,.047),new T.Vector2(.496,.068),new T.Vector2(.461,.077),
 ],32)
 b.add(body,'#ae713f')
 b.add(new T.CylinderGeometry(.48,.49,.024,32),'#ffd38c',0,.06,0)
 b.add(new T.TorusGeometry(.462,.017,4,32),'#fff5d8',0,.075,0,Math.PI*.5)
 b.add(new T.TorusGeometry(.354,.015,4,32),chalk,0,.079,0,Math.PI*.5)
 for(let j=0;j<8;j++){
   const a=j*tau/8,x=.407*Math.sin(a),z=.407*Math.cos(a)
   b.rod('#684c2d',x,.084,z,.019,.006)
   b.rod('#fff5cd',x,.089,z,.014,.006)
 }
 b.add(starMesh(.216,.018),'#e79831',0,.085,0,-Math.PI*.5)
 b.add(starMesh(.196,.011),honey,0,.104,0,-Math.PI*.5)
 b.oval('#fff7ba',-.052,.119,-.032,.039,.006,.026)
 if(signalPad){
  b.add(new T.RingGeometry(.562,.718,48),'#fff5d5',0,.024,0,-Math.PI*.5)
  b.add(new T.RingGeometry(.579,.701,48),'#306658',0,.027,0,-Math.PI*.5)
  for(let j=0;j<32;j++){
   const a=j*tau/32
   b.box('#ffedbe',.638*Math.sin(a),.032,.638*Math.cos(a),.018,.006,j%4?.037:.077,a)
  }
 }
 // 단일 버퍼에서 테두리와 중심부의 색만 바꾼다. 정지해 있을 동안은 갱신하지 않는다.
 const cut=32*3
 b.add(new T.CircleGeometry(.449,32),tone,0,.077,0,-Math.PI*.5)
 b.add(new T.CircleGeometry(.346,32),chalkboard,0,.081,0,-Math.PI*.5)
 const base=b.build(o,true)
 const colors=base.geometry.getAttribute('color') as T.BufferAttribute
 const tint=new T.Color()
 let lastInner=Number.NaN,lastRim=Number.NaN
 function paint(inner:number,rim:number){
  if(lastInner===inner&&lastRim===rim)return
  lastInner=inner;lastRim=rim
  const start=colors.count-cut*2
  for(let i=0;i<2;i++){
   tint.set(i?inner:rim)
   for(let j=0;j<cut;j++)colors.setXYZ(start+i*cut+j,tint.r,tint.g,tint.b)
  }
  colors.clearUpdateRanges()
  colors.addUpdateRange(start*3,cut*6)
  colors.needsUpdate=true
 }
 return {o,paint}
}

export function stain(root:T.Group,k:number){
 const x=1.255,z=ink[k].z
 // 바닥의 줄 공책 한 장씩을 직접 문질러 지운다. 지워진 뒤에도 종이는 같은 자리에 남는다.
 const sheet=new Painted()
 sheet.box('#c8975d',x,.014,z,.912,.071,.601)
  .box('#fff8e1',x,.051,z,.869,.014,.567)
  .box('#e08978',x-.311,.06,z,.009,.004,.539)
 for(let q=-2;q<=2;q++){
   sheet.box('#afd4d3',x+.036,.061,z+q*.095,.738,.005,.008)
   sheet.add(new T.TorusGeometry(.034,.008,4,9),'#96785d',x+.419,.043,z+q*.101,Math.PI*.5,0,0)
 }
 sheet.build(root)
 const o=new T.Group();root.add(o);o.position.set(x,.072,z)
 const b=new Painted()
 b.oval('#412c68',0,.012,0,.339,.041,.187,.011,.077,13)
 b.oval('#694397',0,.039,0,.298,.05,.158,0,-.183,14)
 for(let j=0;j<9;j++){
  const a=tau*j/9+k*.417,dx=.249*Math.cos(a),dz=.156*Math.sin(a),r=.074+.022*Math.sin(j*5.2)
  b.oval(j%2?'#623a91':'#744dad',dx,.025,dz,r*1.07,.034,r)
  b.oval('#52306f',dx*1.43,.006,dz*1.62,.02,.011,.024)
 }
 b.oval('#c7adff',-.137,.086,-.052,.055,.011,.021,0,.32)
  .oval('#fcedff',-.062,.096,-.067,.016,.008,.014)
  .oval('#aa89e6',.123,.088,.053,.068,.007,.013)
 b.build(o)
 const spot=ring(root,.234,.036,'#ffc850',ink[k].x,.023,z,.9)
 return {o,spot}
}

export function eraser(root:T.Group){
 const o=new T.Group();root.add(o);o.visible=false
 new Painted().box('#fff9dd',0,0,0,.342,.128,.166)
  .box('#259a84',-.026,0,0,.205,.143,.178)
  .box('#196a5e',-.03,.074,0,.154,.013,.109)
  .box('#ff9897',.152,0,0,.046,.133,.171)
  .box('#ffdf82',.046,.077,0,.018,.008,.157)
  .add(starMesh(.045,.004),'#fff8c6',-.033,.085,0,-Math.PI*.5).build(o)
 // 바닥에 놓인 종이에 닿는 지우개와 손바닥을 짧은 연장 손잡이로 잇는다.
 const handle=new Painted()
  .rod('#d89144',0,.51,0,.023,.98)
  .rod('#fff0c2',0,.19,0,.029,.18)
  .rod('#268569',0,.861,0,.034,.307)
  .rod('#ffdb7a',0,.719,0,.038,.048)
  .rod('#f7bf52',0,.087,0,.038,.064)
  .oval('#eaa947',0,.071,0,.053,.054,.053)
  .build(o)
 handle.visible=false
 const up=new T.Vector3(0,1,0),axis=new T.Vector3()
 function contact(hand:T.Vector3){
  handle.visible=true
  axis.copy(hand).sub(o.position)
  handle.scale.y=axis.length()
  handle.quaternion.setFromUnitVectors(up,axis.normalize())
 }
 return Object.assign(o,{contact})
}
export function cursor(root:T.Group){
 const o=new T.Group();root.add(o)
 const p=new Painted()
 p.add(starMesh(.151,.044),'#b67329',0,.187,0)
 p.add(starMesh(.14,.012),honey,0,.197,.05)
 p.add(starMesh(.071,.009),chalk,0,.197,.066)
 p.add(new T.ConeGeometry(.055,.092,5),honey,0,-.017,.025,0,0,Math.PI)
 p.build(o,true)
 return o
}
export function signal(root:T.Group,p:Point){
 const pad=circularPad(root,p,'#489caf',true)
 const arc=mesh(pad.o,new T.RingGeometry(.56,.718,24,1,-Math.PI/2-beatRadius*tau,2*beatRadius*tau),flat('#ffb718'),0,.044)
 arc.rotation.x=-Math.PI/2
 const needle=mesh(pad.o,starMesh(.143,.041),flat('#fff9e0'),0,.103,.638)
 needle.rotation.x=-Math.PI/2
 return {pad,arc,needle}
}
