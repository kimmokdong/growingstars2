import {counter} from './pilotRetail'
import type {Wall} from './buildings'
import {storefront,fascia,Relief} from './shopfront'
import {shade,sun} from './paint'
import {detailPilot,inside,fullTown,preset,type Feature} from './map'

const milk=0xfff2cf,brass=0xf7b957,ink=0x293f51

/** 뒤쪽 외곽과 기본 지붕은 원본을 유지하고 보도 쪽 지붕을 점포마다 독립된 입체로 만든다. */
export function smallShops(w:Wall,b:Feature,index:number){
 const face=b.frontage?.faces.find(f=>f.edge===index)
 if(!face||!face.stores.length){
  // 모퉁이를 돌아도 외벽과 창은 이어진다. 반대편에 가짜 출입구를 만들지 않는다.
  if(w.width>3){
   const n=Math.ceil(w.width/4.2),step=w.width/n
   for(let j=0;j<n;j++){
    const u=step*(j+.5-n/2)
    w.window(u,1.72,step*.74,1.71,1,j)
    w.box(u,2.74,.18,step*.83,.14,.43,0x449a93,0x296763)
    w.wood(u,.55,.021,step-.06,.94,0xcc956e)
   }
  }
  return
 }
 if(b.levels===2)return twoFloors(w,face.stores,b.id===642080908&&Math.abs(Math.sin(w.yaw))>.9)
 const count=face.stores.length,cell=w.width/count
 if(preset==='B'){
  w.box(0,.115,.148,w.width,.23,.287,0x647b7a,0x3f585e)
  w.box(0,3.811,.205,w.width,.084,.351,milk,0xc8965e)
  w.box(0,3.753,.252,w.width,.041,.236,brass)
 }
 for(const [i,[label,kind]] of face.stores.entries()){
  const x=cell*(i+.5-count/2),half=cell*.5-.035
  const martial=/태권|합기도/.test(label),music=/피아노|음악/.test(label),market=kind==='market',snack=kind==='snack'
  const color=market?0x208e8c:snack?0xe3603d:music?0x8063a7:martial?0x345581:0x749456
  const warm=snack||kind==='cafe',post=warm?0x965433:music?0x775373:shade(color,.33)
  const y=market?4.05:snack?3.91:music?4.17:4.00
  const rise=(market?.08:snack?1.23:martial?.78:1.04)*(preset==='C'?1.24:1)
  let depth=.18
  // 윤곽이 꺾이기 직전까지 각 칸의 용마루를 연장한다. 오목한 모서리를 건너뛰지 않는다.
  for(let v=.36;v<=12;v+=.18){
   if(![-1,-.5,0,.5,1].every(s=>inside(b.xy,...w.xy(x+s*(half-.04),-v))))break
   depth=v
  }
  const left=x-half,right=x+half
  const ridge=market?left+.12:music?x+half*.24:x
  // 각 구획의 박공과 후면까지 닫아 직교 시점에서도 빈 틈이 생기지 않는다.
  const end=.23
  w.box(x,(y+3.61)/2,-depth/2,half*2,y-3.61,depth+.08,post)
  for(const d of [end-.055,-depth]){
   w.p.tri(w.at(left,y,d),w.at(right,y,d),w.at(ridge,y+rise,d),warm?0xf6c07a:milk)
   w.panel(x,y-.14,d,half*2,.3,post)
  }
  for(const side of [-1,1]){
   const a=side<0?left:right,span=Math.abs(a-ridge)
   const roof=(t:number,d:number,h=0)=>w.at(a+(ridge-a)*t,y+rise*t+h,d)
   const n=Math.max(1,Math.ceil(span/(snack?.235:.432)))
   for(let j=0;j<n;j++){
    const f=j/n,g=(j+1)/n
    w.p.quad(roof(f,end),roof(g,end),roof(g,-depth),roof(f,-depth),j%2?sun(color,.045):color)
    w.p.beam(roof(f,end,.014),roof(f,-depth,.014),.042,.045,sun(color,.16))
   }
   w.p.beam(roof(0,end,.01),roof(1,end,.01),.13,.14,milk)
   w.p.beam(roof(0,end+.012,-.082),roof(1,end+.012,-.082),.082,.067,post)
   w.box(a,2,.165,.107,4,.205,post)
   w.box(a,.36,.218,.161,.69,.29,shade(post,.23))
   if(!market)w.box(a,3.53,.26,.12,.63,.23,brass)
  }
  w.box(ridge,y+rise+.04,(end-depth)/2,.144,.122,depth+end+.08,sun(color,.17))
  if(depth>6&&cell>5){
   const u=x+half*.56,v=-depth*.66
   if(market||music){
    w.box(u,y+rise*.69+.18,v,1.26,.43,1.76,milk)
    w.box(u,y+rise*.69+.42,v,1.17,.06,1.65,0x4a7c91)
    for(let j=-1;j<=1;j++)w.box(u,y+rise*.69+.46,v+j*.53,1.15,.06,.043,milk)
   }else{
    w.box(u,y+.57,v,.69,1.22,.77,0xc1724c,post)
    w.box(u,y+1.17,v,.88,.18,.94,milk)
    w.box(u,y+1.27,v,.53,.04,.58,ink)
   }
  }
  storefront(w,x,cell-.19,3.76,label,kind,5+i,true,true)
  const dir=(5+i)%2?1:-1,window=x-dir*.81
  if(snack){
   w.box(window,1.06,.39,Math.min(3.3,cell*.46),.12,.42,0xeeac61,post)
   for(const s of [-1,1]){
    w.box(window+s*.68,1.17,.467,.43,.14,.25,milk)
    for(let j=-1;j<=1;j++)w.box(window+s*.68+j*.107,1.29,.48,.086,.133,.12,j?brass:0xf4814e)
   }
  }else if(market){
   for(let j=0;j<3;j++)w.box(x,3.87-j*.067,.279,cell-.16,.067,.17,[0x33b5b1,milk,0xf7a72b][j])
   // 이중 유리 자동문의 중앙 몰딩과 바깥 행사 진열대
   w.box(x+dir*(half-1.225),1.405,.287,.046,2.45,.032,milk)
   if(cell>=5){
    const u=x-dir*(half-.66)
    w.box(u,.47,.293,.88,.87,.358,0xf2dcc0,0xcb7f46)
    for(let j=0;j<2;j++){
     w.box(u,.77+.21*j,.38,.91,.043,.42,0x36938e)
     for(let k=-2;k<=2;k++)w.box(u+.158*k,.86+.21*j,.419,.13,.166,.153,[0xffb253,0xe0564c,0x60b899][(k+2+j)%3])
    }
   }
  }else if(music){
   for(let j=-6;j<=6;j++){
    w.panel(x+j*.17,y+.19,.223,.158,.34,milk)
    if(![0,3].includes((j+7)%7))w.panel(x+j*.17+.077,y+.25,.233,.067,.208,ink)
   }
  }else if(martial){
   for(const s of [-1,1])w.p.beam(w.at(x+s*.39,y+.44,.207),w.at(x-s*.16,y+.08,.207),.089,.074,s<0?0xe9544b:0x3065ab)
  }
  // 꽃 상자는 벽에 붙여 보행 폭을 확보한다.
  if(!market&&cell>=4.7){
   const u=x-dir*(half-.56)
   w.box(u,.237,.282,.64,.436,.34,0xc76a47,0x82482e)
   w.box(u,.432,.287,.71,.092,.37,0xffbf82)
   for(let j=-2;j<=2;j++){
    const [px,pz]=w.xy(u+j*.117,.28+(j%2)*.049)
    w.p.post(px,pz,.47,.21+(j%2)*.055,.12,0x54935b,6,.085)
    w.p.post(px,pz,.69+(j%2)*.055,.076,.078,j%2?0xffb239:0xffeada,6)
   }
  }
 }
}

// 벽에 고정하며 카메라를 돌려도 글자는 남쪽을 향한다.
function blade(w:Wall,u:number,label:string,kind:string,floor:1|2,tint:number,depth=.805,top=6.2,base=2.8){
 const width=.74,h=top-base,mid=(top+base)/2
 const face=w.southFace(u,depth,width),edge=shade(tint,.48),porcelain=0xfff8df
 w.art.hangingSigns.push({x:face.x,z:face.z,half:width/2,base,top:top+.3,label,floor})
 // 처마 아래 철제 지지대와 두 개의 황동 고리
 w.box(u,top+.125,.278,.22,.253,.34,ink)
 const arm=depth+.505
 w.box(u,top+.194,(arm+.05)/2,.108,.092,arm-.03,ink)
 w.box(u,top+.194,arm,.135,.128,.08,brass)
 if(top<5.4)w.box(u,top-.56,.129,.136,1.61,.139,ink)
 for(const d of [-1,1])face.box(d*.232,top+.088,0,.056,.2,.074,brass)
 face.box(0,mid,0,width,h,.178,edge)
 face.box(0,mid,.086,width-.04,h-.04,.048,porcelain)
 face.panel(0,mid,.113,width-.105,h-.115,tint)
 for(const d of [-1,1])face.box(0,mid+d*(h/2-.016),.008,width+.034,.061,.251,brass)
 // 기존 가로 간판의 업종 그림과 글자 아틀라스. 층 표시는 이름과 분리한다.
 const seal=new Relief(face,0,top-.392,.119,.309)
 seal.oval(0,0,.68,.96,brass,0,18)
 seal.oval(0,0,.612,.884,porcelain,1,18)
 new Relief(face,0,top-.392,.127,.324).icon(kind)
 face.panel(0,base+.259,.119,width-.106,.401,floor===2?brass:porcelain)
 face.text(floor+'층',0,base+.267,.132,.382,.42,ink)
 for(const d of [-1,1])face.panel(d*.254,base+.262,.131,.032,.049,edge)
 // 48도 정사영에서는 세로가 짧아지므로 글자 폭을 줄이고 행 사이에 여백을 둔다.
 const chars=Array.from(label.replace(/\s/g,''))
 const rows=label==='GS25'?['GS','25','편','의','점']:chars.length>8||h<3&&chars.length>5
   ?Array.from({length:Math.ceil(chars.length/2)},(_,i)=>chars.slice(2*i,2*i+2).join('')):chars
 const pitch=(h-1.23)/rows.length
 for(const [i,row] of rows.entries()){
   const y=top-.722-(i+.5)*pitch
   face.text(row,0,y,.126,row.length===2?.492:Math.min(.325,pitch*.736),Math.min(.66,pitch*1.21),
     row==='&'||row==='25'?0xffdc74:0xfffcef)
 }
}

const upstairsKind=(s:string)=>/음악|피아노/.test(s)?'music':/미술/.test(s)?'studio':/태권|합기도/.test(s)?'martial':
 /병원|치과|의원|내과|약국/.test(s)?'pharmacy':/안경|렌즈/.test(s)?'glasses':/헤어|미용/.test(s)?'salon':/서점|도서/.test(s)?'book':'academy'

// 북쪽 고정에서 가로 간판 폭의 약 44% 미만만 보이는 동·서향 정면.
// 1층과 2층의 표지판을 벽을 따라 번갈아 단다. 좁은 외벽은 두 줄로 나눠 겹침을 피한다.
export function sideSigns(w:Wall,b:Feature,stores:string[][],upper:string[]){
 if(!fullTown||Math.abs(Math.sin(w.yaw))<=.9||b.base)return
 const signs=stores.map(([label,kind],i)=>({label,kind,t:(i+.5)/stores.length,floor:1 as const}))
 const all=[...signs,...(b.levels>=2?upper:[]).map((label,i)=>({
   label,kind:upstairsKind(label),t:(i+.5)/upper.length,floor:2 as const
 }))].sort((a,b)=>a.t-b.t||a.floor-b.floor)
 if(!all.length)return
 const n=all.length,span=Math.min(w.width-.76,Math.max(stores.length*8.55,upper.length*7.72,n*4.05))
 const cell=span/n,side=Math.sin(w.yaw)
 const tight=cell*Math.abs(side)<3.64
 // 북쪽으로 기운 벽은 지붕까지의 투영 길이와 간판 반 폭을 더해 자기 건물에 가리지 않게 한다.
 const reach=Math.min(2.25,.59+Math.max(0,-Math.cos(w.yaw))*(b.height-2.8)/Math.tan(48*Math.PI/180))
 const short=b.levels===1
 const base=short?2.32:2.8
 // 48도 투영에서 다음 간판의 지지대가 앞 간판의 층 표기를 덮지 않게 길이를 제한한다.
 const clearance=cell*Math.abs(side)*Math.tan(48*Math.PI/180)-.58
 const top=Math.min(short?4.81:Math.min(6.2,b.height-.23),base+Math.max(2.09,clearance))
 for(const [i,{label,kind,floor}] of all.entries()){
   const depth=Math.max(reach,tight?1.03+(i%2)*.77:1.12)
   const u=(i+.5-n*.5)*cell+(tight?(depth-1.415)*Math.cos(w.yaw)/side:0)
   const color=floor===2?[0x584784,0x276589,0x236661][i%3]:
     kind==='market'?0x176964:kind==='pharmacy'?0x287750:kind==='cafe'?0x855038:[0xb4452f,0x286878,0x915624][i%3]
   blade(w,u,label,kind,floor,color,depth,top,base)
 }
}

// 7·8단지. 아래층의 독립 점포와 학원 공용 계단, 창 아래 간판을 서로 다른 높이에 둔다.
function twoFloors(w:Wall,stores:string[][],blades:boolean){
 const ordered=[...stores].sort((a,b)=>Number(a[1]==='academy')-Number(b[1]==='academy'))
 const down=ordered.slice(0,2),up=ordered.slice(2)
 const stair=up.length?3.14:0,span=(w.width-stair)/down.length
 for(const [i,[label,kind]] of down.entries()){
   const u=down.length===1?0:(i?1:-1)*(span+stair)*.5
   storefront(w,u,span-.28,3.68,label,kind,i?7:6,true,true)
   const main=kind==='market'?0x168786:kind==='tailor'?0x386783:kind==='unmanned'?0x246187:0xba6135
   if(blades)blade(w,u+Math.sign(u)*span*.21,label,kind,1,kind==='market'?0x176964:0xb4452f)
   for(const s of [-1,1])w.box(u+s*(span/2-.09),1.85,.17,.15,3.7,.28,main)
   if(span>6&&(kind==='market'||kind==='snack'))for(const x of [-1,1]){
     const a=u+x*span*.19
     if(blades&&detailPilot){counter(w,a,kind==='market',x<0);continue}
     w.box(a,.474,.3,1.65,.932,.36,kind==='market'?0xffdeb2:0xb05d31)
     w.box(a,.97,.351,1.79,.09,.459,brass)
     for(let k=-3;k<=3;k++)w.box(a+.204*k,1.137,.39,.181,.24,.155,[0x46ae87,0xf79b38,0xf46854][(k+3)%3])
   }
 }
 const cell=w.width/2
 for(const i of [0,1]){
   const u=(i-.5)*cell,clr=i?0x76538f:0x2e577c
   const label=up[i]?.[0],music=/음악|피아노/.test(label||'')
   const n=Math.max(1,Math.round(cell/4))
   for(let j=0;j<n;j++){
     const a=u+(j+.5-n/2)*cell/n
     w.window(a,5.56,cell/n-.41,1.23,i?3:2,j+i)
     if(music){
       for(let k=-6;k<=6;k++){
         w.panel(a+k*.188,5.13,.144,.171,.31,milk)
         if(![0,3].includes((k+7)%7))w.panel(a+k*.188+.09,5.2,.165,.062,.203,ink)
       }
     }else if(label&&/태권|합기도/.test(label)){
       w.panel(a,5.16,.14,cell/n-.48,.08,0xca574d)
       w.panel(a,5.06,.14,cell/n-.48,.08,0x305b87)
     }else if(label?.includes('미술')){
       for(let k=-3;k<=3;k++){
         const c=[0xe86254,0xf68644,0xfbc144,0x7ab462,0x68bac4,0x547ec0,0xb275ae][k+3]
         w.panel(a+k*.206,5.17,.149,.176,.28, c)
         w.p.tri(w.at(a+k*.206-.088,5.31,.149),w.at(a+k*.206+.088,5.31,.149),w.at(a+k*.206,5.46,.149),milk)
       }
     }else if(label?.includes('수학')){
       for(const [k,ch] of ['+','−','×','÷'].entries()){
         const t=a+(k-1.5)*.51
         w.panel(t,5.37,.148,.436,.442,k%2?0xe8a23f:0x27877d)
         w.text(ch,t,5.37,.157,.263,.336,milk)
       }
     }
   }
   if(label){
     const kind=upstairsKind(label)
     fascia(w,blades?u-.67:u,cell-(blades?1.67:.38),4.33,.9,'2층  '+label,kind,clr,true)
     if(blades){
       // 48도 시점에서 공용 계단 차양이 북쪽 간판 하단의 층수를 덮지 않도록 띄운다.
       const gap=u*Math.sin(w.yaw)>0?1.24:.58
       blade(w,Math.sign(u)*(stair/2+gap),label,kind,2,clr)
     }
   }
   w.box(u,6.32,.14,cell,.24,.38,clr)
   w.box(u,6.48,.16,cell,.1,.44,milk)
   for(const side of [-1,1])w.box(u+side*(cell/2-.09),5.08,.12,.173,2.59,.23,milk)
 }
 w.box(0,3.81,.16,w.width,.097,.36,milk)
 if(!stair)return
 w.box(0,1.75,.046,stair,3.49,.16,ink)
 w.glass(0,1.301,.152,2.38,2.519,2,0xc0deec)
 for(let i=0;i<6;i++)w.panel(-.51+i*.166,.175+i*.156,.166,1.19,.139,0xb4b6a5)
 for(const x of [-1.274,0,1.274])w.box(x,1.38,.181,.088,2.66,.153,milk)
 for(const s of [-1,1]){
   w.box(s*1.437,1.861,.176,.189,3.66,.31,0x955e40)
   w.box(s*.165,1.27,.293,.065,.673,.07,brass)
 }
 w.box(0,3.093,.401,stair-.08,.853,.568,0x285761)
 w.text('2층 입구',0,3.084,.701,2.15,.669,milk)
 w.box(0,3.573,.342,stair+.03,.152,.758,0x437a80)
 w.box(0,3.66,.346,stair+.14,.064,.788,milk)
 w.mat(0,.625,2.552,.79,0x3c4b54)
}

/** 외곽의 상가 장식은 기존 근거리 묶음과 같이 생성·해제한다. */
export function plazaWall(w:Wall,b:Feature,i:number){
 const plaza=b.plaza!
 const spec=plaza.sides?.find(s=>s.edge===i)??plaza
 const {color:clr,accent:pop,title}=plaza
 const {edge:side,upstairs:titles}=spec
 const width=w.width,h=b.height
 if(width<3)return
 if(b.id===1182992142&&i===plaza.edge){
   return twoFloors(w,[...spec.shops,...titles.map(name=>[name,'academy'])],false)
 }
 if(plaza.sides){
   const n=Math.max(2,Math.round(width/2.3)),cell=(width-1.3)/n
   for(let j=0;j<n;j++){
     const u=(j+.5-n/2)*cell
     w.window(u,5.42,cell-.16,1.14,3,j)
     if(titles[0]?.includes('영어')){
       w.panel(u,5.4,.148,.579,.541,[0x21847b,0xc56332,0x5268a9][j%3])
       w.text('ABC'[j%3],u,5.4,.157,.332,.41,milk)
     }
   }
 }
 const cream=0xfff6de,amber=0xffcc76,deep=0x233e4a
 const step=(h-3.7)/Math.max(1,b.levels-1)
 const film=b.id===933635319,mart=b.id===471689284
 const board=(u:number,y:number,len:number,bh:number,name:string,tint:number,sub=false)=>{
  w.box(u,y,.24,len,bh,.23,deep)
  w.panel(u,y,.36,len-.078,bh-.08,tint)
  w.box(u,y+bh/2,.265,len+.08,.056,.238,cream)
  w.box(u,y-bh/2,.265,len+.08,.056,.238,cream)
  const size=Math.min(len*.81,name.length*bh*.62)
  w.text(name,u,y,.382,size,Math.min(bh*.89,2*size/name.length),cream)
  if(!sub&&len-size>3)for(const j of [-1,1])for(const k of [0,1,2])w.panel(u+j*(len/2-.43-.25*k),y,.395,.119,.13,amber)
 }
 w.box(0,h-.285,.116,width,.51,.21,clr)
 w.box(0,h-.058,.17,width,.12,.292,cream)
 if(b.levels>1)w.box(0,3.59,.133,width,.18,.241,clr)
 for(let j=1;j<b.levels-1;j++)w.box(0,3.69+step*j,.101,width,.147,.154,clr)
 for(const s of [-1,1]){
  w.box(s*(width/2-.258),h/2,.137,.5,h-.12,.255,clr)
  w.box(s*(width/2-.556),h/2,.148,.108,h-.12,.214,cream)
 }
 if(side===i&&spec.shops.length){
  const cell=Math.min(width/spec.shops.length,8.55)
  for(const [j,[label,kind]] of spec.shops.entries()){
    storefront(w,(j+.5-spec.shops.length*.5)*cell,cell-.14,3.55,label,kind,Math.abs(b.id)+j,true,true)
  }
 }
 if(side===i)sideSigns(w,b,spec.shops,titles)
 if(b.levels<2)return
 if(side===i||film&&i===4||mart&&width>40){
  const len=Math.min(width*.83,mart?20:film?15:12.5),bh=film||mart?1.93:1.26
  const yy=h-.52-bh/2
  if(!plaza.sides&&title&&width>6&&(b.levels>=3||!titles.length))
    board(0,yy,len,bh,film?'야당  시네마':title,film?0xa63b39:clr)
  if(mart){
    w.box(0,h-.253,.201,width,.45,.175,amber)
    for(const d of [-1,1]){
      w.box(d*12,yy,.237,2.68,1.99,.25,amber)
      w.text('e',d*12,yy,.383,1.12,1.91,deep)
    }
  }
  if(film){
    for(const s of [-1,1])for(let j=-13;j<=13;j++)w.panel(j*.524,yy+s*.817,.398,.188,.098,amber)
    const u=-width*.31
    if(width>30){
      w.box(u,(h+3.65)*.5,.234,2.76,h-3.42,.36,deep)
      w.panel(u,(h+3.65)*.5,.429,2.54,h-3.6,0xa53f39)
      for(let j=0;j<3;j++)w.text(['영','화','관'][j],u,h-2.1-j*2.27,.444,1.21,1.783,cream)
      for(let j=0;j<18;j++)for(const d of [-1,1])w.panel(u+d*1.063,h-.37-j*.515,.445,.111,.167,amber)
    }
  }
  if(side===i){
    const n=titles.length,full=Math.min(width-1.18,7.72*n)
    // 높은 간판이 화면 위로 벗어나는 근접 시점에서도 건물 이름과 입구를 찾을 수 있게 한다.
    if(mart||film){
      const u=mart?0:10.5
      board(u,4.38,7.44,1.13,mart?'이마트 파주운정점':'야당 시네마',mart?0x375157:0xa63b39)
      for(const dir of [-1,1])for(let j=0;j<3;j++)w.panel(u+dir*(3.41-.2*j),4.38,.4,.11,.11,amber)
    }
    const y=film||mart?5.68:b.levels===2?4.26:4.46
    for(let j=0;j<n;j++){
      const kind=upstairsKind(titles[j])
      fascia(w,(j-(n-1)/2)*full/n,full/n-.097,y,1.019,titles[j],kind,[0x297678,0x4763a3,0xb26136,0x735986][j%4],true)
    }
  }
 }else if(width>15&&b.levels>=4){
   w.box(0,(h+3.76)*.5,.157,1.25,h-3.86,.278,pop)
 }
}
