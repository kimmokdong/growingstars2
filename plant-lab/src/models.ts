import {Kit,mix,smooth,type V,type Tint} from './kit.ts'

// 한 종의 단계별 모습. n 은 1부터 세는 단계, p 는 키우기 방법이다. 흙 윗면이 y=0 이다.
export const G=2.39996,UP:V=[0,1,0]
export const dir=(a:number,e:number):V=>[Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)]
export const add=(a:V,b:V,s=1):V=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s]
export const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
// 끝으로 갈수록 처지는 가지
export function arc(at:V,a:number,e:number,len:number,drop:number,n=6){const r=[at];for(let i=1;i<=n;i++)r.push(add(r[i-1],dir(a,e-drop*(i-.5)/n),len/n));return r}
export const last=(p:V[])=>p[p.length-1],aim=(p:V[])=>sub(last(p),p[p.length-2])
export const along=(p:V[],t:number):V=>{const q=t*(p.length-1),i=Math.min(p.length-2,Math.floor(q));return add(p[i],sub(p[i+1],p[i]),q-i)}
type Blade={len:number;wide?:number;bend?:number;fold?:number;wave?:number;cup?:number;tint?:Tint;drop?:number;r?:number;strip?:string;stem?:Tint;swash?:number;wash?:number}
const lively=(k:Kit,t:Tint=1):V=>{const b=typeof t==='number'?[t,t,t]:t,q=k.r(.88,1.1),w=k.r(-.05,.05);return [b[0]*(q+w),b[1]*q,b[2]*(q-w)]}

// 잎자루 끝에 잎 한 장
export function stalk(k:Kit,card:string,at:V,a:number,e:number,len:number,o:Blade){
 const pts=arc(at,a,e,len,o.drop??.5,4),r=o.r??.011
 k.tube(o.strip??'c_stemgreen',pts,r,r*.7,{tint:o.stem,wash:o.swash})
 const d=e-(o.drop??.5)-.12;k.leaf(card,{at:last(pts),to:dir(a+k.r(-.12,.12),d),up:[k.r(-.15,.15),1,k.r(-.15,.15)],len:o.len,wide:o.wide,bend:o.bend??.75,fold:o.fold,wave:o.wave??.035,cup:o.cup,tint:lively(k,o.tint),wash:o.wash})
}
// 겹잎. 가운데 축 양옆에 작은잎이 마주 난다.
function compound(k:Kit,card:string|string[],at:V,a:number,e:number,len:number,leaf:number,ts:number[],o:Partial<Blade>&{side?:number}={}){
 const pts=arc(at,a,e,len,o.drop??.7,6),r=o.r??.012,c=Array.isArray(card)?card:[card,card]
 k.tube(o.strip??'c_stemgreen',pts,r,r*.5,{tint:o.stem,wash:o.swash})
 const x:V=[-Math.sin(a),0,Math.cos(a)],f=aim(pts)
 const one=(p:V,to:V,s:number,name:string)=>k.leaf(name,{at:p,to,up:[Math.cos(a)*.75,1,Math.sin(a)*.75],len:leaf*s,bend:(o.bend??.6)*k.r(.7,1.3),fold:o.fold??.28,wave:o.wave??.035,tint:lively(k,o.tint),wide:o.wide})
 for(const t of ts)for(const s of [-1,1]){const p=along(pts,t),q=Math.min(5,Math.floor(t*6)),d=sub(pts[q+1],pts[q]),m=Math.hypot(...d);one(p,add([d[0]/m*.5,d[1]/m*.5-.12,d[2]/m*.5],x,s*(o.side??.95)),k.r(.68,.88)*(.75+.25*Math.sin(t*3)),c[1])}
 one(last(pts),[f[0],f[1]-Math.hypot(...f)*.18,f[2]],1,c[0])
 return pts
}
// 곧게 선 줄기를 따라 잎이 나선으로 난다.
function stem(k:Kit,h:number,r:number,o:{strip?:string;at?:V;sway?:number;tint?:Tint;knots?:number;lean?:V;wash?:number}={}){
 const at=o.at??[0,-.04,0],w=o.sway??.05,l=o.lean??[0,0,0],pts:V[]=[0,.2,.45,.7,1].map((t,i)=>[at[0]+l[0]*t*t+(i?k.r(-w,w)*h:0),at[1]+h*t,at[2]+l[2]*t*t+(i?k.r(-w,w)*h:0)])
 k.tube(o.strip??'c_stemgreen',pts,r,r*.55,{tint:o.tint,knots:o.knots,wash:o.wash});return pts
}
export const whole=(k:Kit,name:string,h:number,o:{at?:V;roll?:number;to?:V;tint?:Tint;wash?:number;squash?:V;sink?:number}={})=>{
 const a=k.get(name).head,s=h/a.hi[1];k.part(name,{at:add(o.at??[0,0,0],[0,-(o.sink??.02),0]),to:o.to,size:s,roll:o.roll??0,tint:o.tint,wash:o.wash,squash:o.squash})
}
// 여러 겉면으로 된 포기는 각 조각을 같은 자리에 놓는다.
const ladder=(k:Kit,name:string,scale:number,o:{at?:V;roll?:number;tint?:Tint;to?:V}={})=>{for(const n of [name,name+'_0',...(name.startsWith('cheir')?[]:[name+'_1'])])if(k.has(n)){let c:V=[0,-.01,0];if(name.startsWith('cheir')){const h=k.get(n).head,e=k.frame([0,0,0],UP,undefined,scale,o.roll).elements,x=(h.lo[0]+h.hi[0])/2,z=(h.lo[2]+h.hi[2])/2;c=[-(e[0]*x+e[8]*z),-.05,-(e[2]*x+e[10]*z)]}k.part(n,{at:add(o.at??[0,0,0],c),size:scale,roll:o.roll,tint:o.tint??1.25,to:o.to})}}
function sprout(k:Kit,card:string,o:{h?:number;len?:number;at?:V;n?:number;wide?:number;tint?:Tint;strip?:string;stem?:Tint}={}){
 const h=o.h??.2,at=o.at??[0,0,0],a=k.r(0,6),top:V=[at[0]+k.r(-.03,.03),at[1]+h,at[2]+k.r(-.03,.03)]
 k.tube(o.strip??'c_stemgreen',[add(at,[0,-.03,0]),add(at,[k.r(-.02,.02),h*.5,0]),top],.014,.011,{tint:o.stem})
 for(let i=0;i<(o.n??2);i++)k.leaf(card,{at:top,to:dir(a+i*Math.PI*2/(o.n??2),.42),len:o.len??.17,wide:o.wide,bend:.5,fold:.1,tint:o.tint})
 return top
}
const cane=(k:Kit,a:V,b:V,r=.022)=>k.tube('cane',[a,b],r,r*.85,{rough:.02,stretch:1})
const tie=(k:Kit,y:number,x=0,z=0,r=.045)=>{const p:V[]=[];for(let i=0;i<=10;i++)p.push([x+Math.cos(i*.63)*r,y+i*.0025,z+Math.sin(i*.63)*r]);k.tube('bark',p,.006,.006,{tint:[1.5,1.35,1],tip:false,sides:6})}
// 흙 단면을 따라 뻗는 뿌리
function root(k:Kit,at:V,a:number,len:number,r:number,depth:number,tint:Tint=[2.1,1.95,1.6],wash=.85){
 const pts=[at];let q=a;const n=Math.max(3,Math.round(len/.07))
 for(let i=0;i<n;i++){q+=k.r(-.35,.35);const p=last(pts),w=mix(.24,.42,smooth(-.8,0,p[1]));if(p[0]>w)q=mix(q,-1.9,.6);if(p[0]<-w)q=mix(q,-1.24,.6);if(p[1]<-.74)break;pts.push([p[0]+Math.cos(q)*len/n,p[1]+Math.sin(q)*len/n,p[2]+k.r(-.004,.004)])}
 if(pts.length<3)return
 k.tube('c_stemgreen',pts,r,r*.25,{tint,wash,sides:6})
 if(depth)for(let i=1;i<pts.length-1;i++)for(const s of [-1,1])if(k.rnd()<.62)root(k,pts[i],q+s*k.r(.5,1.15),len*k.r(.25,.5),r*.45,depth-1,tint,wash)
}
const trumpet=(k:Kit,at:V,to:V,r:number,open=1,tint?:Tint)=>{
 k.disc('gloryflower',{at,to,r,tint,roll:k.r(0,6),squeeze:x=>mix(.10+.05*Math.sin(x*7),x<.28?.09+x*.42:.21+.79*smooth(.2,1.05,x)**.9,open),shape:x=>mix(x*1.7,x<.28?x*3.1:.87+.25*Math.sin((x-.28)*2.1),open)})
 for(let i=0;i<5;i++)k.leaf('lily',{at,to:add([to[0],to[1],to[2]],dir(i*1.257,k.r(-.2,.2)),.35),len:r*.75,wide:.9,bend:.25,tint:[.75,.95,.7]})
}
export const cupFlower=(k:Kit,card:string,at:V,to:V,r:number,cup=.35,o:{tint?:Tint;wash?:number;sepal?:string}={})=>{
 k.disc(card,{at,to,r,roll:k.r(0,6),shape:(x,q)=>cup*(x**1.6)+.05*Math.sin(q*5)*x*x,tint:o.tint,wash:o.wash})
 for(let i=0;i<5;i++)k.leaf('lily',{at:add(at,to,-.01),to:add([to[0]*.25,to[1]*.25,to[2]*.25],dir(i*1.257+.3,.05)),len:r*.72,wide:1.3,bend:-.3,tint:[.8,1,.6]})
}
const budCard=(k:Kit,card:string,at:V,to:V,len:number,fat=.32,o:{tint?:Tint;wash?:number}={})=>k.disc(card,{at,to,r:len,squeeze:x=>fat*Math.sin(Math.PI*x**.75)*(1-.25*x),shape:x=>x,tint:o.tint,wash:o.wash})

// 어린 포기에서 다 자란 포기까지, 통째로 스캔한 식물
type Grow={part:string;h:number[];tint?:Tint;young?:string;sink?:number;pups?:number}
const grow=({part,h,tint,young,sink,pups}:Grow)=>(k:Kit,n:number)=>{
 k.pot();const name=young&&n<h.length&&k.has(young)?young:part
 whole(k,name,h[n-1],{tint,roll:n*.35-.7,sink})
 if(pups&&n===h.length)for(let i=0;i<pups;i++){const a=.7+i*2.2;whole(k,part,h[n-1]*k.r(.28,.38),{at:[Math.cos(a)*.44,0,Math.sin(a)*.44],roll:a*2,tint,sink})}
}
const steps=(name:string,scale:number[],o:{tint?:Tint;extra?:(k:Kit,n:number)=>void}={})=>(k:Kit,n:number)=>{k.pot();ladder(k,name+'_'+n,scale[n-1],{roll:n*1.1,tint:o.tint});o.extra?.(k,n)}

const rose=(k:Kit,at:V,to:V,s:number,p:number)=>k.part(p===1?'rosepink':'rose',{at,to,size:s*(p===1?1.05:1),roll:k.r(0,6)})

export const models:Record<string,(k:Kit,n:number,p:number)=>void>={
 strawberry(k,n,p){
  k.pot();const leaves=[4,8,12,14,16][n-1],s=[.72,.98,1.15,1.2,1.28][n-1]
  const plant=(at:V,count:number,z:number)=>{for(let i=0;i<count;i++){
   const a=i*G+.4,inner=i/count,e=mix(.5,1.32,inner)
   compound(k,['straw2','straw'],add(at,[Math.cos(a)*.04,0,Math.sin(a)*.04]),a,e,(.42+.14*(1-inner))*z,.3*z*k.r(.85,1.1),[.985],{drop:.62,side:1.15,r:.011*z,bend:.5,fold:.32,stem:[1.1,1,.85]})
  }}
  plant([0,0,0],leaves,s)
  const hang=(a:number,len:number,what:(at:V,to:V)=>void)=>{const q=arc([Math.cos(a)*.06,.02,Math.sin(a)*.06],a,1.0,len,2.3,8);k.tube('c_stemgreen',q,.009,.006,{tint:[1.2,1.05,.8]});what(last(q),aim(q))}
  const flower=(a:number,e:number,len:number)=>{const q=arc([0,.03,0],a,e,len,.5);k.tube('c_stemgreen',q,.009,.007,{tint:[1.15,1.1,.8]});cupFlower(k,'strawflower',last(q),[Math.cos(a)*.5,.75,Math.sin(a)*.3+.55],.125,.2)}
  const berry=(a:number,len:number,size:number,ripe:number)=>hang(a,len,(at)=>k.part('berry',{at,to:[Math.cos(a)*.18,-1,Math.sin(a)*.18],size,roll:k.r(0,6),wash:1-ripe,tint:ripe===1?[1.15,.42,.38]:ripe?[1.3,.95,.6]:[1.15,1.35,.62]}))
  if(!p){
   if(n===3)for(const a of [.5,1.6,2.8])flower(a,1.2,.78)
   if(n===4){for(const a of [.9,3.6])flower(a,1.25,.82);for(const [a,l,s] of [[1.5,.72,.13],[2.2,.8,.15],[.35,.78,.12]])berry(a,l,s,0);berry(1.95,.7,.17,.5)}
   if(n===5){for(const [a,l,s] of [[1.5,.86,.27],[2.15,.93,.25],[.85,.95,.26],[.25,.9,.23],[2.8,.9,.24]])berry(a,l,s,1);berry(1.2,.7,.15,0);flower(4.2,1.3,.86)}
  }else if(n>2){
   // 기는줄기가 옆 화분으로 건너간다.
   const q:V[]=n===3?[[.05,.04,.05],[.35,.27,.2],[.66,.24,.28],[.88,-.02,.32]]:[[.05,.04,.05],[.34,.3,.25],[.68,.2,.52],[.96,-.42,.76]]
   k.tube('c_stemgreen',q,.011,.009,{tint:[1.5,.75,.6]})
   if(n===3)for(let i=0;i<3;i++)k.leaf('straw',{at:last(q),to:dir(i*1-.7,.5),len:.1,fold:.5})
   else{k.pot([.98,-.45,.78],.5);plant([.98,-.44,.78],n===4?4:7,n===4?.5:.68)
    if(n===5){const r:V[]=[[-.05,.04,.05],[-.35,.3,.24],[-.7,.16,.5],[-.95,-.46,.76]];k.tube('c_stemgreen',r,.01,.008,{tint:[1.5,.75,.6]});k.pot([-.98,-.5,.78],.44);plant([-.98,-.49,.78],4,.5);berry(1.6,.84,.23,1)}}
  }
 },
 tomato(k,n,p){
  k.pot();const h=[.42,.95,1.4,1.85,2.15][n-1]*(p?.86:1),r=[.014,.021,.026,.03,.033][n-1]
  const vine=(pts:V[],from:number,count:number,len:number)=>{for(let i=0;i<count;i++){const t=mix(from,.98,i/Math.max(1,count-1)),a=i*G+1;compound(k,'tomleaf',along(pts,t),a,mix(.25,.85,t),len*1.25*mix(1,.55,t),.4*mix(1.1,.68,t)*(n<3?.8:1.05),n<2?[.6]:[.42,.72],{drop:.62,r:.011,side:1.15,bend:.42,wave:.05,wide:1.18})}}
  const truss=(at:V,a:number,count:number,ripe:(i:number)=>number,size=.2)=>{
   const q=arc(at,a,.45,.7,1.75,8);k.tube('c_stemgreen',q,.014,.009)
   for(let i=0;i<count;i++){const t=.3+.7*i/(count-1||1),o=along(q,t),s=i%2?1:-1,w:V=[-Math.sin(a)*s,-.55,Math.cos(a)*s],e=add(o,w,.085);k.tube('c_stemgreen',[o,add(o,w,.045),e],.007,.007)
    const v=ripe(i),sz=size*mix(.72,1,v)*k.r(.92,1.06);k.part('cherry',{at:e,to:[w[0]*.25,-1,w[2]*.25],size:sz,roll:k.r(0,6),wash:v>.85?0:1-v*.5,tint:v>.85?1.05:v>.4?[2.1,1.15,.35]:[1.15,1.75,.62]})}
  }
  const flowers=(at:V,a:number,c:number)=>{const q=arc(at,a,.55,.46,1.1,5);k.tube('c_stemgreen',q,.01,.007);for(let i=0;i<c;i++){const o=along(q,.4+.6*i/Math.max(1,c-1)),d:V=dir(a+(i%2?.9:-.9),-.1);const e=add(o,d,.11);k.tube('c_stemgreen',[o,e],.006,.006);cupFlower(k,'tomflower',e,[d[0]*.6,-.05,d[2]*.6+.8],.078,-.12,{tint:[1.75,1.5,.95]})}}
  if(!p||n<3){
   const q=stem(k,h,r,{sway:.018,knots:n+2});vine(q,n<2?.5:.2,[4,7,11,13,14][n-1],[.3,.42,.55,.62,.64][n-1])
   if(n>1){cane(k,[.075,-.5,-.05],[.075,h+.22,-.05]);for(let y=.5;y<h;y+=.55)tie(k,y,.035,-.025,.062)}
   if(n===3){flowers(along(q,.62),1.2,4);flowers(along(q,.85),2.4,3)}
   if(n===4){truss(along(q,.5),1.35,7,i=>i<2?1:i<4?.55:.1);flowers(along(q,.86),2.1,4)}
   if(n===5){truss(along(q,.44),1.5,9,i=>i<8?1:.6,.225);truss(along(q,.7),.45,7,i=>i<4?1:.5,.21);truss(along(q,.86),2.5,5,()=>.1,.17)}
  }else{
   const q=stem(k,.55,r,{sway:.01});for(const s of [-1,1]){const w=n===3?.42:.66,b:V[]=[last(q),[s*w*.5,.82,.03],[s*w,h*.72,.05],[s*w*1.08,h,.03]];k.tube('c_stemgreen',b,r*.8,r*.45,{knots:4});vine(b,.1,n===3?7:9,.55);cane(k,[s*.28,-.5,-.06],[s*(w+.14),h+.18,-.06]);tie(k,h*.7,s*w,-.01,.07)
    if(n===3)flowers(along(b,.75),1.5+s*.6,3);else if(s<0){flowers(along(b,.6),1.9,4);flowers(along(b,.92),1.2,4)}else truss(along(b,.5),1.3,n===4?6:8,i=>n===4?.1:i<5?1:.5,n===4?.16:.21)}
   if(n===5){flowers(along(q,.95),1.6,3);truss([-.42,.9,.05],1.9,5,()=>.15,.16)}
   vine(q,.3,4,.55)
  }
 },
 sunflower(k,n,p){
  k.pot();if(n===1){const t=sprout(k,'pumpcot',{h:.3,len:.26,tint:[.95,1.05,.7]});for(let i=0;i<2;i++)k.leaf('sun',{at:t,to:dir(i*Math.PI+.6,1),len:.13,bend:.3});return}
  const tall=!p,h=n===2?.75:tall?[0,0,1.55,2.35,2.75][n-1]:[0,0,.95,1.15,1.25][n-1],r=n===2?.024:tall?.043:.055,q=stem(k,h,r,{strip:'c_stemsun',sway:.012})
  const c=n===2?6:tall?[0,0,9,12,13][n-1]:8;for(let i=0;i<c;i++){const t=mix(.2,.93,i/(c-1)),s=(tall?.6:.68)*(n===2?.62:1)*Math.sin(mix(.75,2.45,t));stalk(k,'sun',along(q,t),i*G+.5,mix(.35,.8,t),s*.62,{len:s,strip:'c_stemsun',r:.013,drop:.55,bend:.8,wave:.045,fold:.2})}
  if(tall&&n>2){cane(k,[-.1,-.5,-.07],[-.1,h+.1,-.07],.026);for(let y=.55;y<h;y+=.6)tie(k,y,-.05,-.035,.075)}
  const top=last(q),bud=(s:number,open:number)=>{const to:V=[.18,.75,.6];k.disc('sunback',{at:add(top,to,-s*.1),to,r:s,squeeze:x=>.62*Math.sin(Math.min(2.75,x*2.9))+.1*x,shape:x=>.62*(1-Math.cos(x*2.75)),tint:1.9});if(open)k.part('sunhead',{at:add(top,to,s*.72),to,size:s*1.15,squash:[.8,1.4,.8]})}
  if(n===3)bud(tall?.13:.18,0)
  if(n===4){if(tall)bud(.24,1);else{k.disc('sunback',{at:add(top,[0,.0,.02]),to:[.08,.55,.8],r:.25,shape:x=>-.05+.2*x*x,tint:1.7});k.part('sunhead',{at:add(top,[.01,.07,.09]),to:[.08,.55,.8],size:.72,squash:[.85,1.35,.85]})}}
  if(n===5){const s=tall?.86:1.28,to:V=[.12,.32,.95];k.disc('sunback',{at:add(top,[0,.02,.01]),to,r:s*.36,shape:x=>-.05+.14*x*x,tint:1.35});k.part('sunhead',{at:add(top,to,.13),to,size:s})}
 },
 glory(k,n,p){
  k.pot();if(n===1){const t=sprout(k,'glory',{h:.24,len:.2,tint:[1.05,1.15,.8]});k.leaf('glory',{at:t,to:dir(1.4,1.1),len:.1});return}
  const vine=(q:V[],count:number,from=.08,s=.27)=>{k.tube('c_stemgreen',q,.014,.007,{tint:[1.05,1,.8]});for(let i=0;i<count;i++){const t=mix(from,.98,i/(count-1)),o=along(q,t),a=Math.atan2(o[2],o[0])+k.r(-1,1);stalk(k,'glory',o,a,k.r(.1,.6),.17,{len:s*1.12*mix(1.1,.7,t)*k.r(.85,1.1),r:.008,drop:.5,fold:.15,bend:.55})}}
  if(p||n===2){
   const h=[0,.85,1.35,1.75,2.05][n-1];cane(k,[0,-.5,0],[0,h+.12,0],.027)
   if(n>2)for(const a of [.6,2.7,4.8])cane(k,[Math.cos(a)*.42,-.4,Math.sin(a)*.42],[Math.cos(a)*.05,h+.15,Math.sin(a)*.05],.016)
   for(const s of n<3?[0]:[0,2.1,4.2]){const q:V[]=[],turns=n<3?2:2.1;for(let i=0;i<=22;i++){const t=i/22,r=n<3?.05:mix(.4,.07,t);q.push([Math.cos(s+t*turns*6.28)*r,t*h,Math.sin(s+t*turns*6.28)*r])}vine(q,n<3?7:[0,0,11,15,17][n-1],.04,n<3?.24:.28)
    if(n===4)for(const t of [.35,.6,.82]){const o=along(q,t),a=Math.atan2(o[2],o[0]);trumpet(k,add(o,dir(a,.4),.08),dir(a,.8),.12,t>.7?.55:0)}
    if(n===5)for(const t of [.2,.42,.63,.86]){const o=along(q,t+s*.02),a=Math.atan2(o[2],o[0]);const to=dir(a,.35),e=add(o,to,.12);k.tube('c_stemgreen',[o,e],.008,.008);trumpet(k,e,to,.215*k.r(.9,1.08))}}
  }else{
   const H=1.75,ring:V[]=[];for(let i=0;i<=18;i++){const a=Math.PI*(1-i/18);ring.push([Math.cos(a)*.62,Math.max(0,Math.sin(a))*(H-.55)+.5,0])}ring.unshift([-.5,-.3,0],[-.53,-.02,0]);ring.push([.53,-.02,0],[.5,-.3,0]);k.tube('cane',ring,.019,.019,{rough:.02})
   const reach=[0,0,.42,.74,1.0][n-1]
   for(const s of [-1,1]){const q:V[]=[[s*.2,-.02,.1],[s*.45,.12,.08]];for(let i=0;i<=20;i++){const t=i/20*reach,a=Math.PI*(1-t/2),x=Math.cos(a)*.62*(s<0?1:-1),y=Math.max(0,Math.sin(a))*(H-.55)+mix(.1,.5,Math.min(1,t*4));q.push([x+Math.cos(i*1.9)*.035,y,Math.sin(i*1.9)*.045])}vine(q,[0,0,11,16,20][n-1],.08)
    if(n===4)for(const t of [.45,.7,.93]){const o=along(q,t);trumpet(k,add(o,[0,.05,.07]),[s*.2,.7,.6],.12,t>.9?.5:0)}
    if(n===5)for(const t of [.2,.36,.52,.68,.83,.97]){const o=along(q,t),to:V=[s*k.r(-.1,.45),k.r(.15,.5),.85],e=add(o,to,.1);k.tube('c_stemgreen',[o,e],.008,.008);trumpet(k,e,to,.21*k.r(.88,1.08))}}
  }
 },
 bean(k,n,p){
  if(!p&&n>2)k.window();k.pot()
  if(n===1){const t=sprout(k,'pumpcot',{h:.24,len:.17,wide:.8,tint:[1.15,1.1,.6]});for(let i=0;i<2;i++)k.leaf('bean',{at:add(t,[0,.02,0]),to:dir(i*Math.PI+1.2,.95),len:.14,bend:.3,tint:[.95,1.1,.65]});return}
  const h=[0,.62,.92,1.2,1.45][n-1],q=stem(k,h,.019,{sway:.014,knots:n+1}),t:V=[1,1.05,.95]
  if(n===2)for(let i=0;i<2;i++)k.leaf('pumpcot',{at:along(q,.3),to:dir(i*Math.PI+.3,.1),len:.14,tint:[1.3,1.15,.55]})
  const c=[0,4,7,9,11][n-1];for(let i=0;i<c;i++){const u=mix(n===2?.55:.2,1,i/(c-1)),s=mix(.44,.3,u)*(n===2?.8:1);compound(k,'bean',along(q,u),i*G+.7,mix(.45,.95,u),s*1.15,s,[.8],{drop:.7,side:1.1,tint:t,fold:.2,bend:.7,r:.012})}
  if(p){
   cane(k,[-.09,-.5,-.05],[-.09,h+.25,-.05]);tie(k,h*.55,-.045,-.025,.065)
   const spray=(u:number,a:number,what:(o:V,d:V,i:number)=>void,c:number)=>{const b=arc(along(q,u),a,.7,.36,.9,4);k.tube('c_stemgreen',b,.009,.007);for(let i=0;i<c;i++){const o=along(b,.4+.6*i/Math.max(1,c-1));what(o,dir(a+(i%2?.8:-.8),0),i)}}
   if(n>=3&&n<5)for(const [u,a] of n===3?[[.7,1.3],[.95,2.2]]:[[.93,1.5]])spray(u,a,(o,d,i)=>i%2?k.solid('beanside',{at:o,to:[d[0],.25,d[2]+.5],len:.15,fat:.5,tint:1.5}):k.leaf('beanflower',{at:o,to:[d[0],.4,d[2]+.6],up:[0,0,1],len:.15,cup:.5,bend:-.3,tint:1.45}),4)
   const pods=(u:number,a:number,c:number,L:number)=>spray(u,a,(o,d,i)=>k.solid('beanpod',{at:o,to:[d[0]*.28,-1,d[2]*.28+.12],len:L*k.r(.85,1.1),fat:.55,wide:1.75,tint:[.85,.95,.62],bend:k.r(-.25,.3),roll:k.r(-.6,.6)}),c)
   if(n===4){pods(.55,1.2,3,.4);pods(.72,2.5,2,.33)}
   if(n===5){pods(.52,1.3,3,.56);pods(.68,2.1,3,.55);pods(.8,.7,3,.5);pods(.92,1.6,2,.42)}
  }else if(n>2){
   root(k,[0,-.02,.275],-1.57,[0,0,.5,.66,.76][n-1],.017,n===3?1:2);if(n>3)for(const a of [-2.4,-.75,-2.0,-1.1].slice(0,n===4?2:4))root(k,[k.r(-.03,.03),-.05,.277],a,.5,.011,n===4?1:2)
   if(n===5){const o=along(q,.9);for(let i=0;i<3;i++)k.solid('beanside',{at:add(o,[i*.05-.05,.05+i*.03,.08]),to:[i*.5-.5,.6,.7],len:.13,fat:.5,tint:1.5})}
  }
 },
 // 텃밭
 carrot(k,n){
  k.window();k.pot();const c=[4,7,10,13][n-1],s=[.42,.66,.86,1][n-1]
  for(const [x,z] of n===1?[[-.22,1],[0,.9],[.22,1.05]]:[[-.26,.92],[.02,1],[.29,.9]]){
   const m=n===1?2:Math.round(c*.55);for(let i=0;i<m;i++){const a=i*G+x*9;k.leaf('carrot',{at:[x+Math.cos(a)*.014,0,.2+Math.sin(a)*.014],to:dir(a,mix(.85,1.4,i/m)),len:s*.86*z*k.r(.85,1.08),wide:n===1?.8:1.05,bend:.7,fold:.35,tint:[1.3,1.35,1]})}
   k.part('carrot',{at:[x,.035,.262],to:[k.r(-.05,.05),-1,0],size:[.2,.4,.6,.76][n-1]*z,squash:[[.55,.75,1.05,1.35][n-1],1,[.55,.75,1.05,1.35][n-1]],roll:k.r(0,6),tint:1.25})
   if(n<4)root(k,[x,-[.16,.36,.55,0][n-1]*z,.275],-1.57,.22,.005,1)
  }
 },
 sweetpotato(k,n){
  k.window();k.pot();const tint:V=[1,1,.95]
  const vine=(a:number,L:number,c:number)=>{const e=[1.1,.8,.62,.6][n-1],q=arc([0,0,.05],a,e,L,1.7,9);k.tube('c_stemgreen',q,.017,.009,{tint:[1.35,.95,.85]});for(let i=0;i<c;i++){const t=mix(.18,.98,i/(c-1));stalk(k,'sweet2',along(q,t),a+(i%2?1.1:-1.1)+k.r(-.3,.3),.85,.17,{len:.29*mix(1,.62,t),r:.009,stem:[1.3,.9,.85],drop:.55,fold:.22,bend:.55,tint,wave:.05})}}
  const v=[[1.2],[.5,2.2,4.2],[.15,1.2,2.2,3.1,4.6],[-.1,.75,1.5,2.3,3.2,4.1,5.2]][n-1];v.forEach((a,i)=>vine(a,[.35,.7,1.05,1.3][n-1]*(i%2?.86:1),[4,5,7,8][n-1]))
  if(n===1)k.part('sweettuber',{at:[0,-.05,.27],to:[.12,-1,0],size:.44,tint:[1.05,.78,.86],roll:1})
  root(k,[0,-.02,.27],-1.57,[.25,.4,.5,.5][n-1],.012,n>1?2:1,[2,1.4,1.3]);if(n>1)for(const a of [-2.5,-.65])root(k,[0,-.03,.272],a,.42,.011,1,[2,1.4,1.3])
  const tubers:[number,number,number,number][]=[[-.19,-.16,-1.8,1],[.19,-.18,-1.35,.92],[0,-.31,-1.6,1.02],[-.36,-.1,-1.42,.6],[.37,-.12,-1.75,.56]]
  if(n>2)for(const [x,y,a,z] of tubers.slice(0,n===3?3:5)){const s=(n===3?.24:.43)*z;k.tube('c_stemgreen',[[0,-.05,.27],[x*.5,y*.45,.275],[x,y+.03,.265]],.009,.011,{tint:[2,1.3,1.2],wash:.8});k.part('sweettuber',{at:[x,y,.27],to:[Math.cos(a),Math.sin(a),0],size:s,tint:[1.05,.78,.86],roll:k.r(0,6)})}
 },
 pepper(k,n,p){fruiting(k,n,{leaf:'pepper',flower:'pepperflower',h:[.4,.82,1.12,1.3],s:.42,fruit:(at,i,m)=>k.part('pepper',{at,to:[k.r(-.1,.1),-1,k.r(-.1,.1)],size:m===3?.2:.36*k.r(.88,1.05),roll:i*2,wash:m===3||(p?false:i>3)?1:p?.85:0,tint:m===3?[1.0,1.7,.6]:p?[3,2.3,.35]:i>3?[1.0,1.7,.6]:1.15})})},
 eggplant(k,n){fruiting(k,n,{leaf:'egg',flower:'eggflower',h:[.38,.78,1.1,1.32],s:.44,stem:[1.05,.75,.95],fruit:(at,i,m)=>k.part('eggplant',{at,to:[k.r(-.12,.12),-1,k.r(-.12,.12)],size:m===3?.26:.56*k.r(.85,1.05),squash:[.82,1,.82],roll:i*2,tint:1.5})})},
 pumpkin(k,n){
  k.pot();if(n===1){const t=sprout(k,'pumpcot',{h:.2,len:.3,strip:'c_stemrib',tint:[.95,1.05,.85]});stalk(k,'pump',t,1.3,1.1,.1,{len:.13,strip:'c_stemrib'});return}
  const vines:[number,number][]=n===2?[[1.1,.5]]:n===3?[[.6,1.05],[2.7,.8]]:[[.35,1.35],[2.75,1.15],[1.6,.7]]
  for(const [a,L] of vines){const q=arc([0,-.01,0],a,.75,L,1.75,8).map((v,i)=>[v[0],Math.max(v[1],Math.hypot(v[0],v[2])<.72?.09:-.83),v[2]] as V);k.tube('c_stemrib',q,.027,.013);const c=n===2?4:6;for(let i=0;i<c;i++){const t=mix(.06,.98,i/(c-1));stalk(k,'pump',along(q,t),a+(i%2?1:-1)*k.r(.7,1.3),1.05,.32*mix(1.1,.6,t),{len:.42*mix(1.05,.6,t)*(n===2?.75:1),strip:'c_stemrib',r:.018,drop:.45,bend:.5,fold:.12,wave:.05,tint:1.1})}
   if(n===3)for(const t of [.45,.75]){const o=along(q,t),e=add(o,[.02,.32,.12]);k.tube('c_stemrib',[o,e],.013,.013);cupFlower(k,'pumpflower',e,[.1,.8,.6],.19,.75)}
   if(n===4&&a!==1.6){const o=along(q,.42);k.tube('c_stemrib',[o,add(o,[0,.1,.12])],.012,.012);cupFlower(k,'pumpflower',add(o,[0,.14,.14]),[.1,.7,.7],.16,.75)}}
  if(n===4){k.part('pumpkin',{at:[.74,-.33,.72],to:[0,-1,0],size:.78,roll:1,tint:1.15});k.part('pumpkin',{at:[-.78,-.52,.55],to:[.1,-1,0],size:.5,roll:3,wash:.7,tint:[1.35,1.45,.55]})}
 },
 cabbage(k,n){k.pot();if(n===1)return seedlings(k,'cabbage',.2);rosette(k,'cabbage',[0,8,12,13][n-1],[0,.42,.58,.68][n-1],{e0:.25,e1:1.05,tint:1.15});if(n===3)k.part('cabbageyoung',{at:[0,.06,0],size:.92,tint:1.35});if(n===4)k.part('cabbagehead',{at:[0,-.08,0],size:.86,tint:1.15})},
 broccoli(k,n){k.pot();if(n===1)return seedlings(k,'cabbage',.2);const h=[0,.2,.27,.33][n-1];k.tube('c_stemgreen',[[0,-.05,0],[.01,h*.5,0],[0,h,0]],.055,.05,{tint:[1.35,1.3,1.1]});rosette(k,'cabbage',[0,9,13,16][n-1],[0,.48,.66,.76][n-1],{e0:.3,e1:1.15,y:h*.75,tint:[1,1.08,1.05],wide:.85});if(n>2)k.part('broccoli',{at:[0,h-.08,0],size:n===3?.34:.8,tint:1.35})},
 romanesco(k,n){k.pot();if(n===1)return seedlings(k,'cabbage',.2);rosette(k,'cabbage',n===2?9:13,n===2?.46:.66,{e0:.25,e1:.85,tint:[1.02,1.1,.92],wide:.85});if(n===3)k.part('romanesco',{at:[0,.05,0],size:.98,tint:1.1})},
 onion(k,n){
  k.window();k.pot();for(const [x,z] of n<2?[[-.24,1],[0,.9],[.24,1]]:[[-.27,.95],[.05,1.05],[.33,.8]]){
   const c=[2,4,6,7][n-1],L=[.4,.78,1.05,1.0][n-1]*z;for(let i=0;i<c;i++){const a=i*G+x*7,q=arc([x,0,.18],a,mix(1.05,1.5,i/c),L*k.r(.8,1.05),n===4?1.5:.55,7);k.tube('c_stemgreen',q,.019*z,.004,{tint:[1.0,1.2,1.05],taper:1.6})}
   const s=[.07,.15,.3,.43][n-1]*z;k.part('onion',{at:[x,-s*.72,.23],size:s*1.05,roll:x*9,tint:1.3});for(let i=0;i<4;i++)root(k,[x+k.r(-.03,.03),-s*.62,.275],-1.57+k.r(-.7,.7),.22,.005,0)
  }
 },
 garlic(k,n){
  k.window();k.pot();for(const [x,z] of [[-.24,.95],[.06,1.05],[.33,.85]]){
   const c=[2,4,6,7][n-1],L=[.35,.7,.95,1.05][n-1]*z;for(let i=0;i<c;i++){const a=(i%2?0:Math.PI)+x*2+k.r(-.35,.35);k.leaf('blade',{at:[x,.02+i*.03*n/2,.2],to:dir(a,1.25-i*.06),len:L*k.r(.8,1.05),wide:.75,bend:1.2,fold:.7,tint:[.95,1.08,.9]})}
   if(n>1)k.tube('c_stemgreen',[[x,-.06,.21],[x,.12*n*.6,.2]],.02*z,.015,{tint:[1.5,1.6,1.3]})
   const s=[.1,.16,.26,.4][n-1]*z;k.part('garlic',{at:[x,-s*.86,.24],size:s,roll:x*9,squash:n<3?[.6,1,.6]:undefined,tint:1.15});for(let i=0;i<5;i++)root(k,[x+k.r(-.04,.04),-s*.86,.275],-1.57+k.r(-.7,.7),.24,.005,0)
  }
 },
 corn(k,n){
  k.pot();const h=[.3,.95,1.75,2.1][n-1],q=stem(k,h,[.016,.03,.046,.052][n-1],{sway:.01,knots:n*2+1,tint:[1.25,1.2,.9]}),c=[4,7,10,11][n-1]
  for(let i=0;i<c;i++){const t=mix(.06,.94,i/(c-1)),L=[.45,.9,1.2,1.28][n-1]*Math.sin(mix(.85,2.4,t));k.leaf('corn',{at:along(q,t),to:dir((i%2?0:Math.PI)+.35+k.r(-.45,.45),mix(1.0,1.25,t)),len:L,wide:.72,bend:2.0,fold:.55,wave:.03,tint:[.82,1.02,.72]})}
  if(n>2){const t=last(q);for(let i=0;i<9;i++){const b=arc(t,i*G,i?.95:1.5,.34,.35,4);k.tube('bark',b,.007,.004,{tint:[2.1,1.75,.95],wash:.5});for(let j=0;j<6;j++)k.leaf('lily',{at:along(b,.25+.12*j),to:add(aim(b),dir(i*G+j*2.4,.2),.05),len:.045,wide:1.6,tint:[1.7,1.35,.6],wash:.4})}}
  const ear=(t:number,a:number,s:number,ripe:boolean)=>{const o=along(q,t),to=dir(a,1.12);if(ripe)k.part('cornear',{at:add(o,to,.07),to,size:s,tint:1.2,squash:[1.1,1,1.1]});for(let i=0;i<7;i++){const b=a+(i-3)*.85;k.leaf('corn',{at:add(o,dir(b,0),.02),to:add(to,dir(b,0),ripe&&Math.abs(i-3)>1?.42:.1),up:dir(b,.3),len:s*(ripe?.85:1.02),wide:.95,cup:.8,bend:ripe?.8:-.18,tint:[1.05,1.12,.8]})}for(let i=0;i<14;i++)k.tube('c_stemgreen',arc(add(o,to,s*.95),i*G,1.0,.15,1.9,5),.003,.002,{tint:ripe?[1.5,.8,.5]:[2.1,1.9,1.1],wash:1,sides:5})}
  if(n===3)ear(.5,1.35,.34,false);if(n===4){ear(.44,1.35,.66,true);ear(.58,2.6,.46,false)}
 },
 wheat(k,n){
  k.pot();const c=[22,30,30,30][n-1],h=[.35,.75,1.15,1.15][n-1],gold=n===4
  for(let i=0;i<c;i++){const a=i*G,r=.46*Math.sqrt((i+.5)/c),at:V=[Math.cos(a)*r,-.01,Math.sin(a)*r],t:Tint=gold?[2.2,1.75,.95]:[.95,1.1,.8]
   for(let j=0;j<(n===1?2:3);j++)k.leaf('blade',{at:add(at,[0,n>2?h*.22*j:0,0]),to:dir(a+j*2.3+k.r(-.5,.5),k.r(1.05,1.4)),len:h*k.r(.55,.8)*(n<3?1.25:.75),wide:.5,bend:k.r(.8,1.7),fold:.4,tint:t,wash:gold?.8:0})
   if(n>2){const q=arc(at,a+k.r(-.6,.6),1.45,h*k.r(.82,1.05),gold?.38:.16,6);k.tube('c_stemgreen',q,.008,.006,{tint:gold?[2.2,1.75,.9]:[1.1,1.2,.8],wash:gold?.9:0});k.part('wheatear',{at:last(q),to:aim(q),size:.36*k.r(.88,1.08),roll:k.r(0,6),wash:gold?0:.85,tint:gold?1.2:[1.0,1.35,.6]})}}
 },
 lettuce(k,n){k.pot();if(n===1)return seedlings(k,'kalanchoe',.17,[1.1,1.2,.8]);k.part('lettuce',{at:[0,n===2?.02:.07,0],size:n===2?.72:1.32,roll:n,tint:1.15})},
 basil:grow({part:'basil',h:[.42,.78,1.15],tint:1.25}),
 flowercabbage:grow({part:'flowercabbage',h:[.32,.58,.82],tint:1.2}),
 pineapple(k,n){k.pot();const s=[.5,.72,.95][n-1]??.95;if(n<4)k.part('pinecrown',{at:[0,-.03,0],size:s,tint:1.5});if(n>=2)rosette(k,'blade',[0,12,20,26][n-1],[0,.7,.98,1.15][n-1],{e0:.4,e1:1.25,wide:1.15,bend:.75,fold:.6,tint:[.85,1.0,.95],stalk:0});if(n===4){k.tube('c_stemgreen',[[0,0,0],[0,.38,0]],.05,.05,{tint:[1.2,1.2,1]});k.part('pineapple',{at:[0,.36,0],size:1.12,tint:1.5})}},
 rubus(k,n){k.pot();const c=[1,2,4][n-1];for(let i=0;i<c;i++){const a=i*1.9+.4;whole(k,n<3?'rubusleaf':'rubus',[.45,.68,1.05][n-1]*k.r(.85,1.05),{at:[Math.cos(a)*.18*(c>1?1:0),0,Math.sin(a)*.18],roll:a,tint:1.35})}},
 // 꽃밭
 rose(k,n,p){
  k.pot();if(p===2){const c=[1,2,4][n-2]??1;if(n===1){k.tube('c_stemgreen',[[0,-.1,0],[.02,.3,0]],.022,.018);for(let i=0;i<3;i++)compound(k,['rose','rose2'],[.015,.16+i*.05,0],i*2.1,.8,.2,.12,[.55],{r:.006,tint:1.1});return}for(let i=0;i<c;i++){const a=i*1.75+.9;whole(k,'rosebranch',[0,.75,1.05,1.3][n-1]*k.r(.85,1.04),{at:[Math.cos(a)*.13,0,Math.sin(a)*.13],to:add(UP,dir(a,0),c>1?.28:0),roll:a+1,tint:1.05})}return}
  const c=[1,3,4,5][n-1],h=[.35,.8,1.0,1.12][n-1];for(let i=0;i<c;i++){const a=i*G+.5,q=arc([Math.cos(a)*.04,-.05,Math.sin(a)*.04],a,n===1?1.45:1.28,h*k.r(.82,1.08),-.18,6);k.tube('c_stemgreen',q,.022,.012,{tint:[1.05,1,.85]});const m=[3,6,6,7][n-1];for(let j=0;j<m;j++){const t=mix(.28,.93,j/(m-1));compound(k,['rose','rose2'],along(q,t),a+j*G,.55,.3*(n===1?.6:1),.185*(n===1?.6:1),[.45,.8],{r:.008,drop:.6,tint:1.1,side:1.05})}
   if(n===3){const o=last(q),d=aim(q);k.part('tulip',{at:o,to:d,size:.165,squash:[.66,1,.66],roll:i,wash:.85,tint:p?[2.55,1.0,1.35]:[2.0,.16,.2]});const g=Math.hypot(...d);for(let j=0;j<5;j++)k.leaf('lily',{at:add(o,d,-.01),to:add([d[0]/g,d[1]/g,d[2]/g],dir(j*1.257,0),.42),up:dir(j*1.257+Math.PI,.2),len:.15,wide:2.2,cup:.5,bend:-.45,tint:[.7,.95,.5]})}
   if(n===4)rose(k,add(last(q),aim(q),-.2),add(aim(q),[0,.1,.05]),i===0?.62:k.r(.44,.56),p)}
 },
 hydrangea(k,n,p){
  k.pot();const c=[1,3,4,5][n-1],h=[.28,.55,.72,.82][n-1],head=p?'hydrapink':'hydrablue';for(let i=0;i<c;i++){const a=i*G+.8,q=arc([Math.cos(a)*.05,-.04,Math.sin(a)*.05],a,c===1?1.5:1.12,h*k.r(.88,1.08),-.15,6);k.tube('c_stemgreen',q,.022,.017,{tint:[1.05,.98,.8]});const m=[2,3,3,3][n-1];for(let j=0;j<m;j++)for(const s of [0,Math.PI])stalk(k,'hydra',along(q,mix(.4,.94,j/(m-1||1))),a+j*1.57+s,.5,.07,{len:[.26,.4,.46,.48][n-1]*mix(1.05,.8,j/m),drop:.4,bend:.7,fold:.25,tint:1.35,r:.011})
   if(n>2)k.part(head,{at:add(last(q),[0,n===3?0:.0,0]),to:add(aim(q),[0,.06,0]),size:n===3?.24:k.r(.6,.72),roll:i*1.3,wash:n===3?.85:0,tint:n===3?[1.25,1.6,.8]:1.12})}
 },
 sawahydra(k,n){k.pot();const c=[2,5,5][n-1];for(let i=0;i<c;i++){const a=i*G+.6;whole(k,n<3?'sawahydraleaf':'sawahydra',[.42,.62,1.0][n-1]*k.r(.82,1.05),{at:[Math.cos(a)*.16*(c>1?1:0),0,Math.sin(a)*.16*(c>1?1:0)],to:add(UP,dir(a,0),c>1?.3:0),roll:a,tint:1.35})}},
 tulip(k,n,p){
  k.pot();const spots:[number,number][]=[[0,.18],[-.27,-.05],[.28,-.02],[.02,-.27],[-.14,.38]],color:{tint?:Tint;wash?:number}=p?{tint:[2.6,1.25,1.75],wash:1}:{tint:[2.5,1.45,.7]}
  for(const [i,[x,z]] of spots.entries()){const at:V=[x,0,z],h=[0,.35,.72,.98][n-1]*k.r(.9,1.08);if(n===1)k.part('onion',{at:[x,-.17,z],size:.24,roll:i,wash:.4,tint:[1.5,1.05,.65]})
   const m=n===1?2:3;for(let j=0;j<m;j++)k.leaf('tulip',{at,to:dir(i*1.3+j*2.2,n===1?1.42:1.25),len:[.34,.55,.78,.88][n-1]*k.r(.85,1.05),wide:n===1?1.4:2.0,cup:.55,bend:n===1?.1:.75,fold:.3,wave:.03,tint:[1.25,1.5,1.1]})
   if(n>2){const q=arc([x,0,z],i*2,1.5,h,.12,5);k.tube('c_stemgreen',q,.02,.017,{tint:[1.15,1.25,.95]});k.part('tulip',{at:last(q),to:aim(q),size:n===3?.19:.34,squash:n===3?[.62,1.15,.62]:undefined,roll:i*2,...(n===3?{wash:.9,tint:[1.35,1.9,.7] as V}:color)})}}
 },
 lily(k,n){
  k.pot();const c=n===1?3:3;for(let i=0;i<c;i++){const a=i*2.1+.9,at:V=[Math.cos(a)*.24,-.02,Math.sin(a)*.24],h=[.3,.72,1.1,1.25][n-1]*k.r(.88,1.06);if(n===1){k.part('lilyleaves',{at,size:.36,tint:1.4});continue}
   const q=arc(at,a,1.45,h,.12,6);k.tube('c_stemgreen',q,.02,.014,{tint:[.95,1.05,.8]});k.part('lilyleaves',{at:add(at,[0,.02,0]),to:aim(q),size:.55,roll:i,tint:1.4});const m=Math.round(h*17);for(let j=0;j<m;j++){const t=mix(.32,.97,j/m);k.leaf('lily',{at:along(q,t),to:dir(j*G,.55),len:mix(.34,.17,t),wide:1.15,bend:.8,fold:.3,tint:[.85,1.05,.7]})}
   if(n>2){const m=n===3?3:4;for(let j=0;j<m;j++){const b=arc(along(q,.86+j*.045),a+j*G+1,.55,.2,-.3,4);k.tube('c_stemgreen',b,.011,.009,{tint:[.95,1,.8]});if(n===3||j===3)k.part('lilybud',{at:last(b),to:add(aim(b),[0,-.05,0]),size:.2,tint:n===3?[1.05,1.25,.7]:1.2});else k.part('lily',{at:last(b),to:[Math.cos(a+j*G+1)*.8,-.12,Math.sin(a+j*G+1)*.8+.35],size:.44,roll:j,tint:1.2})}}}
 },
 starlily(k,n){k.pot();for(const [i,[x,z]] of ([[-.2,.12],[.22,.05],[0,-.22]] as [number,number][]).entries())whole(k,n<3?'starlilyleaf':i?'starlilysmall':'starlily',[.38,.7,i?1.0:1.2][n-1]*k.r(.9,1.05),{at:[x,0,z],roll:i*2.1+.5,tint:1.25})},
 daylily(k,n,p){
  k.pot();const c=[7,14,18,20][n-1],L=[.45,.8,1.0,1.05][n-1];for(let i=0;i<c;i++){const a=i*G;whole(k,'daylilyleaf',L*k.r(.75,1.05),{at:[Math.cos(a)*.1,0,Math.sin(a)*.1],to:add(UP,dir(a,0),k.r(.12,.5)),roll:k.r(0,6),tint:[1.15,1.2,1]})}
  const f=p?'daylily2':'daylily';if(n===3)for(let i=0;i<3;i++){const a=i*2.1+.8,q=arc([Math.cos(a)*.08,0,Math.sin(a)*.08],a,1.42,1.12,.1,5);k.tube('c_stemgreen',q,.015,.012);for(let j=0;j<3;j++)k.part('lilybud',{at:last(q),to:add(aim(q),dir(j*2.1,0),.09),size:.17-j*.03,tint:[1.15,1.35,.7]})}
  if(n===4)for(let i=0;i<4;i++){const a=i*1.65+.7;whole(k,f,1.32*k.r(.86,1.04),{at:[Math.cos(a)*.13,0,Math.sin(a)*.13],to:add(UP,dir(a,0),.14),roll:a+i,tint:1.1})}
 },
 iris(k,n){
  k.pot();const fans=[[0,0]],c=[6,10,12,13][n-1],L=[.5,.92,1.15,1.2][n-1];for(let i=0;i<c;i++){const s=i%2?1:-1,x=(i-c/2)*.035,a=s>0?.1:Math.PI-.1;k.leaf('blade',{at:[x*2,0,k.r(-.16,.16)],to:add(UP,[s*k.r(.05,.32),0,k.r(-.22,.22)]),up:[0,0,1],len:L*k.r(.72,1.05),wide:.9,bend:k.r(.05,.5),fold:.2,tint:[.95,1.05,.85]})}void fans
  if(n>2)for(let i=0;i<(n===3?2:4);i++){const a=i*1.7+.5,q=arc([Math.cos(a)*.1,0,Math.sin(a)*.1],a,1.44,(n===3?1.05:1.2)*k.r(.86,1.08),.08,6);k.tube('c_stemgreen',q,.017,.014,{tint:[1.05,1.15,.8]});k.leaf('blade',{at:along(q,.45),to:add(aim(q),dir(a,0),.05),len:.5,wide:.8,fold:.5});if(n===3)k.part('lilybud',{at:last(q),to:aim(q),size:.27,tint:[1.35,1.4,.4]});else k.part('iris',{at:last(q),to:aim(q),size:.52,roll:a*2,tint:1.12})}
 },
 camellia(k,n,p){woody(k,n,'camellia',{h:[.55,.9,1.15],len:.3,tint:1.5,flower:(at,to,i)=>k.part('camellia',{at,to,size:.34,roll:i,...(p?{wash:.92,tint:[2.3,1.9,1.9] as V}:{tint:1.2})}),bud:'camellia',budWash:p?{wash:.92,tint:[2.3,1.9,1.9]}:{}})},
 azalea(k,n,p){woody(k,n,'azalea',{h:[.45,.7,.85],len:.19,wide:true,tint:1.15,flower:(at,to,i)=>k.part('azalea',{at,to,size:.36,roll:i,...(p?{wash:.9,tint:[2.1,1.15,1.85] as V}:{tint:1.15})}),bud:'azalea',budWash:p?{wash:.9,tint:[2.1,1.15,1.85]}:{}})},
 orchid(k,n){
  k.pot();const m=[3,5,6,6][n-1];for(let i=0;i<m;i++)k.leaf('lily',{at:[0,.02+i*.012,0],to:dir((i%2?0:Math.PI)+.3+k.r(-.25,.25),.98),len:[.4,.6,.72,.74][n-1]*k.r(.85,1.05),wide:3.1,bend:1.15,fold:.35,wave:.012,tint:[.62,.95,.55]});for(let i=0;i<5;i++)k.tube('c_stemgreen',arc([0,.03,0],i*1.3+.5,.2,.34,1.0,5),.014,.011,{tint:[1.5,1.6,1.3],wash:.6})
  if(n>2)for(const s of n===3?[1]:[1,-1]){const q:V[]=[[0,.05,0],[s*.1,.5,.03],[s*.16,.95,.05],[s*.36,1.25,.1],[s*.68,1.3,.16],[s*.92,1.14,.2]].map(v=>[v[0]*(n===3?.8:1),v[1]*(n===3?.8:1),v[2]] as V);k.tube('c_stemgreen',q,.015,.008,{tint:[.95,.8,.65],knots:5});if(s>0)cane(k,[.03,-.3,-.03],[.13,.98*(n===3?.8:1),.02],.011);const c=n===3?6:7;for(let j=0;j<c;j++){const o=along(q,mix(.52,1,j/(c-1))),d:V=[s*.12+(j%2?.14:-.14),-.15,.9],e=add(o,d,.07);k.tube('c_stemgreen',[o,e],.007,.007,{tint:[1,.8,.7]});if(n===3||j>4)k.part('orchidbud',{at:e,to:[d[0],-.3,.6],size:.095,tint:[1.5,1.35,1.3]});else k.part('orchid',{at:e,to:d,up:[0,1,0],size:.36*k.r(.92,1.04),tint:1.35})}}
 },
 waterlily(k,n){
  k.pot(undefined,1.0,{soil:false});k.soil(.40,-.42,.02);k.water(-.03);const c=[2,4,6,7][n-1],s=[.17,.2,.22,.23][n-1]
  for(let i=0;i<c;i++){const a=i*G+.4,r=c<3?.24:.14+.23*Math.sqrt(i/c),at:V=[Math.cos(a)*r,-.018+i*.004,Math.sin(a)*r];k.tube('c_stemgreen',[[0,-.42,0],[at[0]*.6,-.25,at[2]*.6],at],.008,.008,{tint:[1,.8,.6]});k.disc(i%3===1?'padsmall':'padbig',{at,to:UP,r:s*k.r(.85,1.12),roll:a,shape:x=>.02*x*x,tint:n<3?[1.1,1.15,.9]:1.1})}
  if(n===3)for(const [x,z] of [[.12,.2],[-.22,.05]]){k.tube('c_stemgreen',[[0,-.4,0],[x,.12,z]],.013,.012,{tint:[1,.9,.6]});k.part('waterlily',{at:[x,.1,z],size:.2,squash:[.55,1.2,.55],tint:[1.15,1.1,1]})}
  if(n===4){k.part('waterlily',{at:[.1,.0,.18],size:.52,tint:1.15});k.part('waterlily',{at:[-.32,.0,-.08],size:.34,squash:[.8,1.05,.8],roll:2,tint:1.15})}
 },
 gentian(k,n){k.pot();const c=[4,6,7][n-1];for(let i=0;i<c;i++){const a=i*G,r=.34*Math.sqrt(i/c);whole(k,n<3?'gentianleaf':'gentian',[.28,.5,.85][n-1]*k.r(.82,1.08),{at:[Math.cos(a)*r,0,Math.sin(a)*r],to:add(UP,dir(a,0),.15),roll:a,tint:n<3?[2.4,2.55,1.7]:1.95})}},
 thistle(k,n){k.pot();if(n===1){rosette(k,'carrot',8,.4,{e0:.15,e1:.7,wide:1,tint:[1.2,1.25,1],stalk:0});return}const c=n===2?1:3;for(let i=0;i<c;i++){const a=i*2.1+.5;whole(k,n===2?'thistlebud':'thistle',[0,.95,1.55][n-1]*(i?k.r(.72,.85):1),{at:c>1?[Math.cos(a)*.17,0,Math.sin(a)*.17]:undefined,roll:a,tint:1.4})}},
 hibiscus(k,n){
  k.pot();const c=[1,4,5][n-1],h=[.5,.72,.62][n-1];for(let i=0;i<c;i++){const a=i*G+.5,q=arc([Math.cos(a)*.03,-.05,Math.sin(a)*.03],a,c>1?1.05+.4*(i%2):1.5,h*k.r(.88,1.06),-.2,6);k.tube('bark',q,[.012,.02,.026][n-1],.007,{tint:[2.5,2.2,1.8],wash:.5})
   const m=[6,7,5][n-1];for(let j=0;j<m;j++)stalk(k,'hydra',along(q,mix(n===3?.3:.38,1,j/(m-1))),j*G+i*1.3,mix(.45,1.0,j/m),.08,{len:.27*k.r(.8,1.06)*mix(1.08,.72,j/m),wide:1.3,drop:.4,bend:.55,fold:.25,r:.007,tint:[.95,1.12,.85]})
   if(n===3){const d=aim(q),g=Math.hypot(...d);if(i<4)whole(k,'hibiscus',.55,{at:add(last(q),d,-.35),to:[d[0]/g+Math.cos(a)*.25,d[1]/g,d[2]/g+Math.sin(a)*.25],roll:a*1.7+2,tint:1.15})}}
 },
 gerbera:grow({part:'gerbera',young:'gerberaleaf',h:[.28,.44,.9],tint:1.1,sink:-.04}),
 poinsettia(k,n){k.pot();whole(k,'poinsettia',[.42,.65,.92][n-1],{roll:n*.35-.7,sink:.1,...(n===1?{wash:.94,tint:[.5,.9,.36] as V}:n===2?{wash:.42,tint:[1.05,.98,.55] as V}:{tint:1.15})})},
 guzmania(k,n){k.pot();whole(k,n===1?'guzmanialeaf':'guzmania',[.5,.98,1.35][n-1],{roll:n,tint:1})},
 jasmine(k,n){k.pot();const h=[.6,1.0,1.25][n-1];for(const s of [-1,1])cane(k,[s*.32,-.4,-.05],[s*.32,h+.1,-.05],.017);for(let y=.35;y<h;y+=.32)cane(k,[-.4,y,-.03],[.4,y,-.03],.012);if(n<3){for(let i=0;i<[3,6][n-1];i++){const s=i%2?1:-1,q:V[]=[[s*.06*i,-.03,0],[s*.3,h*.35,.02],[s*(.32-.1*i),h*.68,-.02],[-s*.12,h*(1-.08*i),.02]];k.tube('c_stemgreen',q,.011,.007,{tint:[1.1,.8,.7]});for(let j=0;j<(n===1?7:9);j++)for(const w of [1,-1])k.leaf('camellia',{at:along(q,.1+.88*j/(n===1?6:8)),to:[w,.35+k.r(-.3,.3),.45],up:[k.r(-.3,.3),.55,1],len:.17*k.r(.8,1.1),bend:.5,fold:.22,tint:[1.05,1.25,.85]})}return}
  const c=9;for(let i=0;i<c;i++){const t=(i+.5)/c,x=(i%2?1:-1)*k.r(.04,.26);k.tube('c_stemgreen',[[x*.2,-.03,0],[x*.7,h*t*.5,.01],[x,h*t*.85,.01]],.011,.007,{tint:[1.1,.8,.7]});k.part('jasmine',{at:[x,h*t*.72+.05,0],to:[x*.8,n===3?.45:1,.45],size:.55*k.r(.85,1.08),roll:k.r(0,6),tint:1.25})}},
 sedum(k,n){k.pot();const c=[9,16,22][n-1];for(let i=0;i<c;i++){const a=i*G,r=.52*Math.sqrt((i+.5)/c);whole(k,'sedum',[.22,.36,.55][n-1]*k.r(.8,1.1),{at:[Math.cos(a)*r,0,Math.sin(a)*r],to:add(UP,dir(a,0),r*.9),roll:k.r(0,6),tint:n<3?[1.05,1.45,.75]:1.3,wash:n<3?.55:0})}},
 dandelion(k,n){k.pot();const s=[1.5,1.7,1.8,1.9,1.95][n-1];k.part('dand'+'edcba'[n-1],{at:[0,-.01,0],size:s,tint:1.45,roll:n*.9})},
 gazania:steps('gazan',[4,3.8,3.9,4,3.9]),ursinia:steps('ursin',[4.2,3.8,3.6,3.6,3.4]),empodium:steps('empod',[4,4.1,4.2,4.4,4.3]),
 celandine(k,n){k.pot();ladder(k,'celan_'+[1,5,4,2,3][n-1],[3,3.4,3.8,4.1,4.4][n-1],{roll:n})},
 vinca(k,n){k.pot();const c=[3,3,3,3,2][n-1];for(let i=0;i<c;i++){const a=i*2.1+.6;ladder(k,'vinca_'+n,[2.4,2.6,2.8,2.9,2.9][n-1]*k.r(.85,1.05),{at:[Math.cos(a)*.2,0,Math.sin(a)*.2],roll:a})}},
 button:steps('stink',[4.6,4.7,4.9]),
 // 잎을 보는 식물
 anthurium:steps('anthu',[3.2,2.6,1.75,1.85,1.75]),calathea:steps('calat',[3.4,3.2,2.6,2.6,2.4]),
 rattle:grow({part:'rattle',h:[.45,.72,1.02],tint:1.25}),
 pachira(k,n){k.pot();ladder(k,'pachi_'+n,[1.25,1.15,1.35,1.12][n-1],{roll:n*.8})},
 croton:grow({part:'croton',h:[.6,1.0,1.42],tint:1.35}),dracaena:grow({part:'dracaena',h:[.65,1.15,1.7],tint:1.35}),yucca:grow({part:'yucca',h:[.7,1.2,1.75],tint:1.25}),
 peacelily:grow({part:'peacelily',h:[.45,.75,1.1],tint:[.86,.84,.66]}),bromeliad:grow({part:'bromeliad',h:[.45,.72,1.0],tint:1.25}),
 spider(k,n){k.part('spidera',{at:[0,-.88+.0,0],size:1,tint:1.2});void n},
 banyan:grow({part:'banyan',h:[.55,.95,1.4],tint:1.7}),redbud:grow({part:'redbud',h:[.5,.95,1.45],tint:[.8,.84,.7]}),coleus:grow({part:'coleus',h:[.4,.72,1.05],tint:1.2}),
 heart(k,n){k.pot();ladder(k,'heart_1',[.95,1.4,1.9][n-1],{roll:n*.9,at:[0,-.02,0]})},
 fern:steps('fern',[1.75,1.75,1.5,1.45]),
 sorrel(k,n){k.pot();const c=[9,22,38,46][n-1];for(let i=0;i<c;i++){const a=i*G,r=.52*Math.sqrt((i+.3)/c),id=n===1?2+i%2:n<4?(i%3?7:2+i%2):[7,5,6,7,1][i%5];ladder(k,'sorre_'+id,k.r(3.6,5.2)*[.8,.95,1.1,1.2][n-1],{at:[Math.cos(a)*r,0,Math.sin(a)*r],roll:k.r(0,6),to:add(UP,dir(a,0),r*.5)})}},
 nettle(k,n){k.pot();const c=[7,6,5,5,6][n-1];for(let i=0;i<c;i++){const a=i*G,r=.36*Math.sqrt(i/c);ladder(k,'nettl_'+n,[4.5,4.6,4.8,5.2,5.4][n-1]*k.r(.8,1.05),{at:[Math.cos(a)*r,0,Math.sin(a)*r],roll:a})}},
 kalanchoe(k,n){k.pot();if(n===1)return rosette(k,'kalanchoe',6,.3,{e0:.35,e1:1.0,stalk:.04});if(n===2)return rosette(k,'kalanchoe',14,.48,{e0:.2,e1:1.2,stalk:.08});k.part('kalanchoe',{at:[0,-.02,0],size:1.5,tint:1.1})},
 pitcher(k,n){k.pot();const c=[3,5,8,11][n-1],h=[.35,.62,.9,1.2][n-1];for(let i=0;i<c;i++){const a=i*G+.6,r=.05+.2*Math.sqrt(i/c);k.part('pitcher',{at:[Math.cos(a)*r,-.03,Math.sin(a)*r],to:add(UP,dir(a,0),.22+.1*(i%3)),size:h*k.r(.72,1.05),roll:a+1.2,wash:n===1?.55:0,tint:n===1?[1.2,1.5,.7]:1.25})}},
 // 다육식물과 선인장
 cactus(k,n){k.pot();if(n===1)return k.part('cactuscol',{at:[0,-.05,0],size:.55,tint:1.3});if(n===2){k.part('cactuscol',{at:[0,-.05,0],size:1.0,tint:1.3});return}k.part('cactus',{at:[0,-.05,0],size:n===3?1.25:1.5,tint:1.3});if(n===4){k.part('cactusflower',{at:[.33,.98,.3],to:[.75,.45,.65],size:.5,tint:1.15});k.part('cactusflower',{at:[-.3,.72,.27],to:[-.6,.5,.8],size:.4,tint:1.15,roll:2})}},
 bunny:grow({part:'bunny',h:[.45,.8,1.15],tint:1.35}),barrel:grow({part:'barrel',h:[.26,.48,.78],tint:1.15,pups:2}),trigona:grow({part:'trigona',h:[.4,.72,1.08],tint:1.9}),
 aloe(k,n){k.pot();if(n===1)return rosette3(k,'aloeleaf',5,.36);if(n===2)return rosette3(k,'aloeleaf',9,.6);k.part('aloe',{at:[0,-.02,0],size:n===3?1.45:1.75,tint:[.98,1,.92]});if(n===4)for(const a of [.9,2.3]){for(let i=0;i<4;i++)k.part('aloeleaf',{at:[Math.cos(a)*.43,-.01,Math.sin(a)*.43],to:dir(a+i*1.6,1.1),size:.3,tint:1.3})}},
 snake(k,n){k.pot();const c=[2,4][n-1];if(c)for(let i=0;i<c;i++)k.leaf('snake',{at:[(i-(c-1)/2)*.12,-.02,k.r(-.06,.06)],to:add(UP,[(i-(c-1)/2)*.12,0,k.r(-.1,.1)]),up:[k.r(-.4,.4),0,1],len:[.42,.75][n-1]*k.r(.75,1.05),cup:.6,bend:.12,twist:.5,fold:.1,tint:1.25});else{k.part('snakeplant',{at:[0,-.03,0],size:n===3?1.05:1.42,tint:1.25});if(n===4)for(let i=0;i<2;i++)k.leaf('snake',{at:[.42,-.02,.25-i*.1],to:[.1*i,1,.05],up:[0,0,1],len:.4-.1*i,cup:.6,bend:.1})}},
 jade(k,n){k.pot();if(n===1)return k.part('jadesprig',{at:[0,.02,0],size:.42,tint:1.35});if(n===2){k.tube('bark',[[0,-.05,0],[.01,.16,0],[0,.3,0]],.035,.028,{tint:1.6});k.part('jadesprig',{at:[0,.24,0],size:.62,tint:1.35});k.part('jadesprig',{at:[.03,.15,.03],to:[.8,.7,.3],size:.38,tint:1.35,roll:2});return}const h=n===3?.34:.5;k.tube('bark',[[0,-.05,0],[.03,h*.5,0],[0,h,0]],n===3?.05:.075,.05,{tint:1.6});for(let i=0;i<(n===3?2:4);i++){const a=i*1.7+.5;k.tube('bark',[[0,h*.6,0],[Math.cos(a)*.13,h*.95,Math.sin(a)*.13]],.035,.025,{tint:1.6});k.part('jadesprig',{at:[Math.cos(a)*.13,h*.9,Math.sin(a)*.13],to:dir(a,.75),size:n===3?.5:.62,roll:i,tint:1.35})}k.part('jade',{at:[0,h-.04,0],size:n===3?.95:1.35,roll:1,tint:1.35})},
 aeonium(k,n){k.pot();const f=(at:V,to:V,s:number,i:number)=>k.part('aeonium',{at,to,size:s,roll:i,...(n===1?{wash:.6,tint:[1.0,1.5,.7] as V}:{tint:1.45})});if(n===1)return f([0,.08,0],UP,.45,0);const heads:[number,number,number][]=n===2?[[0,.45,.72]]:[[.5,.82,.78],[2.5,.62,.6],[4.5,.7,.66]];heads.forEach(([a,h,s],i)=>{const r=n===2?0:.24,q:V[]=[[0,-.05,0],[Math.cos(a)*r*.5,h*.5,Math.sin(a)*r*.5],[Math.cos(a)*r,h,Math.sin(a)*r]];k.tube('bark',q,.045,.035,{tint:1.7});f(last(q),add(UP,dir(a,0),r),s,i*2)})},
 echeveria:(k,n)=>{k.pot();whole(k,n<3?'echeveriayoung':'echeveria',[.24,.4,.82][n-1],{roll:n*.4,tint:1.4})},afterglow:grow({part:'afterglow',h:[.2,.36,.5],tint:1.3,pups:3}),haworthia:grow({part:'haworthia',h:[.26,.44,.62],tint:1.75,pups:3}),
 adromischus:grow({part:'adromischus',h:[.28,.5,.76],tint:1.3}),agavevic:grow({part:'agavevic',h:[.24,.46,.72],tint:1.35}),agaveatt:grow({part:'agaveatt',h:[.36,.6,.86],tint:1.35}),spiky:grow({part:'spiky',h:[.36,.65,.98],tint:1.15,pups:2}),
 lithops(k,n,p){k.pot([0,0,0],1,{soil:true});const s=[.58,.8,1.03][n-1];k.part(p?'lithopsb':'lithopsa',{at:[0,n===3?-.03:-.0,0],size:s,roll:1,tint:p?1.7:1.3})},
 cheiridopsis:steps('cheir',[3.4,3.3,2.6,2.2,1.98]),iceplant:steps('icepl',[7,6.5,5.2,4.1,3.9],{tint:1.35})
}
// 가지마다 잎이 어긋나게 달리고 꽃 진 자리에 열매가 열리는 채소
function fruiting(k:Kit,n:number,o:{leaf:string;flower:string;h:number[];s:number;stem?:Tint;fruit:(at:V,i:number,n:number)=>void}){
 k.pot();const h=o.h[n-1],st=o.stem??1;if(n===1){const t=sprout(k,'pumpcot',{h:.2,len:.13,wide:.6,tint:[.9,1.05,.7],stem:st});for(let i=0;i<4;i++)stalk(k,o.leaf,add(t,[0,.02,0]),i*G,.75,.07,{len:o.s*.55,stem:st});return}
 const q=stem(k,h*.55,.036,{sway:.01,knots:3,tint:st}),tops:V[][]=[q];for(let i=0;i<(n===2?2:4);i++){const a=i*(n===2?Math.PI:1.6)+.5,b=arc(along(q,i>1?.8:1),a,1.05,h*.55,-.2,5);k.tube('c_stemgreen',b,.024,.013,{tint:st,knots:3});tops.push(b)}
 let j=0;for(const b of tops.slice(1))for(let i=0;i<(n===2?6:8);i++){const t=mix(.08,1,i/(n===2?5:7)),a=j++*G;stalk(k,o.leaf,along(b,Math.min(1,t)),a,mix(.35,.9,t),o.s*.38,{len:o.s*mix(1.08,.7,t),stem:st,drop:.6,bend:.8,fold:.22,wave:.04})}
 for(let i=0;i<3;i++)stalk(k,o.leaf,along(q,.4+.2*i),i*G+2,.3,o.s*.4,{len:o.s*1.05,stem:st})
 if(n===2)return
 cane(k,[-.07,-.5,-.06],[-.07,h+.12,-.06],.02);tie(k,h*.4,-.035,-.03,.06)
 const c=n===3?6:7;for(let i=0;i<c;i++){const b=tops[1+i%4],o1=along(b,i>3?.82:.42),a=.35+i*.62,fl=n===3?i>1:i>5,e=add(o1,[Math.cos(a)*.13,fl?.03:-.07,Math.sin(a)*.13+.05]);k.tube('c_stemgreen',[o1,add(o1,[Math.cos(a)*.08,.03,Math.sin(a)*.08]),e],.012,.013,{tint:st});if(fl)cupFlower(k,o.flower,e,[Math.cos(a)*.5,-.12,Math.sin(a)*.5+.55],o.s*.27,.12);else o.fruit(e,i,n)}
}
function rosette(k:Kit,card:string,c:number,len:number,o:{e0:number;e1:number;y?:number;tint?:Tint;wide?:number;stalk?:number;bend?:number;fold?:number}){for(let i=0;i<c;i++){const t=i/c,a=i*G,at:V=[Math.cos(a)*.03,(o.y??0)+.015+t*.05,Math.sin(a)*.03],e=mix(o.e0,o.e1,t),L=len*mix(1,.62,t)*k.r(.92,1.06),s=o.stalk??.09;if(s)stalk(k,card,at,a,e+.2,s,{len:L,r:.016,wide:o.wide,drop:.2,bend:o.bend??.65,fold:o.fold??.18,wave:.05,cup:.15,tint:o.tint,stem:[1.4,1.5,1.3]});else k.leaf(card,{at,to:dir(a,e),len:L,wide:o.wide,bend:o.bend??.7,fold:o.fold??.25,tint:lively(k,o.tint)})}}
function rosette3(k:Kit,part:string,c:number,s:number){for(let i=0;i<c;i++){const t=i/c,a=i*G;k.part(part,{at:[Math.cos(a)*.04,-.01,Math.sin(a)*.04],to:dir(a,mix(.55,1.35,t)),up:UP,size:s*mix(1,.7,t),tint:1.3})}}
function seedlings(k:Kit,card:string,len:number,tint:Tint=1.1){for(const [x,z] of [[0,.05],[-.27,.12],[.27,-.02],[.05,-.28],[-.2,-.2]]){const t=sprout(k,'pumpcot',{at:[x,0,z],h:.1,len:len*.6,tint:[1,1.1,.7]});for(let i=0;i<2;i++)k.leaf(card,{at:t,to:dir(i*2.9+x*8,.8),len:len*k.r(.8,1),bend:.5,tint})}}
function woody(k:Kit,n:number,card:string,o:{h:number[];len:number;tint?:Tint;wide?:boolean;flower:(at:V,to:V,i:number)=>void;bud:string;budWash:{wash?:number;tint?:Tint}}){
 k.pot();const h=o.h[n-1],c=[3,6,o.wide?11:8][n-1];let q=0;for(let i=0;i<c;i++){const a=i*G+.3,e=mix(o.wide?.75:1.0,1.45,(i%4)/3),p=arc([Math.cos(a)*.03,-.05,Math.sin(a)*.03],a,e,h*k.r(.8,1.06),-.25,6);k.tube('bark',p,mix(.016,.03,n/3)*(o.wide?.7:1),.009,{tint:2.2})
  const m=[7,9,o.wide?9:10][n-1];for(let j=0;j<m;j++){const t=mix(.35,1,j/(m-1)),b=q++*G;k.leaf(o.wide&&j%2?card+'2':card,{at:along(p,t),to:dir(b,mix(.2,.95,t)),len:o.len*k.r(.75,1.08)*(n===1?.8:1),bend:.45,fold:.22,wave:.015,tint:lively(k,o.tint)})}
  const d=aim(p),g=Math.hypot(...d),to:V=[d[0]/g,d[1]/g,d[2]/g+.12];if(n===2)k.part('tulip',{at:last(p),to,size:o.wide?.11:.15,squash:[.7,1,.7],wash:.85,tint:o.wide?[2.4,.75,.7]:[2.3,.35,.35]});if(n===3){o.flower(last(p),to,i);if(o.wide)for(const s of [1,-1])o.flower(add(last(p),[0,-.03,0]),add([to[0]*.4,to[1]*.5,to[2]*.4],[-Math.sin(a)*s,0,Math.cos(a)*s],.75),i+s);else if(i%2)o.flower(along(p,.62),dir(a+.9,.35),i+9)}}
}
