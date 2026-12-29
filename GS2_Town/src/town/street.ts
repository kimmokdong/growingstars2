import * as THREE from 'three'
import type {TownArt} from './art'
import {TAU,environmentPilot,fenceSegments,feature,hypot,lerp,segments,type Pair} from './map'
import {Paint,corners,offset,point,shade,sun,type V} from './paint'
import {gameCrossings, gateWalks,southWalks, type Crossing} from './crossings'
import {detailPilot} from './map.ts'
import {wireFence,photoGate} from './pilotGate'

const iron=0x385b60,ironDark=0x2a454b,gateGreen=0x2e7269,stone=0xe5cead,cap=0xc8654e
const wood=0xd8894d,ivory=0xfff5e0,gold=0xf2bd66

export function bench(art:TownArt,x:number,z:number,yaw=0,colour=wood) {
  art.shadow(x+.045,z-.085,1.42,.68,yaw)
  const p=art.brush(x,z)
  const at=(u:number,y:number,v:number)=>point(offset(x,z,u,v,yaw),y)
  const bar=(u:number,y:number,v:number,w:number,d:number,h:number,c:number)=>{
    const a=at(u,y,v);p.box(a[0],a[1],a[2],w,h,d,c,yaw,shade(c,.14))
  }
  art.walk.solid.polygon(corners(x,z,1.92,.72,yaw))
  for(const s of [-.735,.735]){
    bar(s,.055,0,.096,.64,.066,ironDark)
    for(const side of [-1,1])p.beam(at(s,.058,.247*side),at(s,.39,.188*side),.067,.067,iron)
    bar(s,.376,0,.079,.603,.086,iron)
    p.beam(at(s,.38,-.19),at(s,.95,-.322),.059,.07,iron)
    p.beam(at(s,.466,.189),at(s,.641,.174),.045,.045,iron)
    p.beam(at(s,.626,.174),at(s,.626,-.267),.06,.068,iron)
    bar(s,.664,-.045,.078,.45,.032,sun(colour,.15))
  }
  for(let j=0;j<4;j++)bar(0,.445,(j-1.5)*.14,1.89,.123,.066,j%2?colour:sun(colour,.12))
  for(let j=0;j<2;j++){
    const y=.69+j*.175,v=-.218-j*.039
    bar(0,y,v,1.91,.065,.154,j?sun(colour,.12):colour)
    for(const s of [-.735,.735])p.rod(at(s,y,v+.032),at(s,y,v+.042),.017,ironDark,5)
  }
}

export function lamp(art:TownArt,x:number,z:number,k=1) {
  art.sun?.lamp(x,z,2.43*k)
  const p=art.brush(x,z)
  art.shadow(x,z,.51,.5)
  art.walk.solid.dot(x,z,.168*k)
  const post=(y:number,h:number,r:number,c:number,r2=r,n=8)=>p.post(x,z,y*k,h*k,r*k,c,n,r2*k)
  post(-.04,.14,.2,ironDark,.178)
  post(.095,.32,.149,iron,.13)
  post(.4,.07,.15,0x6e8276,.098)
  post(.43,1.68,.069,ironDark,.054)
  post(2.08,.08,.1,gold)
  post(2.15,.104,.1,iron,.229,6)
  post(2.253,.363,.186,0xffdc93,.257,6)
  for(let j=0;j<6;j++){
    const a=j*TAU/6,u=Math.cos(a),v=Math.sin(a)
    p.rod([x+u*.181*k,2.24*k,z+v*.181*k],[x+u*.255*k,2.624*k,z+v*.255*k],.018*k,ironDark,4,.02*k,false)
  }
  post(2.61,.075,.3,ironDark,.322,6)
  post(2.68,.179,.358,iron,.04,6)
  post(2.856,.062,.055,gold,.032)
  p.ellipsoid(x,2.939*k,z,.053*k,.059*k,.053*k,ironDark,6,3)
}

export function fence(art:TownArt,a:Pair,b:Pair,school:boolean) {
  if(detailPilot&&school)return wireFence(art,a,b)
  const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.max(1,Math.round(hypot(dx,dz)/(school?2.74:3.55)))
  const at=(i:number):Pair=>[a[0]+dx*i/n,a[1]+dz*i/n]
  const yaw=Math.atan2(-dz,dx)
  const t=school?gateGreen:0x687f7f
  for(let i=0;i<n;i++){
    const q=at(i),r=at(i+1)
    const [x,z]=at(i+.5)
    const p=art.brush(x,z)
    const rail=(h:number,w:number,d:number,color:number)=>p.beam(point(q,h),point(r,h),w,d,color)
    rail(.209,.262,.496,stone)
    rail(.455,.315,.098,ivory)
    rail(.22,.27,.023,0xb69d84)
    rail(.027,.274,.052,0xb1987b)
    if(school){
      for(let j=1;j<4;j++){
        const [u,v]=at(i+j/4)
        p.box(u,.125,v,.018,.21,.27,0xbc9e81,yaw)
        const [xx,zz]=at(i+(j-.5)/4)
        p.box(xx,.333,zz,.018,.2,.27,0xc2aa8a,yaw)
      }
    }
    rail(.605,.079,.083,t)
    rail(1.26,.099,.099,t)
    const bars=school?10:9
    for(let j=1;j<bars;j++){
      const [u,v]=at(i+j/bars)
      p.box(u,.924,v,.047,.614,.046,t,yaw,iron)
    }
    for(const [u,v] of [q,...(i===n-1?[r]:[])]){
      p.box(u,.893,v,.114,.893,.114,t,yaw,iron)
      p.box(u,1.354,v,.156,.065,.156,sun(t,.16),yaw)
      if(i%3===0&&school)p.box(u,.254,v,.335,.509,.343,ivory,yaw,stone)
    }
    art.shadow(x,z,hypot(dx,dz)/n*.92,.52,yaw)
  }
}

export function gate(art:TownArt) {
  if(detailPilot)return photoGate(art)
  const c=art.brush(51,4)
  for(const side of [-1,1]){
    const x=51.06,z=3.95+2.51*side
    art.walk.solid.box(x,z,.86,.86)
    art.shadow(x+.11,z-.12,1.35,.94)
    art.shadow(x,z,.9,.81)
    c.box(x,.098,z,.96,.261,.94,0xb19b85)
    c.box(x,.256,z,.91,.124,.91,ivory)
    for(let j=0;j<6;j++)c.box(x,.433+j*.268,z,.805,.26,.805,j%2?0xfde4bf:0xf6d9b2,0,0xe3be98)
    c.box(x,1.923,z,.891,.094,.891,0xaf6758)
    c.box(x,2.031,z,1.022,.157,1.022,cap,0,0xbc5046)
    c.box(x,2.122,z,.985,.056,.985,0xe48b6a)
    c.post(x,z,2.123,.089,.245,0xb36c4d,12,.193)
    c.ellipsoid(x,2.42,z,.255,.253,.255,ivory,12,7)
    // 문은 보행로를 가로막지 않도록 열린 상태로 고정한다.
    const root:Pair=[x+.35,z-.23*side],end:Pair=[x+2.42,z-.088*side]
    art.walk.solid.segment(root,end,.067)
    for(const y of [.14,.46,1.434])c.beam(point(root,y),point(end,y),.074,.095,gateGreen)
    for(let i=0;i<9;i++){
      const u=lerp(root[0],end[0],i/8),v=lerp(root[1],end[1],i/8)
      const r=(i===0||i===8)?.089:.043
      c.box(u,.792,v,r,1.312,r,gateGreen)
      if(i===0||i===8)c.box(u,1.493,v,.133,.09,.133,gold)
    }
    c.box(x+.417,1.097,z,.042,1.04,.411,tealDark)
    for(const [j,ch] of [...(side===1?'운정초':'한빛길')].entries()) {
      art.sign(ch,x+.441,1.407-j*.298,z,.269,.33,Math.PI/2,ivory)
    }
  }
  const x=52.43,z=-1.02,yaw=1.101
  const b=(u:number,v:number)=>offset(x,z,u,v,yaw)
  c.box(x,.58,z,3.01,1.18,.406,0xdbae87,yaw,0xab866d)
  c.box(x,1.215,z,3.21,.151,.529,cap,yaw)
  const [sx,sz]=b(0,.221)
  c.box(sx,.718,sz,2.81,.626,.066,0x346466,yaw)
  const [tx,tz]=b(0,.26)
  art.sign('운정초등학교',tx,.73,tz,2.47,.485,yaw,gold)
  art.walk.solid.polygon(corners(x,z,3.17,.511,yaw))
  art.shadow(x,z,2.35,.78,yaw)
}
const tealDark=0x285753

function marker(art:TownArt,x:number,z:number,txt:string,yaw:number,tint:number,right=true) {
  const p=art.brush(x,z)
  art.walk.solid.dot(x,z,.13)
  art.shadow(x,z,.525,.386,yaw)
  p.box(x,.758,z,.121,1.599,.12,0xab7957,yaw,0x7c5949)
  p.box(x,.129,z,.22,.276,.219,iron,yaw)
  p.box(x,1.597,z,.194,.079,.198,gold,yaw)
  const sign=(u:number,v:number):Pair=>offset(x,z,u,v,yaw)
  const side=right?1:-1
  const [u,v]=sign(0,.101)
  p.box(u,1.295,v,1.43,.458,.122,tint,yaw,shade(tint,.2))
  const [sx,sz]=sign(-side*.182,.178)
  art.sign(txt,sx,1.305,sz,Math.min(.826,txt.length*.36),.338,yaw,ivory)
  const a=(u:number,y:number)=>point(sign(side*u,.18),y)
  p.tri(a(.397,1.158),a(.621,1.295),a(.397,1.433),gold)
  p.quad(a(.294,1.254),a(.434,1.254),a(.434,1.341),a(.294,1.341),gold)
}

export function goal(art:TownArt,dir:number,x=30,z=29.5+14.5*dir) {
  const p=art.brush(x,z), net=0xe8eadf
  const at=(u:number,y:number,v:number):V=>[x+u,y,z+v*dir]
  const beam=(a:V,b:V,r=.055)=>p.rod(a,b,r,ivory,8,r,false)
  const thread=(a:V,b:V)=>p.beam(a,b,.013,.013,net)
  beam(at(-2.75,2.04,0),at(2.75,2.04,0),.067)
  beam(at(-2.75,.06,1.64),at(2.75,.06,1.64))
  art.walk.solid.box(x,z+dir*.83,5.58,1.79)
  for(const u of [-2.75,2.75]){
    beam(at(u,0,0),at(u,2.04,0),.069)
    beam(at(u,.065,0),at(u,.065,1.67))
    beam(at(u,2.04,0),at(u,1.95,.84))
    beam(at(u,1.95,.84),at(u,.065,1.66))
    for(let j=1;j<12;j++)thread(at(u,j*.165,0),at(u,j*.165,1.66-j*.066))
    for(let i=1;i<11;i++){
      const v=i*.15
      thread(at(u,.1,v),at(u,v<.84?1.97:1.96-(v-.84)*2.28,v))
    }
    art.shadow(x+u,z+dir*.785,.22,1.4)
  }
  for(let i=1;i<35;i++){
    const u=lerp(-2.75,2.75,i/35)
    thread(at(u,2.04,0),at(u,1.95,.84))
    thread(at(u,1.95,.84),at(u,.065,1.66))
  }
  for(let j=1;j<=12;j++)thread(at(-2.75,j*.16,1.66-j*.066),at(2.75,j*.16,1.66-j*.066))
  for(let j=1;j<=5;j++)thread(at(-2.75,2.04-j*.018,j*.168),at(2.75,2.04-j*.018,j*.168))
  art.shadow(x,z+.88*dir,4.51,.86)
}

function yard(art:TownArt){
  goal(art,-1)
  goal(art,1)
  for(const z of [13,21,32,39])bench(art,8.87,z,Math.PI/2)
  for(const z of [19,27,36])bench(art,environmentPilot&&z===27?54.48:51.4,z,-Math.PI/2)
  for(const z of [10.1,25.8,43.6])lamp(art,7.81,z)
  for(const x of [10,24,39,49])bench(art,x,48.65,Math.PI)
  for(const x of [14,43])lamp(art,x,48.55)
  for(const x of [22.76,35.36])bench(art,x,-2.16,-.0366)
  marker(art,32.18,-.33,'교문',.45,gateGreen)
  marker(art,47.39,6.82,'현관',.69,tealDark,false)
  marker(art,61.35,16.49,'산책길',1.66,gateGreen,false)
  marker(art,61.12,57.33,'잔디밭',.6,0x538051,false)
  const x=27.67,z=18.44
  const ball=art.brush(x,z)
  ball.ellipsoid(x,.16,z,.173,.173,.173,0xfff7de,14,8)
  for(let i=0;i<10;i++){
    const t=i*TAU/10,a=i%2?.43:-.43
    const pt=(s:number):V=>[x+s*.17*Math.cos(t)*Math.cos(a),.16+s*.17*Math.sin(a),z+s*.17*Math.sin(t)*Math.cos(a)]
    ball.rod(pt(.91),pt(1.016),.044,0x344355,5)
  }
  ball.post(x,z,.308,.021,.058,0x334353,5)
  art.shadow(x,z,.34,.257)
  art.walk.solid.dot(x,z,.12)
  // 운동장의 짧은 줄 깃발. 한 개 메시의 꼭짓점만 갱신한다.
  const p=art.brush(10,47)
  for(const u of [6.35,19.5]){
    p.post(u,46.89,0,3.87,.052,iron)
    p.post(u,46.89,0,.3,.152,stone)
    p.ellipsoid(u,3.94,46.89,.087,.097,.087,gold,7,3)
    art.walk.solid.dot(u,46.89,.15)
  }
  const flags=new Paint(),colours=[0xea685d,0xffd263,0x53baa0,0x80b7e9,0xeb96aa]
  for(let j=0;j<22;j++) {
    const x=6.35+j*13.15/22
    const y=(i:number)=>3.82-Math.sin(i*Math.PI/22)*.61
    p.beam([x,y(j),46.89],[x+13.15/22,y(j+1),46.89],.016,.016,0x866b5f)
    flags.tri([x+.058,y(j)-.02,46.89],[x+.542,y(j+1)-.02,46.89],
      [x+.332,y(j+.5)-.516,47.04],colours[j%colours.length])
  }
  const g=flags.build()
  const attr=g.getAttribute('position')
  const m=new THREE.Mesh(g,art.material('solid'))
  m.name='운동장 줄 깃발'
  art.add(m)
  const reduce=detailPilot?matchMedia('(prefers-reduced-motion: reduce)'):null
  const tips=Array.from({length:22},(_,i)=>attr.getY(i*3+2))
  art.animators.push(t=>{
    if(!m.visible||!m.parent)return
    if(reduce?.matches)t=0
    for(let i=0;i<22;i++){
      const a=t*3.1+i*.41
      if(detailPilot){
        // 윗줄 두 꼭짓점은 고정한다. 바람이 지나갈 때 아랫단이 들리도록 길이를 유지한다.
        const swing=.24+.32*Math.sin(2.11*t-i*.196)+.13*Math.cos(a*1.6)
        attr.setY(i*3+2,tips[i]+.501*(1-Math.cos(swing)))
        attr.setZ(i*3+2,46.89+.501*Math.sin(swing))
      }else attr.setZ(i*3+2,47.057+Math.cos(a)*.15+Math.sin(a*1.7)*.054)
    }
    attr.needsUpdate=true
  })
}

function shelter(art:TownArt,x:number,z:number,dir:number,title:string){
  const p=art.brush(x,z)
  const yaw=.24+(dir>0?0:Math.PI)
  bench(art,x,z,yaw,0xb78e65)
  for(const s of [-1,1]){
    const [u,v]=offset(x,z,s*1.45,-.54,yaw)
    p.post(u,v,0,2.55,.076,ironDark)
  }
  p.box(x,2.53,z,3.52,.132,1.71,gateGreen,yaw)
  const [a,b]=offset(x,z,0,.86,yaw)
  p.box(a,2.365,b,3.47,.278,.08,0x305960,yaw)
  art.sign(title,a+Math.sin(yaw)*.053,2.36,b+Math.cos(yaw)*.053,Math.min(2.84,title.length*.28),.24,yaw,ivory)
}

// 흰 띠의 바깥쪽 모서리와 충돌 판정의 경계가 일치한다. 차도 주변의 대기선까지
// 한 묶음으로 그려 멀리 있는 횡단보도는 다른 도로 장식과 함께 숨긴다.
function paintCrossing(art:TownArt,{a,b,width,span,id}:Crossing){
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
  const dx=b[0]-a[0],dz=b[1]-a[1],length=hypot(dx,dz)
  const yaw=Math.atan2(-dz,dx)
  const p=art.brush(x,z,'bare',42)
  const mark=(u:number,v:number,h:number,w:number,d:number,colour:number)=>{
    const [xx,zz]=offset(x,z,u,v,yaw)
    p.floor(xx,h,zz,w,d,colour,yaw)
  }
  const white=0xfffdf4
  mark(0,0,-.009,span+.18,width+.36,0x61717d)
  const n=Math.ceil(span/.85)
  const advance=(span-.28)/n
  for(let i=0;i<n;i++)mark((i+.5-n*.5)*advance,0,-.006,advance*.58,width,white)
  for(const s of [-1,1]){
    const wait=s*(span/2+1.04)
    mark(wait,0,-.008,1.87,width+.34,0xb9a78e)
    mark(wait,0,-.006,1.76,width+.23,0xf6e5c9)
    mark(s*(span/2+.4),0,-.004,.52,width,0xe19c34)
    mark(s*(span/2+.39),0,-.002,.39,width-.08,0xffd44f)
    const tiles=Math.floor(width/.39)
    for(let i=1;i<tiles;i++)mark(s*(span/2+.39),width*(i/tiles-.5),-.001,.39,.025,0xe89e30)
    // 양쪽 발밑의 작은 방향 표시는 보도에서만 보인다.
    const u=s*(length/2-.36)
    for(const side of [-1,1]){
      p.stripe(offset(x,z,u+.185*s,side*.28,yaw),offset(x,z,u-.085*s,0,yaw),-.001,.105,0x45827d)
    }
    if(span>=6){
      mark(-s*span*.245,s*(width/2+.89),-.014,span*.42,.22,white)
    }
    if(id==='X1'||id==='X3'){
      // 어린이가 건널 길을 찾을 때 보이는 작은 보행 표지. 기둥은 띠 바깥에 둔다.
      const [px,pz]=offset(x,z,s*(span/2+.89),-s*(width/2+.55),yaw)
      const yawSign=Math.PI/4,at=(u:number,y:number,d=.053)=>point(offset(px,pz,u,d,yawSign),y)
      const pole=art.brush(px,pz)
      pole.post(px,pz,-.025,1.66,.047,0x486069,8)
      pole.post(px,pz,-.025,.24,.108,0x37545c,8)
      pole.post(px,pz,.236,.036,.075,gold,8)
      pole.box(px,1.65,pz,.59,.59,.08,white,yawSign)
      pole.box(px,1.65,pz,.537,.537,.096,0x3277ac,yawSign)
      const stripe=(u:number,v:number,w:number,t:number,r=.032)=>pole.beam(at(u,v),at(w,t),r,.011,white)
      for(let j=-2;j<=2;j++)stripe(j*.089-.023,1.433,j*.089+.013,1.507,.049)
      const head=at(.048,1.821,.066)
      pole.ellipsoid(...head,.039,.039,.012,white,8,4)
      stripe(.015,1.767,-.021,1.654,.059)
      stripe(-.013,1.739,-.102,1.691);stripe(-.102,1.691,-.112,1.631)
      stripe(.022,1.736,.076,1.679);stripe(.076,1.679,.139,1.682)
      stripe(-.016,1.645,.056,1.588,.039);stripe(.056,1.588,.084,1.522,.039)
      stripe(-.027,1.645,-.067,1.573,.039);stripe(-.067,1.573,-.139,1.531,.039)
      art.shadow(px,pz,.42,.35,yawSign)
      art.walk.solid.dot(px,pz,.103)
    }
  }
}

function schoolApproaches(art:TownArt){
  for(const path of art.data.boundary?gateWalks.concat(southWalks):gateWalks){
    const p=art.brush(...path[0],'tile',40)
    const edge=art.brush(...path[0],'bare',40)
    segments(path,false,(a,b)=>{
      edge.stripe(a,b,-.0168,2.08,0xa99477)
      p.stripe(a,b,-.0128,1.93,0xefdcbc)
    })
    for(const pt of path){
      edge.disk(pt[0],-.0168,pt[1],1.04,1.04,0xa99477,16)
      p.disk(pt[0],-.0128,pt[1],.965,.965,0xefdcbc,16)
    }
  }
}

export function* makeStreet(art:TownArt) {
  gate(art)
  schoolApproaches(art)
  for(const crossing of art.data.crossings??gameCrossings)paintCrossing(art,crossing)
  yield .07
  const spans:[Pair,Pair,boolean][]=[]
  fenceSegments(art.data,(a,b)=>spans.push([a,b,true]))
  if(!art.data.boundary)for(const id of [641490973,642080936])segments(feature(art.data,id).xy,true,(a,b)=>spans.push([a,b,false]))
  for(const [a,b,inSchool] of spans){fence(art,a,b,inSchool);yield}
  yard(art)
  yield .45
  for(const [x,z,yaw] of [
    // 전체 지도에서는 이 자리에 운정초 셔틀 대기소 안의 벤치가 들어온다.
    ...(!art.data.boundary?[[58.98,36.96,Math.PI/2]]:[]),[59.3,44.41,Math.PI/2],[48.59,55.14,0],
    [28.24,54.77,0],[-1.51,54.87,0],[-30.41,54.2,0],[-47.71,53.73,0],
    [-91.87,53.77,0],[-114.74,53.2,0],[-158.57,53.71,0],[-59.3,8.1,-Math.PI/2],
    [-58.89,-13.92,-Math.PI/2],[-123.58,18.02,-Math.PI/2],[-85.2,18.35,0],
    [-121.32,-45.18,-Math.PI/2],[-112,-74.95,0],[-16.22,-57.39,Math.PI]
  ])if(!art.walk.solid.contains(x,z,1.09)&&!art.walk.preferred.contains(x,z,.67))bench(art,x,z,yaw)
  for(const g of [...art.data.trails,...art.data.features.filter(f=>f.layer==='path'&&f.kind==='footway')]){
    yield
    if(['G0','G1','G4','G5','G6'].includes(String(g.id)))continue
    segments(g.xy,false,(a,b,i)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],d=hypot(dx,dz)
      if(d<9&&i%2===1)return
      const shift=g.width/2+.61
      const count=Math.max(1,Math.round(d/19))
      for(let k=0;k<count;k++){
        const f=(k+.41)/count
        const x=a[0]+dx*f-dz*shift/d,z=a[1]+dz*f+dx*shift/d
        if(hypot(x,z)>314||art.walk.solid.contains(x,z,.65)||art.walk.preferred.contains(x,z,.28))continue
        if((x>55&&x<70&&z>18&&z<34)||(z>60&&z<79&&x>-20&&x<45))continue
        if(art.data.pads.some(q=>x>q.bounds[0]-.3&&z>q.bounds[1]-.3&&x<q.bounds[2]+.3&&z<q.bounds[3]+.3))continue
        lamp(art,x,z,.96)
      }
    })
  }
  for(const f of art.data.features){
    const [x,z]=f.xy[0]
    if(f.kind==='bus_stop')shelter(art,x,z,f.id===3070194880?1:-1,f.name||'정류장')
  }
  // 남쪽 간선도로와 산책 녹지 사이에 분리 난간을 둔다.
  for(let x=-311;x<312;x+=4){
    if(art.data.boundary&&x===-79)continue
    const z=82.1+.005*x
    const p=art.brush(x,z)
    p.box(x,.45,z,4.04,.11,.12,0x718481,-.005)
    p.box(x,.86,z,4.04,.105,.14,0x667c72,-.005)
    p.box(x,.48,z,.137,1,.137,iron)
    art.walk.solid.segment([x-2,z-.01],[x+2,z+.01],.081)
  }
}
