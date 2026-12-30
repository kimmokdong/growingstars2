import * as fabric from './weave.ts'
import { cut, hill, lerp, piping, stitch, tau } from './fabric.ts'
import type { Bone } from 'three'
import { CLOTH, HARD, METAL, RIB, Tailor, mixTone, tone, type XYZ } from './shape.ts'

// 상체와 공유하는 옷본에서 재단선을 얻는다. 옷감과 주머니, 장식이 같은 관절을 따라간다.
type Body=ReturnType<typeof cut>
const ivory='#fff4d8',navy='#1e355a',gold='#ffbc39',red='#da4759',mint='#64e2cb'
const path=(n:number,at:(u:number)=>XYZ)=>Array.from({length:n+1},(_,i)=>at(i/n))
export function costume(t:Tailor,id:number,c:string,body:Body){
  const garden=id===6,scout=id===7,mage=id===8,knight=id===9,sailor=id===10,snow=id===11
  const n=t.studio?22:9
  const accent=mixTone(c,navy,.52),light=mixTone(c,ivory,.31)
  const panel=(color:string,x:number,y:number,w:number,h:number,lift=.005,tip=0)=>{
    t.surface(color,t.low?4:10,t.low?2:t.studio?Math.max(4,Math.ceil(h/.018)):5,(u,v)=>
      body.front(x+w*(u-.5),y+h*v-tip*(1-v)*(1-Math.abs(u*2-1)),lift),0,fabric.clothUV(garden?fabric.overall:scout?w<.03?fabric.leather:fabric.canvas:knight?fabric.steel:fabric.cotton,w,h))
  }
  const pin=(color:string,x:number,y:number,r:number,off=.012)=>{
    const [cx,cy,cz]=body.front(x,y,off)
    if(!t.studio){t.oval(color,[cx,cy,cz],[r,r,r*.43],7,5);return}
    // 삼각형 96개 안에서 앞면의 테두리를 세분하고 뒤판은 옷 속에 묻는다.
    t.surface(color,24,2,(u,v)=>{
      const a=tau*u,w=r*Math.sin(1.62*v)
      return [cx+w*Math.sin(a),cy+w*Math.cos(a),cz+r*(.425-.64*v*v)]
    })
  }
  const seam=(color:string,a:XYZ,b:XYZ,width:number)=>{
    const point=(u:number)=>body.front(lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u))
    piping(t,color,path(8,point),width)
    if(t.studio&&width>.008)stitch(t,light,0,1,11,k=>{
      const [x,y,z]=point(k);return [x,y,z+width*.78]
    })
  }
  t.material=CLOTH
  if(t.low){
    // 원경에서는 칼라와 중심 문양으로 각 콘셉트를 읽게 한다.
    panel(garden?'#286769':scout?'#804526':mage?navy:knight?'#a8c5df':ivory,0,.246,.213,.153,.012,.07)
    t.star(garden?gold:scout?ivory:sailor?red:mage||knight?gold:mint,0,.304,.156,.058,1)
    return
  }
  if(garden){
    const denim='#315477',leaf='#20865c'
    panel(denim,0,.052,.224,.257,.01)
    for(const s of [-1,1]){
      seam(denim,[s*.079,.29,.011],[s*.108,.423,.009],.019)
      pin(gold,s*.078,.294,.011,.022)
    }
    panel('#4576a0',0,.118,.135,.099,.013,.026)
    seam('#a7c0ca',[-.065,.213,.017],[.065,.213,.017],.003)
    seam(leaf,[0,.156,.022],[.008,.219,.022],.005)
    for(const s of [-1,1])t.lock(leaf,[[0,.161,.151],[s*.027,.179,.157],[s*.045,.196,.161]],[.002,.011,.002],.51,[0,0,1])
    for(let i=0;i<7;i++)pin(i%2?gold:'#ffdc62',.008+.026*Math.sin(i*tau/7),.238+.026*Math.cos(i*tau/7),.016,.024)
    pin('#67392a',.008,.238,.021,.032)
  }else if(scout){
    const leather='#75412f',sand='#ffd996'
    panel(leather,0,.053,.025,.36,.01)
    for(const s of [-1,1]){
      const x=.077*s
      panel(accent,x,.096,.101,.096,.008,.014)
      panel(light,x,.159,.105,.046,.014,.014)
      pin(gold,x,.163,.008,.026)
      seam(sand,[s*.021,.29,.009],[s*.087,.426,.009],.014)
      seam(leather,[s*.007,.228,.018],[s*.081,.405,.019],.004)
    }
    t.material=METAL
    pin(gold,0,.238,.04,.032)
    pin(navy,0,.238,.032,.042)
    t.star(ivory,0,.238,.174,.029,1)
    t.link(red,[-.012,.22,.178],[.013,.26,.178],.006,.001,6)
  }else if(mage||knight){
    const plate=knight?'#a7c5e2':accent
    t.material=knight?HARD:CLOTH
    // 둥근 어깨 망토의 아래쪽은 가슴 중앙에서 뾰족하게 내려온다.
    const cape=(a:number,v:number,extra=0):XYZ=>{
      const y=lerp(.311-.081*hill(a,.575),.452,v)
      return body.at(a,y,.011+.013*Math.sin(Math.PI*v)+.005*Math.cos(a*10)*(1-v)+extra)
    }
    t.surface((u,v)=>tone(plate,.841+.147*v+.1*Math.cos(tau*u*10)),n*2,6,(u,v)=>cape((u-.5)*tau,v),0,fabric.clothUV(knight?fabric.steel:fabric.velvet,.864,.153))
    // 앞판에서만 겹판 위로 금실을 들어 올린다. 등판은 긴 머리가 닿는 원래 깊이를 지킨다.
    for(const v of t.studio?[.025,.105]:[.025])piping(t,gold,path(n*2,k=>{
      const a=tau*(k-.5)
      return cape(a,v,.004+(knight?.01:.002)*Math.max(0,Math.cos(a)))
    }),v<.05?.005:.002,[0,1,0])
    for(const s of [-1,1]){
      seam(gold,[s*.012,.084,.009],[s*.076,.263,.012],.004)
      if(knight){
        for(let j=0;j<3;j++)seam('#c8eaff',[s*.013,.285+j*.029,.036],[s*.088,.333+j*.026,.032],.007)
      }else{
        for(const k of [0,1,2]){
          const p=body.front(s*(.041+.025*k),.327+.034*(k%2),.038)
          t.star(k===1?gold:ivory,...p,k===1?.017:.009,1)
        }
      }
    }
    if(t.studio){
      if(knight){
        // 목의 반사판과 허리를 감싸는 겹판. 판 가장자리에만 금빛이 비친다.
        for(let i=0;i<3;i++){
          const y=.12+i*.044
          t.material=HARD
          t.surface((_,v)=>tone(plate,.46+.44*(1-v)),20,3,(u,v)=>{
            const a=(u-.5)*2.526
            return body.at(a,y+.039*Math.abs(Math.sin(a))+.058*v,.012+.011*(1-v))
          },0,fabric.clothUV(fabric.steel,.39,.058))
        }
        t.rows('#bfd8ed',[[.436,.128,.105],[.456,.133,.103],[.471,.107,.098],[.48,.09,.091]],22,1,false,fabric.steel)
      }else{
        // 하단의 금사 자수와 어깨 망토의 별자리.
        for(const s of [-1,1]){
          for(let j=0;j<3;j++){
            const p=body.front(s*(.102-.017*j),.148+.027*j,.014)
            t.star(j===1?mint:gold,...p,j===1?.012:.007,1,1.4)
          }
          for(let i=0;i<2;i++)t.link('#dbad69',body.front(s*(.041+.025*i),.327+.034*i,.034),
            body.front(s*(.066+.025*i),.361-.034*i,.034),.0016,.0016,4)
        }
      }
    }
    t.material=METAL
    t.surface('#543549',n*2,3,(u,v)=>body.at((u-.5)*tau,.077+.045*v,.009))
    panel(gold,0,.074,.066,.054,.017)
    panel(navy,0,.084,.045,.034,.02)
    pin(gold,0,.282,.043,.043)
    pin(knight?red:mint,0,.282,.031,.058)
    t.star(ivory,0,.282,.194,.02,1)
  }else if(sailor){
    for(const s of [-1,1]){
      const collar=(u:number,v:number,off=.012)=>body.front(s*(lerp(.004,.089,v)+lerp(.012,.05,v)*u),.281+.139*v+.01*u,off)
      t.surface(navy,6,9,(u,v)=>collar(s>0?u:1-u,v),0,fabric.clothUV(fabric.cotton,.093,.148))
      for(const k of [.21,.49])piping(t,ivory,path(9,v=>collar(k,v,.016)),.0024)
      t.lock(red,[[0,.274,.143],[s*.038,.289,.156],[s*.068,.293,.14]],[.01,.03,.024],.48,[0,0,1])
      seam(red,[0,.27,.029],[s*.029,.193,.024],.013)
    }
    pin(gold,0,.276,.016,.048)
    for(const y of [.076,.101])t.surface(navy,n*2,1,(u,v)=>body.at((u-.5)*tau,y+v*.011,.003))
  }else if(snow){
    panel(ivory,0,.069,.043,.311,.009)
    t.material=RIB
    t.surface(ivory,n*2,6,(u,v)=>body.at((u-.5)*tau,.039+.048*v,.012+.006*Math.sin(v*Math.PI)),0,fabric.clothUV(fabric.fur,.97,.048))
    t.surface(ivory,n*2,6,(u,v)=>body.at((u-.5)*tau,.357+.089*v,.009+.015*Math.sin(v*Math.PI)),0,fabric.clothUV(fabric.fur,.86,.089))
    t.surface(navy,n*2,4,(u,v)=>body.at((u-.5)*tau,.111+.053*v,.015))
    panel(gold,0,.106,.076,.063,.02)
    panel(navy,0,.117,.055,.041,.026)
    for(const y of [.203,.264,.326])pin(gold,0,y,.012,.021)
    for(const s of [-1,1])for(let i=0;i<3;i++){
      const x=s*.084,y=.29,a=piThird*i,dx=.032*Math.cos(a),dy=.032*Math.sin(a)
      seam(ivory,[x-dx,y-dy,.013],[x+dx,y+dy,.013],.0042)
      if(t.studio)for(const d of [-1,1])for(const b of [-1,1]){
        const u=x+d*dx*.64,v=y+d*dy*.64
        t.link(ivory,body.front(u,v,.015),body.front(u+.19*d*dx+b*.22*dy,v+.19*d*dy-b*.22*dx,.015),.0028,.002,4)
      }
    }
  }
}

// 팔꿈치 아래는 손이 아니라 소매의 관절에 고정해 도구를 잡을 때 시계가 돌아가지 않는다.
export function cuffDetail(t:Tailor,id:number,s:number,cloth:Body,coat:string){
  if(!t.studio)return
  const band=(c:string,y:number,h:number,off:number,flare=0)=>{
    const wide=h>.022
    t.surface(c,16,wide?6:2,(u,v)=>{
      const rim=wide&&(v===0||v===1)
      const k=wide?Math.min(1,Math.max(0,(v*6-1)/4)):v
      return cloth.at((u-.5)*tau,y+h*k,rim?-.001:off+flare*(1-k))
    },0,fabric.clothUV(h<.022?fabric.braid:id===9?fabric.steel:id===11?fabric.fur:fabric.velvet,.39,h))
  }
  if(id===9){
    t.material=HARD
    band('#91b2db',-.147,.082,.006,.002)
    t.material=METAL
    band(gold,-.088,.013,.009)
    band('#dbf4ff',-.138,.009,.012)
    t.star(ivory,0,-.11,.084,.016,1)
  }else if(id===8){
    t.material=CLOTH
    band(mixTone(coat,navy,.44),-.146,.098,.003,.012)
    band(gold,-.136,.008,.017,-.001)
    band(gold,-.068,.005,.009)
    t.material=METAL
    t.star(ivory,0,-.101,.085,.02,1)
    for(const a of [-.55,.55])t.star(mint,...cloth.at(a,-.092,.016),.008,1)
  }else if(id===11){
    t.material=RIB
    band(ivory,-.141,.041,.004,.005)
    band(gold,-.108,.006,.008)
  }else if(id===10||id===6){
    t.material=CLOTH
    for(const y of [-.137,-.118])band(id===10?navy:'#368b77',y,.009,.003)
  }else if((id===7||id===3||id===1)&&s>0){
    const y=id===3?-.148:-.118
    const z=id===3?.048:.077
    t.material=HARD
    band(id===7?'#704232':navy,y-.024,.048,.006)
    const x=s*.015
    t.rows(id===7?gold:'#9db4c7',[[y-.032,.023,.012,z,x],[y-.025,.033,.016,z,x],
      [y+.026,.033,.016,z,x],[y+.032,.022,.012,z,x]],12,.39)
    t.rows(navy,[[y-.024,.024,.007,z+.012,x],[y+.024,.024,.007,z+.012,x]],10,.32)
    t.link(mint,[x,y,z+.02],[x+.012,y+.014,z+.02],.003)
    t.link(ivory,[x,y,z+.02],[x-.014,y+.002,z+.02],.0027)
  }
}
const piThird=Math.PI/3

export function costumeSleeve(t:Tailor,id:number,c:string,s:number,body:Body){
  if(t.low)return
  const armor=id===9
  const trim=id===10?navy:id===11?ivory:id===6?'#315477':gold
  t.material=armor?HARD:CLOTH
  if(armor||id===8){
    const color=armor?'#9bb5d5':mixTone(c,navy,.52)
    t.surface(color,18,t.studio?7:5,(u,v)=>body.at((u-.5)*tau,-.067+v*.131,.006+.009*Math.sin(v*Math.PI)),0,fabric.clothUV(armor?fabric.steel:fabric.velvet,.413,.131))
    if(armor&&t.studio)for(let i=0;i<2;i++){
      t.surface((_,v)=>tone(color,.62+v*.52),18,3,(u,v)=>body.at((u-.5)*tau,-.126+.032*i+.044*v,.011-.007*v),0,fabric.clothUV(fabric.steel,.423,.044))
    }
  }
  for(const k of [0,1]){
    t.surface(trim,18,2,(u,v)=>body.at((u-.5)*tau,-.081+.015*k+v*(k?.004:.009),.004))
  }
  if(armor||id===7){
    t.material=METAL
    t.oval(gold,[s*(armor?.089:.079),-.019,0],[.012,.021,.021],9,5)
  }
}

// 각 테마의 표식은 상의와 함께 교체한다. 이마와 정수리에 닿는 부위를 달리해
// 사과 머리나 양쪽 당고 아래에 모자챙이 가려지지 않게 한다.
export function headpiece(t:Tailor,head:Bone,id:number,hair:number,coat:string){
  if(t.low||id<6)return
  const hat=id===8||id===10||id===11
  const sign=hair===4?-1:1
  const angle=sign*(hat?.903:.842)
  const y=hat?.922:.697
  const radius=t.hairRadius(angle,y)
  const item=t.joint('코스튬 장식',head,radius*Math.sin(angle),y,radius*Math.cos(angle)-.067)
  item.rotation.y=angle
  item.scale.set(1,.464,.887).multiplyScalar(hat?1.51:1.18)
  const m=t.studio?16:7
  if(hat){
    const ink=id===8?'#2e2460':id===10?navy:'#9a2345'
    const felt=id===10?'#fff7dc':id===8?mixTone(coat,'#372766',.42):coat
    const band=id===11?ivory:id===10?navy:gold
    t.material=CLOTH
    t.rows(ink,[[-.179,.139,.152,-.089],[-.058,.277,.269,-.041],[.021,.316,.303],[.049,.29,.271]],m)
    if(id===8){
      // 처진 고깔의 끝과 챙이 서로 다른 곡선을 이룬다.
      t.rows(felt,[[.022,.299,.288],[.065,.249,.228],[.108,.202,.195],[.209,.144,.152,-.021,.026],
        [.301,.106,.099,-.043,.088],[.348,.072,.061,-.042,.161],[.359,.015,.01,-.03,.264]],m)
      t.rows(gold,[[.078,.239,.23],[.103,.222,.21]],m)
      t.material=METAL
      t.star(gold,.245,.33,.028,.085,1)
      t.oval(mint,[0,.11,.208],[.081,.081,.05],m,4)
      t.star(ivory,0,.111,.257,.053,1)
    }else if(id===10){
      t.rows(felt,[[.041,.267,.235],[.124,.292,.256],[.214,.307,.282],[.257,.264,.239],[.283,.175,.16]],m)
      t.rows(band,[[.043,.278,.256],[.116,.296,.271]],m)
      t.material=METAL
      t.oval(gold,[0,.135,.28],[.083,.083,.036],m,4)
      t.star(navy,0,.137,.316,.063,1)
      if(t.studio)for(const d of [-1,1])t.lock(red,[[.201,.055,-.141],[.316,.054,-.171],[.423,.078*d,-.16]],
        [.03,.065,.042],.43,[0,0,1])
    }else{
      t.rows(felt,[[.002,.263,.221],[.144,.25,.223],[.225,.204,.171,0,.034],[.311,.143,.116,0,.108],
        [.347,.086,.072,.013,.19],[.35,.013,.032,.023,.31]],m)
      t.material=RIB
      t.rows(band,[[-.041,.273,.265],[.026,.327,.314],[.099,.313,.298],[.139,.259,.247]],m)
      t.oval(ivory,[.312,.278,.025],[.114,.117,.104],m,6)
    }
    return
  }
  t.material=METAL
  t.oval(id===7?'#79432d':gold,[0,0,-.066],[.164,.134,.119],m,4)
  if(id===6){
    for(let i=0;i<7;i++){
      const a=i*tau/7
      t.oval(i%2?gold:'#ffdb50',[Math.sin(a)*.127,Math.cos(a)*.127,.031],[.079,.081,.068],t.studio?10:5,t.studio?5:3)
    }
    t.oval('#753c2b',[0,0,.081],[.092,.095,.061],m,4)
    t.lock('#67cb78',[[.037,-.06,.015],[.164,-.153,.035],[.23,-.242,.038]],[.029,.073,.003],.46,[0,0,1])
  }else if(id===7){
    for(const s of [-1,1])t.lock(s<0?'#4baf76':'#8cd26f',[[0,-.087,.011],[s*.083,.035,.056],[s*.176,.145,.026]],
      [.03,.082,.004],.45,[0,0,1])
    t.star(gold,0,-.065,.11,.104,1)
  }else{
    for(let i=0;i<3;i++)t.lock(i%2?'#a7c7df':'#eafaff',[
      [0,-.031,.032],[.107,.061-.059*i,.059],[.161+.033*i,.216-.086*i,-.008],[.17+.046*i,.329-.112*i,-.082]],
      [.049,.071,.069,.003],.53,[0,0,1])
    t.oval(red,[0,0,.046],[.081,.089,.058],m,4)
    t.star(ivory,0,.003,.103,.057,1)
  }
}
