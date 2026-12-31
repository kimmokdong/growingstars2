import {segments,type Feature,type Pair} from './map'
import {offset,point,shade,sun,mix,type Paint} from './paint'

export function roofArea(b:Feature){
 const area=(ring:Pair[])=>{
   let sum=0
   segments(ring,true,([x,z],[u,v])=>sum+=x*v-u*z)
   return Math.abs(sum)/2
 }
 return area(b.xy)-(b.holes??[]).reduce((n,ring)=>n+area(ring),0)
}

type Site={samples:Pair[];x:number;z:number;yaw:number;span:number}
type Fits=(b:Feature,x:number,z:number,r:number)=>boolean
const cream=0xf6eed6,iron=0x435c62,metal=0xa7b9b9,glass=0x568aa3,ochre=0xf4bf65
const layouts=[
 ['house','ridge','tank','air','solar'],
 ['terrace','air','ridge','solar','tank'],
 ['ridge','tank','solar','house','air'],
 ['air','solar','house','tank','ridge']
]
type Zone={x:number;z:number;kind:string;yaw:number;length:number;variant:number}
const pitch=4.25

// 검사를 통과한 칸을 묶어 하나의 긴 설비를 놓는다. 좁은 날개는 직각으로 돌린다.
export function roofPlan(b:Feature,yaw:number,site:Site|undefined,fits:Fits){
 const [l,t,r,d]=b.bounds,cx=(l+r)/2,cz=(t+d)/2
 const seed=Math.abs(b.id),area=roofArea(b),layout=layouts[seed%4]
 const result:Zone[]=[]
 if(b.id===471689284){
   // 대형 매장은 북쪽에 공조실과 채광창, 남쪽에 점검용 계단과 집광판을 모은다.
   const groups:[number,number,number,string,number?][]=[
     [0,0,4,'house'],[3,-6,3,'air'],[13,-3,2,'tank',1],[-13,-3,2,'air',1],
     [-1,-16,6,'ridge'],[-25,-12,3,'solar'],[-25,-6,3,'solar'],
     [-1,18,5,'ridge'],[13,20,2,'house',1],[-26,22,4,'solar'],[-26,28,4,'solar'],
     [-56,4,5,'ridge'],[-70,1,2,'air',1],[-46,-10,3,'tank'],[-56,25,4,'air'],
     [-90,-4,4,'solar'],[-90,2,4,'solar'],[-91,21,2,'house'],[-80,22,2,'tank']
   ]
   for(const [u,v,n,kind,turn] of groups){
     const [x,z]=offset(-746,-282,u,v,yaw),a=turn?yaw+Math.PI/2:yaw
     if(Array.from({length:n},(_,i)=>offset(x,z,pitch*(i-(n-1)/2),0,a)).every(q=>fits(b,...q,3.07))){
       result.push({x,z,kind,yaw:a,length:n*pitch,variant:result.length%7})
     }
   }
   return result
 }
 if(b.kind==='train_station'){
   // 중앙 선로 위의 아치와 서쪽 날개 사이에 통로를 둔다.
   for(const [u,v,n,kind] of [[-18,-33,3,'solar'],[-18,-21,2,'air'],[-18,-9,3,'ridge'],[-18,5,2,'house'],[-18,16,2,'solar'],[-8,-21,2,'tank'],[3,-21,2,'air']] as const){
     const [x,z]=offset(657.73,-542,u,v,-.254),a=u===-18?yaw:-.254
     for(let k=n;k>0;k--){
       if(!Array.from({length:k},(_,i)=>offset(x,z,pitch*(i-(k-1)/2),0,a)).every(q=>fits(b,...q,3.05)))continue
       result.push({x,z,kind,yaw:a,length:k*pitch,variant:result.length})
       break
     }
   }
   return result
 }
 const radius=Math.ceil(Math.hypot(r-l,d-t)/pitch*.5)
 const cells=new Map<number,Pair>(),stride=2*radius+3
 for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
   const [x,z]=offset(cx,cz,pitch*i,pitch*j,yaw)
   if(x<l||x>r||z<t||z>d||!fits(b,x,z,3.07))continue
   if(site?.samples.some(([a,c])=>(a-x)**2+(c-z)**2<30.25))continue
   cells.set(j*stride+i,[x,z])
 }
 const limit=Math.min(17,Math.max(1,Math.round(area/(area>2500?436:259))))
 const used:Pair[]=[]
 for(let k=0;k<limit&&cells.size;k++){
   const kind=layout[(k+(site?1:0))%layout.length]
   const want=area>820&&kind!=='tank'&&kind!=='air'?3:2
   let best=-1,key=0,step=1,n=0
   for(const [id,[x,z]] of cells){
     for(const dir of [1,stride]){
       let size=1
       while(size<want&&cells.has(id+dir*size))size++
       let distance=600
       for(const [u,v] of used)distance=Math.min(distance,(x-u)**2+(z-v)**2)
       const score=size*4+distance*.009+Math.sin(seed+id*1.745)+(dir===1?.45:0)
       if(score>best){best=score;step=dir;key=id;n=size}
     }
   }
   const a=cells.get(key)!,c=cells.get(key+(n-1)*step)!
   const x=(a[0]+c[0])/2,z=(a[1]+c[1])/2
   result.push({x,z,yaw:yaw+(step===1?0:Math.PI/2),length:n*pitch,kind,variant:(seed+k)%7})
   for(let i=0;i<n;i++)used.push(offset(x,z,(i-(n-1)/2)*pitch,0,result.at(-1)!.yaw))
   for(let i=0;i<n;i++)for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)cells.delete(key+i*step+u+v*stride)
 }
 return result
}

// 꼭짓점과 방수 시트의 이음선에서 잘라 중정 양쪽의 띠를 독립적으로 마감한다.
export function membrane(p:Paint,b:Feature,h:number,base:number,yaw:number){
 const [x,z]=b.xy[0],green=base===0x55967a
 const lines:{u:number;v:number;slope:number;end:number}[]=[],cuts:number[]=[]
 for(const ring of [b.xy,...(b.holes??[])]){
   const local=ring.map(([a,c])=>offset(0,0,a-x,c-z,-yaw))
   segments(local,true,([u,v],[a,c])=>{
     cuts.push(v)
     if(Math.abs(v-c)>.00001)lines.push({u:v<c?u:a,v:Math.min(v,c),end:Math.max(v,c),slope:(a-u)/(c-v)})
   })
 }
 const width=green?3.6:2.62+(Math.abs(b.id)%4)*.31
 const low=Math.min(...cuts),high=Math.max(...cuts)
 for(let v=low+width;v<high;v+=width)cuts.push(v)
 cuts.sort((a,c)=>a-c)
 for(let i=1;i<cuts.length;i++){
   const a=cuts[i-1],c=cuts[i],mid=(a+c)*.5
   if(c-a<.005)continue
   const span=(e:typeof lines[number],v:number)=>e.u+(v-e.v)*e.slope
   const edges=lines.filter(e=>e.v<mid&&e.end>mid).sort((m,n)=>span(m,mid)-span(n,mid))
   const j=Math.floor((mid-low)/width)
   const color=j%2?shade(base,.055):base
   const edge=green?sun(color,.105):sun(color,.047)
   for(let k=1;k<edges.length;k+=2){
     const left=edges[k-1],right=edges[k]
     const inset=(e:typeof left)=>.0015*(1+Math.abs(e.slope))
     const at=(e:typeof left,v:number,y=.007)=>point(offset(x,z,span(e,v)+(e===left?1:-1)*inset(e),v,yaw),h+y)
     const v=a+.001,w=c-.001
     if(Math.min(span(right,v)-span(left,v),span(right,w)-span(left,w))<inset(left)+inset(right))continue
     p.quad(at(left,w),at(right,w),at(right,v),at(left,v),color,undefined,[edge,edge,color,color])
     // 엇갈린 보수 자국과 시트 가로 이음새.
     if(w-v>1.03){
       const lo=Math.max(span(left,v),span(left,w))+.45,hi=Math.min(span(right,v),span(right,w))-.45
       const seam=9.3+(Math.abs(b.id)%4)
       for(let t=lo+2.2+(j%3)*2.46;t<hi;t+=seam){
         const center=offset(x,z,t,mid,yaw)
         p.floor(...point(center,h+.009),.036,w-v-.026,shade(base,.178),yaw)
         if(t+.94<hi&&(Math.floor(t)+j)%3===0){
           p.floor(...point(offset(...center,.392,.08,yaw),h+.011),.88,.57,shade(base,.13),yaw)
           p.floor(...point(offset(...center,.411,.08,yaw),h+.012),.741,.49,green?sun(base,.16):sun(base,.094),yaw)
         }
       }
     }
     if(Math.abs(a-low-j*width)<.001&&c-a>.066){
       p.quad(at(left,v+.047,.01),at(right,v+.047,.01),at(right,v,.01),at(left,v,.01),shade(base,.24))
     }
   }
 }
}

// 점검구와 실외기, 물탱크는 같은 금속 받침과 유지보수 표시를 공유한다.
function kit(p:Paint,q:Zone,h:number,base:number){
 const {x,z,yaw,kind,variant}=q,L=q.length-.25,half=L/2
 const pos=(u:number,v:number)=>offset(x,z,u,v,yaw)
 const at=(u:number,v:number,y:number)=>point(pos(u,v),h+y)
 const floor=(u:number,v:number,y:number,w:number,d:number,c:number)=>p.floor(...at(u,v,y),w,d,c,yaw)
 const box=(u:number,v:number,y:number,w:number,d:number,t:number,c:number)=>p.box(...at(u,v,y),w,t,d,c,yaw,shade(c,.24))
 const line=(a:number,b:number,c:number,d:number,y:number,r:number,col:number)=>p.beam(at(a,b,y),at(c,d,y),r,r,col)
 const post=(u:number,v:number,y:number,t:number,r:number,col:number,end=r,n=10)=>p.post(...pos(u,v),h+y,t,r,col,n,end)
 const disk=(u:number,v:number,y:number,r:number,c:number)=>p.disk(...at(u,v,y),r,r,c,10)
 const patch=shade(base,.39),paint=base===0x55967a?0x98cba5:0xded8c5
 floor(.067,0,.032,L+.14,3.98,patch)
 floor(0,0,.043,L,3.84,mix(base,cream,.48))
 floor(0,-.41,.055,L-.21,2.76,shade(base,.34))
 floor(0,1.43,.061,L-.19,.69,paint)
 for(const s of [-1,1])floor(0,1.43+s*.32,.068,L-.17,.057,ochre)
 for(let j=1;j<L;j++)floor(j-half,1.43,.068,.027,.55,base)
 const fan=(u:number,v:number,r:number,y:number)=>{
   box(u,v,.08+y/2,r*2.42,r*2.34,y,metal)
   box(u,v,y+.11,r*2.55,r*2.49,.09,cream)
   disk(u,v,y+.165,r,iron)
   for(let i=0;i<5;i++){
     const a=i*Math.PI*.4
     const pt=(t:number,s:number)=>at(u+Math.cos(a+t)*s*r,v+Math.sin(a+t)*s*r,y+.18)
     p.tri(pt(0,.14),pt(.29,.91),pt(1.03,.83),metal)
   }
   disk(u,v,y+.196,r*.22,cream)
 }
 const hatch=(u:number,v:number,y:number)=>{
   box(u,v,y+.08,1.19,.96,.16,iron)
   box(u,v,y+.18,1.1,.87,.08,cream)
   for(let i=-2;i<=2;i++)floor(u,v+i*.136,y+.23,.82,.068,metal)
 }
 const run=(u:number,a:number,v:number)=>{
   box((u+a)/2,v,.36,Math.abs(a-u),.53,.465,metal)
   floor((u+a)/2,v,.601,Math.abs(a-u),.47,cream)
   const count=Math.ceil(Math.abs(a-u)/1.36)
   for(let i=0;i<=count;i++)box(u+(a-u)*i/count,v,.37,.065,.576,.515,iron)
 }
 if(kind==='ridge'||kind==='solar'){
   const roof=kind==='ridge',n=Math.round(L/(roof?1.44:.85))
   box(0,-.43,.24,L-.29,2.43,.33,iron)
   const top=(u:number,v:number,y=0)=>at(u,v-.43,(roof?1.43-Math.abs(v)*.72:.86-v*.32)+y)
   for(const side of roof?[-1,1]:[1]){
     const v=roof?0:-1.3,w=1.3*side
     const edge=half-.075
     p.quad(top(-edge,v),top(edge,v),top(edge,w),top(-edge,w),cream)
     for(let j=0;j<n;j++){
       const a=-edge+j*(L-.15)/n+.044,b=a+(L-.15)/n-.088
       const c=roof?glass:0x2d5986
       p.quad(top(a,v+.066*side,.014),top(b,v+.066*side,.014),top(b,w-.062*side,.014),top(a,w-.062*side,.014),c,undefined,
         [sun(c,.33),sun(c,.18),c,shade(c,.17)])
     }
     if(roof){
       for(const u of [-edge,edge])p.tri(top(u,v),top(u,w),at(u,-.43,.36),metal)
       p.beam(top(-edge,0,.05),top(edge,0,.05),.143,.127,cream)
     }else for(let j=1;j<6;j++){
       const d=v+(w-v)*j/6
       p.quad(top(-edge,d,.024),top(edge,d,.024),top(edge,d+.03,.024),top(-edge,d+.03,.024),metal)
     }
   }
 }else if(kind==='terrace'){
   box(0,-.4,.18,L-.21,2.72,.21,0xb57b4e)
   for(let i=-4;i<=4;i++)floor(0,-.4+i*.27,.293,L-.24,.028,0x875336)
   const length=L*.52
   for(const s of [-1,1]){
     box(s*(half-.58),-.39,.46,.87,2.64,.38,cream)
     for(let k=-1;k<=1;k++){
       const a=s*(half-.58),b=-.39+.76*k
       post(a,b,.64,k?.45:.66,.45,k?0x60975b:0x88ac4f,.35,6)
       disk(a,b,k?1.105:1.315,.151,k===s?0xfc985e:cream)
     }
     for(const k of [-1,1])box(s*length*.42,-.41+k*1.02,1.27,.119,.119,2.02,iron)
     box(0,-.41+s*1.02,2.25,length,.15,.16,iron)
     box(0,-.41+s*.72,.54,length*.78,.43,.38,0xf3bc71)
   }
   for(let j=0;j<9;j++)box((j-4)*length/9,-.41,2.37,length*.079,2.6,.104,j%3?cream:0x518784)
 }else if(kind==='tank'){
   const a=half>3?-half+1.77:0
   for(const s of [-1,1]){
     for(const k of [-1,1])box(a+s*.78,-.4+k*.79,.58,.16,.16,1.04,iron)
     p.beam(at(a-.81,-.4+s*.79,.11),at(a+.81,-.4+s*.79,1.06),.1,.103,metal)
   }
   box(a,-.4,1.04,2.48,2.47,.19,iron)
   post(a,-.4,1.13,1.56,1.14,0x86b6bf,1.14,12)
   for(const y of [1.24,2.51])post(a,-.4,y,.097,1.18,cream,1.18,12)
   post(a,-.4,2.69,.26,1.17,0xe6e9db,.38,12)
   post(a,-.4,2.94,.1+.025*variant,.4,iron)
   if(half>3){
     line(a,.51,half-1.24,.51,.35,.186,cream)
     fan(half-1.24,-.5,.78,.8)
     hatch(a+2.34,-.73,.061)
   }
 }else{
   const house=kind==='house',u=-half+1.74
   if(house){
     box(u,-.48,1.145,3.13,2.42,2.16,0xe2d3b6)
     box(u,-.48,2.27,3.41,2.67,.174,cream)
     floor(u,-.48,2.37,3.12,2.36,0x5a8887)
     hatch(u+.63,-.61,2.38)
     box(u-.56,.77,1.01,1.19,.09,1.89,iron)
     box(u-.56,.825,.98,.984,.06,1.79,0x578386)
     box(u-.32,.87,.94,.068,.065,.25,ochre)
     box(u-.56,1.17,2.057,1.72,1.03,.138,0xf9bc62)
     for(let j=0;j<5;j++)box(u+.79,.78,1.07+j*.135,.834,.079,.071,metal)
   }else{
     fan(u-.28,-.58,.89,1.07)
     if(half<=2)fan(.99,-.8,.556,.77)
   }
   if(half>2){
     const end=half-1.22
     fan(end,-.62,.72+variant*.023,.86)
     run(u+.46,end,.684)
     for(const a of [u+.46,end])box(a,.32,.366,.53,.79,.464,metal)
     if(half>5)fan(.61,-.62,.82,1.14)
     else hatch(.04,-.77,.056)
   }
 }
}


// 좁은 동에서도 옥탑 옆의 1.5m를 이용해 배관과 점검함을 한 줄로 묶는다.
function services(p:Paint,b:Feature,h:number,base:number,site:Site,plan:Zone[],fits:Fits){
 const {x,z,yaw,span}=site
 const half=Math.min(3.86,span/2-.11)
 const pos=(u:number,v:number)=>offset(x,z,u,v,yaw)
 const tight=base===0x55967a
 const painted=tight?0x94c9a6:mix(base,cream,.47)
 const clean=(a:number,c:number)=>{
   if(!fits(b,a,c,1.025))return false
   return !plan.some(q=>{
     const [u,v]=offset(0,0,a-q.x,c-q.z,-q.yaw)
     return Math.abs(u)<q.length/2+.99&&Math.abs(v)<3.04
   })
 }
 const count=Math.ceil(2*half)
 const front=Math.cos(yaw)>0?1:-1
 for(const s of [front,-front]){
   const side=2.93*s
   if(!Array.from({length:count+1},(_,i)=>pos((i/count*2-1)*half,side)).every(q=>clean(...q)))continue
   const pt=(u:number,v:number,t:number)=>point(pos(u,side+v*s),h+t)
   const floor=(u:number,v:number,t:number,w:number,d:number,c:number)=>p.floor(...pt(u,v,t),w,d,c,yaw)
   const box=(u:number,v:number,t:number,w:number,d:number,r:number,c:number)=>p.box(...pt(u,v,t),w,r,d,c,yaw,shade(c,.29))
   floor(0,0,.035,half*2,1.56,painted)
   floor(0,.67,.04,half*2,.063,cream)
   const a=-half+.81,k=half-.57
   floor(a,.015,.047,1.6,1.18,shade(base,.48))
   box(a,0,.453,1.42,1.044,.79,metal)
   box(a,0,.882,1.52,1.127,.104,cream)
   p.disk(...pt(a-.188,0,.943),.463,.463,iron,12)
   for(let i=-2;i<=2;i++)floor(a-.188,i*.144,.957,.819-.082*Math.abs(i),.045,metal)
   floor(a+.448,-.19,.944,.204,.298,ochre)
   for(const [i,v] of [-.224,.076].entries()){
     const y=.312+i*.071,u=k-i*.32
     const c=i?cream:metal
     box((a+u)/2,v,y,u-a,.153,.165,c)
     box(u,(v-.854)/2,y,.154,.854+v,.165,c)
     box(u,-.861,y/2+.028,.154,.17,y,iron)
     for(let j=a+1;j<u-.12;j+=1.37)box(j,v,y,.089,.186,.202,iron)
   }
   box(k-1.29,.043,.211,1.17,.863,.283,0x67868a)
   floor(k-1.29,.043,.36,1.067,.771,cream)
   for(let j=-2;j<=2;j++)floor(k-1.29,j*.12+.043,.369,.782,.059,iron)
   return
 }
}

// 큰 설비의 접근로는 방수 시트 방향으로 꺾는다. 통로 모서리도 안착 면을 검사한다.
function connection(p:Paint,b:Feature,h:number,base:number,a:Pair,end:Pair,yaw:number,fits:Fits){
 const [u,v]=offset(0,0,end[0]-a[0],end[1]-a[1],-yaw)
 const path=[a,offset(...a,u,0,yaw),end]
 const safe=([x,z]:Pair,[s,t]:Pair)=>{
   const n=Math.max(1,Math.ceil(Math.hypot(s-x,t-z)))
   for(let i=0;i<=n;i++)if(!fits(b,x+(s-x)*i/n,z+(t-z)*i/n,.9))return false
   return true
 }
 if(!safe(a,path[1])||!safe(path[1],end)){
   path[1]=offset(...a,0,v,yaw)
   if(!safe(a,path[1])||!safe(path[1],end))return
 }
 for(let k=1;k<=2;k++){
   const start=path[k-1],finish=path[k]
   const length=Math.hypot(finish[0]-start[0],finish[1]-start[1])
   if(length<.01)continue
   const angle=Math.atan2(start[1]-finish[1],finish[0]-start[0])
   const pos=(t:number,s:number)=>offset(...start,t,s,angle)
   const top=h+.016+k*.004
   p.stripe(start,finish,top,1.02,base===0x55967a?0x95c5a5:sun(base,.26),.5)
   for(const s of [-.44,.44])p.stripe(pos(0,s),pos(length,s),top+.0017,.064,cream)
   for(let i=.92;i<length-.37;i+=1.02)p.stripe(pos(i,-.41),pos(i,.41),top+.002,.03,shade(base,.18))
 }
}


// 대형 매장 한가운데의 기계실에서 공조기까지 큰 송풍관을 잇는다.
function manifold(p:Paint,q:Zone,h:number){
 const pt=(u:number,v:number,y:number)=>point(offset(q.x,q.z,u,v,q.yaw),h+y)
 const box=(u:number,v:number,y:number,w:number,d:number,t:number,c:number)=>p.box(...pt(u,v,y),w,t,d,c,q.yaw,shade(c,.29))
 p.floor(...pt(0,-3,.029),18.6,10.92,0x626f73,q.yaw)
 p.floor(...pt(0,-3,.031),18.26,10.58,0xb8c6bc,q.yaw)
 for(const s of [-1,1]){
   const u=-5.54+s*.68
   box(u,-3.41,.973,.922,4.27,1.132,metal)
   box(u,-3.41,1.568,.86,4.24,.088,cream)
   for(const k of [-4.82,-3.21,-2.03])box(u,k,.985,.98,.096,1.231,iron)
 }
 box(-4.13,-5.76,.966,5.12,1.23,1.18,metal)
 box(-4.13,-5.76,1.581,5.12,1.19,.067,cream)
 for(const u of [-5.72,-4.33,-2.66])box(u,-5.76,.96,.115,1.26,1.35,iron)
 for(let j=0;j<2;j++){
   const u=3.88+j*.91
   box(u,-3.38,.382,.387,3.46,.463,metal)
   box(u,-3.38,.63,.386,3.47,.076,j?cream:ochre)
 }
}

export function roofKits(p:Paint,b:Feature,h:number,base:number,yaw:number,site:Site|undefined,fits:Fits){
 const plan=roofPlan(b,yaw,site,fits)
 const main=plan[0]
 if(b.id===471689284&&main?.kind==='house'&&main.length===17&&fits(b,main.x,main.z,13)){
   manifold(p,main,h)
 }
 if(site)services(p,b,h,base,site,plan,fits)
 const stops:Pair[]=site?[offset(site.x,site.z,0,2,site.yaw)]:[]
 for(const q of plan){
   kit(p,q,h,base)
   const a=offset(q.x,q.z,0,1.43,q.yaw)
   let length=27,near:Pair|undefined
   for(const c of stops){
     const d=Math.hypot(a[0]-c[0],a[1]-c[1])
     if(d<length){near=c;length=d}
   }
   stops.push(a)
   if(near)connection(p,b,h,base,a,near,yaw,fits)
 }
 return plan.length
}
