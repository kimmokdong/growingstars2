import * as T from 'three'
import {Painted,clamp,mesh} from '../../activities/art.ts'

const cream='#fff5d8',metal='#c6d4da',ink='#394764',coral='#f06b58'
const colors=['#ef685a','#ffc446','#68bb8b','#4c96dc','#9b76c7']

// 나뭇결을 따라 책과 학용품의 그림자, 스탠드 불빛을 함께 입혀요.
function wood(parent:T.Group){
 const plane=new T.PlaneGeometry(48,64,64,72).rotateX(-Math.PI*.5).translate(0,-1.45,-14)
 const points=plane.attributes.position,tones=[]
 const grain=new T.Color(),shade=new T.Color('#93512f'),warm=new T.Color('#ffebae')
 const shadows=[[-6,-3,2,4],[6,-4,1.6,4],[-6,-10,2.1,1.6],[6,-11,2,2],
  [-6,-16,2.2,2.2],[6,-19,1.5,4.6],[-6,-24,2.4,2.6],[6,-27,2.4,2.4]]
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),z=points.getZ(i)
  const v=z+.1*Math.sin(x*.65+z)+.04*Math.sin(x*2)
  const line=Math.sin(v*9+Math.sin(x*.47+z)*1.7)+.45*Math.sin(v*14+x*.2)
  const light=clamp(1-Math.hypot(x-3.8,z+25)/7)
  const book=clamp(1-Math.max(Math.abs(x+.24)-3.8,Math.abs(z+14.3)-15)/1.4)
  let shadow=book*.5
  for(const [u,w,a,b] of shadows)shadow=Math.max(shadow,.48*clamp(1-Math.hypot((x-u)/a,(z-w)/b)))
  grain.set('#e8af73').lerp(warm,.15+.08*line+.58*light).lerp(shade,shadow)
  tones.push(grain.r,grain.g,grain.b)
 }
 plane.setAttribute('color',new T.Float32BufferAttribute(tones,3))
 mesh(parent,plane,new T.MeshBasicMaterial({vertexColors:true}))
 const lines=new Painted()
 for(let i=0;i<18;i++){
  const z=3-i*2.25
  lines.box('#bc8259',0,-1.444,z,40,.008,.026)
  lines.box('#f5c68f',0,-1.444,z+.038,40,.008,.024)
  for(let k=0;k<12;k++){
   const x=(k-6)*3.4+Math.sin(i*7+k)*1.3,a=z+.3+1.6*(.5+.5*Math.cos(i+7*k))
   lines.box(k%2?'#daa064':'#f2c389',x,-1.444,a,1.1+.86*Math.sin(k+i),.006,.022,Math.sin(i+k)*.028)
  }
  if(i%3===1){
   const x=(i%2?1:-1)*(5+i%4)
   for(let k=0;k<3;k++)lines.add(new T.TorusGeometry(.28+k*.085,.012,3,14).scale(1.9,1,1),'#c98955',x,-1.435,z+.84,-Math.PI*.5)
  }
 }
 lines.build(parent,true)
}

export function pencil(p:Painted,x:number,y:number,z:number,color:string,r:number,h:number){
 p.rod(color,x,y+h*.5,z,r,h)
 p.rod(cream,x,y+h+r,z,r,r*2,0,0,r*.32)
 p.rod(color,x,y+h+r*2.37,z,r*.32,r*.75,0,0,0)
 p.rod(metal,x,y+r*.35,z,r*1.04,r*.72)
 p.rod('#f68c99',x,y-r*.4,z,r*.97,r*.82)
 p.rod('#fff6dc',x,y+r*.62,z,r*1.05,r*.13)
}

export function desk(parent:T.Group){
 wood(parent)
 function set(p:Painted,x:number,z:number,angle:number){
  const prop=p.build(parent)
  prop.position.set(x,-1.45,z)
  prop.rotation.y=angle
 }

 const bag=new Painted()
 bag.box('#287c82',0,.32,0,2.45,.58,5.9)
 bag.box('#4ebdb2',0,.85,0,2.53,.55,5.96)
 bag.box('#80ddd0',0,1.17,0,2.32,.19,5.83)
 for(const side of [-1,1]){
  bag.box('#226875',side*1.21,.64,0,.14,.1,6)
  bag.rod('#53b4aa',side*1.15,.94,0,.17,5.91,0,Math.PI*.5)
  bag.box(cream,side*1.24,.68,0,.14,.045,5.94)
  for(let k=0;k<24;k++)bag.box('#d1c18a',side*1.25,.7,k*.24-2.76,.13,.036,.086)
 }
 bag.box('#276a77',0,.67,2.99,2.49,.13,.11)
 bag.box('#f6bb4f',.85,.8,3.15,.33,.12,.68,.3)
 bag.rod(metal,.97,.79,2.94,.16,.12)
 bag.box('#fff1ce',0,1.29,-.65,1.38,.06,1.76,.08)
 bag.box('#ef9362',0,1.33,-.65,1.24,.03,1.6,.08)
 for(let k=0;k<5;k++)bag.box(cream,0,1.357,-.66,.22,.024,1.15,k*Math.PI*.4)
 set(bag,-6.35,-3,-.17)

 const bundle=new Painted()
 colors.forEach((color,i)=>pencil(bundle,(i-2)*.43,0,.22*(i%2),color,.194,6.1-.34*(i%3)))
 bundle.box('#e4c28e',0,3.12,0,2.24,.92,.54)
 bundle.box('#fff0c9',0,3.13,0,2.27,.58,.55)
 bundle.box('#b97950',0,3.12,0,2.29,.11,.56)
 const pencils=bundle.build(parent)
 pencils.position.set(5.9,-1.25,-1.3)
 pencils.rotation.set(-Math.PI*.5,.21,-.15)

 const eraser=new Painted()
 eraser.box('#ee888a',0,.4,0,3.1,.78,1.6)
 eraser.box('#ffb5a6',0,.8,0,3.12,.08,1.58)
 eraser.box('#fff6e4',.21,.42,0,1.85,.88,1.67)
 eraser.box('#468cc6',.18,.43,0,1.46,.9,1.7)
 for(const x of [-.39,.74])eraser.box('#a5dcf8',x,.438,0,.12,.92,1.72)
 for(let k=0;k<3;k++)eraser.box(cream,.18,.9,(k-1)*.24,.68,.026,.075)
 set(eraser,-6.2,-10,.34)

 const tape=new Painted()
 for(const [r,color] of [[1.58,'#60c7ad'],[.89,'#ce9d70']] as const){
  tape.add(new T.CylinderGeometry(r,r,.92,24,1,true),color,0,.48,0)
 }
 tape.add(new T.RingGeometry(.89,1.58,24),'#ffe5b5',0,.95,0,-Math.PI*.5)
 tape.add(new T.RingGeometry(1.06,1.53,24),'#8bdebe',0,.97,0,-Math.PI*.5)
 tape.add(new T.RingGeometry(1.21,1.25,24),cream,0,.98,0,-Math.PI*.5)
 tape.box('#94d9b9',1.59,.46,1.07,.045,.9,2.2)
 tape.box('#a7e0be',1.59,.47,2.2,.05,.9,.12)
 set(tape,6.1,-11,.5)

 const cup=new Painted()
 cup.rod('#e1664e',0,.21,0,1.18,.4,0,0,1.37)
 cup.rod('#f77c5b',0,1.52,0,1.36,2.3,0,0,1.53)
 cup.rod('#ffd6a3',0,1.12,0,1.425,.21,0,0,1.444)
 cup.rod('#fff4da',0,2.61,0,1.55,.18)
 cup.rod('#8e5134',0,2.71,0,1.33,.025)
 cup.add(new T.TorusGeometry(1.44,.103,8,24),cream,0,2.74,0,-Math.PI*.5)
 cup.add(new T.TorusGeometry(.8,.183,8,18),'#df674e',-1.54,1.48,0)
 cup.oval('#c88c54',.46,2.736,.68,.42,.017,.16,0,.33)
 for(let i=0;i<4;i++)cup.rod('#f4d4a0',-.56+i*.22,2.74,-.81+.08*Math.sin(i),.06+i*.012,.035)
 set(cup,-6.6,-16.5,-.32)

 const rule=new Painted()
 rule.box('#cc803c',0,.13,0,1.65,.24,8.6)
 rule.box('#ffca55',0,.29,0,1.65,.12,8.6)
 rule.box('#ffe49a',.22,.355,0,.7,.014,8.17)
 for(let i=0;i<42;i++){
  const w=i%5?.32:.64
  rule.box('#86502b',-.79+w*.5,.37,i*.2-4.1,w,.025,.044)
 }
 rule.rod('#b77531',.32,.37,-3.72,.21,.04)
 set(rule,5.5,-18.6,.12)

 const pad=new Painted()
 for(let i=0;i<9;i++)pad.box(i%3?cream:'#ebb966',0,.05+i*.087,0,3.25,.09,3.42)
 pad.box('#ffda68',0,.83,0,3.28,.09,3.45)
 for(let i=0;i<4;i++)pad.box('#e7aa4d',0,.88,-.64+i*.46,2.54,.015,.045)
 pad.box('#fba1b6',.9,.91,.65,1.15,.07,1.49,-.26)
 pad.box(ink,-.38,.97,1.7,1.38,.22,.63)
 for(const d of [-1,1]){
  pad.box('#55647b',-.38,1.21,1.7+d*.25,1.36,.54,.1,0,0)
  pad.rod('#222d44',-.38,1.48,1.7+d*.25,.09,1.39,Math.PI*.5)
  pad.add(new T.TorusGeometry(.39,.047,6,14).scale(1,1.6,1),metal,-.38,1.94,1.7+d*.28,.35*d)
 }
 set(pad,-6.2,-24,.21)

 const lamp=new Painted()
 lamp.rod('#815957',0,.14,0,1.96,.28)
 lamp.rod('#d46756',0,.35,0,1.97,.22,0,0,1.7)
 lamp.rod('#fda56d',0,.49,0,1.42,.12)
 lamp.rod(ink,.38,2.3,0,.15,3.66)
 lamp.rod(metal,-.71,4.16,0,.116,2.29,Math.PI*.5)
 lamp.rod(coral,.38,4.14,0,.32,.25,0,Math.PI*.5)
 lamp.rod('#8f5649',-1.83,4.12,0,.46,.4)
 lamp.rod(coral,-1.83,3.48,0,1.49,1.12,0,0,.5)
 lamp.rod('#ffe2a4',-1.83,2.93,0,1.56,.16)
 lamp.oval('#fff7c8',-1.83,2.81,0,.68,.26,.68)
 set(lamp,7.25,-27,-.23)
}
