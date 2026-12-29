import {civicBuilding,civicFront} from './civic'
import {parkFacade,parkHouse,publicPlaque} from './parkHouses'
import {detailPilot} from './map.ts'
import {roofDetails,roofing} from './roofscape'
import {stationEnd,stationRoof} from './railScenery'
import {apartmentApproach,apartmentTrim} from './apartments'
import * as THREE from 'three'
import {TownArt} from './art'
import {northView,quarterView} from './compass'
import {plazaWall} from './pilotStreet'
import {Wall,storefrontRow} from './buildings'
import {hypot,inside,segments,type Bounds,type Feature,type Pair,type Point} from './map'
import {mix,shade,sun} from './paint'
import {blockStyle,upperFront,windowLife} from './blockStyle'

type Front={a:Pair;b:Pair;feature:Feature;index:number;main:boolean}
type Chunk={signs?:TownArt['hangingSigns'];faces:Front[];bounds:Bounds;group?:THREE.Group;distance:number}
const hues=[0xcc7650,0x467e87,0x789f91,0xd79064,0x707e94,0xf0bb62,0xa86772]
const tints=[0xede6d9,0xf0ebcf,0xd7e7e3,0xefd9b9,0xe1e9dc]
const stone=0x988673,ivory=0xfff5de
const accent=(b:Feature)=>b.kind==='school'?0xc9644d:b.kind==='library'?0x488880:b.kind==='train_station'?0x336498:hues[Math.abs(b.id)%hues.length]
const excluded=(b:Feature)=>[603742883,645296328].includes(b.id)
const seam=(b:Feature,a:Pair,d:Pair)=>b.member&&a[0]===d[0]&&a[1]===d[1]

/** 먼 건물도 실제 벽 길이와 층수가 맞도록 창의 반복 횟수를 다르게 한다. */
function shell(art:TownArt,wall:Front) {
  const {feature:b,a,b:d,index:i}=wall
  const w=new Wall(art,a,d),h=b.height,story=h/b.levels
  const apt=b.kind==='apartments',station=b.kind==='train_station'
  if(art.data.boundary&&station&&b.id===603742883&&(i===12||i===25))return stationEnd(w,h)
  const brick=['school','library','church','kindergarten'].includes(b.kind)
  const style=blockStyle(b)
  const local=!!art.data.boundary&&(style.home||style.shop)&&!civicFront(b,i)
  const accentColor=local?style.ink:accent(b)
  const color=local?style.wall:station?0xd0deda:brick?0xf8e8d3:tints[(Math.abs(b.id)+i%3)%tints.length]
  const tint=brick?0xffdec1:color
  const material=art.brush(w.x,w.z,brick?'masonry':'stonework',52)
  const width=w.width
  const u=width*.5,s=width/2.38,t=h/2.38
  material.quad(w.at(-u,-.055,0),w.at(u,-.055,0),w.at(u,h,0),w.at(-u,h,0),tint,
    [[0,0],[s,0],[s,t],[0,t]],[shade(tint,.157),shade(tint,.157),tint,tint])
  if(width<1.1)return
  const top=h-.48
  const first=Math.min(b.plaza?3.59:story*.95,h)
  const bay=Math.max(1,Math.round(width/(apt?3.43:3.82)))
  const col=(i+Math.abs(b.id)%4)%4*.25,row=(i+Math.abs(b.id)%2)%2*.5
  if(width>2.21&&top>first+.56&&!['warehouse','church'].includes(b.kind)){
    const [x,z]=w.xy(0,.028)
    const over=art.brush(x,z,'windows',55)
    const c=station?0xafd2e5:local?sun(color,.27):apt?sun(color,.43):brick?0xffe7cc:0xe6dfd2
    const v=row+(b.levels-1)*.5
    over.panel(x,(first+top)/2,z,width-.29,top-first,w.yaw,c,[[col,row],[col+bay/4,row],[col+bay/4,v],[col,v]])
    if(local)upperFront(w,b,i,bay,first,top)
  }
  if(width>2){
    w.panel(0,.164,.042,width,.335,shade(color,.22))
    w.panel(0,h-.334,.06,width,.499,accentColor)
    w.panel(0,h-.038,.081,width,.11,ivory)
    if(apt&&i%3===0&&width>6){
      w.panel(-u+width*.14,h/2,.064,Math.min(1.34,width*.084),h-.37,accentColor)
      w.panel(-u+width*.179,h/2,.075,.085,h-.38,ivory)
      if(b.levels>5)w.panel(0,h-story*3-.01,.075,width,.24,accentColor)
    }
    if(brick&&width>3.7){
      for(let j=1;j<b.levels;j++)w.panel(0,j*story-.1,.055,width,.31,accentColor)
    }
    if(width>3){
      const slots=Math.max(1,Math.round(width/4.72))
      const cell=width/slots
      for(let n=0;n<slots;n++){
        const u=cell*(n+.5)-width/2,door=wall.main&&n===Math.floor(slots/2)
        if(apt&&door&&cell>=3.1)apartmentApproach(w,u,cell)
        const size=Math.min(3.87,cell-.67)
        if(size<.48)continue
        const y=door?1.22:Math.min(1.61,first*.53),height=door?2.34:Math.min(1.69,first*.53)
        w.glass(u,y,.061,size,height,n+i,station?0x9abedc:0xe8eeea)
        if(local&&door&&cell>=3.1&&apt){
          const length=Math.min(4.45,cell-.13)
          w.box(u,Math.min(2.84,story-.06)-.175,.516,length,.298,1.095,accentColor,shade(accentColor,.34))
          w.panel(u,Math.min(2.84,story-.06)-.102,1.07,length,.075,ivory)
        }
      }
    }
  }
}

/** 카메라에 닿을 때만 만드는 창턱, 문손잡이, 난간, 상가 차양. 충돌은 고정 외곽을 사용한다. */
function nearFront(art:TownArt,front:Front){
  const {feature:b,index:i}=front
  if(art.data.boundary&&b.id===603742883&&(i===12||i===25))return
  const w=new Wall(art,front.a,front.b),width=w.width
  const style=blockStyle(b)
  const c=art.data.boundary&&(style.home||style.shop)?style.ink:accent(b),h=b.height/b.levels
  if(width<1.36)return
  if(art.data.boundary&&!b.plaza&&civicFront(b,i))return
  if(b.plaza){plazaWall(w,b,i);return}
  if(storefrontRow(w,b,i))return
  w.box(0,.163,.07,width,.339,.15,0xb2a899,0x907b67)
  w.box(0,.347,.079,width+.04,.051,.18,0xeadac2)
  w.box(0,h-.23,.098,width,.202,.207,c)
  w.box(0,h-.105,.107,width,.087,.257,ivory)
  if(width<3)return
  const slots=Math.max(1,Math.round(width/4.72))
  const cell=width/slots
  const first=Math.min(h*.95,b.height)
  if(art.data.boundary&&style.home){
    const bays=Math.max(1,Math.round(width/(b.kind==='apartments'?3.43:3.82)))
    upperFront(w,b,i,bays,first,b.height-.48,'detail')
  }
  for(let n=0;n<slots;n++){
    const u=cell*(n+.5)-width/2,door=front.main&&n===Math.floor(slots/2)
    const size=Math.min(3.87,cell-.67)
    if(door&&b.kind==='apartments'&&cell>=3.1){apartmentTrim(w,b,i)}
    else if(door){
      w.mat(u,.815,size*.797,.576,mix(c,0x44576a,.64))
      w.panel(u,1.21,.072,size+.22,2.42,0x335260)
      w.box(u,1.221,.129,.064,2.312,.112,0x90a0a2)
      for(const s of [-1,1]){
        w.glass(u+s*size*.249,1.251,.087,size*.47,2.126,n+i+1)
        w.box(u+s*.079,1.062,.138,.043,.54,.1,0xffda91)
        w.panel(u+s*size*.252,1.386,.097,size*.372,.036,ivory)
        w.panel(u+s*size*.252,1.345,.097,size*.372,.018,c)
        w.box(u+s*(size*.5+.084),1.285,.113,.145,2.554,.229,0xdcc19f)
        w.box(u+s*(size*.5+.073),1.729,.231,.105,.336,.059,0xffebaf)
      }
      w.box(u,2.434,.455,size+.593,.156,.968,c)
      w.box(u,2.536,.455,size+.64,.06,1.05,sun(c,.37))
      w.box(u,.047,.224,size+.26,.092,.49,0xbaa48b)
      if(b.number){
        const tag=b.number.endsWith('동')?b.number:b.number+'동'
        w.box(u,2.576,.919,size*.6,.482,.123,0x425969)
        w.text(tag,u,2.588,.988,Math.min(1.14,size*.54),.335,ivory)
      }
    }else{
      const y=Math.min(1.61,first*.53),height=Math.min(1.69,first*.53)
      for(const s of [-1,1])w.box(u+s*size*.5,y,.085,.09,height+.115,.151,ivory)
      w.box(u,y,.092,.056,height,.107,0x465c60)
      w.box(u,y+height*.18,.108,size,.054,.084,0x435c67)
      w.box(u,y-height*.5-.051,.121,size+.297,.13,.279,0xb69578)
      w.box(u,y-height*.5+.013,.142,size+.347,.051,.338,ivory)
      if(art.data.boundary)windowLife(w,b,i,n,u,y-height*.5,size)
      if(b.kind==='apartments'&&i%2===0){
        w.box(u,y-.129,.246,size+.17,.047,.054,0x495d60)
        for(let j=0;j<=10;j++)w.box(u+(j*.1-.5)*size,y-.536,.232,.022,.79,.023,0x4e6b70)
      }
    }
  }
}

/** 도보 중 가까워지는 입면을 구역별로 캐시한다. 멀어지면 정밀 메시만 회수한다. */
function nearby(art:TownArt,lots:Chunk[]){
  const active=new Set<Chunk>()
  let x=Infinity,z=Infinity,range=0,previousSide=0,previousX=0
  const retire=(lot:Chunk)=>{
    if(!lot.group)return
    lot.group.removeFromParent()
    lot.group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()})
    lot.group.clear()
    if(lot.signs?.length){
      for(const sign of lot.signs){
        const i=art.hangingSigns.indexOf(sign)
        if(i>=0)art.hangingSigns.splice(i,1)
      }
      lot.signs=undefined
    }
    lot.group=undefined
    active.delete(lot)
  }
  const assemble=(lot:Chunk)=>{
    if(lot.group)return
    const detail=new TownArt(art.data,art.walk,true,art)
    detail.architecture=true
    for(const front of lot.faces){detail.footprint(front.feature);nearFront(detail,front)}
    detail.bake()
    // 간판과 실루엣 검사를 같은 수명으로 관리한다. 보행 충돌은 추가하지 않는다.
    lot.signs=detail.hangingSigns
    art.hangingSigns.push(...lot.signs)
    detail.root.name='주변 건물 가까운 층'
    detail.root.userData.fronts=true
    lot.group=detail.root
    art.root.add(detail.root)
    active.add(lot)
  }
  let warm:Chunk[]=[]
  let frame:THREE.Frustum|undefined
  const box=new THREE.Box3()
  let lastAssembly=-1
  art.animators.push((time,p:Point,view)=>{
    if(art.inspection){
      if(frame===art.inspection)return
      frame=art.inspection;warm=[]
      for(const lot of lots){
        const [a,b,c,d]=lot.bounds
        box.min.set(a-6,-3,b-6);box.max.set(c+6,55,d+6)
        if(frame.intersectsBox(box)){
          assemble(lot)
          if(lot.group)lot.group.visible=true
        }else retire(lot)
      }
      return
    }
    if(frame){frame=undefined;range=0}
    // 고정 카메라에서는 높이에 상관없이 화면의 양옆에 완전히 벗어난 벽을 건너뛴다.
    // 돌출 간판·처마 6m와 카메라 추적 지연·다음 갱신까지의 걸음을 여백에 포함한다.
    const side=art.range<=1&&(view===northView||view===quarterView)
      ?Math.max(9.02,4.3*innerWidth/Math.max(1,innerHeight)+1.09)+8.5:Infinity
    if(hypot(x-p.x,z-p.z)>2.2||range!==art.range||side!==previousSide||view.x!==previousX){
      previousSide=side;previousX=view.x
      x=p.x;z=p.z;range=art.range;warm=[]
      for(const lot of lots){
        const [a,b,c,d]=lot.bounds
        const r=lot.distance=hypot(Math.max(0,a-x,x-c),Math.max(0,b-z,z-d))
        if(r>36){retire(lot);continue}
        const gap=Math.max((a-x)*view.z-(d-z)*view.x,(b-z)*view.x-(c-x)*view.z)-side
        if(gap>6){retire(lot);continue}
        if(lot.group)lot.group.visible=r<28&&range<2.3&&gap<=0
        if(range>=2.3||r>=28||gap>0)continue
        if(r<19.3)assemble(lot)
        else if(!lot.group)warm.push(lot)
      }
      warm.sort((a,b)=>b.distance-a.distance)
    }
    if(warm.length&&time-lastAssembly>.047){
      const next=warm.pop()!
      assemble(next)
      if(next.group)next.group.visible=next.distance<28
      lastAssembly=time
    }
  })
  if(import.meta.env.DEV)art.root.userData.detailStats=()=>({loaded:active.size,total:lots.length})
}

export function* makeDistrict(art:TownArt,features:Feature[]){
  const chunks=new Map<string,Chunk>()
  art.architecture=true
  for(const [idx,b] of features.entries()){
    if(b.layer!=='building')continue
    yield idx/features.length
    art.footprint(b)
    const contour=b.xy
    const house=detailPilot?parkHouse(b):undefined
    if(house){
      const ccw=contour.reduce((sum,[x,z],i)=>{
        const [u,v]=contour[(i+1)%contour.length]
        return sum+x*v-z*u
      },0)>0
      segments(contour,true,(a,d,i)=>{
        const w=ccw?new Wall(art,d,a):new Wall(art,a,d)
        w.skin(0,-.05,0,w.width,b.height-.12,house.wall,house.style==='books',shade(house.wall,.09),.13)
        if(w.width>2)w.shadow(0,-.29,w.width*.72,1.25)
        parkFacade(w,b,house,i)
      })
      continue
    }
    const [x,z]=contour[0]
    const tint=b.kind==='library'?0x7ea28b:b.kind==='train_station'?0x42789c:art.data.boundary?roofing(b):mix(0xb1beb3,0xb6af96,(Math.abs(b.id)%5)/5)
    art.brush(x,z,'roof',92).poly(contour,b.height,tint,b.holes)
    const roof=art.brush(x,z,'solid',80)
    const [x1,z1,x2,z2]=b.bounds
    const cx=(x1+x2)/2,cz=(z1+z2)/2
    if(art.data.boundary){
      roofDetails(art,b,b.height,tint,true)
      if(b.kind==='train_station'&&b.id===603742883)stationRoof(art,b.height)
    }
    else if(inside(contour,cx,cz)&&!b.holes&&Math.min(x2-x1,z2-z1)>9){
      roof.box(cx,b.height+.23,cz,3.78,.45,2.11,0xd2ccba)
      roof.box(cx,b.height+.493,cz,3.86,.12,2.17,0xe4e6d9)
      roof.box(cx,b.height+.569,cz,3.02,.088,1.5,0x83939b)
    }
    let sign=0,best=-1,id=-1
    segments(contour,true,(a,d,j)=>{
      sign+=a[0]*d[1]-d[0]*a[1]
      const length=hypot(a[0]-d[0],a[1]-d[1])
      if(length>best){best=length;id=j}
    })
    for(const path of [contour,...(b.holes??[])]){
      segments(path,true,(a,d,i)=>{
        if(hypot(a[0]-d[0],a[1]-d[1])<.14||seam(b,a,d))return
        const [u,v]=sign>0?[d,a]:[a,d]
        const front:Front={a:u,b:v,feature:b,index:path!==contour&&b.plaza?-1:i,main:i===id&&path===contour&&!excluded(b)}
        shell(art,front)
        if(detailPilot&&path===contour)publicPlaque(art,b,i,u,v)
        if(art.data.boundary&&path===contour&&civicFront(b,i))civicBuilding(new Wall(art,u,v),b)
        // 양 끝점의 중점을 기준으로 입면을 24m씩 묶는다.
        const key=Math.floor((a[0]+d[0])/48)+'/'+Math.floor((a[1]+d[1])/48)
        let lot=chunks.get(key)
        if(!lot){lot={faces:[],bounds:[a[0],a[1],a[0],a[1]],distance:Infinity};chunks.set(key,lot)}
        lot.faces.push(front)
        const q=lot.bounds
        q[0]=Math.min(q[0],a[0],d[0]);q[1]=Math.min(q[1],a[1],d[1])
        q[2]=Math.max(q[2],a[0],d[0]);q[3]=Math.max(q[3],a[1],d[1])
        if(hypot(d[0]-a[0],d[1]-a[1])>6){
          const yaw=Math.atan2(a[1]-d[1],d[0]-a[0])
          art.shadow((a[0]+d[0])*.5,(a[1]+d[1])*.5,hypot(d[0]-a[0],d[1]-a[1])*.825,1.14,yaw)
        }
      })
    }
  }
  art.footprint()
  art.architecture=false
  nearby(art,[...chunks.values()])
}
