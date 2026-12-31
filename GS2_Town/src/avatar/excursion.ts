import type { Bone } from 'three'
import * as weave from './weave.ts'
import { CLOTH, HARD, METAL, RIB, Tailor, mixTone, tone, type XYZ } from './shape.ts'
import { cut, disc, hill, lerp, piping, sat, stitch, tau } from './fabric.ts'

type Cloth = ReturnType<typeof cut>
const cream='#fff9ee',navy='#243f60',brass='#ffb645',red='#ec5253'
const ramp=(n:number,sample:(k:number)=>XYZ)=>Array.from({length:n+1},(_,i)=>sample(i/n))

// 조끼 가슴의 마름모와 양쪽 셔츠 깃을 옷본에 직접 붙인다. 고개나 팔이 돌아가도 들리지 않는다.
function knitted(t:Tailor,c:string,body:Cloth,n:number){
  const edge=tone(c,.55),gold=mixTone(c,'#ffd56a',.84)
  t.material=RIB
  const w=t.low?.175:.167,d=t.low?.141:.131
  t.rows(edge,[[.005,w-.002,d-.002],[.012,w,d],[.049,w-.002,d-.002],[.057,.152,.116]],t.low?9:n,.78)
  if(!t.low){
    t.rows(cream,[[.018,w+.001,d+.001],[.024,w+.001,d+.001]],n,.78)
    t.rows(gold,[[.031,w,d],[.035,w,d]],n,.78)
  }
  for(const j of [-1,0,1]){
    const x=j*.078,y=.192
    t.surface(j?mixTone(cream,c,.149):navy,t.low?2:6,t.low?2:6,(u,v)=>
      body.front(x+(u-.5)*.078*(1.006-Math.abs(2*v-1)),y+(v-.5)*.117,.003))
  }
  if(!t.low){
    for(const s of [-1,1])for(let i=-1;i<2;i++){
      const stripe=(k:number)=>body.front((i+k-.5)*.078,.192+s*(k-.5)*.116,.006)
      piping(t,edge,ramp(6,stripe),.0017)
      stitch(t,'#fff4bf',0,1,10,k=>{
        const [x,y,z]=stripe(k)
        return [x,y,z+.0017]
      },.00133)
    }
  }
  t.material=CLOTH
  t.surface('#dddde4',t.low?4:12,t.low?3:7,(u,v)=>body.front((u-.5)*(.005+.187*v),.305+v*.152,.004))
  t.rows(cream,[[.441,.112,.083],[.46,.094,.089,.008],[.48,.067,.069,.008],[.481,.055,.058,.009]],n,.846)
  t.rows(red,[[.308,.009,.006,.128],[.334,.027,.009,.128],[.401,.013,.009,.123],[.425,.02,.014,.116]],t.low?4:9,.475)
  for(const s of [-1,1]){
    const fold=(u:number,v:number)=>{
      const k=s<0?1-u:u
      const x=s*lerp(.061,.005+.081*k,v)
      const y=lerp(.369,.462+.005*(1-k),v)
      const [px,,z]=body.front(x,y,.009)
      return [px,y,z+.017*Math.sin(v*Math.PI)+.008*(1-k)] as XYZ
    }
    t.surface((_,v)=>tone(cream,.824+.198*v),t.low?2:6,t.low?3:7,fold)
    const rim=(k:number)=>body.front(s*(.001+.096*k),.293+k*.154,.007)
    piping(t,edge,ramp(t.low?3:10,rim),.011)
    if(!t.low){
      piping(t,cream,ramp(10,k=>body.front(s*(.002+.09*k),.295+k*.151,.015)),.0027)
      piping(t,'#b5b3c2',ramp(7,k=>fold(s===1?.011:.989,k)),.0019)
      stitch(t,'#d8cbb5',.087,.889,9,k=>fold(s===1?.897:.103,k))
      t.material=METAL
      t.oval(brass,fold(.5,.172),[.005,.005,.005],7,4)
      t.material=CLOTH
    }
  }
  if(!t.low){
    t.oval('#b32e43',[0,.408,.129],[.023,.021,.012],10,6)
    t.oval(red,[0,.412,.135],[.021,.016,.01],10,5)
    t.star('#ffd66a',0,.364,.139,.012,1)
  }
}

function padded(t:Tailor,c:string,body:Cloth,n:number){
  const edge=tone(c,.555),lit=mixTone(c,'#ffffef',.209),welt=mixTone(navy,c,.338)
  t.material=RIB
  t.rows(welt,[[.004,.171,.139],[.013,.172,.14],[.031,.164,.132]],t.low?9:n,.787)
  t.rows(welt,[[.407,.125,.105],[.43,.14,.11],[.468,.124,.109],[.475,.096,.087]],n,.826)
  t.rows(cream,[[.451,.11,.091,.008],[.472,.107,.094,.008],[.488,.083,.078,.014],[.484,.06,.065,.012]],n,.917)
  t.material=CLOTH
  const zip=(u:number,k:number):XYZ=>{
    const y=.019+.419*k,x=(u-.5)*.031
    const [,,z]=body.front(x,y,.006)
    return [x,y,Math.max(z,.136-.021*k)+.002*(1-Math.abs(2*u-1))]
  }
  t.surface(welt,2,t.low?5:19,zip)
  if(t.low)return
  for(const y of [.12,.221,.316])t.surface(edge,n,1,(u,v)=>body.at((u-.5)*tau,y+(v-.5)*.0048,.0031))
  for(const s of [-1,1]){
    stitch(t,lit,.007,.467,31,k=>body.at(s*(.104+(Math.PI-.104)*k),.323,.009))
    const pocket=(k:number,w:number,h:number)=>body.front(s*(.061+.068*k+w),.162-.071*k,h)
    piping(t,welt,ramp(8,k=>pocket(k,0,.004)),.011)
    piping(t,lit,ramp(8,k=>pocket(k,.006,.011)),.004)
    t.material=METAL
    t.link(brass,pocket(.096,0,.014),pocket(.296,-.012,.022),.006,.007,7)
    t.material=CLOTH
    piping(t,lit,ramp(19,k=>zip(s>0?.942:.058,k)),.0034)
  }
  t.material=HARD
  piping(t,'#f9eedb',ramp(19,k=>zip(.5,k)),.004)
  stitch(t,navy,0,1,46,k=>{
    const [x,y,z]=zip(.5,k)
    return [x,y,z+.003]
  },.0025)
  t.material=METAL
  t.rows(brass,[[.394,.009,.009,.143],[.404,.013,.012,.137],[.42,.011,.011,.131]],10,.451)
  t.link(brass,[0,.409,.145],[.009,.382,.152],.005,.008,8)
  t.material=HARD
  t.oval('#f9f3d0',[.011,.378,.153],[.009,.013,.006],8,5)
  const [x,y,z]=body.front(.058,.358,.006)
  disc(t,welt,[x,y,z],.026,.008,12,5)
  t.star(cream,x,y,z+.008,.02,1)
}

export function tripTorso(t:Tailor,c:string,winter:boolean){
  t.material=winter?CLOTH:RIB
  const n=t.low?8:t.studio?28:16
  // 각 단의 바닥과 덮개가 같은 표면을 공유하도록 눌린 단면 사이를 둥글게 잇는다.
  const body=winter?cut(t,c,[
    [.019,.154,.119,0,0,.65],[.037,.17,.131],[.067,.18,.139],[.102,.174,.134],
    [.12,.159,.123,0,0,.714],[.14,.168,.131],[.172,.172,.135],[.204,.166,.13],
    [.221,.156,.119,0,0,.718],[.24,.165,.128],[.267,.169,.132],[.298,.165,.128],
    [.316,.157,.119,0,0,.727],[.337,.167,.128],[.377,.171,.129],[.404,.169,.118],
    [.43,.152,.106,0,0,.808],[.453,.098,.083],[.461,.061,.067],
  ],{n,steps:t.studio?2:1,round:.855,panel:[weave.nylon,.96],fold:(a,y)=>.0029*Math.cos(7*a+.562)*hill(y-.11,.107),
    tint:(a,y)=>1-.165*hill(Math.abs(a)-1.5,.422)*hill(y-.29,.107)}):
  cut(t,c,[
    [.044,.148,.116,0,0,.81],[.062,.162,.126],[.079,.168,.133,.004],
    [.116,.162,.127,.004],[.197,.154,.117,.003],[.255,.153,.117,.003],
    [.316,.158,.118],[.375,.16,.119],[.405,.159,.111],[.423,.151,.104],
    [.449,.126,.089],[.462,.084,.076],[.466,.061,.065],
  ],{n,round:.87,panel:[weave.diamond,.917],steps:t.studio?2:1,fold:(a,y)=>.0037*Math.sin(7*a+.623)*hill(y-.095,.058),
    tint:(a,y)=>1-.211*hill(y-.423,.063)-.219*hill(Math.abs(a)-1.5,.379)*hill(y-.295,.113)})
  if(winter)padded(t,c,body,n)
  else knitted(t,c,body,n)
}

// 소맷단은 팔꿈치에, 어깨 부분은 기존 소매 관절에 각각 고정한다.
export function tripSleeve(t:Tailor,c:string,winter:boolean,upper:Bone,s:number,length:number,forearm:number,shoulder:()=>void){
  const n=t.low?6:t.studio?18:10,steps=t.studio?2:1
  const edge=mixTone(navy,c,.238)
  t.material=CLOTH
  const sleeve=cut(t,winter?c:cream,winter?[
    [-length,.072,.073],[-length+.023,.077,.078],
    [-.16,.08,.081],[-.129,.072,.073,0,0,.696],[-.11,.081,.081],
    [-.068,.088,.088],[-.038,.082,.083],[-.021,.076,.076,0,0,.827],
    [.004,.087,.085,-.002,-s*.006],[.029,.082,.077,-.003,-s*.01],
    [.045,.069,.068,-.004,-s*.014],[.061,.044,.043,-.005,-s*.019],[.069,.001,.001,-.005,-s*.023],
  ]:[
    [-length,.065,.066],[-length+.013,.066,.068],[-.186,.071,.068],
    [-.166,.066,.064],[-.128,.068,.069],[-.067,.076,.076],[-.017,.081,.08,-.001,-s*.005],
    [.015,.078,.078,-.001,-s*.009],[.039,.071,.064,-.003,-s*.015],
    [.057,.041,.043,-.004,-s*.019],[.064,.001,.001,-.005,-s*.025],
  ],{n,steps,panel:[winter?weave.nylon:weave.cotton,winter?.45:.39,-length],fold:(a,y)=>winter?0:.0056*Math.sin(72*y+1.2*Math.sin(3*a))*hill(y+.167,.036)*sat((y+length)/.02),
    tint:(a,y)=>1-.211*hill(y-.012,.069)*sat(-s*Math.sin(a))})
  if(!t.low){
    if(winter){
      t.surface(tone(c,.59),n,1,(u,v)=>sleeve.at((u-.5)*tau,-.131+.004*v,.0025))
    }else{
      t.material=RIB
      for(const y of [-.143,-.131]){
        t.surface(y===-.143?c:edge,n,2,(u,v)=>sleeve.at(tau*u,y+v*.007,.0016))
      }
    }
    const crest=(a:number,r:number,h:number)=>sleeve.at(s*Math.PI*.464+Math.sin(a)*.316*r,-.071+.025*Math.cos(a)*r,h)
    t.material=HARD
    t.surface(edge,t.studio?26:14,3,(u,v)=>crest(tau*u,.002+v,.002))
    t.surface(brass,t.studio?26:14,2,(u,v)=>crest(tau*u,.002+.788*v,.004))
    t.surface(cream,10,1,(u,v)=>crest(tau*u,.003+v*(Math.cos(tau*u*5)>0?.73:.31),.007))
  }
  shoulder()
  const lower=t.joint('팔꿈치',upper,0,-length),from=t.vertexCount
  t.material=CLOTH
  const cuff=cut(t,winter?c:cream,winter?[
    [-forearm+.025,.034,.033],[-.146,.071,.071],[-.128,.078,.078],
    [-.103,.076,.076],[-.082,.068,.068,0,0,.708],[-.056,.076,.077],
    [-.027,.078,.077],[0,.072,.073],
  ]:[
    [-forearm+.024,.033,.035],[-.148,.061,.063],[-.135,.065,.068],[-.118,.067,.069],
    [-.097,.062,.065],[-.074,.069,.07],[-.037,.07,.069],[0,.065,.066],
  ],{n,steps,panel:[winter?weave.nylon:weave.cotton,winter?.45:.39],fold:(a,y)=>winter?0:.0046*Math.cos(113*y+.71*Math.cos(3*a))*hill(y+.119,.055)*sat(-y/.027)})
  t.joinEdges(sleeve.first,cuff.last,n)
  t.material=RIB
  if(t.low)t.rows(winter?edge:'#f3e9d9',[[-forearm,.059,.067],[-forearm+.041,.059,.064]],6)
  else t.rows(winter?edge:'#f3e9d9',[[-forearm,.057,.066],[-forearm+.006,.059,.067],
    [-forearm+.035,.059,.064],[-forearm+.041,.054,.055]],n)
  if(!t.low){
    t.rows(winter?cream:edge,[[-forearm+.011,.061,.069],[-forearm+.017,.061,.069]],n)
    if(!winter){
      t.material=METAL
      t.oval(brass,[s*.027,-forearm+.032,.059],[.006,.006,.005],7,5)
    }
  }
  return {lower,from}
}
