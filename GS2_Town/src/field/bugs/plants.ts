import {riseAt} from '../../town/terrain.ts'
import {Group,Mesh,type BufferGeometry,type Material} from 'three'
import {Painted,disposeAll,flowers,tau} from '../../activities/art.ts'
import {distance,sites,type Point,type Segment} from '../shared/bugs.ts'
import type {Habitat} from '../shared/ground.ts'
import {wildPlants,type PlantSpot} from '../shared/plantTrail.ts'

// 가까이에서 모양을 구별할 수 있는 야외용 모형. 포기당 한 번만 그린다.
function specimen(kind:number){
 const root=new Group(),p=new Painted(),{h,name}=wildPlants[kind]
 root.name=name
 const stem=(x:number,z:number,y:number)=>p.rod('#62963a',x,y/2,z,.013,y,0,0,.008)
 for(let i=0;i<7;i++){
  const a=i*2.4,low=kind<3
  p.oval(i%2?'#519049':'#89bb43',Math.cos(a)*.08,low?.055:h*(.16+i*.076),-Math.sin(a)*.08,.128,.022,kind===2?.02:.055,low?.26:.44,a,5)
 }
 if(kind===2){
  for(let i=0;i<4;i++){
   const x=.078*(i-1.5),y=h-.09+.06*Math.sin(i*2)
   stem(x,0,y)
   p.oval(i%2?'#d4bc4e':'#abc13d',x+.023,y,0,.035,.125,.035,-.26,0,6)
  }
 }else if(kind===1){
  for(let i=0;i<3;i++){
   const x=.104*(i-1),z=.07*Math.cos(i*3),y=h-i*.045
   stem(x,z,y)
   for(let j=0;j<3;j++){
    const a=j*tau/3+i
    p.oval('#37a057',x+.04*Math.cos(a),y*.55,z-.04*Math.sin(a),.062,.014,.05,.23,a,6)
   }
   for(let j=0;j<7;j++)p.oval(j%2?'#fff9eb':'#ffe0dd',x+.04*Math.sin(j*2.4),y+.033*Math.cos(j),z+.04*Math.cos(j*2.4),.038,.041,.038,0,0,5)
  }
 }else if(kind===3||kind===4){
  stem(0,0,h)
  for(let i=0;i<5;i++){
   const a=i*2.4,x=.075*Math.sin(a),z=.075*Math.cos(a),y=h-i*.063
   if(kind===3){
    p.rod(i%2?'#8169e2':'#6282ed',x,y,z,.022,.096,0,.31,.098)
    p.oval('#fef1fd',x,y+.045,z+.014,.038,.012,.038)
   }else for(let j=0;j<4;j++)p.oval(i%2?'#fe4378':'#ff8bad',x+.036*Math.sin(j*1.57),y+.036*Math.cos(j*1.57),z,.038,.045,.035)
  }
 }else{
  stem(0,0,h)
  const big=kind===5,r=big?.138:.068
  for(let i=0;i<15;i++){
   const a=tau*i/15
   p.oval(i%2?'#ffcf26':'#ffb311',r*Math.cos(a),h+.5*r*Math.sin(a),r*Math.sin(a),r*.67,.026,r*.25,.43*Math.sin(a),-a,5)
  }
  p.oval(big?'#734023':'#ffad0e',0,h+.02,0,r*.73,r*.51,r*.73)
  if(!big){
   stem(.14,-.08,.48)
   p.oval('#fffbea',.14,.48,-.08,.085,.085,.085)
  }
 }
 p.build(root)
 return root
}

function tuft(i:number){
 const root=new Group(),p=new Painted()
 for(let k=0;k<12;k++){
  const a=k*2.4+i,h=(.18+.045*(k%5))*(.78+.17*(i%4))
  const r=.045+.018*(k%4)
  const color=['#477938','#7eaa46','#b0ce62'][k%3]
  p.oval(color,Math.cos(a)*r,h*.46,Math.sin(a)*r,.034,h*.6,.013,-.23-.09*(k%3),-a,5)
 }
 p.build(root)
 return root
}

function oak(r:number){
 const root=new Group(),p=new Painted()
 p.rod('#72503a',0,1.05,0,r,2.1,0,0,r*.72)
 for(let k=0;k<7;k++){
  const a=tau*k/7,x=Math.sin(a),z=Math.cos(a)
  p.oval('#584535',x*.28,.11,z*.28,.17,.15,.41,0,a)
  p.oval(k%2?'#9b7050':'#856044',x*r*.9,1.13,z*r*.9,.08,1.19,.055,0,a)
 }
 for(const d of [-1,1]){
  p.oval('#432d25',.05,1.37,d*r*.89,.115,.14,.06)
  p.oval('#be8350',.05,1.37,d*r*.93,.071,.09,.043)
  p.oval('#e6a332',.09,1.18,d*r*.94,.025,.142,.025)
  p.oval('#ffcb59',.09,1.08,d*r*.97,.031,.047,.025)
 }
 p.build(root)
 return root
}

// 수관은 동네 참나무 모형을 그대로 빌려 쓰므로 계절색과 가림 처리도 같다.
export function plants(home:Habitat,leafy:()=>{geometry:BufferGeometry;mat:Material}|undefined,spots:PlantSpot[]=[]){
 const root=new Group(),places=sites(home)
 const tree=home.kind==='oak'?oak(home.r):undefined
 const groups=tree?[tree]:places.map((_,i)=>{
  const spot=spots.find(s=>s.home===home.id&&s.index===i)
  return spot?specimen(spot.kind):home.kind==='grass'?tuft(i):flowers([{x:0,z:0}])
 })
 for(const [i,group] of groups.entries()){
  const p=places[i]
  group.position.set(tree?home.center[0]:p.x,0,tree?home.center[1]:p.z)
  group.position.y=riseAt(group.position.x,group.position.z)
  root.add(group)
 }
 let crown:Mesh|undefined
 function frame(hero:Point,bugs:Segment[],now:number,still:boolean){
  root.visible=distance(hero,{x:home.center[0],z:home.center[1]})<22
  if(!root.visible)return
  if(tree){
   const model=crown?undefined:leafy()
   if(model){
    crown=new Mesh(model.geometry,model.mat)
    crown.scale.setScalar(2.95)
    crown.rotation.y=home.center[0]
    tree.add(crown)
   }
   return
  }
  const local=bugs.filter(b=>b.habitat===home.id)
  groups.forEach((group,i)=>{
   const p=places[i]
   const b=local.find(b=>home.kind==='flowers'?b.mode==='fly'&&b.to.index===i&&now>b.t0+b.dur-650:
    b.mode==='rest'&&b.jumps&&now-b.t0<650&&distance(b.to,p)<.86)
   group.rotation.z=b&&!still?.095*Math.sin(now*.024):0
  })
 }
 return {root,frame,dispose(){crown?.removeFromParent();disposeAll(root)}}
}
