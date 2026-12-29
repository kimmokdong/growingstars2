import {Patch,modest,placed} from './forestKit.ts'
import {Quaternion} from 'three'
import {add,aster,blade,branch,cells,ground,rgb,spot,stem,tau,turn,up,v,zoneOf,type Stage,type P} from './forestParts.ts'

const {abs,cos,sin,PI,max,sqrt}=Math

// 앞에선 한 포기씩 보이도록 심고 능선에서는 나뭇가지 끝에 잎무리를 붙인다.
function hedges(s:Stage,wet:boolean){
 const {rnd}=s
 const rndPhase=rnd()
 const spray=(at:P,w:number,h:number,angle:number,i:number)=>{
  const side=turn(angle,w),tone=.74+.52*rnd()
  s.still[zoneOf(at.z)].sheet(3,3,(a,t)=>({
   p:at.clone().addScaledVector(side,a-.5).add(v(0,(t-.48)*h,-.18*w*sin(a*PI))),
   uv:spot(cells.spray[i%4],a,t),ao:.51+.49*t,tint:rgb(tone,tone*1.09,tone*(wet?.86:.65)),mat:[t*.31,rndPhase,.85,.19]
  }))
 }
 for(let i=0;i<68;i++){
  const angle=i*2.4,q=turn(angle,10+rnd()*8)
  if(abs(q.x)<7)q.z+=q.z<0?-6:4
  const base=ground(q.x,q.z),h=(i%3?3.1:5.5)+rnd()*3.3
  const tip=q.clone().add(turn(i,.6,base+h))
  if(i%4===0||abs(q.x)>6){
   branch(s.bark,[q.clone().setY(-.2),q.clone().setY(h*.55),tip],.2+rnd()*.16,.054,{steps:6,sides:6,moss:.28})
   for(let j=0;j<4;j++){
    const to=tip.clone().add(turn(j*2.4+i,.7+rnd()*1.34,(rnd()-.4)*2.3))
    branch(s.bark,[q.clone().setY(h*.61),tip.clone().lerp(to,.57).add(v(0,-1)),to],.123,.016,{steps:5,sides:4})
    spray(to,3.9,3.7,i+1.7*j,i+j);spray(to,3.8,2.9,i+1.7*j+1.6,i+j+2)
   }
  }
  for(let j=0;j<3;j++)spray(q.clone().add(turn(i*j,1,base+.52+rnd())),3.8,2.4+rnd(),angle+1.55+rnd(),i+j)
 }
 for(let i=0;i<41;i++){
  const x=(i%2?1:-1)*(4.9+rnd()*4.3),z=8-rnd()*22
  add(s,'shrub'+i%3,v(x,ground(x,z)-.12,z),tau*rnd(),6.5+rnd()*6,{tint:rgb(1.2,1.34,1),sway:.28,thin:.83},up,false)
 }
}

// 풀 한 포기 안에서 부채꼴로 퍼지는 잎, 휘어지는 꽃대와 이삭을 따로 만든다.
function tuft(s:Stage,x:number,z:number,h:number,wet:boolean,flower:boolean){
 const y=ground(x,z)-.07,p=s.plants[zoneOf(z)],{rnd}=s,base=v(x,y,z)
 const n=wet?10:7,tone=.66+.54*rnd()
 const green=wet?rgb(tone*.79,tone*1.22,tone*.9):rgb(tone*1.6,tone*1.37,tone*.78)
 for(let j=0;j<n;j++){
  const a=j*2.4+x+z,l=h*(.52+.43*rnd()),r=.16+rnd()*.47
  blade(p,cells.grass,base.clone().add(turn(a,.11*rnd())),turn(a,l*r,l*(1-r*.66)),turn(a+PI/2),(.042+.038*rnd())*(wet?1.36:.82),
   {steps:5,tint:green,gloss:.36,thin:.93,sway:.57,curl:.2,droop:.11+r*.13})
 }
 if(!flower)return
 const direction=x*2+z*1.2,lean=turn(direction,h*(wet?.095:.21),h)
 const tip=base.clone().add(lean),mid=base.clone().lerp(tip,.55).add(turn(direction,-h*.061))
 const curve=stem(p,[base,mid,tip],wet?.025:.012,wet?.014:.005,green,[0,.48],9,5)
 if(wet){
  // 부들의 갈색 꽃차례. 위아래로 짧은 줄기가 남고 양 끝이 둥글게 닫힌다.
  const width=.045+.035*rnd()
  p.sheet(9,10,(u,t)=>{
   const f=.765+.196*t,r=width*sqrt(Math.min(1,t*9,(1-t)*9))
   return {p:curve.getPointAt(f).add(turn(u*tau,r)),uv:spot(cells.wood,u,t),tint:rgb(.76,.42,.29),ao:.8+.2*t,mat:[f*.48,.3,.14,.18]}
  })
 }else{
  for(let j=0;j<8;j++){
   const a=j*2.4+x,t=.78+j*.027,from=curve.getPointAt(t),d=h*(.09-.006*j)
   stem(p,[from,from.clone().add(turn(a,d*.25,d*.5)),from.clone().add(turn(a,d*.59,d))],.018,.001,rgb(2.3,1.68,.84),[.48*t,.53],2,3,cells.wood)
  }
 }
}

function field(s:Stage){
 const {rnd}=s,low=modest?.53:1
 // 불규칙한 색 띠를 따라 들꽃이 무더기로 피고 작은 샛길이 먼 데까지 이어진다.
 const flowers=['gazania0','gazania1','ursinia1','periwinkle0','heliophila0','empodium1','mint1','periwinkle1']
 for(let i=0;i<74;i++){
  const x=rnd()*15-7.5,z=7-rnd()*21,kind=i%4 as 0|1|2|3
  const short=z>2.2&&abs(x)<4.1
  if(abs(x)<1.25&&z<1.9||short&&z>4.2)continue
  const size=short?.45:z>-.65?.74:1.25
  for(let j=0;j<5*low;j++){
   const a=j*2.4+i,q=x+cos(a)*rnd()*1.14,r=z+sin(a)*rnd()*.95
   const k=(.78+rnd()*.56)*size
   add(s,flowers[(i+(j%3===0?1:0))%8],v(q,ground(q,r)-.04,r),rnd()*tau,3.6*k,{tint:rgb(1.2,1.15,.95),thin:.8,gloss:.26,sway:.28},up,false)
   if(j<3&&r<2.4)aster(s,q,ground(q,r)+k*(1.2+rnd()*.8),r,k*(.45+rnd()*.34),kind,false,rgb(1.04,.9,.94))
  }
 }
 for(let i=0;i<620*low;i++){
  const x=15*rnd()-7.5,z=8-rnd()*22
  if(z< -1&&abs(x-.36*sin(z))<.88)continue
  const k=abs(x)<3.78&&z>-.5?(z>2?.39:.58):1
  const h=k*(.78+rnd()*.98+.25*sin(z+x*1.5))
  tuft(s,x,z,h,false,i%4===0)
  if(i%2)add(s,'grass'+i%5,v(x,ground(x,z)-.03,z),rnd()*tau,h*2.17,{tint:rgb(1.64,1.42,.84),sway:.69,thin:.85},up,false)
 }
 // 가까운 거리에서도 흙의 경계는 맨땅 대신 낮은 잎과 실제 이끼 표본으로 덮는다.
 for(let i=0;i<106*low;i++){
  const x=rnd()*11-5.5,z=4-rnd()*7
  add(s,['moss0','moss1','sorrel0','sorrel1','celandine0'][i%5],v(x,ground(x,z)-.036,z),rnd()*tau,3.7+rnd()*2.1,{tint:rgb(1.48,1.51,1.08),sway:.13,thin:.78},up,false)
 }
}

function marsh(s:Stage){
 const {rnd}=s,y=.96,pond=new Patch()
 pond.sheet(92,14,(u,t)=>{
  const a=-tau*u,r=t*(1+.08*sin(3*a)+.025*cos(11*a))
  return {p:v(6.89*cos(a)*r,y,1+12*sin(a)*r),uv:[u,t],ao:.91,mat:[0,0,0,0]}
 },true)
 s.pools.push(pond)
 for(let i=0;i<(modest?74:135);i++){
  const a=tau*(rnd()-.5),r=1+rnd()*.24
  const x=6.13*cos(a)*r,z=1+10.56*sin(a)*r,size=.82+rnd()*1.7
  s.rock.stamp(s.kit.get('rock'+i%4),placed(v(x,ground(x,z)-size*.17,z),new Quaternion().setFromAxisAngle(up,a),size),{gloss:.63,tint:rgb(.83,.93,.85)})
  if(i%3===0)add(s,'fern'+i%4,v(x,ground(x,z)+.21,z),a,2.6+rnd()*1.8,{tint:rgb(.96,1.37,1.04),sway:.4,thin:.89})
 }
 for(let i=0;i<(modest?144:255);i++){
  const far=i%3===0,z=far?-1.4-rnd()*10:rnd()*9-2.5
  const x=(i%2?1:-1)*((far?1.58:4.24)+rnd()*(far?4.7:2.64))
  tuft(s,x,z,1.61+rnd()*2.26,true,i%4===0)
  if(i%3===1)add(s,'dock'+Math.floor(rnd()*3),v(x,ground(x,z),z),rnd()*tau,6.8,{tint:rgb(1.02,1.29,.93),gloss:.68,sway:.17})
 }
 // 둥근 수련 잎은 가장자리를 조금 말아 올려 물에 반사광이 맺히도록 한다.
 for(let i=0;i<85;i++){
  const x=rnd()*9.8-4.9,z=i<52?1.5-rnd()*10.8:6.1+rnd()*3.17
  if(ground(x,z)>y-.1||abs(x)<.75&&z< -2)continue
  const a=rnd()*tau,r=.31+rnd()*.7,along=turn(a,r),side=turn(a+PI/2,r*.9),base=v(x,y+.019+rnd()*.018,z)
  s.plants[zoneOf(z)].sheet(7,7,(u,t)=>{
   const d=(u-.5)**2+(t-.5)**2
   return {p:base.clone().addScaledVector(along,t-.5).addScaledVector(side,u-.5).add(v(0,.17*d+.012*sin(u*6+t*11))),
    uv:spot(cells.pad,u,t),tint:rgb(.84,1.18,1),ao:.94,mat:[.04,.2,.76,.82]}
  },true)
  if(i%7===0)aster(s,x,y+.17,z,.41,2,false,rgb(1.6,1,1.3))
 }
 // 세로 화면과 뒤돌아본 시점에서도 수면이 끊어지지 않게 가까운 물가에 자갈과 사초를 심는다.
 for(let i=0;i<46;i++){
  const x=rnd()*9-4.5,z=8.31+.55*cos(1.3*x)+rnd()*.83
  const r=.64+rnd()*.72
  s.rock.stamp(s.kit.get('rock'+i%4),placed(v(x,.44,z),new Quaternion().setFromAxisAngle(up,rnd()*tau),r),{gloss:.52,tint:rgb(.72,.83,.67)})
  tuft(s,x,z,r*.93,true,false)
  if(i%2)add(s,'moss1',v(x,.92,z),i,5.7,{tint:rgb(1.32,1.61,.95),sway:.08},up,false)
 }
 // 끝이 물에 닿을 듯 드리워진 버드나무 잎.
 for(const side of [-1,1]){
  const at=(x:number,h:number,z:number)=>side>0?v(x,h,z):v(-x+.12*h,h*1.24,z-1.52)
  const bough=branch(s.bark,[at(6.7,.3,-3.6),at(5.8,3.5,-3.1),at(4.9,5.3,-2.2),at(3.1,6.1,-1.8),at(1.33,6.4,-1.13)],.51,.022,{moss:.32,cover:.74})
  for(let k=0;k<8;k++){
   const p=bough.getPointAt(.34+k*.079),a=k*2.4
   const tip=p.clone().add(turn(a,1.54,1.1+rnd()*2.3))
   branch(s.bark,[p,p.clone().add(turn(a,.6,1.12)),tip],.16-k*.014,.012,{steps:9,sides:6})
   for(let j=0;j<5;j++){
    const q=tip.clone().add(turn(2.4*j,rnd()*.79,rnd()*.82))
    const wide=turn(j*2.4,2.73)
    s.still[zoneOf(q.z)].sheet(3,3,(u,t)=>({
     p:q.clone().addScaledVector(wide,u-.5).add(v(0,2.5*(t-.52)-.61*(u-.5)**2,.55*t)),
     uv:spot(cells.spray[(k+j)%4],u,t),tint:rgb(.87,1.24,.76),ao:.53+.47*t,mat:[.25*t,.1,.82,.3]
    }))
   }
  }
  for(let i=0;i<19;i++){
   const base=bough.getPointAt(.5+.49*rnd()),len=.98+rnd()*2.48,phase=i*2.4
   const atLeaf=(t:number)=>base.clone().add(v(t*.17*sin(phase+t*7),-len*t,t*.64*cos(phase)))
   const patch=s.plants[zoneOf(base.z)]
   stem(patch,[base,atLeaf(.33),atLeaf(.66),atLeaf(1)],.018,.003,rgb(1),[0,.3],9,4,cells.wood)
   for(let j=0;j<18;j++){
    const a=j*2.4+phase
    blade(patch,cells.green[j%4],atLeaf(j/18),turn(a,.12+rnd()*.24,-.3-rnd()*.16),turn(a+PI/2),.108,{sway:.32,thin:.84,tint:rgb(.62,.82,.48),steps:3})
   }
  }
 }
}

export function clearing(s:Stage,wet:boolean){
 hedges(s,wet)
 if(wet)marsh(s)
 else field(s)
}
