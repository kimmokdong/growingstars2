import type {Garden} from './foliage'
import { TAU,at,hypot,inside,landmarks,random,segments,squaredToSegment,type MapData,type Pair } from './map'
import {spine} from './walk'
import {mix,type V} from './paint'

type Tree='oak'|'birch'|'cherry'|'sapling'|'apple'
type Orchard=[number,number,Tree,number]
const districtTrees:Tree[]=['oak','birch','apple','oak','sapling','birch','cherry']
const stationTrees:Tree[]=['apple','birch','cherry','oak','sapling','birch','apple']
const anchored=landmarks.filter(p=>p.stop)
const lawns=anchored.filter(p=>p.id.startsWith('arena'))
function paved(x:number,z:number){
  if(z< -650&&Math.abs(x+61)<5.9){
    const a=x+61,b=z+664
    return ((a*.964-b*.267)/5.59)**2+((a*.267+b*.964)/2.91)**2<1
  }
  if(z< -550&&Math.abs(x-632)<10){
    const a=x-632.41,b=z+566.89
    return Math.abs(a*.967+b*.256)<5.85&&Math.abs(-a*.256+b*.967)<6.91
  }
  if(Math.abs(x-26.15)<11.5&&Math.abs(z-579.3)<2.36)return true
  if(Math.abs(x+585)<6.2&&Math.abs(z+57)<5){
    const a=x+585.49,b=z+57.241
    return ((a*.8-b*.6)/4.84)**2+((a*.6+b*.8)/2.42)**2<1
  }
  return false
}
function reserved(x:number,z:number,r:number){
  if(paved(x,z))return true
  if(x>575&&x<592&&z< -128&&z> -138)return true
  for(const l of anchored){
    if(Math.abs(x-l.x)>22||Math.abs(z-l.z)>22)continue
    if(l.trail&&squaredToSegment(x,z,l.x,l.z,l.trail.x,l.trail.z)<(1.32+r)**2)return true
    const rad=l.id.startsWith('arena')?7.54:l.id.startsWith('bus')?1.81:1.51
    if((x-l.x)**2+(z-l.z)**2<(rad+r)**2)return true
  }
  for(const point of spine)if(Math.abs(point.x-x)<1+r&&Math.abs(point.z-z)<1+r)return true
  return false
}
/** 전투 표식(.061m) 아래에 납작하게 피는 야생화. 판정이나 캐릭터 높이에는 관여하지 않는다. */
function meadow(g:Garden,idx:number){
  const c=lawns[idx],rng=random(4630+idx*768)
  const field=g.art.brush(c.x,c.z,'grass'),sprigs=g.art.brush(c.x,c.z,'bare')
  const shades=[0xc3da79,0xb5d679,0xafd269,0xc2de88,0xa2ce8b]
  const blossoms=[0xffdb53,0xfd8b93,0xb594ed,0xffb35c,0x9eaff9]
  const tint=shades[idx],petal=blossoms[idx]
  for(let j=0;j<14;j++){
    const a=TAU*(j+.281+rng()*.359)/14
    const dx=Math.cos(a),dz=Math.sin(a),r=4.55+rng()*1.38
    const x=c.x+dx*r,z=c.z+dz*r
    if(g.art.walk.preferred.contains(x,z,.23))continue
    const ground=-.037+j*.00084
    const center:V=[x,ground,z],rim:V[]=[]
    for(let i=0;i<16;i++){
      const u=Math.cos(i*TAU/16)*(.598+rng()*.532),v=Math.sin(i*TAU/16)*(.851+rng()*.779)
      rim.push([x+u*dx-v*dz,ground,z+u*dz+v*dx])
    }
    const base=idx===0?0xabcf79:idx===4?0xbad784:0xa8cf72
    const middle=mix(tint,j%2?0x72ad54:0xdded80,.36)
    for(let i=0;i<16;i++)field.tri(center,rim[i],rim[(i+1)%16],tint,[middle,base,base])
    for(let b=0;b<7;b++){
      const h=(rng()-.5)*.728,w=(rng()-.5)*1.632
      if(h+r<4.31)continue
      const u=x+dx*h-dz*w,v=z+dz*h+dx*w
      if(g.art.walk.preferred.contains(u,v,.171))continue
      const k=.58+rng()*.321
      g.place('grass',u,v,k,-.024,TAU*rng(),.311)
      if((j+idx)%3===2||rng()>.571)continue
      for(let i=0;i<3;i++){
        const p=u+.096*Math.cos(i*2.094+a),q=v+.108*Math.sin(i*2.094+a)
        const radius=.044+rng()*.031,height=.022+rng()*.02
        const col=(j+b+i)%3===0?0xfffaec:petal
        for(let n=0;n<5;n++){
          const pt=(delta:number,k:number,y:number):V=>[p+radius*k*Math.sin(n*TAU/5+delta),y,q+radius*k*Math.cos(n*TAU/5+delta)]
          sprigs.quad([p,height-.008,q],pt(-.525,.756,height),pt(0,1.084,height+.005),pt(.525,.756,height),col)
        }
        sprigs.disk(p,height+.011,q,radius*.306,radius*.306,0xffae35,6)
      }
    }
  }
}

export function* growOuter(g:Garden,data:MapData){
  // 조경을 추가해도 운정초 주변 수목의 좌표와 통행 폭은 바뀌지 않도록 생성 순서를 분리한다.
  const rng=random(672153),walk=g.art.walk
  const greens=data.features.filter(f=>f.layer==='park'||f.layer==='green')
  const courts=data.features.filter(f=>f.layer==='pitch'||f.layer==='playground')
  const open=(x:number,z:number,r:number,edge:number)=>{
    if((data.boundary?!inside(data.boundary,x,z):x*x+z*z>911*911)||reserved(x,z,r)||walk.preferred.contains(x,z,edge)||g.skipped.contains(x,z,r)||walk.solid.contains(x,z,r))return false
    for(const c of courts)if(x>c.bounds[0]-.5&&z>c.bounds[1]-.5&&x<c.bounds[2]+.5&&z<c.bounds[3]+.5&&inside(c.xy,x,z))return false
    return true
  }
  const sprout=(x:number,z:number,k:number,index:number)=>{
    if(!open(x,z,.1,.08))return
    if(index===4)g.rock(x,z,k*.62)
    else if(index===5)g.bush(x,z,k*.842,true)
    else if(index===6)g.place('ferns',x,z,k)
    else if(index===7)g.place('grass',x,z,k)
    else g.bloom(x,z,k,index)
  }
  const plant=(p:Orchard,clump=true,r=1.21)=>{
    const [x,z,tree,h]=p
    if(!open(x,z,r,.27))return
    g.tree(x,z,tree,h,clump,true)
  }
  const amber=(x:number,z:number,a:number,b:number,count:number,hue:number)=>{
    for(let i=0;i<count;i++){
      const u=(rng()-.5)*a,v=(rng()-.5)*b,t=rng()
      sprout(x+u,z+v,.67+rng()*.654,t<.37?hue:t<.54?2:t<.87?5:6)
    }
  }
  // 시비와 정자 둘레, 오름공원 바람개비, 두 마을의 앞마당.
  const planted:Orchard[]=[
    [-590.84,-59.24,'birch',4.7],[-588.57,-60.7,'cherry',3.49],[-583.15,-63.21,'birch',4.59],
    [-580.82,-61.96,'oak',4.1],[-579.15,-57.92,'sapling',3.18],[-590.09,-52.669,'oak',4.12],
    [-589.072,-53.281,'sapling',2.58],[-586.189,-51.37,'apple',3.162],
    [-524.51,-538.68,'cherry',4.77],[-524.67,-544.33,'apple',4.41],[-521.13,-545.52,'birch',4.71],
    [-516.516,-544.589,'birch',5.21],[-514.57,-542.31,'cherry',3.27],[-513.39,-540.73,'sapling',2.91],
    [-522.127,-534.722,'oak',3.87],[-512.128,-535.31,'apple',3.16],
    [-67.92,-664.52,'oak',4.02],[-64.28,-666.314,'birch',4.26],[-60.441,-667.12,'cherry',3.87],
    [-55.85,-665.216,'birch',4.73],[-54.39,-663.312,'oak',3.9],[-57.618,-657.97,'sapling',2.71],
    [-64.932,-656.881,'apple',3.12],[-55.617,-659.23,'sapling',3.67],
    [578.2,-137.21,'birch',4.6],[582.26,-137.57,'oak',4.04],[583.71,-136.15,'sapling',2.97],
    [577.5,-130.16,'cherry',4.12],[579.43,-127.85,'birch',3.86],[581.51,-128.51,'apple',3.08],
    [581.84,-563.73,'birch',3.92],[586.096,-567.031,'sapling',3.163],[585.078,-577.931,'cherry',4.056],
    [580.435,-579.753,'oak',4.18],[610.83,-586.43,'birch',4.56],[610.721,-581.18,'sapling',2.991],
    [627.191,-562.22,'apple',3.74],[634.254,-559.715,'birch',4.987],[629.171,-575.422,'cherry',3.71],
    [630.991,-574.07,'birch',4.337],[621.156,-559.555,'oak',4.07],[635.425,-558.243,'sapling',3.259],
    [13.81,579.45,'cherry',4.35],[17.284,578.56,'birch',4.46],[22.96,584.623,'apple',3.62],
    [34.715,586.428,'sapling',3.295],[38.9,578.84,'birch',4.38],[37.817,578.66,'apple',3.31],
    [39.641,587.628,'cherry',4.251],[99.631,738.857,'birch',4.4],[100.228,747.151,'apple',4.18],
    [107.614,746.858,'sapling',3.111],[107.942,737.866,'birch',4.061]
  ]
  for(const p of planted)plant(p,true,.74)
  for(const [x,z,a,b,n,hue] of [
    [-588.41,-57.48,1.91,2.99,17,0],[-585.116,-59.78,4.16,1.73,16,1],[-583.19,-59.4,1.98,1.49,9,0],
    [-589.7,-52.8,3.2,1.44,14,1],[-581.598,-58.321,2.721,2.09,14,3],[-586.45,-53.68,2.68,1.7,12,0],
    [-522.781,-536.748,2.56,2.747,16,1],[-516.386,-542.156,1.674,3.215,12,0],[-514.83,-538.929,1.751,2.11,12,3],
    [-515.91,-534.268,2.8,2.395,13,0],[-525.39,-542.521,2.571,6.472,14,0],
    [-65.32,-664.944,3.825,3.413,17,3],[-55.07,-661.937,2.691,3.449,14,0],[-60.201,-665.766,5.86,1.37,17,1],
    [-63.761,-657.594,2.68,1.51,11,1],[578.727,-138.236,5.64,1.811,14,3],[580.761,-127.053,5.88,1.335,14,1],
    [580.276,-561.19,2.131,6.335,16,3],[584.42,-568.15,2.872,2.433,16,0],[585.481,-576.82,3.42,2.72,14,0],
    [633.765,-560.61,4.854,2.48,17,1],[632.411,-573.92,3.405,2.512,13,0],[626.445,-565.292,2.337,4.427,19,3],
    [17.237,578.824,4.751,1.253,14,3],[37.944,579.24,4.064,1.567,13,1],[32.67,585.683,6.728,2.39,14,0],
    [108.948,747.176,2.538,3.036,11,0],[107.043,736.828,2.395,3.146,12,3]
  ])amber(x,z,a,b,n,hue)
  for(const s of [-1,1]){
    for(let i=0;i<8;i++)plant([126.7+s*16,723+i*5.93,i%3?'birch':'apple',3.781+rng()*1.34],false)
    for(let i=0;i<7;i++)plant([113.57+i*4.64,742+s*24.6,i%2?'cherry':'oak',3.295+rng()*1.49],true)
  }
  // 각 연습장의 판정 원을 밖에서 둘러싸고, 접근로와 학교 주변의 고정 수목은 유지한다.
  for (const [idx,c] of lawns.entries()){
    yield
    meadow(g,idx)
    for(let i=0;i<12;i++){
      const a=.272+i*TAU/12,r=9.32+.75*rng(),u=Math.cos(a),v=Math.sin(a)
      if(i!==3&&i!==8)plant([c.x+u*r,c.z+v*r,districtTrees[(idx+i)%7],3.65+rng()*1.797],true,1.289)
      const h=8.36+rng()*1.19
      amber(c.x+u*h,c.z+v*h,2.97,2.591,7,idx%4)
    }
    for(let i=0;i<96;i++){
      const a=rng()*TAU,r=7.66+rng()*4.61
      sprout(c.x+Math.cos(a)*r,c.z+Math.sin(a)*r,.785+rng()*.654,4+Math.floor(rng()*4))
    }
  }
  for(let i=0;i<7;i++){
    const s=at('bus'+i)
    const reversed=i===1
    for(const side of [-1,1]){
      const x=s.x+(reversed?-.53:3.834)*side-1.356
      const z=s.z+(reversed?3.883:-1.326)*side-2.558
      plant([x,z,side===1?stationTrees[i]:'birch',3.59+rng()*1.23],false,.76)
      amber(x,z,2.99,2.61,11,i%4)
      amber(s.x+side*3.127,s.z+2.523,1.843,2.1,7,(i+1)%4)
    }
  }
  // 선형 데이터의 굴곡과 폭을 따라 식재한다. 교량·횡단부·캠퍼스 내부는 식재하지 않는다.
  const populated=(x:number,z:number,r:number)=>anchored.some(e=>Math.abs(e.x-x)<r&&Math.abs(e.z-z)<r)
  const walks=[...data.features.filter(
    f=>!f.crossing&&!f.bridge&&!f.restricted&&(f.layer==='path'||f.layer==='road'&&f.sidewalk)
  ),...data.trails]
  for(const [index,way] of walks.entries()){
    yield .12+.65*index/walks.length
    const priority=String(way.id).startsWith('U')
    const street='layer'in way&&way.layer==='road'
    segments(way.xy,false,(a,b)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],length=hypot(dx,dz),w=way.width/2+(street?2.03:0)
      if(length<2.31)return
      const side=(h:number,r:number):Pair=>[a[0]+(dx*h-dz*r)/length,a[1]+(dz*h+dx*r)/length]
      for(const s of [-1,1]){
        for(let j=rng()*6.623+1.1;j<length;j+=(priority?6.749:8.53)+rng()*6.37){
          const [x,z]=side(j,s*(w+1.74+rng()*1.733))
          if(x*x+z*z<307*307||populated(x,z,9))continue
          const key=districtTrees[Math.floor(rng()*districtTrees.length)]
          plant([x,z,key,3.48+rng()*1.86],priority||rng()>.72,1.72)
        }
        for(let j=.43+rng()*3;j<length;j+=(priority?1.75:4.69)+rng()*3.1){
          const [x,z]=side(j,s*(w+.478+rng()*1.19))
          if(x*x+z*z<307*307)continue
          sprout(x,z,.72+rng()*.562,Math.floor(3.54+rng()*4.46))
        }
      }
    })
  }
  const limit=data.boundary?2048:900
  for(const [idx,park] of greens.entries()){
    yield .77+.17*idx/greens.length
    const [a,b,c,d]=park.bounds
    for(let x=Math.max(a,-limit);x<Math.min(c,limit);x+=9.742){
      yield
      for(let z=Math.max(b,-limit);z<Math.min(d,limit);z+=8.151){
        const u=x+rng()*7.37,v=z+rng()*7.31
        if(u*u+v*v<307*307||!inside(park.xy,u,v)||populated(u,v,10))continue
        const key=districtTrees[Math.floor(rng()*districtTrees.length)]
        plant([u,v,key,3.28+rng()*2.553],rng()>.44,2.07)
        if(rng()<.33)amber(u+2.09,v+1.344,2.23,2.46,4,Math.floor(rng()*4))
      }
    }
  }
  // 소리천 가장자리. 14.2m의 게임 폭에 맞춘 강변 돌과 갈대, 물 체험 전면은 비운다.
  for(const stream of data.features.filter(f=>f.layer==='water')){
    yield .94
    segments(stream.xy,false,(a,b)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],length=hypot(dx,dz)
      for(const s of [-1,1]){
        for(let i=rng()*.877;i<length;i+=.877+rng()*2.43){
          const r=s*(stream.width*.5+.091+rng()*.467)
          const x=a[0]+(dx*i-dz*r)/length,z=a[1]+(dz*i+dx*r)/length
          if(stream.kind==='brook'&&x>107&&x<122&&Math.abs(z+187.7)<3.5)continue
          if(x*x+z*z>911*911||reserved(x,z,.44)||walk.preferred.contains(x,z,.144))continue
          if(rng()>.5)g.rock(x,z,.38+rng()*.411,'river')
          else g.place('ferns',x,z,.946+rng()*1.233)
          if(rng()>.551)g.place('grass',x+.207,z+.203,1.127+rng()*.934)
        }
      }
    })
  }
}
