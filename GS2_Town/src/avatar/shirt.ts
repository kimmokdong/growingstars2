import * as cloth from './weave.ts'
import type { Bone } from 'three'
import { CLOTH,HARD,METAL,RIB,SKIN,Tailor,mixTone,tone,type XYZ } from './shape.ts'
import { cut,disc,hill,lerp,piping,sat,stitch,tau,JERSEY,KNIT,SHORT,SLEEVE,WOOL } from './fabric.ts'
import { tripSleeve,tripTorso } from './excursion.ts'
import { costume, costumeSleeve, cuffDetail } from './costumes.ts'
import { skinTone,pigment,type Look } from './options.ts'

// 첫 GS2 실험의 B안에 맞춘 약 4등신 규격. 단위는 m.
export const size={
  head:.371,width:.172,depth:.194,hip:.582,ankle:.084,torso:.158,shoulder:.993,
  arm:.221,lower:.195,foot:.14,
}
const pearl='#fff7dc',navy='#27495c'
const H=size.shoulder-size.hip

function hood(t:Tailor,c:string,m:number){
  const hem=tone(c,.734),light=tone(c,1.214)
  t.material=CLOTH
  cut(t,hem,[[H-.093,.081,.038,-.133,0,.65],[H-.069,.136,.066,-.118,0,.693],
    [H-.02,.169,.09,-.106],[H+.027,.172,.106,-.083],[H+.052,.137,.057,-.081]],{n:m,panel:[cloth.fleece,.77]})
  function rim(a:number,b:number,out=0):XYZ{
    const x=Math.sin(a),z=Math.cos(a)
    const pinch=hill(z-.981,.077)
    const crease=.007*Math.cos(a*4+.49)+.002*Math.sin(7*a)
    const r=.029+.008*(1-z)+crease*sat(.51-z)+out
    const y=H+.027-.032*z-.018*pinch+.014*Math.sin(a*2-.017)**2
    return [x*(.143+r*Math.cos(b)),y+r*.973*Math.sin(b)-.005*Math.cos(b*2),
      -.048+z*(.153+r*Math.cos(b))]
  }
  const n=t.low?10:t.studio?60:28
  t.surface((u,v)=>{
    const a=(u-.5)*tau,b=(v-.5)*tau
    const seam=.119*hill(b-.694,.194)
    return tone(c,.971+.083*Math.sin(b+.272)+.146*Math.cos(b)-seam+.038*Math.sin(a*5))
  },n,t.low?4:t.studio?16:10,(u,v)=>rim((u-.5)*tau,(v-.5)*tau),0,cloth.clothUV(cloth.hood,.94,.246))
  if(t.low)return
  if(t.studio){
    // 고개를 숙이면 보이는 후드 안쪽에서 등판까지 중간의 접힌 천을 잇는다.
    t.surface((_,v)=>tone(c,.49+.32*v),32,4,(u,v)=>{
      const a=(.84-.68*u)*tau,[x,y,z]=rim(a,3.17,.004)
      return [lerp(.065*Math.sin(a),x,v),lerp(H+.026,y,v)-.006*Math.sin(Math.PI*v),
        lerp(-.018+.057*Math.cos(a),z,v)]
    },0,cloth.clothUV(cloth.fleece,.53,.128))
  }
  const points=Array.from({length:n+1},(_,i)=>rim(tau*(i/n-.5),.631,.0013))
  piping(t,tone(c,.826),points,.0026,[0,1,0],.76)
  stitch(t,light,-1.671,1.671,36,a=>rim(a,.803,.0024),.00091)
  for(const s of [-1,1]){
    const x=s*.049,y=H-.028+(s>0?.003:-.003)
    const end=y-.083-(s<0?.019:0)
    const z=.135
    t.material=METAL
    disc(t,'#bc7c28',[x,y,z-.006],.014,.008,10,5)
    disc(t,'#fee6a5',[x,y,z-.002],.011,.008,10,4)
    disc(t,'#955624',[x,y,z+.004],.0077,.004,9,4)
    t.material=CLOTH
    piping(t,pearl,[[x,y,z+.004],[x+s*.001,y-.004,z+.01],
      [x+s*.001,y-.018,z+.014],[x+s*.007,y-.054,z+.009],[x+s*.013,end,z+.003]],.0056,[s,.07,.003],1)
    t.material=METAL
    t.link(navy,[x+s*.013,end+.006,z+.003],[x+s*.014,end-.016,z+.001],.0065,.0057,9)
    t.link('#f9d693',[x+s*.013,end+.005,z+.003],[x+s*.013,end,z+.003],.0069,.0069,9)
    t.material=CLOTH
  }
}

export function torso(t:Tailor,look:Look){
  const m=t.low?8:t.studio?32:14
  const coat=pigment('topColor',look.topColor),hem=tone(coat,.734),trim=tone(coat,1.217)
  if(look.top===4||look.top===5){
    tripTorso(t,coat,look.top===5)
    return
  }
  const hoodie=look.top===0,varsity=look.top===2,tee=look.top===3
  const tailored=tee||varsity
  const fabric=[cloth.fleece,cloth.fleece,WOOL,JERSEY,cloth.diamond,cloth.nylon,cloth.cotton,
    cloth.canvas,cloth.velvet,cloth.padding,cloth.cotton,cloth.felt][look.top]
  const f=tee?.938:varsity?.977:1
  t.material=RIB
  if(tailored){
    cut(t,tee?coat:hem,tee?[
      [.004,.152,.12,0,0,.49],[.005,.162,.127,0,0,.78],[.011,.165,.128],
      [.033,.163,.127],[.052,.163,.126]
    ]:[
      [-.002,.152,.119,0,0,.52],[.003,.16,.125],[.012,.162,.127],[.037,.161,.124],[.049,.157,.121,0,0,.62]
    ],{n:m,round:.843,panel:[tee?JERSEY:KNIT,.936],steps:t.studio?2:1})
    if(varsity)cut(t,'#fff7eb',[[.016,.163,.128],[.024,.163,.128]],{n:m,round:.843,panel:[KNIT,.936]})
  }else t.rows(hem,[[-.002,.154,.126,0,0,.769],[.01,.163,.128],[.029,.164,.125],[.05,.159,.122]],m,.838)
  t.material=CLOTH
  const drape=(a:number,y:number)=>{
    const side=Math.abs(Math.sin(a))
    const x=.039*side+.074*side*side
    const f1=.061+side*.066-.019*Math.sin(a*4)
    const fall=hill(y-f1,.023)-.711*hill(y-f1-.031,.019)
    const f2=.341-.107*side+.018*Math.cos(2*a)
    const under=hill(y-f2,.039)-.524*hill(y-f2+.052,.033)
    const ripple=.0078*fall*(.427+side)+.0065*under*side**2+.0036*Math.sin(a*7+.717)*hill(y-x-.069,.119)
    if(!tailored)return ripple
    const gather=hill(y-.092,.049)*(.0048*Math.sin(10*a+3*y)+.0029*Math.sin(17*a-13*y))
    const crease=.008*hill(y-.29+.045*Math.cos(a*3),.022)*side**4
    const chest=tee?.005*hill(y-.258-.053*Math.cos(3*a),.029)*hill(side-.63,.3):0
    return ((tee?1.12:.98)*ripple+gather+crease+chest)*(.63+.37*side)*sat((y-.045)/.026)
  }
  const body=cut(t,coat,[
    [.037,.156,.122,0,0,.74],[.046,.164,.128,.003,0,.922],[.065,tee?.162:.172,tee?.126:.133,.004],
    [.086,tee?.16:.171,tee?.123:.134,.008],[.109,tee?.158:.167,tee?.12:.131,.008],[.15,tailored?.153:.161,tailored?.117:.124,.006],
    [.206,.153*f,.117*f,.003],[.263,tailored?.155:.154*f,tailored?.12:.118*f,.003],[.31,tailored?.164:.157,tailored?.121:.118],
    [.36,.162,.121],[.397,.17,.113],[.423,.155,.106],[.449,.126,.089],
    [.463,.086,.076],[.466,.061,.065],
  ],{n:m,steps:t.studio?2:1,round:.869,fold:t.low?undefined:drape,panel:[fabric,.924],
    tint:(a,y)=>1-.196*hill(y-.374,.066)*hill(Math.abs(a)-.741,.398)-.213*hill(y-.403,.044)
      -.217*hill(Math.abs(a)-1.57,.373)*hill(y-.284,.113)
      -(tailored?.167*hill(y-.427,.019)+.14*hill(y-.052,.014):0)})
  if(hoodie)hood(t,coat,m)
  else if(tailored){
    // 옷깃 앞쪽은 목 쪽으로 말아 넣고 앞판에 맞춰 함께 내려 준다.
    t.material=RIB
    cut(t,tee?tone(coat,.86):hem,tee?[
      [.453,.116,.09,.003,0,.56],[.456,.114,.09,.004],[.463,.099,.084,.006],
      [.469,.078,.076,.008],[.469,.062,.065,.009],[.46,.034,.038,.01,0,.36]
    ]:[
      [.432,.144,.097,0,0,.6],[.441,.144,.102,.002],[.454,.121,.097,.006],
      [.471,.093,.088,.008],[.477,.068,.071,.009],[.468,.034,.038,.009,0,.33]
    ],{n:m,steps:t.studio?2:1,round:.91,panel:[KNIT,.636]})
    if(varsity&&!t.low)cut(t,'#fff8e8',[[.454,.123,.099,.006],[.46,.111,.096,.007]],{n:m,round:.91,panel:[KNIT,.636]})
    t.fit(body.first,(x,y,z)=>{
      const front=sat((z+.026)/.107)
      return [x,y-(tee?.041:.028)*front*front*sat((y-.381)/.062),z]
    })
  }
  else{
    t.material=RIB
    const rib=tone(coat,.832)
    t.rows(rib,[[H+.024,.155,.106,0,0,.823],[H+.031,.154,.106,0,0,.954],
      [H+.039,.136,.099,.003],[H+.059,.092,.086,.008],[H+.066,.072,.071,.009],[H+.065,.055,.063,.009]],m,.91)
    if(!t.low)t.rows(trim,[[H+.047,.124,.098,.006],[H+.051,.115,.094,.007]],m,.91)
  }
  if(look.top>=6){
    costume(t,look.top,coat,body)
    return
  }
  if(t.low){
    // 얇은 앞섶과 가슴 문양을 옷본의 앞면에 맞춘다.
    t.material=CLOTH
    const jacket=hoodie||varsity
    const x=hoodie?.063:varsity?.068:0,y=hoodie?.272:varsity?.287:.26,r=jacket?.031:.063
    const patch=hoodie?'#286964':varsity?pearl:tee?'#235570':'#f9faf3'
    t.surface(patch,3,1,(u,v)=>{
      const a=Math.PI*(.125+.75*u)
      return body.front(x-r*Math.cos(a),y+r*(2*v-1)*Math.sin(a),.004)
    })
    if(jacket){
      t.surface(hoodie?hem:tone(coat,.43),1,4,(u,v)=>
        body.front((u-.5)*(hoodie?.014:.024),lerp(.043,hoodie?.352:.409,v),.005))
      t.surface(hoodie?'#ffdc52':'#f6b733',1,1,(u,v)=>body.front(x+.018*(u+v-1),y+.018*(v-u),.009))
    }else{
      const start=t.vertexCount
      t.star(tee?'#fff1bc':'#fdae28',x,y,0,.048,1)
      t.fit(start,(u,v,z)=>body.front(u,v,.009+z*.25))
    }
    return
  }
  t.material=CLOTH
  if(varsity){
    // 겹쳐 잠그는 앞섶과 이중 테두리의 금속 스냅.
    const path=(x:number,k:number,off:number):XYZ=>{
      const [px,y,z]=body.front(x,lerp(.044,.441,k),off)
      return [px,y-.028*sat((y-.381)/.062),z]
    }
    const strip=(color:string,half:number,off:number)=>{
      t.surface(color,4,t.studio?32:13,(u,v)=>path((u-.5)*2*half,v,off+.002*Math.sin(Math.PI*u)),
        0,(u,v)=>[(u-.5)*2*half,v*.368,WOOL,.044+.368*v])
    }
    strip(tone(coat,.43),.023,.003)
    strip(tone(coat,.95),.02,.005)
    for(const s of [-1,1]){
      stitch(t,trim,.005,.995,32,v=>path(s*.016,v,.008),.00084)
      const welt=(u:number,v:number,off:number)=>body.front(s*(.046+.071*u+.008*v),.155-.069*u+.014*v,off)
      t.surface((_,v)=>tone(coat,v<.24?.38:v<.53?1.37:.81),t.studio?14:7,4,
        (u,v)=>welt(s>0?u:1-u,v,.004+.005*Math.sin(v*Math.PI)),0,(u,v)=>[u*.103,v*.016,WOOL,.17])
      stitch(t,trim,0,1,10,u=>welt(u,.71,.009))
    }
    t.material=METAL
    for(let i=0;i<5;i++){
      const [x,y,z]=path(0,.086+i*.211,.009)
      disc(t,'#725848',[x,y,z],.011,.004,7,4)
      disc(t,pearl,[x,y,z+.003],.0089,.004,7,4)
    }
    t.material=CLOTH
    const mark=t.vertexCount
    const [x,y,z]=body.front(.068,.287,.005)
    disc(t,pearl,[x,y,z],.031,.009,14,6)
    t.star('#f6b733',x,y,z+.01,.024,1)
    t.fit(mark,(a,b,c)=>[a,b,body.front(a,b)[2]+.003+.43*(c-z)])
  }else if(hoodie){
    const height=.352
    const path=(x:number,k:number)=>body.front(x,lerp(.039,height,k),.004)
    const tape=Array.from({length:19},(_,i)=>path(0,i/18))
    piping(t,hem,tape,.0067)
    piping(t,trim,tape.map(([x,y,z]):XYZ=>[x,y,z+.004]),.0024)
    t.material=METAL
    const zip=path(0,.891)
    t.link('#c4862d',zip,[zip[0],zip[1]+.017,zip[2]+.006],.009,.008)
    t.link('#fff1bc',[zip[0],zip[1]+.009,zip[2]+.006],[zip[0]-.005,zip[1]-.018,zip[2]+.014],.004,.007)
    t.material=CLOTH
    for(const s of [-1,1]){
      const pocket=(k:number)=>body.front(s*lerp(.047,.118,k),.154-.071*k,.002)
      const welt=(k:number)=>body.front(s*lerp(.043,.112,k),.143-.072*k,.004)
      piping(t,hem,Array.from({length:9},(_,i)=>pocket(i/8)),.0082,[s*.46,.042,.821],.631)
      piping(t,trim,Array.from({length:9},(_,i)=>welt(i/8)),.0079,[s*.46,.042,.821],.63)
      stitch(t,hem,0,1,9,k=>{
        const [x,y,z]=welt(k)
        return [x,y,z+.0047]
      })
    }
    if(t.studio){
      // 근거리에서 보이는 지퍼 이와 밑단의 접힌 선.
      stitch(t,'#ffe9be',.038,.863,27,k=>body.front(.001,lerp(.039,height,k),.011),.0019)
    }
    {
      const [x,y,z]=body.front(.063,.272,.009)
      const patch=t.vertexCount
      disc(t,'#286964',[x,y,z],.029,.011,14,7)
      t.star('#ffdc52',x,y,z+.013,.023,1)
      t.fit(patch,(a,b,c)=>[a,b,body.front(a,b)[2]+.004+.51*(c-z)])
    }
  }else{
    const base=tee?'#235570':'#f9faf3'
    const mark=t.vertexCount
    disc(t,base,[0,.26,.121],.063,.014,18,8)
    t.star(tee?'#fff1bc':'#fdae28',0,.26,.139,.048,1)
    t.fit(mark,(x,y,z)=>[x,y,body.front(x,y)[2]+.002+.22*(z-.121)])
    if(t.studio&&!tee){
      for(const s of [-1,1]){
        const a=s*.074
        const [x,y,z]=body.front(a,.268-.017*s,.01)
        t.star(pearl,x,y,z,.012,1)
        const points=Array.from({length:12},(_,i)=>body.front(s*(.061+.006*i),.407-.012*i,.0025))
        piping(t,hem,points,.0028)
      }
      for(const y of [.065,.081])t.surface(trim,38,1,(u,v)=>body.at((u-.5)*tau,y+v*.006,.0028))
    }
  }
}

function glove(t:Tailor,side:number,hand:Bone){
  const m=t.low?5:t.studio?16:10
  t.material=SKIN
  // 손바닥의 새끼손가락 쪽은 일찍 가늘어지고, 검지에서 손목으로 이어지는 쪽에 엄지두덩이 남는다.
  const thenar=(a:number,y:number)=>hill(Math.cos(a)-.66,.49)*sat(-side*Math.sin(a)*1.67)*hill(y-.002,.034)
  cut(t,skinTone,t.low?[
    [-.081,.005,.014,0,-side*.021],[-.066,.021,.046,0,-side*.014],[-.037,.028,.052],
    [.008,.034,.052],[.043,.034,.038],[.06,.004,.004],
  ]:[
    [-.052,.004,.028],[-.046,.019,.045],[-.037,.027,.052],[-.018,.03,.054],
    [.003,.032,.052],[.024,.032,.044],[.042,.032,.037],[.059,.003,.005],
  ],{n:m,steps:t.studio?2:1,round:.836,fold:(a,y)=>.012*thenar(a,y),
    tint:(a,y)=>.989-.067*hill(y+.042,.009)+.043*Math.sin(a)*side+.059*thenar(a,y)})
  if(t.low)return
  // 손잡이는 손바닥 중심에 남겨 둔다. 엄지와 손가락 묶음은 그 양쪽의
  // 서로 다른 축에서 접히므로 도구를 들거나 놓아도 손목 위치가 바뀌지 않는다.
  // 엄지두덩부터 첫 마디를 거쳐 손끝까지 중심이 이동하는 하나의 단면.
  const thumb=t.joint('엄지',hand,-side*.012,.015,.026)
  const base=cut(t,skinTone,[
    [-.079,.001,.001,-.008,-side*.026],[-.076,.009,.01,-.007,-side*.027],
    [-.069,.013,.013,-.005,-side*.029],[-.057,.014,.014,-.001,-side*.03],
    [-.048,.015,.015,.002,-side*.028],[-.039,.016,.017,.006,-side*.024],
    [-.026,.021,.021,.008,-side*.017],[-.013,.024,.025,.006,-side*.01],
    [.002,.024,.024,-.001,-side*.005],[.016,.019,.018,-.007],[.026,.004,.004,-.009],
  ],{n:t.studio?12:7,steps:t.studio?2:1,round:.92,
    tint:(a,y)=>.988-.083*hill(y+.049,.004)-.053*Math.cos(a)})
  // 검지 쪽 막은 손바닥 쪽에 붙고, 바깥 마디로 갈수록 엄지의 회전을 따라간다.
  t.fit(base.first,(x,y,z)=>{
    const web=hill(y+.023,.022)*sat((.028+side*x)/.028)
    return [x+side*.009*web,y-.009*web,z+.006*web]
  })
  t.bend(base.first,thumb,(x,y)=>sat((y+.046+side*x*.16)/.059))
  const fingers=t.joint('손가락',hand,side*.01,-.034)
  const warm=mixTone(skinTone,'#e67c71',.205)
  for(let i=0;i<4;i++){
    const z=.039-i*.026,length=[.074,.08,.073,.058][i],width=[.0143,.0147,.0139,.0123][i]
    const spread=(1.5-i)*.005
    // 손바닥 안에서 시작해 부채꼴로 펼쳐진다. 두 마디를 지나면서 안쪽으로 굽는다.
    t.surface((u,v)=>tone(v>.78?warm:skinTone,.99-.09*hill(v-.5,.047)-.055*hill(v-.73,.038)-.048*Math.cos(u*tau)),
      t.studio?8:5,t.studio?11:7,(u,v)=>{
        const a=u*tau,s=.5-.5*Math.cos(v*Math.PI)
        const joint=.062*hill(s-.49,.077)+.044*hill(s-.77,.056)
        const r=width*(1.072-.285*s+joint)*Math.min(1,Math.sin(v*Math.PI)*1.94)
        const y=.006-.012*Math.sin(Math.PI*s)+(.012+.002*i)*s*s
        return [side*(.012-length*s),y+Math.cos(a)*r*1.074,z+spread*s*s-side*Math.sin(a)*r]
      })
  }
  return (open:number,photo=false)=>{
    // 평소에는 도구를 감싸는 짧은 손끝이다. 손을 활짝 펴면 엄지가 옆으로 벌어지고
    // 손바닥에 접혀 있던 손가락 끝이 드러난다. 기존 관절만 쓴다.
    thumb.rotation.set(-(photo?.453:.421)*open,0,side*(photo?.132:.086)*open)
    fingers.position.y=photo?-.032:-.041+.004*sat(open)
    fingers.rotation.z=side*.886*open
    fingers.scale.x=photo?1.27:1
  }
}

// 겨드랑이 안쪽은 몸판을, 바깥쪽은 팔을 따른다. 팔꿈치는 굽힌 안쪽에 주름이 모인다.
function shoulder(t:Tailor,start:number,upper:Bone,side:number,padded:boolean){
  t.fit(start,(x,y,z)=>{
    const outside=x*side,cap=sat((y+.082)/.119),top=sat((y+.012)/.078)
    const slope=cap*(.008+(padded?.205:.321)*Math.max(-.012,outside+.016))
    const width=(padded?.926:.847)+.012*cap-.084*hill(y-.002,.062)*sat(outside/.066)
    return [side*(outside*width-.018*top*top-.004*cap),y-slope,
      z*(width+cap*(.085+.156*sat(.37-outside/.053)))]
  })
  t.bend(start,upper,(x,y)=>sat((y+.073-.58*side*x)/.114)**1.42)
}

export function arm(t:Tailor,look:Look,spine:Bone,side:number){
  const length=size.arm,forearm=size.lower
  const m=t.low?6:t.studio?20:10
  const coat=pigment('topColor',look.topColor),varsity=look.top===2,short=look.top===3
  const textile=[cloth.fleece,cloth.fleece,SLEEVE,SHORT,cloth.cotton,cloth.nylon,cloth.cotton,
    cloth.cotton,cloth.velvet,cloth.padding,cloth.cotton,cloth.felt][look.top]
  const sleeve=varsity?'#ffffff':look.top===6?'#fff6e5':look.top===7?'#f8dfae':look.top===9?'#394d77':coat
  const upper=t.joint('소매',spine,side*(size.torso+.018),H-.022)
  const start=t.vertexCount
  const forearmFit=(lower:Bone,from:number)=>{
    const width=look.top===5?.926:.847
    t.fit(from,(x,y,z)=>{
      const scale=width+(.996-width)*sat((-y-.052)/.117)
      return [x*scale,y,z*scale]
    })
    t.bend(start,lower,(_,y,z)=>.5*sat(1-Math.abs(y)/(.071-.192*z))**1.27)
  }
  if(look.top===4||look.top===5){
    const {lower,from}=tripSleeve(t,coat,look.top===5,upper,side,length,forearm,
      ()=>shoulder(t,start,upper,side,look.top===5))
    forearmFit(lower,from)
    const hand=t.joint('손',lower,0,-forearm-.027)
    const relax=glove(t,side,hand)
    t.material=HARD
    return {upper,lower,hand,relax}
  }
  const lowerY=short?-.154:-length
  const upperCrease=(a:number,y:number)=>{
    const h=.013*Math.cos(a*2+.122)-.021*Math.sin(a*3)
    const u=y+length-.041+h
    const armpit=hill(y+.059+.031*Math.cos(a),.014)*sat(-Math.sin(a)*side)
    if(short)return .0027*Math.cos(4*a+8*y)*hill(y+.109,.046)-.004*armpit
    const fold=(.0041*hill(u,.027)-.0033*hill(u+.032,.021))*sat((y+length)/.028)
    return varsity?fold*(1.36+.64*Math.cos(a))-.005*armpit:fold
  }
  t.material=CLOTH
  const sleeveTop=cut(t,sleeve,short?[
    [lowerY,.059,.06,0,0,.49],[lowerY+.002,.071,.072,0,0,.86],[lowerY+.007,.073,.074],
    [-.129,.073,.074],[-.094,.074,.075],[-.055,.075,.076],[-.023,.08,.079,-.002],
    [.013,.082,.08,-.003,-side*.007],[.042,.071,.065,-.003,-side*.016],
    [.058,.051,.045,-.004,-side*.021],[.067,.001,.001,-.005,-side*.025]
  ]:[
    [lowerY,.066,.067],[lowerY+.024,.067,.069],[lowerY+.057,.072,.074],
    [-.077,.078,.079],[-.034,.082,.084,-.002],[-.005,.085,.086,-.002,-side*.004],
    [.024,.081,.079,-.003,-side*.009],[.044,.071,.064,-.003,-side*.015],
    [.056,.053,.046,-.004,-side*.019],[.064,.032,.029,-.005,-side*.023],
    [.067,.001,.001,-.005,-side*.025],
  ],{n:m,steps:t.studio?2:1,fold:t.low?undefined:upperCrease,
    panel:[textile,short?.397:.394,lowerY],
    tint:(a,y)=>1-(short||varsity?.28:.084)*hill(y+.047,.062)*sat(-Math.sin(a)*side)
      -(varsity?.12*hill(y+length-.025,.015):0)})
  let edge=sleeveTop.first
  if(short){
    t.material=SKIN
    edge=cut(t,skinTone,[[-length,.051,.05],[-length+.031,.052,.052],[-.127,.056,.057]],{n:m}).first
  }else if(look.top>=6){
    costumeSleeve(t,look.top,coat,side,sleeveTop)
  }else if(!t.low){
    const stripe=varsity?mixTone(sleeve,coat,.87):mixTone(sleeve,'#fffcea',.681)
    for(const offset of [-.121,.121]){
      t.surface(stripe,3,11,(u,v)=>sleeveTop.at(side*Math.PI*.493+offset+(u-.5)*.13,lerp(-.129,.026,v),.0023),0,cloth.clothUV(cloth.strap,.011,.155))
    }
  }
  shoulder(t,start,upper,side,false)
  const lower=t.joint('팔꿈치',upper,0,-length),from=t.vertexCount
  if(short){
    t.material=SKIN
    const wrist=cut(t,skinTone,[[-forearm,.039,.04],[-forearm*.644,.043,.044],[-forearm*.371,.05,.05],
      [-.035,.053,.052],[0,.051,.05]],{n:m})
    t.joinEdges(edge,wrist.last,m)
    cuffDetail(t,look.top,side,wrist,coat)
  }else{
    t.material=CLOTH
    const fold=(a:number,y:number)=>{
      const u=y+.108+.023*Math.sin(a-.451)
      const v=y+.051+.018*Math.cos(2*a+.633)
      const crease=(.004*hill(u,.019)-.003*hill(u+.022,.016)+.003*hill(v,.016)-.003*hill(v+.012,.017))*sat(-y/.02)
      return varsity?crease*(.84+.52*Math.cos(a-.6))+.0037*hill(y+.131,.026)*Math.sin(7*a-17*y):crease
    }
    const cuff=cut(t,sleeve,[
      [-forearm+.03,.043,.044,0,0,.802],[-forearm+.052,.065,.064,0,0,.92],
      [-.138,.069,.068],[-.12,.069,.07],[-.098,.068,.07],[-.072,.07,.071],
      [-.046,.07,.069],[-.023,.068,.068],[0,.066,.067],
    ],{n:m,steps:t.studio?2:1,fold:t.low?undefined:fold,panel:[textile,.394],
      tint:(a,y)=>1-.12*hill(y+.138-.016*Math.sin(a),.017)-(varsity?.16*hill(y+.15,.019):0)})
    t.joinEdges(edge,cuff.last,m)
    cuffDetail(t,look.top,side,cuff,coat)
    t.material=RIB
    if(t.low){
      t.rows(look.top===11?pearl:tone(coat,varsity?.761:.752),[[-forearm+.001,.052,.052],
        [-forearm+.046,.059,.06]],m,1,false,look.top===11?cloth.fur:KNIT)
    }else if(varsity){
      cut(t,tone(coat,.761),[[-.195,.026,.031,0,0,.4],[-.193,.05,.05],[-.181,.053,.054],
        [-.154,.058,.059],[-.149,.058,.059],[-.146,.053,.054,0,0,.58]],
        {n:m,steps:t.studio?2:1,panel:[KNIT,.336]})
      if(!t.low)cut(t,'#fff7ec',[[-.18,.055,.056],[-.172,.056,.057]],{n:m,panel:[KNIT,.336]})
    }else t.rows(look.top===11?pearl:tone(coat,.752),[[-forearm+.001,.046,.048],[-forearm+.006,.052,.052],
      [-forearm+.037,.059,.060],[-forearm+.046,.059,.06]],m,1,false,look.top===11?cloth.fur:KNIT)
    if(!t.low&&!varsity){
      const lift=t.studio?.0018:0
      t.rows(tone(coat,.935),[[-forearm+.014,.054+lift,.055+lift],[-forearm+.021,.055+lift,.056+lift]],m)
      stitch(t,tone(coat,.619),-.911,1.372,8,a=>[.054*Math.sin(a),-forearm+.009,.054*Math.cos(a)])
    }
  }
  forearmFit(lower,from)
  const hand=t.joint('손',lower,0,-forearm-.027)
  const relax=glove(t,side,hand)
  t.material=HARD
  return {upper,lower,hand,relax}
}
