import type { Bone } from 'three'
import { CLOTH,HARD,METAL,RIB,SKIN,Tailor,mixTone,tone,type XYZ } from './shape.ts'
import { cut,hill,lerp,piping,sat,stitch,tau } from './fabric.ts'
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
    [H-.02,.169,.09,-.106],[H+.027,.172,.106,-.083],[H+.052,.137,.057,-.081]],{n:m})
  function rim(a:number,b:number,out=0):XYZ{
    const x=Math.sin(a),z=Math.cos(a)
    const pinch=hill(z-.981,.077)
    const crease=.007*Math.cos(a*4+.49)+.002*Math.sin(7*a)
    const r=.029+.008*(1-z)+crease*sat(.51-z)+out
    const y=H+.027-.032*z-.018*pinch+.014*Math.sin(a*2-.017)**2
    return [x*(.143+r*Math.cos(b)),y+r*.973*Math.sin(b)-.005*Math.cos(b*2),
      -.048+z*(.153+r*Math.cos(b))]
  }
  const n=t.low?16:t.studio?60:28
  t.surface((u,v)=>{
    const a=(u-.5)*tau,b=(v-.5)*tau
    const seam=.119*hill(b-.694,.194)
    return tone(c,.971+.083*Math.sin(b+.272)+.146*Math.cos(b)-seam+.038*Math.sin(a*5))
  },n,t.low?5:t.studio?16:10,(u,v)=>rim((u-.5)*tau,(v-.5)*tau))
  if(t.low)return
  const points=Array.from({length:n+1},(_,i)=>rim(tau*(i/n-.5),.631,.0013))
  piping(t,tone(c,.826),points,.0026,[0,1,0],.76)
  stitch(t,light,-1.671,1.671,36,a=>rim(a,.803,.0024),.00091)
  for(const s of [-1,1]){
    const x=s*.049,y=H-.028+(s>0?.003:-.003)
    const end=y-.083-(s<0?.019:0)
    const z=.135
    t.material=METAL
    t.oval('#bc7c28',[x,y,z-.006],[.014,.014,.008],10,5)
    t.oval('#fee6a5',[x,y,z-.002],[.011,.011,.008],10,4)
    t.oval('#955624',[x,y,z+.004],[.0077,.0077,.004],9,4)
    t.material=CLOTH
    piping(t,pearl,[[x,y,z+.004],[x+s*.001,y-.004,z+.01],
      [x+s*.001,y-.018,z+.014],[x+s*.007,y-.054,z+.009],[x+s*.013,end,z+.003]],.0056,[s,.07,.003],1)
    t.material=METAL
    t.link(navy,[x+s*.013,end+.006,z+.003],[x+s*.014,end-.016,z+.001],.0065,.0057,9)
    t.link('#f9d693',[x+s*.013,end+.005,z+.003],[x+s*.013,end,z+.003],.0069,.0069,9)
    t.material=CLOTH
  }
}

function neck(t:Tailor,m:number){
  t.material=SKIN
  t.rows(skinTone,[[H+.014,.061,.061],[H+.053,.055,.055,.007,0,.891],
    [H+.088,.056,.058,.011,0,.738],[1.45-size.head-size.hip+.076,.071,.063,.021,0,.619]],m)
}

export function torso(t:Tailor,look:Look){
  const m=t.low?8:t.studio?32:14
  const coat=pigment('topColor',look.topColor),hem=tone(coat,.734),trim=tone(coat,1.217)
  if(look.top===4||look.top===5){
    tripTorso(t,coat,look.top===5)
    neck(t,m)
    return
  }
  const hoodie=look.top===0,varsity=look.top===2,tee=look.top===3
  const f=tee?.957:varsity?1.026:1
  t.material=RIB
  t.rows(hem,[[-.002,.154,.126,0,0,.769],[.01,.163,.128],[.029,.164,.125],[.05,.159,.122]],m,.838)
  if(varsity)t.rows('#fff7eb',[[.015,.164,.125],[.024,.166,.127]],m,.835)
  t.material=CLOTH
  const drape=(a:number,y:number)=>{
    const side=Math.abs(Math.sin(a))
    const x=.039*side+.074*side*side
    const f1=.061+side*.066-.019*Math.sin(a*4)
    const fall=hill(y-f1,.023)-.711*hill(y-f1-.031,.019)
    const f2=.341-.107*side+.018*Math.cos(2*a)
    const under=hill(y-f2,.039)-.524*hill(y-f2+.052,.033)
    return .0078*fall*(.427+side)+.0065*under*side**2+.0036*Math.sin(a*7+.717)*hill(y-x-.069,.119)
  }
  const body=cut(t,coat,[
    [.037,.156,.122,0,0,.74],[.046,.164,.128,.003,0,.922],[.065,.172,.133,.004],
    [.086,.171,.134,.008],[.109,.167,.131,.008],[.15,.161,.124,.006],
    [.206,.153*f,.117*f,.003],[.263,.154*f,.118*f,.003],[.31,.157,.118],
    [.36,.162,.121],[.397,.17,.113],[.423,.155,.106],[.449,.126,.089],
    [.463,.086,.076],[.466,.061,.065],
  ],{n:m,steps:t.studio?2:1,round:.869,fold:t.low?undefined:drape,
    tint:(a,y)=>1-.196*hill(y-.374,.066)*hill(Math.abs(a)-.741,.398)-.213*hill(y-.403,.044)
      -.217*hill(Math.abs(a)-1.57,.373)*hill(y-.284,.113)})
  neck(t,m)
  if(hoodie)hood(t,coat,m)
  else{
    t.material=RIB
    const rib=varsity?hem:tone(coat,.832)
    t.rows(rib,[[H+.024,.155,.106,0,0,.823],[H+.031,.154,.106,0,0,.954],
      [H+.039,.136,.099,.003],[H+.059,.092,.086,.008],[H+.066,.072,.071,.009],[H+.065,.055,.063,.009]],m,.91)
    if(!t.low)t.rows(varsity?'#fffaea':trim,[[H+.047,.124,.098,.006],[H+.051,.115,.094,.007]],m,.91)
  }
  if(look.top>=6){
    costume(t,look.top,coat,body)
    return
  }
  if(t.low)return
  t.material=CLOTH
  if(hoodie||varsity){
    const height=hoodie?.352:.434
    const path=(x:number,k:number)=>body.front(x,lerp(.039,height,k),.004)
    const tape=Array.from({length:19},(_,i)=>path(0,i/18))
    piping(t,hem,tape,varsity?.009:.0067)
    if(hoodie){
      piping(t,trim,tape.map(([x,y,z]):XYZ=>[x,y,z+.004]),.0024)
      t.material=METAL
      const [x,y,z]=path(0,.891)
      t.link('#c4862d',[x,y,z],[x,y+.017,z+.006],.009,.008)
      t.link('#fff1bc',[x,y+.009,z+.006],[x-.005,y-.018,z+.014],.004,.007)
      t.material=CLOTH
    }
    if(varsity)for(let i=0;i<4;i++){
      const p=path(0,.149+i*.219)
      p[2]+=.008
      t.oval(pearl,p,[.009,.009,.006],9,5)
    }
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
    if(t.studio&&hoodie){
      // 근거리에서 보이는 지퍼 이와 밑단의 접힌 선.
      stitch(t,'#ffe9be',.038,.863,27,k=>body.front(.001,lerp(.039,height,k),.011),.0019)
    }
    {
      const [x,y,z]=body.front(.063,.272,.009)
      t.oval(hoodie?'#286964':pearl,[x,y,z],[.029,.029,.011],14,7)
      t.star('#ffdc52',x,y,z+.013,.023,1)
    }
  }else{
    const base=tee?'#235570':'#f9faf3'
    t.oval(base,[0,.26,.121],[.063,.062,.014],18,8)
    t.star(tee?'#fff1bc':'#fdae28',0,.26,.139,.048,1)
    if(t.studio){
      for(const s of [-1,1]){
        const a=s*.074
        const [x,y,z]=body.front(a,.268-.017*s,.01)
        t.star(tee?base:pearl,x,y,z,.012,1)
        const points=Array.from({length:12},(_,i)=>body.front(s*(.061+.006*i),.407-.012*i,.0025))
        piping(t,hem,points,.0028)
      }
      for(const y of [.065,.081])t.surface(tee?navy:trim,38,1,(u,v)=>body.at((u-.5)*tau,y+v*.006,.0028))
    }
  }
}

function glove(t:Tailor,side:number,hand:Bone){
  const m=t.low?6:t.studio?14:8
  t.material=SKIN
  cut(t,skinTone,[
    [-.059,.001,.001,-.001],[-.054,.029,.045],[-.039,.045,.058],[-.016,.053,.063],
    [.015,.05,.058],[.043,.041,.047],[.065,.001,.001],
  ],{n:m,steps:t.studio?2:1,round:.823})
  if(t.low)return
  // 손잡이는 손바닥 중심에 남겨 둔다. 엄지와 손가락 묶음은 그 양쪽의
  // 서로 다른 축에서 접히므로 도구를 들거나 놓아도 손목 위치가 바뀌지 않는다.
  const thumb=t.joint('엄지',hand,-side*.013,.025,.021)
  t.oval(skinTone,[-side*.021,-.023,.016],[.029,.037,.026],m,t.studio?7:5)
  t.oval(skinTone,[-side*.026,-.041,-.004],[.024,.025,.029],m,t.studio?6:4)
  const fingers=t.studio?t.joint('손가락',hand,side*.018,-.041):undefined
  if(fingers){
    const shade=tone(skinTone,.868)
    for(let i=0;i<4;i++){
      const z=.04-i*.027,amt=[.962,1.04,.987,.852][i]
      t.oval(i===3?shade:skinTone,[-side*.034*amt,.041*(1-amt),z],[.029*amt,.021*amt,.017],9,5)
    }
  }
  return (open:number,photo=false)=>{
    // 평소에는 도구를 감싸는 짧은 손끝이다. 손을 활짝 펴면 엄지가 옆으로 벌어지고
    // 손바닥에 접혀 있던 손가락 끝이 드러난다. 기존 관절만 쓴다.
    thumb.position.z=photo?.032:.021
    thumb.rotation.set(-(photo?.648:.352)*open,0,-side*(photo?.151:.371)*open)
    if(fingers){
      fingers.rotation.z=side*.836*open
      fingers.scale.x=photo?1.258:1
    }
  }
}

export function arm(t:Tailor,look:Look,spine:Bone,side:number){
  const length=size.arm,forearm=size.lower
  const m=t.low?6:t.studio?20:10
  const coat=pigment('topColor',look.topColor),varsity=look.top===2,short=look.top===3
  const sleeve=varsity||look.top===6?'#fff6e5':look.top===7?'#f8dfae':look.top===9?'#394d77':coat
  const upper=t.joint('소매',spine,side*(size.torso+.018),H-.022)
  if(look.top===4||look.top===5){
    const lower=tripSleeve(t,coat,look.top===5,upper,side,length,forearm)
    const hand=t.joint('손',lower,0,-forearm-.027)
    const relax=glove(t,side,hand)
    t.material=HARD
    return {upper,lower,hand,relax}
  }
  const lowerY=short?-.137:-length
  const upperCrease=(a:number,y:number)=>{
    const h=.013*Math.cos(a*2+.122)-.021*Math.sin(a*3)
    const u=y+length-.041+h
    return .0041*hill(u,.027)-.005*hill(u+.032,.021)
  }
  t.material=CLOTH
  const sleeveTop=cut(t,sleeve,[
    [lowerY-(short?.008:.041),.018,.018,0,0,.874],[lowerY-(short?.005:.02),.059,.061,0,0,.937],
    [lowerY,.069,.07],[lowerY+.024,.071,.074],[lowerY+.057,.073,.077],
    [-.077,.078,.079],[-.034,.082,.084,-.002],[-.005,.085,.086,-.002,-side*.004],
    [.024,.081,.079,-.003,-side*.009],[.044,.071,.064,-.003,-side*.015],
    [.056,.053,.046,-.004,-side*.019],[.064,.032,.029,-.005,-side*.023],
    [.067,.001,.001,-.005,-side*.025],
  ],{n:m,steps:t.studio?2:1,fold:short||t.low?undefined:upperCrease,
    tint:(a,y)=>1-.157*hill(y-.018,.056)*sat(-Math.sin(a)*side)})
  if(short){
    t.material=RIB
    t.rows(tone(coat,.726),[[-.158,.064,.065],[-.145,.069,.07],[-.126,.073,.075]],m)
    t.material=SKIN
    t.rows(skinTone,[[-length-.038,.026,.027],[-length-.023,.041,.041],
      [-length+.006,.054,.052],[-.127,.056,.057]],m)
  }else if(look.top>=6){
    costumeSleeve(t,look.top,coat,side,sleeveTop)
  }else if(!t.low){
    const stripe=mixTone(sleeve,varsity?coat:'#fffcea',varsity?.746:.681)
    for(const offset of [-.121,.121]){
      t.surface(stripe,3,11,(u,v)=>sleeveTop.at(side*Math.PI*.493+offset+(u-.5)*.13,lerp(-.129,.026,v),.0019))
    }
  }
  const lower=t.joint('팔꿈치',upper,0,-length)
  if(short){
    t.material=SKIN
    const wrist=cut(t,skinTone,[[-forearm,.039,.04],[-forearm*.644,.043,.044],[-forearm*.371,.05,.05],
      [-.015,.053,.053],[.019,.046,.046],[.039,.013,.011]],{n:m})
    cuffDetail(t,look.top,side,wrist,coat)
  }else{
    t.material=CLOTH
    const fold=(a:number,y:number)=>{
      const u=y+.108+.023*Math.sin(a-.451)
      const v=y+.051+.018*Math.cos(2*a+.633)
      return .005*hill(u,.019)-.0036*hill(u+.022,.016)+.003*hill(v,.016)-.004*hill(v+.012,.017)
    }
    const cuff=cut(t,sleeve,[
      [-forearm+.03,.043,.044,0,0,.802],[-forearm+.052,.065,.064,0,0,.92],
      [-.138,.073,.071],[-.12,.074,.075],[-.098,.068,.072],[-.072,.07,.073],
      [-.046,.073,.071],[-.023,.071,.069],[-.004,.07,.068],[.018,.062,.061],
      [.032,.039,.039],[.043,.006,.006],
    ],{n:m,steps:t.studio?2:1,fold:t.low?undefined:fold,tint:(a,y)=>1-.12*hill(y+.138-.016*Math.sin(a),.017)})
    cuffDetail(t,look.top,side,cuff,coat)
    t.material=RIB
    t.rows(look.top===11?pearl:tone(coat,.752),[[-forearm+.001,.046,.048],[-forearm+.006,.052,.052],
      [-forearm+.037,.059,.060],[-forearm+.046,.059,.06]],m)
    if(!t.low){
      const lift=t.studio?.0018:0
      t.rows(varsity?'#fff7ec':tone(coat,.935),[[-forearm+.014,.054+lift,.055+lift],[-forearm+.021,.055+lift,.056+lift]],m)
      stitch(t,tone(coat,.619),-.911,1.372,8,a=>[.054*Math.sin(a),-forearm+.009,.054*Math.cos(a)])
    }
  }
  const hand=t.joint('손',lower,0,-forearm-.027)
  const relax=glove(t,side,hand)
  t.material=HARD
  return {upper,lower,hand,relax}
}
