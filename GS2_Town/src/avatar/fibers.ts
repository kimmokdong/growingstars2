import {Tailor,tone,type Point,type XYZ} from './shape.ts'

// 같은 외형은 카드, 학생증, 친구의 화면 모두에서 같은 가닥이 나온다.
export const variation=(id:number)=>{
  const x=Math.sin(id*127.1+311.7)*43758.5453
  return x-Math.floor(x)
}
type Strand=(v:number)=>XYZ
type Options={steps?:number;normal?:XYZ|Strand;body?:boolean;arch?:number;taper?:number}

// 모발을 얇게 펼친 띠. 뿌리에서 끝으로 향하는 곡선을 따라 폭 방향을 운반한다.
// 아래로 갈수록 가늘어지는 부분과 그 안에서 길이가 다른 잔머리는 함께 움직인다.
export function fibers(t:Tailor,color:string,id:number,width:number,path:Strand,options:Options={}){
  const {steps=t.studio?10:6,normal,body=false,arch=.16}=options
  const sy=body?1:2.15,sz=body?1:1.13
  const seed=variation(id)
  const centers=Array.from({length:steps+1},(_,i)=>path(i/steps))
  const rows=centers.map(([x,y,z],i)=>{
    const a=centers[Math.max(0,i-1)],b=centers[Math.min(steps,i+1)]
    const dx=b[0]-a[0],dy=(b[1]-a[1])*sy,dz=(b[2]-a[2])*sz
    const [nx,ny,nz]=(typeof normal==='function'?normal(i/steps):normal)??[x,(y-.478)*sy,(z+.067)*sz]
    const ox=dy*nz-dz*ny,oy=dz*nx-dx*nz,oz=dx*ny-dy*nx
    const v=i/steps
    // 앞머리의 넓은 띠도 마지막 몇 마디에서 한 올로 모은다.
    const taper=options.taper?1-options.taper*v**4:1
    const scale=Math.pow(Math.max(.00001,Math.sin(Math.PI*v)),.491)*(.99+.17*Math.cos(Math.PI*v))*taper
    const r=width*scale/Math.max(.000001,Math.hypot(ox,oy,oz))
    const ridge=width*arch*scale/Math.max(.00001,Math.hypot(nx,ny,nz))
    return {x,y,z,u:ox*r,v:oy*r/sy,w:oz*r/sz,px:nx*ridge,py:ny*ridge/sy,pz:nz*ridge/sz}
  })
  const broad=width>(body?.006:.039)&&t.studio
  const range=Math.min(.283,Math.max(.023,width*(body?8.9:1.58)))
  const colors=(body?[.867,.958,1.018,1.063]:[.678,.876,1.053,1.147]).map(k=>tone(color,k))
  t.surface((u,v)=>colors[Math.min(3,Math.round(1.12+1.56*Math.sin(Math.PI*v)-.7*Math.abs(2*u-1)))],
    broad?2:1,steps,(u,v)=>{
      const row=rows[Math.round(v*steps)],s=2*u-1,bend=1-s*s
      const x=row.x+row.u*s+row.px*bend,z=row.z+row.w*s+row.pz*bend
      return [x,row.y+row.v*s+row.py*bend,z]
    },0,(u,v)=>[seed+range*(u-.5),v,(body?5:normal?4:3)+seed*.97,2*u-1])
}

// 3차 곡선을 따라 짧은 잔가닥이나 귀 앞의 긴 옆머리를 그린다.
export function arc(a:XYZ,b:XYZ,c:XYZ,d:XYZ):Strand{
  return v=>{
    const u=1-v
    const at=(k:number)=>u*u*u*a[k]+3*u*u*v*b[k]+3*u*v*v*c[k]+v*v*v*d[k]
    return [at(0),at(1),at(2)]
  }
}

// 목덜미의 끝선에서 정수리 또는 머리끈까지 거꾸로 찾아간다. 같은 두상 위에서도
// 짧은 옆머리, 볼륨 있는 뒷머리, 위로 당겨 묶은 모발의 진행 방향과 길이가 서로 다르다.
export function groom(t:Tailor,cut:number,base:string,shell:Point,knot?:number[]){
  const pi=Math.PI,full=t.studio,bob=cut===3||cut===9||cut===5,trim=cut>=12
  const curly=cut===2,wavy=cut===9
  const count=full?(knot?32:trim?36:cut===3||wavy?62:46):22
  const flank=trim?.751:bob?1.076:1.152
  const at=(a:number,h:number)=>shell((a/(2*pi)+1.5)%1,h)
  for(let i=0;i<count;i++){
    const id=cut*1543+i*11+193,thin=full&&i%3===1
    const theta=flank+(2*pi-2*flank)*(i+.22+.56*variation(id))/count
    // 긴 생머리의 뒤쪽은 가마에서 등까지 이어지는 긴 다발이 맡는다.
    if(cut===5&&Math.abs(theta-pi)<.91)continue
    const side=theta<pi?1:-1
    const turn=(variation(id+1)-.5)*.282
    const len=variation(id+2)
    const width=(thin?.013:knot?.035:trim?.066:bob?.077:.081)*(.75+variation(id+3)*.534)
    const depth=(thin?.024:curly?.051:wavy?.037:trim?.013:.021)*(.72+variation(id+4)*.639)
    const twist=(curly?.111:wavy?.078:.018)*(i%2?-1:1)
    const start=knot?1:trim?.217+.369*len:.48+.431*len
    const reach=(knot?.046:trim?.038:bob?.067:.062)*(.442+.668*variation(id+5))
    const tint=(knot?.672:trim?.716:.788)+variation(id+6)*.368
    const lateral=Math.min(theta,2*pi-theta)
    const nape=Math.min(1,Math.max(0,(lateral-1.764)*2.277))
    const ear=Math.exp(-(((lateral-1.425)/.276)**2))
    const foot=at(theta,0)
    fibers(t,tone(base,tint),id,width,u=>{
      const v=1-u,end=u**6,bow=Math.sin(pi*u),lift=depth*bow+.014
      if(knot){
        // 두피를 단위구로 펼쳐서 묶은 위치까지 감아 올리고, 귀 아래의 끝만 내려뜨린다.
        const x0=foot[0],y0=(foot[1]-.478)*1.87,z0=foot[2]+.067
        const x=u*x0+side*knot[0]*v+turn*bow*.269
        const y=u*y0+knot[1]*v+turn*bow*.272
        const z=u*z0+knot[2]*v
        const radius=.988+.729*lift+.024*bow-.019*turn-.086*u**9
        const r=radius/Math.max(.001,Math.hypot(x,y,z))
        const ease=Math.min(1,u**(3.82-1.79*nape)*1.03+nape*.417*bow*u)
        return [x*r*.93*(1-ease)+foot[0]*ease+turn*end*.24,
          (.478+y*r*.531)*(1-ease)+foot[1]*ease-reach*end+ear*(cut===6?.112:.079)*u**3,
          (-.067+z*r*.969)*(1-ease)+foot[2]*ease-.013*end]
      }
      const lean=(cut===0||cut===7?.251:cut===1||cut===11?-.179:.074)*v
      const a=theta+lean+turn*bow+twist*Math.sin(u*9.81+id)*bow
      // 목덜미의 가닥은 셰이더로 가늘어지는 지점보다 먼저 두피 끝을 넘어가게 한다.
      // 다발마다 길이를 달리해 뒷목과 머리가 닿는 곳에 수평선이 남지 않게 한다.
      const [x,y,z]=at(a,start*v**(1.19+1.043*nape))
      const loose=nape*u**3
      const flick=end*(wavy?.025*Math.cos(theta*7)-.039*nape:curly?.029:bob?-.026:trim?-.052:-.077)
      const puff=lift*(thin?.92:curly||wavy?.74:.55)+flick+.014*u-.079*(1-u)**3+loose*(wavy?-.018:bob?.009:-.018)
      // 물결 단발의 뒤쪽은 끝이 속머리 안에서 가늘어져야 정면에 작은 점이 남지 않는다.
      const inner=wavy?Math.min(1,Math.max(0,(lateral-1.951)*3.46)):0
      const tip=inner*loose*(.051+reach*.57)
      return [x+Math.sin(a)*puff+turn*loose*.367+turn*end*.282,
        y+tip-Math.max(loose,end)*reach*(wavy?.57:1)+lift*.21*Math.max(0,y-.41),z+Math.cos(a)*puff]
    },{steps:full?(thin||trim?9:curly||wavy?15:11):6})
  }
}
