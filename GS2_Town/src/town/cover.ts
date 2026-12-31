import * as T from 'three'
import {inside,segments,squaredToSegment,type Feature,type Point,type Pair,pilot,preset,fullTown} from './map'
import {Paint,point,offset,corners,shade,mix} from './paint'
import {schoolDoor,schoolPassage,unjeongId} from './pilotSchoolPlan.ts'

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

export const closedCover=fullTown||pilot==='8'||pilot==='closed'
export const wallCutout=!closedCover&&pilot!=='nohole'
const gradual=pilot==='8'&&preset==='B'

// 각 높이에서 카메라 쪽으로 쏜 선분이 실제 벽을 만나는지 검사한다. 중정과 띄운 연결동을 구별한다.
export function blocksSight(b:Feature,p:Point,view=primary,margin=0,height=b.height){
  const slope=view.slope,base=b.base*b.height/b.levels
  const [x0,z0,x1,z1]=b.bounds
  const max=(height+(b.frontage?1.36:.55))*slope+margin
  if(x1<p.x+Math.min(0,max*view.x)-1||z1<p.z+Math.min(0,max*view.z)-1||
     x0>p.x+Math.max(0,max*view.x)+1||z0>p.z+Math.max(0,max*view.z)+1)return false
  const radius=(b.kind==='apartments'?.56:.39)+margin
  for(const path of [b.xy,...(b.holes??[])]){
    let a=path.at(-1)!
    for(const q of path){
      const dx=a[0]-p.x,dz=a[1]-p.z,ex=q[0]-a[0],ez=q[1]-a[1]
      a=q
      const d=dx*view.x+dz*view.z,e=ex*view.x+ez*view.z
      const s=dx*view.z-dz*view.x,t=ex*view.z-ez*view.x
      // 길이 방향 구간을 인물의 가로 폭으로 자르고 발·몸·머리 범위를 연속으로 덮는다.
      if(Math.min(s,s+t)>radius||Math.max(s,s+t)<-radius)continue
      const lo=t?Math.max(0,((t>0?-radius:radius)-s)/t):0
      const hi=t?Math.min(1,((t>0?radius:-radius)-s)/t):1
      if(d+Math.max(e*lo,e*hi)>=Math.max(.015,(base-1.62)*slope-margin)&&
         d+Math.min(e*lo,e*hi)<=max)return true
    }
  }
  return false
}

// 필로티 천장 밑에서는 막힌 교실만 덮는다. 움직이는 단면에 설비나 떠 있는 벽을 붙이지 않는다.
function cutRoof(path:Pair[]){
  const p=new Paint(6.4,true)
  p.poly(path,.34,0x92ada5)
  p.sides(path,.18,.34,0xccb994,0x716558)
  segments(path,true,(a,b)=>{
    p.stripe(a,b,.347,.42,0x678984)
    p.beam(point(a,.35),point(b,.35),.24,.095,0xeee2c9)
  })
  return p.build()
}
type Lot={feature:Feature;index:number;lid?:T.Mesh;until?:number;from?:number;to?:number;start?:number;top?:number}
export class BuildingCover{
  private ids=new Map<Feature,Lot>()
  private wings:Lot[]=[]
  private values=new Uint8Array(1024)
  readonly switches=new T.DataTexture(this.values,this.values.length,1,T.RedFormat)
  private roof?:T.Material
  private wholeLid?:T.BufferGeometry
  private roomLid?:T.BufferGeometry
  private x=Infinity
  private z=Infinity
  private enabled=false
  private view=primary
  private settle=false
  private motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  private passage?:ReturnType<typeof schoolPassage>
  private near=false
  readonly schoolOpen={value:0}
  constructor(){
    this.switches.needsUpdate=true
  }
  register(feature:Feature){
    const found=this.ids.get(feature)
    if(found)return found.index
    const index=this.ids.size+1
    if(index>=this.values.length)throw Error('동네 건물 수가 가림 버퍼를 초과했습니다.')
    const lot={feature,index}
    this.ids.set(feature,lot)
    if(feature.id===unjeongId){
      this.wings.push(lot)
      if('piloti' in feature&&feature.piloti)this.passage=schoolPassage(feature)
    }
    return index
  }
  update(p:Point,enabled:boolean,root:T.Group,mat:()=>T.Material,view=primary){
    if(fullTown&&!this.wings.length)return
    if(!this.settle&&this.view.x===view.x&&this.view.z===view.z&&this.view.slope===view.slope&&this.enabled===enabled&&Math.abs(this.x-p.x)+Math.abs(this.z-p.z)<.045)return
    const dx=p.x-this.x,dz=p.z-this.z,step=Math.hypot(dx,dz)
    const advance=gradual?1.98:.34
    const ahead=closedCover&&step>.004&&step<.7?{x:p.x+advance*dx/step,z:p.z+advance*dz/step}:null
    const now=closedCover?performance.now():0
    this.settle=false
    this.view=view;this.x=p.x;this.z=p.z;this.enabled=enabled
    if(this.passage){
      const [nw,ne,lip,end,corner]=this.passage.ceiling
      const range=this.near?9.35:8
      this.near=enabled&&(inside(this.passage.ceiling,p.x,p.z)||
        Math.min(squaredToSegment(p.x,p.z,...ne,...lip),squaredToSegment(p.x,p.z,...corner,...end),
          squaredToSegment(p.x,p.z,...nw,...corner))<=range*range)
    }
    let changed=false
    for(const lot of fullTown?this.wings:this.ids.values()){
      const {feature:b,index}=lot
      const passage='piloti' in b&&b.piloti?this.passage:undefined
      let fade=0
      if(enabled&&closedCover){
        const old=this.values[index]!==0
        const smooth=gradual&&b.surveyed&&b.kind==='apartments'
        const nowBlocked=blocksSight(b,p,view,old?.23:0)
        const anticipate=ahead&&b.height>5&&blocksSight(b,ahead,view)
        // 5층 본관의 지붕이 내려갈 때 그 위의 계단탑도 함께 숨긴다.
        const unsupported=b.id===unjeongId&&b.base===5&&this.wings.some(w=>w.feature.levels===5&&this.values[w.index]!==0)
        const hidesDoor=this.near&&b.id===unjeongId&&!passage&&blocksSight(b,schoolDoor,view)
        if(nowBlocked||anticipate||unsupported||hidesDoor){
          fade=255;lot.until=now+165
          if(ahead)this.settle=true
        }else if(old&&step<2&&now<(lot.until??0)){
          fade=255;this.settle=true
        }
        if('column' in b&&b.id===unjeongId){
          fade=fade?3:0
        }else if(passage){
          const full=b.height+.28
          // 중정에서 접근할 때는 시야가 먼저 닿기도 한다. 그때도 통로를 가리는 뚜껑은 만들지 않는다.
          const low=this.near||!!fade
          const room={...b,xy:passage.room}
          const close=low&&blocksSight(room,p,view,lot.to===.34?.28:0,2.6)
          const goal=close?.34:low?2.6:full
          if(lot.to!==goal){
            lot.from=lot.top??full;lot.to=goal;lot.start=now
          }
          const t=this.motion?.matches||step>3||close?1:clamp((now-lot.start!)/300,0,1)
          const y=T.MathUtils.lerp(lot.from!,goal,t*t*(3-2*t))
          lot.top=y
          if(t<1)this.settle=true
          fade=y>=full-.001?0:y<=.39?255:Math.round(y*10)
          this.schoolOpen.value=clamp((full-y)/(full-2.6),0,1)
        }else if(smooth&&(fade||old)){
          // 현관은 원래 크기 그대로 둔다. 1층까지 시야에 걸리는 경우에만 기단으로 전환한다.
          const full=b.height-.29,lobby=b.height/b.levels+.12
          const low=blocksSight(b,p,view,lot.to===.34?.76:.32,lobby)
          const close=low||ahead&&blocksSight(b,ahead,view,.48,lobby)
          const goal=!fade?full:!nowBlocked&&!anticipate?lot.to??.34:close?.34:lobby
          if(lot.to!==goal){
            lot.from=lot.top??full;lot.to=goal;lot.start=now
          }
          const duration=goal<(lot.from??full)?325:435
          const t=step>2?1:clamp((now-lot.start!)/duration,0,1)
          let top=T.MathUtils.lerp(lot.from!,goal,t*t*(3-2*t))
          // 급회전·저프레임에서는 동작 완료보다 인물 시야를 우선한다.
          if(nowBlocked&&top>goal&&blocksSight(b,p,view,0,top))top=goal
          if(top!==goal)this.settle=true
          else lot.from=goal
          lot.top=top
          // 0은 원형, 255는 낮은 옥상. 나머지는 월드 높이 10cm 단위로 절단면을 표시한다.
          fade=top>=full-.001&&goal===full?0:top<=.39?255:Math.round(top*10)
        }
      }else if(enabled)fade=Math.round(clamp(screenCover(b,p,view),0,1)*255)
      if(!enabled){lot.top=lot.to=undefined;if(passage)this.schoolOpen.value=0}
      if(this.values[index]===fade)continue
      this.values[index]=fade;changed=true
      if(fade&&!b.base&&!lot.lid&&!('column' in b)){
        // 뚜껑에는 건물/중앙 잘라내기 콜백이 없는 불투명 재질을 공유한다.
        const m=this.roof??=mat().clone()
        m.name='낮춰 보이는 옥상'
        lot.lid=new T.Mesh(passage?(this.roomLid??=cutRoof(passage.room)):lowRoof(b),m)
        lot.lid.name='옥상 · '+b.id
        lot.lid.matrixAutoUpdate=false
      }
      if(lot.lid){
        if(passage)lot.lid.geometry=fade>28&&fade!==255?(this.wholeLid??=cutRoof(b.xy)):this.roomLid!
        if(closedCover){
          lot.lid.position.y=fade&&fade!==255?fade/10-.34:0
          lot.lid.updateMatrix()
        }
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
      if(lot.lid.geometry!==this.wholeLid&&lot.lid.geometry!==this.roomLid)lot.lid.geometry.dispose()
    }
    this.roomLid?.dispose();this.wholeLid?.dispose()
    this.ids.clear()
    this.wings.length=0
    this.roof?.dispose()
  }
}
