import { Tailor, tone, type XYZ } from './shape.ts'

type Cut = [y:number,width:number,depth:number,z?:number,x?:number,shade?:number]
type Curve = (angle:number,y:number)=>number
// 단면을 펼친 둘레 길이와 봉제 기준선. 셰이더의 gsTailored에서 같은 번호를 쓴다.
export const WOOL=1, SLEEVE=2, KNIT=3, JERSEY=4, THIGH=5, SHIN=6, SHORT=7, SEAT=8
type Panel = [fabric:number,perimeter:number,origin?:number]
type Options = {n:number; steps?:number; round?:number; fold?:Curve; tint?:Curve; panel?:Panel}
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
export function cut(t:Tailor,color:string,cuts:Cut[],{n,steps=1,round=1,fold,tint,panel}:Options){
  // 양끝은 관절과 공유한다. 그 사이에서 보간 오차가 반 픽셀보다 작은 단면만 생략한다.
  if(t.low&&cuts.length>2&&(panel||cuts.length>4)){
    const kept=[cuts[0]]
    for(let i=1;i<cuts.length-1;i++){
      const a=kept[kept.length-1],b=cuts[i],c=cuts[i+1]
      const f=(b[0]-a[0])/(c[0]-a[0])
      if(!(f>0&&f<1)||[1,2,3,4].some(j=>Math.abs((b[j]??0)-lerp(a[j]??0,c[j]??0,f))>.005))kept.push(b)
    }
    cuts=[...kept,cuts[cuts.length-1]]
  }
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
  const first=t.vertexCount
  // 단면의 호 길이로 가로축을 펴고 세로축은 옆선을 따라 누적한다. 어깨처럼
  // 반경이 변하는 곳도 끊기지 않으며 관절이 굽을 때 원단 위에서 무늬가 미끄러지지 않는다.
  const warp:number[]=[],weft:number[]=[]
  const below=panel&&rings[count].y===0
  if(panel){
    const ref=below?rings[count]:panel[2]===rings[0].y?rings[0]:rings[Math.floor(count*.5)]
    weft.push(0)
    let x=0,z=-ref.d
    for(let i=1;i<=n;i++){
      const a=tau*(i/n-.5),dx=ref.w*power(Math.sin(a),round),dz=ref.d*power(Math.cos(a),round)
      weft.push(weft[i-1]+Math.hypot(dx-x,dz-z))
      x=dx;z=dz
    }
    warp.push(0)
    for(let i=1;i<=count;i++){
      const a=rings[i-1],b=rings[i]
      warp.push(warp[i-1]+Math.hypot(b.y-a.y,(b.w-a.w+b.d-a.d)*.5))
    }
  }
  t.surface((u,v)=>{
    const row=rings[Math.round(v*count)]
    const shade=row.shade*(tint?.((u-.5)*tau,row.y)??1)
    return tone(color,Math.round(shade*64)/64)
  },n,count,(u,v)=>position(rings[Math.round(v*count)],(u-.5)*tau),0,panel?(u,v)=>{
    const j=Math.round(v*count)
    // 팔꿈치와 무릎은 위아래 두 옷본의 원점과 실 방향을 일치시킨다.
    const along=warp[j]-(below?warp[count]:0)
    const across=t.low&&u===.5?0:(weft[Math.round(u*n)]/weft[n]-.5)*panel[1]
    return [across,along,panel[0],rings[j].y-(panel[2]??0)]
  }:undefined)
  return {
    first,last:first+(n+1)*count,
    at:(a:number,y:number,off=0)=>position(line(y),a,off),
    front:(x:number,y:number,off=0)=>{
      const row=line(y)
      const f=Math.max(-1,Math.min((x-row.x)/Math.max(row.w,.001),1))
      const a=Math.asin(power(f,1/round))
      return position(row,a,off)
    }
  }
}

// 카메라를 향하는 패치와 스냅은 위도선 대신 둘레를 따라 재단해 테두리를 둥글게 한다.
export function disc(t:Tailor,color:string,[x,y,z]:XYZ,r:number,depth:number,n:number,steps:number){
  if(!t.studio){t.oval(color,[x,y,z],[r,r,depth],n,steps);return}
  t.surface((_,v)=>tone(color,v===1?.63:v>.7?1.08:1),r>.03?36:24,3,(u,v)=>{
    const a=tau*u,w=r*Math.sin(1.61*v)
    return [x+w*Math.sin(a),y+w*Math.cos(a),z+depth*Math.cos(1.61*v)]
  })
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
