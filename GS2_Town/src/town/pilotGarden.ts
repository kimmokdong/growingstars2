import type {Garden} from './foliage'
import {bench,lamp} from './street'
import {brookDeck,fullTown,environmentPilot,preset,type Pair} from './map'
import {shade,type V} from './paint'
import {Wall} from './buildings'
import {apartmentApproach} from './apartments'
import type {TownArt} from './art'
import type {Walking} from './walk'

/** 원래 현관 앞을 비우며 사용했던 조경 난수 순서도 보존한다. 실제 보행에는 새 현관을 쓴다. */
export function reserveOriginal(art:TownArt,planting:Walking){
 for(const b of art.data.planting??[]){
  if(b.layer!=='building'||b.kind!=='apartments')continue
  const pts=b.xy
  const reverse=pts.reduce((sum,[x,z],i)=>{
   const [u,v]=pts[(i+1)%pts.length]
   return sum+x*v-u*z
  },0)>0
  for(let i=1;i<pts.length;i+=2){
   const a=pts[i],d=pts[(i+1)%pts.length]
   const w=reverse?new Wall(art,d,a):new Wall(art,a,d)
   if(w.width<=7.1)continue
   const cell=w.width/Math.round(w.width/4.45)
   apartmentApproach(w,(cell-w.width)/2,cell,planting.preferred)
  }
 }
}

/** 검수용 보행 공간 연출. 시설의 실제 위치·배치를 뜻하지 않으며, 차도·횡단선·건물은 변경하지 않는다. */
export function pocketGarden(g:Garden){
 const art=g.art
 const tile=art.brush(105,-72,'tile',46),trim=art.brush(105,-72,'bare',38)
 const pebble=0xe0c5a0,milk=0xffedc8,iron=0x375768
 const path=(a:Pair,b:Pair,width:number,y:number)=>{
  tile.stripe(a,b,y,width,0xe6d5b9,.02)
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
  const edge=(p:Pair,n:number):Pair=>[p[0]+dz*n/len,p[1]-dx*n/len]
  for(const side of [-1,1]){
   const d=side*(width/2-.087)
   trim.stripe(edge(a,d),edge(b,d),y+.001,.154,0xbb906c)
   trim.stripe(edge(a,d*.93),edge(b,d*.93),y+.0012,.043,milk)
  }
  art.walk.preferred.segment(a,b,width*.43)
 }
 // 교문에서 오는 가로 보행로와 상가 앞, 815동과 814동 사이, 북쪽 보도까지 이어진다.
 path([94,-60.8],[133,-60.8],2.72,-.018)
 path([132,-60.6],[132,fullTown?-94.3:-91.2],2.56,-.015)
 path([99,-60.9],[99,fullTown?-94.3:-91.5],2.64,-.014)
 path([99,-79.85],[132,-79.85],2.72,-.011)
 for(const x of [99,132])for(const z of [-60.8,-79.85]){
  tile.disk(x,-.009,z,2.01,2.01,pebble,32)
  tile.disk(x,-.008,z,1.82,1.82,0xf0dbc2,32)
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4
   trim.floor(x+.66*Math.sin(a),-.006,z+.66*Math.cos(a),.19,.45,j%2?0xd7865a:0x448987,a+.78)
  }
 }
 const flowerBed=(x:number,z:number,n:number,vertical=false)=>{
  const yaw=vertical?Math.PI/2:0
  const p=art.brush(x,z,'solid',32)
  const len=n*.54
  p.box(x,.115,z,len,.27,.83,0xf1d2a5,yaw,0xbf875d)
  p.box(x,.25,z,len+.068,.1,.9,0xffe4b9,yaw)
  p.box(x,.31,z,len-.092,.045,.71,0x79503c,yaw)
  art.shadow(x,z,vertical?.56:len/2+.1,vertical?len/2+.1:.56)
  const pt=(u:number,v:number):Pair=>vertical?[x+v,z+u]:[x+u,z+v]
  art.walk.solid.segment(pt(.37-len/2,0),pt(len/2-.37,0),.4)
  for(let j=0;j<n;j++){
   const u=(j-(n-1)*.5)*.54
   const [a,b]=pt(u,0)
    if(environmentPilot){
     // 평소에도 쓰는 잎과 꽃 모델을 얹어 꽃잎, 줄기, 계절색을 유지한다.
     g.place('low',a,b,.62,.321,j*1.57,.64)
     for(let k=-1;k<=1;k++){
      const [ax,az]=pt(u+k*.143,.183*Math.sin(j*2+k))
      g.bloom(ax,az,.873+.222*Math.sin(j+k),[0,2,1,3][(j+k+1)%4],.428)
     }
     continue
    }
   p.ellipsoid(a,.49,b,.341,.265,.337,[0x569953,0x81ae49,0x609849][j%3],7,4)
   for(let i=-1;i<=1;i++){
    const [ax,az]=pt(u+.125*i,.19*Math.sin(j+i))
    p.ellipsoid(ax,.707+.04*i,az,.09,.078,.09,[0xffab47,0xffebe1,0xff777c][(j+1+i)%3],6,3)
   }
  }
 }
 // 입구 주변은 폭 2m 이상 남겨 두고 돌출물과 기둥에는 같은 모양의 충돌을 둔다.
 flowerBed(96.5,-67,7,true);flowerBed(96.5,-83.1,6,true)
 flowerBed(112.8,-58.2,8);flowerBed(121.2,-82.25,9)
 flowerBed(102.8,-58.2,5);flowerBed(134.65,-69,7,true)
 bench(art,96.47,-74,-Math.PI/2,0xd98b52)
 bench(art,108.4,-82.3,0,0xd68b55)
 bench(art,117.1,-58.2,Math.PI,0xd68b55)
 for(const [x,z] of [[96.56,-76.3],[96.5,-63.4],[107.2,-58.1],[111.3,-82.3],[134.6,-63]])lamp(art,x,z,.89)
 // 자전거 거치대와 소형 자전거. 바퀴는 X/Y 평면, 안장과 페달은 양쪽 프레임에 이어진다.
 const rack=(x:number,z:number)=>{
  const p=art.brush(x,z),pt=(u:number,y:number,v:number):V=>[x+u,y,z+v]
  for(let j=0;j<3;j++){
   const v=j*.61
   p.rod(pt(-.64,0,v),pt(-.64,.55,v),.028,iron)
   p.rod(pt(-.64,.55,v),pt(-.32,.55,v),.028,iron)
   p.rod(pt(-.32,.55,v),pt(-.32,0,v),.028,iron)
   if(j===1)continue
   const color=j?0x347e80:0xd95b4a
   for(const u of [-.51,.51]){
    const rim=(a:number)=>pt(u+.292*Math.cos(a),.33+.292*Math.sin(a),v)
    for(let k=0;k<14;k++){
     const a=k*Math.PI/7
     p.rod(rim(a),rim(a+Math.PI/7),.024,0x344759,5)
     if(!(k%2))p.rod(pt(u,.33,v),rim(a),.009,0xe3e2d1,4)
    }
   }
   const frame=[[-.51,.33],[-.37,.84],[0,.3],[.51,.33],[.21,.76],[-.37,.84]]
   for(let i=1;i<frame.length;i++)p.rod(pt(frame[i-1][0],frame[i-1][1],v),pt(frame[i][0],frame[i][1],v),.027,color)
   p.rod(pt(0,.3,v),pt(.26,.89,v),.03,color)
   p.rod(pt(-.37,.84,v),pt(-.4,1.02,v),.025,iron)
   p.rod(pt(-.4,1.02,v-.19),pt(-.4,1.02,v+.19),.023,iron)
   p.box(x+.26,.91,z+v,.214,.068,.14,iron)
  }
  art.walk.solid.box(x,z+.6,1.74,1.68);art.shadow(x,z+.6,1.02,.95)
 }
 rack(environmentPilot?101.43:102.65,-82.99)
 const sign=(x:number,z:number)=>{
  const p=art.brush(x,z)
  for(const u of [-.79,.79])p.post(x+u,z,0,1.84,.075,iron)
  p.box(x,1.22,z,2.06,1.18,.16,0x377873,0,shade(iron,.21))
  p.box(x,1.86,z,2.25,.12,.41,milk)
  p.panel(x,1.03,z+.09,1.91,.64,0,0xffe6b9)
  art.sign('한빛마을 8단지',x,1.57,z+.1,1.56,.293,0,milk)
  for(let i=0;i<3;i++){
   p.panel(x+(i-1)*.6,1.04,z+.102,.52,.39,0,i===0?0xc96b4c:0x448589)
   art.sign(['상가','815','814'][i],x+(i-1)*.6,1.04,z+.114,.4,.22,0)
  }
  art.walk.solid.segment([x-.88,z],[x+.88,z],.15)
 }
 sign(101.85,-63.6)
 if(fullTown)brookGarden(g)
 // 통행 폭과 시설을 먼저 확보한 뒤 기존 수목 모델을 재사용한다.
 for(const [x,z] of [[96.7,-87.3],[96.6,-70.8],[118,-85.5],[127,-56],[114,-87],[136,-84]]){
   if(environmentPilot&&z===-70.8)continue
   if(g.allowed(x,z,.85))g.tree(x,z,preset==='C'?'cherry':'birch',3.25,true,true)
 }
}

// 얕은 여울 앞의 낚싯줄과 이동 경로는 비워 두고 양안에만 돌과 풀을 놓는다.
function brookGarden(g:Garden){
 const {x,z}=brookDeck,art=g.art
 const p=art.brush(x,z,'bare',35),ink=0x214f55,cream=0xffefca
 const sx=x-2.39,sz=z-2.5
 for(const u of [-.78,.78])p.post(sx+u,sz,0,1.67,.071,ink)
 p.box(sx,1.21,sz,2.23,.93,.146,0x2b7470,0,0x184a4e)
 p.box(sx,1.72,sz,2.39,.12,.31,cream)
 p.box(sx,.754,sz,2.3,.08,.2,0xffbc57)
 art.sign('한빛 실개천',sx,1.405,sz+.083,1.72,.329,0,cream)
 art.sign('낚 시 터',sx,1.015,sz+.083,1.04,.248,0,0xffd579)
 art.walk.solid.segment([sx-.91,sz],[sx+.91,sz],.13)
 for(const [a,b] of [[-4.23,-3.64],[-1.52,-4.23],[5.72,-5.42],[7.5,5.15],[-.8,6.1]]){
   if(g.allowed(x+a,z+b,.8))g.tree(x+a,z+b,a<0?'birch':'cherry',3.12,true,true)
 }
 for(const side of [-1,1]){
   for(let i=0;i<24;i++){
    const a=x-1.58+i*.459,b=z+side*(3.1+.15*Math.sin(i*1.13))-Math.max(0,i-18)*.151
    if(art.walk.preferred.contains(a,b,.2))continue
    if(i%3!==1)g.rock(a,b,.32+.12*(i%4),'river')
    if(i%4!==2)g.place('ferns',a+.12,b+side*.28,1.06+(i%3)*.32)
    if(i%4===1)g.place(i%8===1?'lemon':'white',a-.13,b+side*.58,.87)
    if(i%5===1){
      for(const j of [-1,0,1]){
        const u=a+.14*j,v=b+side*.14,h=.41+.1*j+.07*(i%3)
        p.rod([u,-.03,v],[u+.046*j,h,v],.018,0x668542,5)
        p.rod([u+.046*j,h-.09,v],[u+.046*j,h+.054,v],.043,0xab6839,6)
      }
    }
   }
 }
}
