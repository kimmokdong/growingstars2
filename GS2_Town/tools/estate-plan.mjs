// 시설 위치는 단지 필지와 게임 보행면을 이용한 창작 배치다. 원본 건물과 교사 수정본은 바꾸지 않는다.
import {inside,random} from '../src/town/map.ts'
const parcels=[302749884,302749880,642080937,564595279,302749886,641490970,641490971,565695378,564591167,641490964,302749950,468607509]
const sizes={entry:[6.6,3.6],garage:[5,4.3],court:[4,3.4],swings:[3.95,3.1],charging:[4,4],parcel:[1.75,1.48],recycle:[2.95,1.61],bikes:[3.2,2]}
export function estatePlan({data,taken,walk,margins,zones,items,types}){
 const result=[]
 const free=(x,z,r)=>walk.walkable(x,z,r)&&!walk.preferred.contains(x,z,r+.36)&&!margins.contains(x,z,r)&&!taken.contains(x,z,r)
 for(const [i,id] of parcels.entries()){
  const f=data.features.find(q=>q.id===id&&q.layer==='parcel')
  const [l,t,r,b]=f.bounds
  const town=['한울마을','해솔마을','하이파크시티'][i-9]||'한빛마을',n=i>=9?(i===11?1:7):i+1
  const group=['Hanul','Haesol','Highpark'][i-9]||String(n)
  const lots=[]
  const buildings=data.features.filter(q=>q.kind==='apartments'&&inside(f.xy,...q.xy[0]))
  const candidates=[]
  for(let x=Math.ceil(l);x<r;x+=2)for(let z=Math.ceil(t);z<b;z+=2){
   if((x>57&&x<210&&z> -168&&z<18)||!inside(f.xy,x,z)||!free(x,z,1.55))continue
   const road=[9,16,28,48].find(d=>walk.solid.road.contains(x,z,d))??95
   const path=[4,7,12,19].find(d=>walk.preferred.contains(x,z,d))??31
   candidates.push({x,z,road,path})
  }
  // 정문은 외곽 차도 가까이, 주민 시설은 중정과 산책로 근처에 묶는다.
  let hub=[(l+r)/2,(t+b)/2]
  function lot(kind,target=hub){
   const [w,d]=sizes[kind],gate=kind==='entry'
   let best,score=Infinity
   for(const {x,z,road,path} of candidates){
    const dist=Math.hypot(x-target[0],z-target[1])
    const s=path*1.9+(gate?road*6+dist*.29:dist)+Math.sin(x*.32+z*.47)*1.7
    if(s>=score||!free(x,z,d+.06))continue
    let ok=true
    for(const dx of [0,w*.51,-w*.51,w-.56,.56-w]){
     if(!ok)break
     for(const dz of [0,d-.55,.55-d])if(!inside(f.xy,x+dx,z+dz)||!free(x+dx,z+dz,Math.max(.98,Math.min(w,d)*.54))){ok=false;break}
    }
    if(!ok||!free(x,z+d+.52,.83))continue
    best=[x,z];score=s
   }
   if(!best)return
   const [x,z]=best
   taken.polygon([[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]],.58)
   lots.push([kind,x,z,w,d])
   return best
  }
  const door=n===8?[83,-100]:lot('entry')
  const center=lot('court')
  if(center)hub=center
  lot('swings')
  lot('garage',door)
  lot('charging',door)
  lot('bikes')
  lot('recycle',door)
  lot('parcel')
  // 동 사이에 띄엄띄엄 작은 마당을 더 만든다.
  let j=0
  for(const a of buildings.sort((a,b)=>a.id-b.id)){
   const [x,z]=a.xy[0]
   if(lots.some(([,u,v])=>Math.hypot(u-x,v-z)<44))continue
   const type=['bikes','parcel','court','charging','swings','recycle'][j++%6]
   lot(type,[x,z])
  }
  const name=town+' '+n+'단지'
  for(const [kind,suffix,label] of [['court','','등나무 마당'],['entry','In','정문'],['bikes','Bike','자전거 보관소']]){
   const pos=lots.find(a=>a[0]===kind)
   if(!pos)continue
   zones['envBlock'+group+suffix]=[name+' · '+label,pos[1],pos[2]+pos[4]-.39]
  }
  console.log(name,buildings.length,lots.length,lots.slice(0,8).map(a=>a[0]).join(' '))
  // 맨 잔디 위에 시설만 놓이지 않도록 보도 가까운 방향에 마당 진입로와 녹지를 잇는다.
  const links=[],rng=random(id)
  const paths=[]
  for(const f of data.features){
   if(f.layer!=='path'||f.restricted||f.bridge)continue
   for(let j=1;j<f.xy.length;j++){
    const [x,z]=f.xy[j-1],[u,v]=f.xy[j]
    if(Math.max(x,u)<l-8||Math.min(x,u)>r+8||Math.max(z,v)<t-8||Math.min(z,v)>b+8)continue
    paths.push([x,z,u-x,v-z])
   }
  }
  const block=(x,z)=>lots.some(([,a,b,w,d])=>Math.abs(x-a)<w-.6&&Math.abs(z-b)<d-.8)
  for(const [k,x,z,w,d] of lots){
   let best=36,link
   for(const [a,b,dx,dz] of paths){
    const h=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    const u=a+dx*h,v=b+dz*h
    for(const [sx,sz] of [[x,z+d-.26],[x+w-.22,z+d-.59],[x-w+.22,z+d-.59],[x,z-d+.23]]){
     const len=Math.hypot(u-sx,v-sz)
     if(len>best||len<.5)continue
     let clear=true
     for(let j=.25;j<len;j+=.68){
      const X=sx+(u-sx)*j/len,Z=sz+(v-sz)*j/len
      if(!walk.walkable(X,Z,.8)||block(X,Z)){clear=false;break}
     }
     if(clear){best=len;link=[sx,sz,+u.toFixed(2),+v.toFixed(2),k==='garage'?3.8:1.68]}
    }
   }
   if(link){
    const [x,z,u,v,w]=link
    links.push(link);taken.segment([x,z],[u,v],w/2+.23)
   }
  }
  function plant(k,a,b,s){
   const x=+a.toFixed(2),z=+b.toFixed(2),r=s*types[k][2]
   if(!free(x,z,r)||!inside(f.xy,x,z)||x>65&&x<203&&z> -164&&z<12)return
   taken.dot(x,z,r*.87)
   items.push(['yard-'+k+'-'+Math.round(x*100)+'_'+Math.round(z*100),k,x,z,Math.round(360*rng()),+s.toFixed(2),false])
   return true
  }
  for(const [,x,z,w,d] of lots){
   for(const side of [-1,1]){
    const u=x+side*(w+2.2),v=z-d+1
    plant(side===-1?'pine':n%3?'oak':'cherry',u,v,1.25)
    for(let j=0;j<6;j++)plant(j%3===1?'hydrangea':j===0?'stone':'border',x+side*(w+1.01+.21*Math.sin(j)),z-d+.41+1.28*j,.83)
   }
  }
  for(let a=l;a<r;a+=13)for(let c=t;c<b;c+=13){
   const x=a+rng()*12,z=c+rng()*12
   if(!plant(rng()<.4?'pine':rng()>.53?'cherry':'oak',x,z,.92+.42*rng()))continue
   const angle=rng()*6.28
   for(let j=0;j<4;j++){
    const h=angle+j*.68
    plant(['stone','border','hydrangea','hydrangea'][j],x+2.15*Math.cos(h),z+2.15*Math.sin(h),.83)
   }
  }
  result.push({town,n,lots,links})
 }
 return result
}
