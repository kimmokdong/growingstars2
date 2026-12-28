import { Bone, CatmullRomCurve3, Euler, Vector3, type Group } from 'three'
import { Tailor, tone, type XYZ } from '../avatar/shape.ts'

export type Kind='eraser'|'ink'|'ruler'|'clip'|'owl'
export type Phase='watch'|'approach'|'signal'|'rush'|'rest'|'defeat'
export type State={time:number;phase:Phase;progress:number;hit:number;speed:number}
export type Creature={root:Group;pose(state:State):void;dispose():void}
export const pi=Math.PI,tau=2*pi
export const sat=(x:number)=>Math.max(0,Math.min(1,x))
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export function ease(a:number,b:number,x:number){const q=sat((x-a)/(b-a));return q*q*(3-2*q)}
export const bell=(x:number,at:number,width:number)=>Math.exp(-(((x-at)/width)**2))
export const rubber=0,paper=1,paint=2,felt=3,metal=4,glass=5,plastic=8,eyeGlass=9,enamel=10
export const night='#222039',cream='#fff4d7',gold='#ffbd32',coral='#f55b4f',teal='#157777'
export type V=XYZ
export type Row=[y:number,w:number,d:number,color:string,z?:number,x?:number]
export type Frame={
  t:number;p:number;phase:Phase;hit:number;walk:number;step:number
  breath:number;look:number;blink:number;wind:number;rush:number;rest:number;end:number;fire:number
}
export type Action=(f:Frame)=>void
export type Build=(t:Toy,base:Bone)=>Action
const pow=(a:number,q:number)=>Math.sign(a)*Math.abs(a)**q

// 학생과 동일한 정점 조립기를 사용한다. 원단·고무·유리·금속은 한 메시 안에서 구분한다.
export class Toy extends Tailor {
  features:Action[]=[]
  seed:number
  constructor(seed=0){super(false);this.seed=seed}
  // 긴 물건의 단면들을 한 장의 면으로 잇는다. 색 경계가 겹치며 깜빡이는 현상도 막는다.
  shell(rows:Row[],finish=plastic,round=1,n=24,bias?:(a:number,y:number)=>number){
    this.material=finish
    const position=(row:Row,a:number):V=>{
      const [y,w,d,,z=0,x=0]=row
      return [x+w*pow(Math.sin(a),round),y+(bias?.(a,y)??0),z+d*pow(Math.cos(a),round)]
    }
    const index=(v:number)=>Math.round(v*(rows.length-1))
    this.surface((_u,v)=>rows[index(v)][3],n,rows.length-1,(u,v)=>position(rows[index(v)],(u-.5)*tau))
  }
  // 금속선, 나선과 천 띠는 절점이 드러나지 않게 곡선의 접선에 수직인 단면으로 감는다.
  tube(c:string,points:V[],width:number,finish=metal,n=24,m=7){
    this.material=finish
    const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p)))
    const {normals,binormals}=curve.computeFrenetFrames(n,false)
    const centers=curve.getSpacedPoints(n)
    this.surface(c,m,n,(u,v)=>{
      const i=Math.round(v*n),k=tau*u
      return centers[i].clone().addScaledVector(normals[i],width*Math.cos(k))
        .addScaledVector(binormals[i],width*Math.sin(k)).toArray() as V
    })
  }
  ball(c:string,at:V,size:V,finish=plastic,round=1,n=14,m=9,rot:V=[0,0,0]){
    this.material=finish
    const [x,y,z]=at,[w,h,d]=size
    const e=new Euler(...rot),p=new Vector3()
    this.surface((_u,v)=>tone(c,.84+.174*v+.064*Math.sin(pi*v)),n,m,(u,v)=>{
      const a=(u-.5)*tau,b=(v-.5)*pi
      const r=pow(Math.max(.00001,Math.cos(b)),round)
      p.set(w*r*pow(Math.sin(a),round),h*pow(Math.sin(b),round),d*r*pow(Math.cos(a),round)).applyEuler(e)
      return [x+p.x,y+p.y,z+p.z]
    })
  }
  wire(c:string,path:V[],r:number,finish=plastic,n=7){
    this.material=finish
    for(let i=1;i<path.length;i++)this.link(c,path[i-1],path[i],r,r,n)
  }
  hoop(c:string,at:V,w:number,h:number,r:number,finish=metal,n=22,m=6,rot:V=[0,0,0]){
    this.material=finish
    const e=new Euler(...rot),p=new Vector3()
    this.surface(c,n,m,(u,v)=>{
      const a=tau*u,b=-tau*v
      p.set((w+r*Math.cos(b))*Math.sin(a),(h+r*Math.cos(b))*Math.cos(a),r*Math.sin(b)).applyEuler(e)
      return [at[0]+p.x,at[1]+p.y,at[2]+p.z]
    })
  }
  badge(x:number,y:number,z:number,r:number,c=gold){
    this.ball(night,[x,y,z],[r,r,r*.22],plastic,1,14,6)
    this.hoop(c,[x,y,z+.17*r],r*.87,r*.87,r*.074,metal,18,5)
    this.material=metal
    this.star(c,x,y,z+.24*r,r*.722,1)
  }
  eye(parent:Bone,s:number,at:V,r:number,iris:string,angry=.21,white=false,yaw=.163,browDepth=0){
    const socket=this.joint('눈',parent,...at)
    socket.rotation.y=s*yaw
    if(white)this.ball(cream,[0,0,-r*.178],[r*1.286,r*1.366,r*.523],plastic,.93,16,10)
    const pupil=this.joint('동공',socket,0,0,r*(white?.277:.038))
    this.ball(night,[0,0,0],[r*.946,r*1.108,r*.299],paint,1,14,8)
    this.material=eyeGlass
    const coords=(u:number,v:number)=>[v*Math.sin(u*tau),v*Math.cos(u*tau)]
    this.surface(iris,24,6,(u,v)=>{
      const [x,y]=coords(u,v)
      return [x*r,y*r*1.142,r*(.352-.331*v*v)]
    },0,(u,v)=>{
      const [x,y]=coords(u,v)
      return [x,y,v,0]
    })
    const brow=this.joint('눈썹',parent,at[0],at[1]+r*(white?1.63:1.376),at[2]+browDepth)
    if(angry!==0)this.ball(night,[0,0,0],[r*.784,r*.139,r*.139],paint,.706,10,6)
    this.features.push(f=>{
      const charge=f.wind+.58*f.rush
      socket.scale.y=Math.max(.067,1-f.blink*.963-.175*charge-.57*f.hit-.599*f.end)
      socket.rotation.z=s*(angry*.479+.129*charge)
      pupil.position.x=r*.119*f.look
      pupil.position.y=r*(.052*f.breath-.11*f.rest)
      brow.rotation.y=s*yaw
      brow.rotation.z=s*(angry+.421*charge-.413*f.rest-.444*f.end)
      brow.position.y=at[1]+r*((white?1.63:1.376)-.329*charge+.082*f.breath)
    })
    this.at(parent)
  }
}
