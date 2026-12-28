import {riseAt} from '../../town/terrain.ts'
import * as T from 'three'
import {Painted,disposeAll,tau} from '../../activities/art.ts'
import {deckHeight} from '../../town/railDeck.ts'
import type {Region} from '../shared/ground.ts'
import type {Located} from './state.ts'
import {seconds} from './state.ts'
import {icon} from '../../icons.ts'

export function boundary(arena:Region){
 const root=new T.Group(),chalk=new Painted(),flags=new Painted()
 const {xy}=arena
 for(let i=0;i<xy.length;i++){
  const [x,z]=xy[i],[u,v]=xy[(i+1)%xy.length]
  const length=Math.hypot(u-x,v-z),yaw=Math.atan2(z-v,u-x)
  const parts=Math.ceil(length/1.5)
  for(let j=0;j<parts;j++){
   const t=(j+.5)/parts,a=x+(u-x)*t,b=z+(v-z)*t
   const h=deckHeight(a,b)+riseAt(a,b)
   chalk.box('#fffef3',a,h+.04,b,length/parts+.025,.019,.13,yaw)
   chalk.box('#f7f5e1',a,h+.034,b,length/parts*.72,.012,.035,yaw)
   if(j%5!==0)continue
   flags.rod('#264e65',a,h+.34,b,.022,.68)
   flags.rod('#ffed9f',a,h+.67,b,.046,.065)
   flags.box('#ff7953',a+.14,h+.54,b,.29,.17,.025)
   flags.box('#fff6ba',a+.09,h+.54,b,.05,.17,.029)
   flags.box('#e44643',a+.28,h+.54,b,.025,.17,.029)
  }
 }
 if(xy.length){chalk.build(root,true);flags.build(root)}
 return root
}

function ice(){
 const root=new T.Group(),shell=new Painted(),frost=new Painted()
 shell.add(new T.CylinderGeometry(.46,.63,1.38,7,1,false,.26),'#78e7ff',0,.72,0)
 shell.add(new T.CylinderGeometry(.19,.46,.29,7,1,false,.26),'#c9fbff',0,1.55,0)
 for(let i=0;i<7;i++){
  const a=i*tau/7+.26,x=Math.sin(a),z=Math.cos(a)
  const h=.3+.16*(i%3)
  shell.rod(i%2?'#beeaff':'#3bb2ec',x*.49,h*.5,z*.49,.19,h,-x*.25,z*.25,.04)
  frost.oval(i%2?'#d8f8ff':'#fffdf9',x*.48,.035,z*.48,.25,.04,.16,0,a)
  frost.rod('#f1ffff',x*.53,.81,z*.53,.013,.85,x*.12,-z*.12,.005)
 }
 frost.add(new T.CylinderGeometry(.66,.71,.04,10),'#92d9f3',0,.025,0)
 const crystal=shell.build(root)
 Object.assign(crystal.material,{transparent:true,opacity:.39,depthWrite:false,forceSinglePass:true})
 crystal.renderOrder=2
 frost.build(root,true)
 return root
}

function stars(){
 const root=new T.Group(),light=new Painted()
 for(let i=0;i<9;i++){
  const a=i*tau/9,x=Math.sin(a)*.51,z=Math.cos(a)*.51,y=.31+.46*(i%3)
  light.add(new T.OctahedronGeometry(.09).scale(.65,1.5,.65),'#fff5a7',x,y,z)
  light.add(new T.OctahedronGeometry(.065).scale(1.6,.65,.65),'#fffef7',x,y,z)
 }
 light.add(new T.TorusGeometry(.59,.021,5,30),'#fff9bc',0,.05,0,Math.PI/2)
 light.build(root,true)
 return root
}

function nameplate(parent:HTMLElement){
 const el=document.createElement('div')
 el.className='tag-name'
 el.innerHTML='<i></i><b></b><span></span><small></small><em>힘내!</em>'
 parent.append(el)
 const [symbol,name,guard,progress,cheer]=Array.from(el.children) as HTMLElement[]
 return {el,symbol,name,guard,progress,cheer}
}

// 얼음과 별빛은 한 번 만든 정점색 모형을 친구마다 함께 써요.
export class Marks{
 size=1
 private ice=ice()
 private stars=stars()
 private people=new Map<string,ReturnType<Marks['add']>>()
 private root=new T.Group()
 private parent:HTMLElement
 constructor(scene:T.Scene,parent:HTMLElement){
  scene.add(this.root)
  this.parent=parent
 }
 private add(){
  const ice=this.ice.clone(),stars=this.stars.clone()
  this.root.add(ice,stars)
  return {ice,stars,label:nameplate(this.parent),since:0,frozen:false,w:0,h:0}
 }
 draw(players:Located[],now:number,project:(p:Located)=>{x:number;y:number;inside:boolean},me='',reduce=false,cheer=false){
  const used=new Set<string>(),placed:{x:number;y:number;w:number;h:number}[]=[]
  // 여럿이 몰리면 술래와 얼음 친구의 이름표를 먼저 놓고, 가려질 도망자 이름은 잠시 숨긴다.
  const rank=(p:Located)=>p.id===me?0:p.role==='seeker'?1:p.state==='ice'?2:3
  const packed=players.length>8
  for(const p of packed?[...players].sort((a,b)=>rank(a)-rank(b)):players){
   used.add(p.id)
   const mark=this.people.get(p.id)??this.add()
   this.people.set(p.id,mark)
   const {ice,stars,label}=mark
   const frozen=p.state==='ice'
   if(frozen&&!mark.frozen)mark.since=now
   mark.frozen=frozen
   ice.visible=frozen
   stars.visible=!frozen&&(p.guard??0)>now
   if(ice.visible||stars.visible){
    const y=deckHeight(p.x,p.z)+riseAt(p.x,p.z)
    ice.position.set(p.x,y,p.z)
    stars.position.copy(ice.position)
    ice.scale.setScalar(this.size)
    stars.scale.copy(ice.scale)
    if(!reduce)ice.scale.y*=Math.min(1,.12+(now-mark.since)/150)
    stars.rotation.y=reduce?0:now*.002
   }
   const pt=project(p)
   label.el.hidden=!pt.inside
   if(!pt.inside)continue
   const role=frozen?'ice':p.role==='seeker'?'seeker':'runner'
   if(label.el.dataset.role!==role){
    label.el.dataset.role=role
    label.symbol.innerHTML=role==='runner'?icon('star'):''
    label.symbol.setAttribute('aria-label',role==='ice'?'얼음':role==='seeker'?'술래':'도망자')
   }
   const text=(p.id===me?'나 · ':'')+(p.name??'')+(p.away?' · 잠시 자리 비움':'')
   if(label.name.textContent!==text||!mark.w){
    label.name.textContent=text
    mark.w=label.el.offsetWidth
    mark.h=label.el.offsetHeight
   }
   // 붙어 선 친구들의 이름표는 위로 한 칸씩 쌓는다.
   const box={x:pt.x,y:pt.y,w:mark.w,h:mark.h}
   for(let i=0;i<players.length;i++){
    const over=placed.find(q=>Math.abs(q.x-box.x)<(q.w+box.w)/2&&Math.abs(q.y-box.y)<(q.h+box.h)/2)
    if(!over)break
    if(packed&&rank(p)===3){label.el.hidden=true;break}
    box.y=over.y-(over.h+box.h)/2-2
   }
   if(label.el.hidden)continue
   placed.push(box)
   label.el.style.transform='translate('+Math.round(box.x)+'px,'+Math.round(box.y)+'px) translate(-50%,-100%)'
   label.guard.hidden=!stars.visible
   if(stars.visible)label.guard.textContent=seconds(p.guard!-now)+'초'
   label.cheer.hidden=!cheer||!frozen||!players.some(q=>q.role==='runner'&&q.state==='free'&&!q.away&&Math.hypot(q.x-p.x,q.z-p.z)<3)
   label.progress.hidden=!p.rescue
   if(p.rescue){
    const value=Math.round(100*p.rescue.progress)
    label.progress.style.setProperty('--fill',value+'%')
    label.progress.textContent=value+'%'
   }
  }
  for(const [id,mark] of this.people){
   if(used.has(id))continue
   mark.label.el.remove()
   this.root.remove(mark.ice,mark.stars)
   this.people.delete(id)
  }
 }
 dispose(){
  for(const mark of this.people.values())mark.label.el.remove()
  this.people.clear()
  this.root.removeFromParent()
  disposeAll(this.ice)
  disposeAll(this.stars)
 }
}
