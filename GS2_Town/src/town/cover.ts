import * as T from 'three'
import {inside,segments,type Feature,type Point,type Pair} from './map'
import {Paint,point,offset,corners,shade,mix} from './paint'

const primary={x:Math.SQRT1_2,z:Math.SQRT1_2,slope:.9}
export type SightLine=typeof primary
const clamp=T.MathUtils.clamp
/** 플레이어와 정사영 카메라 사이의 선분에 건물 외곽이 닿는지 검사한다.
 * ㄱ자 건물의 빈 마당까지 가리는 사각 경계 검사는 사용하지 않는다. */
export function screenCover(b:Feature,p:Point,view=primary){
  const [x0,z0,x1,z1]=b.bounds
  const end=Math.min(52,b.height*view.slope+2.2)
  const tx=p.x+end*view.x,tz=p.z+end*view.z
  if(x1<Math.min(p.x,tx)-3||z1<Math.min(p.z,tz)-3||x0>Math.max(p.x,tx)+3||z0>Math.max(p.z,tz)+3)return 0
  // 발밑에 가까운 벽은 캐릭터 너비만, 먼 전경은 진행 방향까지 확보한다.
  const clearance=(side:number,depth:number)=>Math.abs(side)-Math.min(1.45,Math.max(0,depth-.2)*.42)
  let gap=4
  const along=(x:number,z:number)=>(x-p.x)*view.x+(z-p.z)*view.z
  const across=(x:number,z:number)=>(x-p.x)*view.z-(z-p.z)*view.x
  const path=b.xy
  let a=path.at(-1)!
  for(const d of path){
    let u=along(...a),v=along(...d),s=across(...a),t=across(...d)
    a=d
    if(u>v){const m=u,n=s;u=v;v=m;s=t;t=n}
    if(v<.01||u>end)continue
    const step=(t-s)/(v-u||1)
    if(u<.01)s+=(.01-u)*step
    if(v>end)t-=(v-end)*step
    if(s*t<=0)return 1
    gap=Math.min(gap,clearance(s,Math.max(.01,u)),clearance(t,Math.min(v,end)))
    const knee=.2+1.45/.42
    if(u<knee&&v>knee)gap=Math.min(gap,clearance(t-step*(Math.min(v,end)-knee),knee))
    if(gap<.54)return 1
  }
  return 1-T.MathUtils.smoothstep(gap,.54,1.11)
}

/** 가릴 때에도 건물의 실제 평면과 중정을 보존한다. 옥상의 색과 두겁, 배수로, 환기구는 한 메시로 합친다. */
function lowRoof(b:Feature){
  const paint=new Paint(6.4,true)
  const school=b.kind==='school',apartment=b.kind==='apartments'
  const base=school?0x86aaa5:apartment?0x8da6ae:mix(0xa5b6ab,0xb8ada1,(b.id%9)/9)
  const band=school?0xc88061:apartment?0x577b84:0x917864
  const h=.34
  const layer=-(b.id%71)*.0002
  const top=h+layer
  paint.poly(b.xy,top,base,b.holes)
  for(const path of [b.xy,...(b.holes??[])]){
    paint.sides(path,-.07,top,0xf2e1c5,0xb5ab9b)
    let signed=0
    segments(path,true,(a,d)=>signed+=a[0]*d[1]-a[1]*d[0])
    const sign=(signed>0?1:-1)*(path===b.xy?1:-1)
    segments(path,true,(a,d,i)=>{
      const dx=d[0]-a[0],dz=d[1]-a[1],length=Math.hypot(dx,dz)
      if(length<.05)return
      const dxn=-sign*dz/length,dzn=sign*dx/length
      const shifted=(p:Pair,n:number):Pair=>[p[0]+dxn*n,p[1]+dzn*n]
      const lip=(n:number,w:number,y:number,c:number,ext:number)=>{
        paint.stripe(shifted(a,n),shifted(d,n),top+y,w,c,ext)
      }
      lip(.26,.37,.006,shade(base,.22),.06)
      lip(.26,.21,.011,shade(base,.13),.05)
      lip(.295,.04,.016,0xd6d7ca,.03)
      paint.beam(point(a,top-.12),point(d,top-.12),.105,.086,band)
      paint.beam(point(a,top+.046),point(d,top+.046),.245,.122,0xd8d3bf)
      lip(0,.251,.108,0xf6edda,.013)
      paint.post(a[0],a[1],top-.013,.131,.133,0xede5d3,8)
      for(let n=1;n<length/2.36;n++){
        const q=n/Math.ceil(length/2.36)
        const u:Pair=[a[0]+dx*q,a[1]+dz*q]
        paint.stripe(shifted(u,-.121),shifted(u,.121),top+.111,.018,0xbfbfb0)
      }
      if(path!==b.xy||length<7.85)return
      const yaw=Math.atan2(-dz,dx)
      for(let j=0;j<Math.floor(length/7.85);j++){
        if((b.id+i+j)%3===1)continue
        const q=(j+.51)/Math.floor(length/7.85)
        const x=a[0]+dx*q+dxn*1.914,z=a[1]+dz*q+dzn*1.914
        if(!corners(x,z,2.82,1.92,yaw).every(p=>inside(b.xy,...p)&&!b.holes?.some(hole=>inside(hole,...p))))continue
        const [u,v]=offset(x,z,.07,-.065,yaw)
        paint.floor(u,top+.01,v,2.32,1.33,shade(base,.29),yaw)
        paint.box(x,top+.069,z,2.134,.121,1.184,0xe0dbc9,yaw,0x858f93)
        paint.floor(x,top+.134,z,2.014,1.056,0x6d858e,yaw)
        for(let m=-1;m<=1;m++){
          const [u,v]=offset(x,z,m*.653,0,yaw)
          paint.floor(u,top+.139,v,.588,.964,0x96b6bb,yaw)
          for(let l=-2;l<=2;l++){
            const [f,g]=offset(u,v,0,l*.171,yaw)
            paint.floor(f,top+.143,g,.543,.034,0xd1dfd8,yaw)
          }
        }
      }
    })
  }
  return paint.build()
}

type Lot={feature:Feature;index:number;lid?:T.Mesh}
export class BuildingCover{
  private ids=new Map<Feature,Lot>()
  private values=new Uint8Array(1024)
  readonly switches=new T.DataTexture(this.values,this.values.length,1,T.RedFormat)
  private roof?:T.Material
  private x=Infinity
  private z=Infinity
  private enabled=false
  private view=primary
  constructor(){
    this.switches.needsUpdate=true
  }
  register(feature:Feature){
    const found=this.ids.get(feature)
    if(found)return found.index
    const index=this.ids.size+1
    if(index>=this.values.length)throw Error('동네 건물 수가 가림 버퍼를 초과했습니다.')
    this.ids.set(feature,{feature,index})
    return index
  }
  update(p:Point,enabled:boolean,root:T.Group,mat:()=>T.Material,view=primary){
    if(this.view.x===view.x&&this.view.z===view.z&&this.view.slope===view.slope&&this.enabled===enabled&&Math.abs(this.x-p.x)+Math.abs(this.z-p.z)<.045)return
    this.view=view;this.x=p.x;this.z=p.z;this.enabled=enabled
    let changed=false
    for(const lot of this.ids.values()){
      const {feature:b,index}=lot
      const fade=enabled?Math.round(clamp(screenCover(b,p,view),0,1)*255):0
      if(this.values[index]===fade)continue
      this.values[index]=fade;changed=true
      if(fade&&!b.base&&!lot.lid){
        const m=this.roof??=mat().clone()
        m.name='낮춰 보이는 옥상'
        lot.lid=new T.Mesh(lowRoof(b),m)
        lot.lid.name='옥상 · '+b.id
        lot.lid.matrixAutoUpdate=false
      }
      if(lot.lid){
        if(fade&&!lot.lid.parent)root.add(lot.lid)
        else if(!fade)lot.lid.removeFromParent()
      }
    }
    if(changed)this.switches.needsUpdate=true
  }
  dispose(){
    this.switches.dispose()
    for(const lot of this.ids.values())if(lot.lid){
      lot.lid.removeFromParent()
      lot.lid.geometry.dispose()
    }
    this.ids.clear()
    this.roof?.dispose()
  }
}
