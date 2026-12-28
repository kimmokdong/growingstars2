import {riseAt} from '../../town/terrain.ts'
import {Group,Mesh,type BufferGeometry,type Material} from 'three'
import {Painted,disposeAll,flowers,tau} from '../../activities/art.ts'
import {distance,sites,type Point,type Segment} from '../shared/bugs.ts'
import type {Habitat} from '../shared/ground.ts'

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
export function plants(home:Habitat,leafy:()=>{geometry:BufferGeometry;mat:Material}|undefined){
 const root=new Group(),places=sites(home)
 const tree=home.kind==='oak'?oak(home.r):undefined
 const groups=tree?[tree]:places.map((_,i)=>home.kind==='grass'?tuft(i):flowers([{x:0,z:0}]))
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
