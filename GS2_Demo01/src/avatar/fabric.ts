import { Tailor, tone, type XYZ } from './shape.ts'

type Cut = [y:number,width:number,depth:number,z?:number,x?:number,shade?:number]
type Curve = (angle:number,y:number)=>number
type Options = {n:number; steps?:number; round?:number; fold?:Curve; tint?:Curve}
export const tau=Math.PI*2
export const sat=(x:number)=>Math.max(0,Math.min(1,x))
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export const hill=(x:number,r:number)=>Math.exp(-((x/r)**2))
const power=(x:number,p:number)=>Math.sign(x)*Math.pow(Math.abs(x),p)

function section(cuts:Cut[],value:number){
  const i=Math.min(cuts.length-2,Math.floor(value)),t=value-i
  const a=cuts[Math.max(0,i-1)],b=cuts[i],c=cuts[i+1],d=cuts[Math.min(cuts.length-1,i+2)]
  const at=(j:number,defaultVal=0)=>{
    const p=a[j]??defaultVal,q=b[j]??defaultVal,r=c[j]??defaultVal,s=d[j]??defaultVal
    return q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(-p+3*q-3*r+s)))
  }
  return {y:lerp(b[0],c[0],t),w:at(1),d:at(2),x:at(4),z:at(3),shade:at(5,1)}
}

// 높이별 옷본을 부드럽게 보간하고 여밈·주름과 봉제선도 같은 표면을 참조한다.
export function cut(t:Tailor,color:string,cuts:Cut[],{n,steps=1,round=1,fold,tint}:Options){
  const count=(cuts.length-1)*steps
  const rings=Array.from({length:count+1},(_,i)=>section(cuts,i/steps))
  const position=(row:ReturnType<typeof section>,a:number,off=0):XYZ=>{
    const r=(fold?.(a,row.y)??0)+off
    return [row.x+(row.w+r)*power(Math.sin(a),round),row.y,row.z+(row.d+r)*power(Math.cos(a),round)]
  }
  const line=(y:number)=>{
    let i=0
    while(i<cuts.length-2&&y>cuts[i+1][0])i++
    const k=sat((y-cuts[i][0])/(cuts[i+1][0]-cuts[i][0]))
    return section(cuts,i+k)
  }
  t.surface((u,v)=>{
    const row=rings[Math.round(v*count)]
    const shade=row.shade*(tint?.((u-.5)*tau,row.y)??1)
    return tone(color,Math.round(shade*64)/64)
  },n,count,(u,v)=>position(rings[Math.round(v*count)],(u-.5)*tau))
  return {
    at:(a:number,y:number,off=0)=>position(line(y),a,off),
    front:(x:number,y:number,off=0)=>{
      const row=line(y)
      const f=Math.max(-1,Math.min((x-row.x)/Math.max(row.w,.001),1))
      const a=Math.asin(power(f,1/round))
      return position(row,a,off)
    }
  }
}

export function piping(t:Tailor,color:string,points:XYZ[],width:number,axis:XYZ=[0,0,1],depth=.75){
  t.lock(color,points,points.map(()=>width),depth,axis)
}

export function stitch(t:Tailor,color:string,from:number,to:number,count:number,at:(p:number)=>XYZ,w=.0011){
  if(!t.studio)return
  for(let i=0;i<count;i++){
    t.link(color,at(lerp(from,to,(i+.093)/count)),at(lerp(from,to,(i+.72)/count)),w,w,3)
  }
}
