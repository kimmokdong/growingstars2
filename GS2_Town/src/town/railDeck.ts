import type {TownArt} from './art'
import {fullTown,underpasses,type MapData,type Pair} from './map.ts'
import type {V} from './paint'

/**
 * 야당과선교의 두 보행로. 순서는 서쪽 → 동쪽으로 맞췄다.
 * 중심선의 두 기준점은 공개 지도, 철도 위 상판과 경사로 폭·높이는 게임용 수치다.
 * 소리천 산책로가 아래를 통과하는 부분을 지나고 나서만 고도를 올린다.
 */
export const railLanes=[
  {id:933635261,x:605.592,z:-247.821,dx:62.016,dz:1.255,offset:-.21},
  {id:933635264,x:609.392,z:-239.241,dx:135.4,dz:4.107,offset:0}
]
type Lane=typeof railLanes[number]
export const districtEnd=639.1
export const deckStart=615.85,deckEnd=fullTown?districtEnd:645.1,deckHalf=1.16,deckTop=3.112
export function roadStart(data:MapData){
  let left=Infinity
  underpasses(data,x=>left=Math.min(left,x))
  return left-17.4
}
const up=624.38,down=633.78
const rise=deckTop/(up-deckStart),fall=deckTop/(deckEnd-down)
export const laneZ=(lane:Lane,x:number)=>lane.z+(x-lane.x)*lane.dz/lane.dx+lane.offset
export const railPath=(lane:Lane,d=0,end=deckEnd):[Pair,Pair]=>[
  [deckStart,laneZ(lane,deckStart)+d],[end,laneZ(lane,end)+d]
]
function onDeck(x:number,z:number){
  return x>=deckStart&&x<=deckEnd&&
    (Math.abs(z-laneZ(railLanes[0],x))<=deckHalf||Math.abs(z-laneZ(railLanes[1],x))<=deckHalf)
}
function height(x:number){
  return Math.max(0,Math.min((x-deckStart)*rise,deckTop,(deckEnd-x)*fall))
}
export const deckHeight=(x:number,z:number)=>onDeck(x,z)?height(x):0
export const deckPitch=(x:number,z:number)=>onDeck(x,z)?Math.atan(x<up?rise:x>down?-fall:0):0

export function railPromenade(art:TownArt,data:MapData){
  for(const lane of railLanes){
    if(!data.features.some(f=>f.id===lane.id&&f.layer==='path'&&f.bridge&&!f.restricted))continue
    const p=art.brush(629,-243,'bare',45),tiles=art.brush(629,-243,'tile',45)
    const at=(x:number,d:number,h=0):V=>[x,height(x)+h,laneZ(lane,x)+d]
    const bounds=[deckStart,up,down,deckEnd]
    const outer=lane.offset<0?-1:1
    // 소리천 구간은 두 방향 모두 난간이 수면과 보도의 경계를 보여 준다.
    const rail=art.brush(595,-243,'bare',32)
    for(const side of [-1,1]){
      const shore=(x:number,h:number):V=>[x,h,laneZ(lane,x)-lane.offset+side*1.267]
      for(let i=0;i<12;i++){
        const x=585.75+i*1.53
        rail.beam(shore(x,.058),shore(x+1.53,.058),.125,.151,0x32807b)
        rail.beam(shore(x,.431),shore(x+1.53,.431),.055,.066,0x487268)
        rail.beam(shore(x,.743),shore(x+1.53,.743),.112,.102,0x2a6561)
        rail.beam(shore(x,.773),shore(x+1.53,.773),.11,.057,0xc69150)
        for(const dx of i===11?[0,.765,1.53]:[0,.765]){
          const [u,,v]=shore(x+dx,0)
          rail.box(u,.368,v,.083,.772,.083,0x467678)
          if(dx!==.765)rail.box(u,.79,v,.135,.107,.135,0xf0dbb2)
        }
      }
    }
    // 면이 완전히 이어지는 세 경사 구간. 아래 철로에는 지상 진입로를 두지 않는다.
    for(let j=0;j<3;j++){
      const lo=bounds[j],hi=bounds[j+1],n=Math.ceil((hi-lo)/1.65),step=(hi-lo)/n
      for(let k=0;k<n;k++){
        const a=lo+k*step,b=a+step
        const band=(from:number,to:number,h:number,c:number,paint=p)=>
          paint.quad(at(a,to,h),at(b,to,h),at(b,from,h),at(a,from,h),c)
        band(-deckHalf,deckHalf,-.001,0xf3dcb3,tiles)
        for(const side of [-1,1]){
          const d=side*deckHalf
          p.quad(at(a,d),at(b,d),at(b,d,-.44),at(a,d,-.44),0x789599,undefined,[0xe3d9c1,0xe3d9c1,0x486373,0x486373])
          p.beam(at(a,d,-.298),at(b,d,-.298),.068,.101,0x247975)
          band(d-.076,d+.076,.003,0xe7d5b5)
          band(d-side*.258-.036,d-side*.258+.036,.004,0xce844a)
          p.beam(at(a,d,.051),at(b,d,.051),.127,.112,0x548383)
          p.beam(at(a,d,.777),at(b,d,.777),.105,.094,0x2b6769)
          p.beam(at(a,d,.803),at(b,d,.803),.114,.055,0xd09858)
          p.beam(at(a,d,.417),at(b,d,.417),.046,.052,0x377b78)
          for(const t of [0,.5]){
            const [x,y,z]=at(a+step*t,d)
            p.box(x,y+.395,z,t?.048:.093,.792,t?.049:.094,t?0x40736e:0x437477)
            if(!t)p.box(x,y+.833,z,.134,.085,.131,0xf7dfb5)
          }
        }
        // 3D 경사면 위의 얇은 미끄럼 방지 띠.
        if(j!==1)for(let r=0;r<4;r++){
          const x=a+r*step/4
          p.quad(at(x,.87,.003),at(x+.035,.87,.003),at(x+.035,-.87,.003),at(x,-.87,.003),0xcfad83)
        }
      }
    }
    // 기둥은 난간 바로 아래, 철로 경계 밖에 붙인다. 지나갈 수 있는 동선에 장식물을 놓지 않는다.
    for(const x of [623.38,634.2]){
      const h=height(x),z=laneZ(lane,x)+outer*.82
      p.box(x,(h-.34)/2,z,.768,h-.24,.452,0xa8b9b4,0x66767b)
      p.box(x,h-.426,z,.982,.252,.654,0xe6dcc5)
    }
    for(const x of [deckStart,deckEnd]){
      for(const side of [-1,1]){
        const z=laneZ(lane,x)+side*deckHalf
        p.box(x,.463,z,.212,.953,.19,0x296665)
        p.box(x,.952,z,.246,.097,.218,0xf4ce87)
      }
    }
  }
}
