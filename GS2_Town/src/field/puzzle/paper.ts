import * as T from 'three'
import {Painted,clamp,mesh,tau} from '../../activities/art.ts'
import {base,directions,offsets,sections,step,tile,type Cell} from '../shared/puzzle.ts'
import {pencil} from './desk.ts'

const covers=['#e87660','#4bb1bd','#af86cc','#459d79']
const cream='#fff5d3',mint='#6db754',gold='#ffcb43'
const total=offsets[3]+sections[3].rows.length

function binding(p:Painted){
 const mid=(1-total)*.5
 p.box('#285c64',0,-1.32,mid,7.85,.22,total+.42)
 p.box('#ffdda6',0,-.88,mid,7.52,.67,total+.16)
 for(let k=0;k<5;k++)p.box('#dca87e',0,-.63-.126*k,mid,7.55,.025,total+.18)
 p.box('#f5bb61',-3.73,-.4,mid,.32,.25,total+.25)
 for(let i=0;i<total;i++){
  p.rod('#644d51',-3.62,-.24,-i,.104,.027)
  p.add(new T.TorusGeometry(.23,.042,4,10),'#f1c274',-3.8,-.19,-i)
  p.box('#f4d69f',3.62,-.41,-i,.18,.24,.94)
 }
}

function flower(p:Painted,x:number,y:number,z:number,color:string){
 p.rod('#42914d',x,y+.14,z,.018,.28)
 for(let k=0;k<5;k++){
  const a=k*tau/5
  p.add(new T.IcosahedronGeometry(1).scale(.061,.038,.045),color,x+.065*Math.cos(a),y+.29,z+.065*Math.sin(a),0,-a)
 }
 p.rod(gold,x,y+.312,z,.053,.07)
}

function meadow(p:Painted,x:number,y:number,z:number,n:number){
 for(let k=-2;k<=2;k++){
  const h=.13+.075*Math.cos(n+2*k)
  p.add(new T.ConeGeometry(.035,h,4),k%2?'#429c56':'#91d55b',x+k*.046,y+h*.4,z,0,0,-k*.24)
 }
 if(n%3===0)flower(p,x,y,z,n%2?'#fffbe8':'#ff85a3')
 else if(n%3===1){
  p.add(new T.IcosahedronGeometry(1).scale(.085,.053,.067),'#9daca4',x+.13,y+.035,z-.064)
  p.add(new T.IcosahedronGeometry(1).scale(.066,.034,.051),'#dbd9bb',x+.14,y+.066,z-.07)
 }
}

function clip(p:Painted,x:number,y:number,z:number){
 const red='#e56361'
 for(const side of [-1,1]){
  p.box(red,x+side*.094,y+.025,z,.028,.034,.27)
  p.box(red,x+side*.047,y+.025,z+.015,.028,.034,.19)
 }
 p.add(new T.TorusGeometry(.094,.017,5,9,Math.PI),red,x,y+.025,z+.135,Math.PI*.5)
 p.add(new T.TorusGeometry(.047,.017,5,8,Math.PI),red,x,y+.025,z-.08,-Math.PI*.5)
}

function layers(p:Painted,i:number,c:Cell,level:number,z:number){
 const x=c.x
 p.box('#96cb66',x,level*.5-.025,z,.986,.05,.986)
 for(const [k,d] of directions.entries()){
  const near=base(i,step(c,d))
  const angle=(k+2)*Math.PI*.5
  for(let j=Math.max(0,near+1);j<=level;j++){
   function band(color:string,y:number,h:number){
    p.add(new T.PlaneGeometry(.986,h),color,x+d.x*.492,j*.5-y,z-d.z*.492,0,angle)
   }
   band('#ffdfae',.39,.22)
   band('#d29565',.414,.022)
   band('#deae78',.355,.014)
   band(covers[i],.24,.08)
   band('#ad7049',.135,.13)
   band('#5d9e4a',.06,.048)
  }
 }
}

function block(p:Painted,i:number,c:Cell){
 const x=c.x,z=-offsets[i]-c.z,level=base(i,c),h=level*.5,t=tile(i,c)
 const n=(x+3)*7+c.z
 const path=['#fff5cd','#fffbe7','#fff3db','#fff7dd']
 layers(p,i,c,level,z)
 if(t==='#'||t==='|')return
 if(t==='*'){
  p.box(mint,x,h+.005,z,.92,.014,.91)
  for(let k=0;k<5;k++){
   const a=k*tau/5
   const u=x+.24*Math.cos(a),v=z+.23*Math.sin(a)
   meadow(p,u,h,v,1+k)
   if(k%3)flower(p,u,h,v,k%2?'#fff8de':'#fd83a0')
  }
  return
 }
 p.box(path[n%4],x,h+.004,z,.92,.012,.92)
 for(let j=-2;j<=2;j++){
  const a=j*.16
  p.add(new T.PlaneGeometry(.9,.012),'#bcd9de',x,h+.014,z+a,-Math.PI*.5)
  if(i%2)p.add(new T.PlaneGeometry(.011,.9),'#cfdfe0',x+a,h+.013,z,-Math.PI*.5)
 }
 p.box('#f2ad97',x-.34,h+.016,z,.018,.005,.9)
 for(let j=0;j<4;j++){
  p.add(new T.PlaneGeometry(.056,.012),'#f1dfbc',x+.29*Math.sin(n+j*4),h+.017,z+.4*Math.cos(n+j*2),-Math.PI*.5,n)
 }
 if(t===','){
  p.oval('#649fc3',x,h+.023,z,.414,.013,.325,0,.25,10)
  p.oval('#84dbe6',x,h+.034,z,.38,.012,.29,0,.25,10)
  p.oval('#d6ffff',x-.14,h+.05,z-.1,.136,.009,.035)
 }
 for(let k=0;k<4;k++){
  const a=k*Math.PI*.5
  if(base(i,step(c,directions[k]))>=0)continue
  const dx=Math.sin(a),dz=-Math.cos(a)
  p.box('#94ca56',x+dx*.42,h+.023,z+dz*.42,.97,.046,.128,a)
  p.box('#c5e47d',x+dx*.39,h+.052,z+dz*.39,.89,.016,.035,a)
  const u=x+dx*.42+dz*.26,v=z+dz*.42-dx*.26
  if(n%5===2)clip(p,u,h+.06,v)
  else if(n%5===4){
   p.rod('#c34842',u,h+.1,v,.066,.07)
   p.rod('#ff7770',u,h+.14,v,.091,.034)
   p.rod(cream,u-.02,h+.161,v-.02,.029,.006)
  }else meadow(p,u,h+.044,v,n+k)
 }
}

function boat(p:Painted,x:number,z:number){
 const h=-.19
 p.box('#8edee6',x,h+.005,z,.63,.015,.12,.37)
 p.add(new T.CylinderGeometry(.36,.2,.19,4).scale(1.22,1,.68),'#ed9766',x,h+.1,z)
 for(const d of [-1,1]){
  const fold=new T.Shape()
  fold.moveTo(-.41,.28)
  fold.lineTo(-.25,.04)
  fold.lineTo(.25,.04)
  fold.lineTo(.41,.28)
  fold.lineTo(0,.18)
  p.add(new T.ShapeGeometry(fold),d>0?cream:'#f6e4c3',x,h,z+d*.1,d*.38)
  p.box('#f99d85',x,h+.055,z+d*.12,.5,.039,.012)
 }
 p.add(new T.ConeGeometry(.236,.31,4).scale(1,1,.52),'#fffdfa',x,h+.295,z)
}

function lily(p:Painted,x:number,z:number,n:number){
 const a=n*.8
 p.add(new T.CylinderGeometry(.31,.27,.033,12,1,false,.35,5.55),'#a7d960',x,-.17,z,0,a)
 p.box('#d0ed96',x,-.15,z,.32,.015,.023,a)
 p.box('#69ae55',x-.09,-.15,z+.045,.12,.013,.019,a+.72)
 flower(p,x-.08,-.34,z+.04,'#ffc5cf')
}

function shore(p:Painted,i:number,c:Cell){
 const x=c.x,z=-offsets[i]-c.z
 for(let k=0;k<4;k++){
  const a=k*Math.PI*.5,dx=Math.sin(a),dz=-Math.cos(a)
  if(base(i,step(c,directions[k]))<0)continue
  const u=x+dx*.445,v=z+dz*.445
  p.box('#83e0ea',u,-.195,v,.99,.016,.115,a)
  p.box('#daffff',u,-.181,v,.9,.013,.046,a)
  for(let j=-1;j<=1;j++){
   const r=j*.31+.04*Math.sin(x+z+k)
   p.add(new T.CircleGeometry(.027+.018*Math.cos(j+z),6),'#eafffc',u+dz*r-dx*.066,-.17,v-dx*r-dz*.066,-Math.PI*.5)
  }
 }
 if(Math.abs(x)<2)return
 const n=c.z+x+3
 if(n%4===0)lily(p,x,z,n)
 else if(n%4===1)boat(p,x,z)
 else if(n%4===2){
  for(let j=0;j<3;j++)pencil(p,x+.12*(j-1),-.31,z+j*.08,j%2?'#ed8b3c':'#56ba7d',.047,.4+j*.16)
 }
}

function stream(parent:T.Group,foam:Painted){
 const water=new Painted(),spots:Cell[]=[]
 for(const [i,s] of sections.entries())for(const c of s.cells){
  if(tile(i,c)!=='~')continue
  const z=-offsets[i]-c.z
  water.add(new T.PlaneGeometry(1,1,2,2),'#358aca',c.x,-.21,z,-Math.PI*.5)
  shore(foam,i,c)
  spots.push({x:c.x,z})
 }
 const surface=water.build(parent,true)
 const {position,color}=surface.geometry.attributes
 const deep=new T.Color('#236bb4'),pale=new T.Color('#52d5e4'),tone=new T.Color()
 for(let k=0;k<position.count;k++){
  const x=position.getX(k),z=position.getZ(k)
  const depth=.5+.23*Math.sin(x*1.32+z*.64)+.19*Math.cos(x*1.87-z*.93)
  tone.copy(deep).lerp(pale,clamp(depth))
  color.setXYZ(k,tone.r,tone.g,tone.b)
 }
 const glitter=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:'#d8ffff'}),spots.length*2)
 glitter.frustumCulled=false
 parent.add(glitter)
 const dot=new T.Object3D()
 return (t:number)=>{
  for(let j=0;j<glitter.count;j++){
   const {x,z}=spots[Math.floor(j/2)]
   const a=j*4.1+t*1.9,size=.35+.65*Math.sin(a)**2
   dot.position.set(x+.25*Math.sin(a),-.197,z+.24*Math.cos(j*1.9+t*.52))
   dot.scale.set(size*(j%2?.14:.07),.008,size*.026)
   dot.updateMatrix()
   glitter.setMatrixAt(j,dot.matrix)
  }
  glitter.instanceMatrix.needsUpdate=true
 }
}

export function paper(parent:T.Group){
 const ground=new Painted(),foam=new Painted()
 binding(ground)
 const flags=sections.map((s,i)=>{
  const z=-offsets[i],length=s.rows.length,mid=z-(length-1)*.5
  ground.box(covers[i],0,-.527,mid,7.63,.115,length-.015)
  ground.box(covers[i],3.86,-.42,mid,.52,.091,1.21)
  ground.box(cream,3.98,-.365,mid,.18,.023,.66)
  for(const c of s.cells)if(tile(i,c)!=='~')block(ground,i,c)
  const flag=new Painted()
  flag.rod('#976239',0,.56,0,.032,1.12)
  flag.rod(gold,0,1.14,0,.066,.075)
  flag.box(covers[i],.26,.94,0,.51,.31,.055)
  flag.box(cream,.21,.95,.034,.24,.066,.022)
  const marker=flag.build(parent)
  marker.position.set(-1.25,base(i,s.start)*.5,z)
  return marker
 })
 ground.build(parent)
 const glint=stream(parent,foam)
 foam.build(parent)
 return {flags,glint}
}
