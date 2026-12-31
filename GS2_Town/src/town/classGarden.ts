import {CylinderGeometry, Group, SphereGeometry, type Object3D} from 'three'
import {clamp,disk,disposeAll,insect,Painted,tau} from '../activities/art.ts'
import {riseAt} from './terrain.ts'
import type {Season} from './seasons.ts'
import type {Shift} from './neighbors.ts'

// 기본 꽃밭의 아홉 착지점 사이에 낮게 만든다. 교문에서 오는 길과 채집 동선을 비워 둔다.
export const bed={x:61.91,z:26.43}
const palette={
 spring:['#ff8aab','#fff6eb','#ffcc66','#76c370'],
 summer:['#88a6ff','#ffee84','#ff835b','#3ba273'],
 autumn:['#f26b4e','#ffb632','#ffe6be','#95a646'],
 winter:['#fefcf8','#91e5ff','#ff6889','#43a297']
}
// 정원에만 쓰는 단면. 꽃잎과 씨앗은 적도 한 줄, 흙과 둘레돌은 둥근 어깨까지 남긴다.
class GardenPaint extends Painted {
 oval(c:string|number,x:number,y:number,z:number,l:number,h:number,d:number,rz=0,ry=0,steps=5,rings=2){
  return this.add(new SphereGeometry(1,steps,rings).scale(l,h,d),c,x,y,z,0,ry,rz)
 }
 stem(c:string,x:number,y:number,z:number,r:number,h:number){
  // 양끝은 흙과 꽃 속에 들어간다.
  return this.add(new CylinderGeometry(r,r,h,4,1,true),c,x,y,z)
 }
}

export function classGarden(scene:Object3D,season:Season){
 const root=new Group()
 root.name='우리 반 정원'
 root.position.set(bed.x,riseAt(bed.x,bed.z),bed.z)
 scene.add(root)
 const tones=palette[season],winter=season==='winter'
 const soil=new GardenPaint(),greens=new GardenPaint(),buds=new GardenPaint()
 soil.oval('#668449',0,.029,0,.94,.031,.64,0,0,16,4)
  .oval('#905937',0,.066,0,.83,.065,.548,0,0,16,4)
 for(let i=0;i<22;i++){
  const a=tau*i/22
  const stone=new SphereGeometry(1,6,2,0,tau,0,2.58).scale(.079,.073+(i%3)*.013,.112)
  soil.add(stone,winter?'#e1f6ff':i%3?'#ffe3af':'#ddb983',.825*Math.cos(a),.085,.515*Math.sin(a),0,-a)
 }
 for(let i=0;i<9;i++){
  const a=i*2.4,r=Math.sqrt(i/8),x=.65*r*Math.cos(a),z=.353*r*Math.sin(a),h=.17+(i*5%4)*.052
  soil.oval('#734630',x,.109,z,.126,.046,.102)
   .oval('#ffdd7c',x,.145,z,.049,.034,.032,.45)
  greens.stem('#377448',x,h*.5,z,.019,h)
  for(const side of [-1,1]){
   greens.oval(side<0?'#518f45':tones[3],x+side*.058,h*.46,z,.103,.024,.048,side*.63,a*.16)
  }
  const high=h+.14
  buds.stem('#4b9451',x,(h+high)*.5,z,.015,high-h+.04)
  for(let j=0;j<6;j++){
   const t=j*tau/6+a
   buds.oval(tones[i%3],x+.079*Math.cos(t),high,z+.079*Math.sin(t),.079,.034,.044,.16,-t,5)
  }
  buds.oval('#ffac2f',x,high+.024,z,.062,.043,.062,0,0,6)
 }
 // 바람개비는 씨앗 단계부터 정원을 알아보는 표식이다.
 const pole={x:-.63,z:-.32}
 soil.stem('#b17a44',pole.x,.47,pole.z,.024,.92)
  .oval('#fff4c2',pole.x,.951,pole.z,.046,.048,.046)
 soil.build(root)
 const wheel=new Group()
 wheel.position.set(pole.x,.91,pole.z+.04)
 wheel.rotation.order='YXZ';wheel.rotation.y=.52;wheel.rotation.x=-.31
 root.add(wheel)
 const pin=new GardenPaint()
 for(let i=0;i<4;i++){
  const a=i*tau/4
  // 적도가 얇은 날개의 외곽선이 되도록 바람개비 면에 눕힌다.
  const blade=new SphereGeometry(1,8,2).rotateX(Math.PI/2).scale(.121,.064,.019)
  pin.add(blade,['#f55466','#ffce46','#5fbdcf','#fdf2d6'][i],Math.cos(a)*.121,Math.sin(a)*.121,0,0,0,a+.39)
 }
 const rotor=pin.oval('#fff8a9',0,0,.026,.047,.047,.028).build(wheel,true)
 const leaves=greens.build(root),flowers=buds.build(root)
 leaves.position.y=flowers.position.y=.12
 // 직접 채집하는 배추흰나비와 색·위치를 구분하고, 채를 들면 관찰 대상만 남긴다.
 const visitors=([0,1] as const).map(k=>{
  const v=insect(k)
  v.root.scale.setScalar(.66)
  root.add(v.root);return v
 })
 const light=disk(root,.17,'#ffe99d',pole.x,.077,pole.z,.45)
 const wet=disk(root,.47,'#4e3025',0,.136,0,.42)
 wet.scale.y=.63
 const dots=new GardenPaint()
 for(let i=0;i<9;i++){
  const a=i*tau/9
  dots.oval('#fff29b',.72*Math.cos(a),.46+.19*Math.sin(3*a),.51*Math.sin(a),.022,.022,.022,0,0,4)
 }
 const glow=dots.build(root,true)
 let level=-1,growth=0
 function update(dt:number,now:number,shift:Shift,stage:number,tended:boolean,net:boolean,still:boolean){
  if(level!==stage){
   growth=level<0||stage<level||still?1:0
   level=stage
  }
  const t=now*.001
  const breeze=shift==='morning'?.89:shift==='day'?1.8:.48
  const sway=still?0:Math.sin(t*2.45)*.052*breeze
  growth=clamp(growth+dt*1.23)
  const bud=1-(1-growth)**3
  leaves.visible=level>=1
  flowers.visible=level>=2
  leaves.scale.y=stage===1?Math.max(.01,bud):1
  flowers.scale.y=stage===2?.56+.44*bud:1
  flowers.scale.x=flowers.scale.z=stage===2?.89+.11*bud:1
  leaves.rotation.z=flowers.rotation.z=sway
  rotor.rotation.z=still?.29:-t*breeze-.38*Math.sin(t*1.6)
  wet.visible=tended
  light.visible=glow.visible=shift==='evening'
  if(glow.visible&&!still){
   glow.rotation.y=.32*t
   glow.position.y=.065*Math.sin(t*2)
   glow.scale.setScalar(.93+.16*Math.sin(t*2.48))
  }
  visitors.forEach((v,i)=>{
   v.root.visible=level===3&&!net
   if(!v.root.visible)return
   const a=(still?.62:t)*(i?1.3:1.1)+i*Math.PI
   v.root.position.set(.56*Math.cos(a),.86+.13*Math.sin(2*a+i),.41*Math.sin(a))
   v.root.rotation.y=-a
   v.flap(still?.35:.34+.71*Math.sin(t*18+i))
  })
 }
 return {root,season,update,dispose:()=>disposeAll(root)}
}
