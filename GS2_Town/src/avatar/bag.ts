import * as weave from './weave.ts'
import { Bone, CatmullRomCurve3, Vector3 } from 'three'
import { pigment, type Look } from './options.ts'
import { CANVAS,HARD,METAL,Tailor,mixTone,tone,type XYZ } from './shape.ts'
import { piping,stitch,tau } from './fabric.ts'
import { size } from './shirt.ts'

const navy='#243e58',brass='#ffbd4a',cream='#fff1c8'
const softSquare=(x:number)=>Math.sign(x)*Math.abs(x)**.428

function shoulder(t:Tailor,s:number,c:string,hood:boolean,compact:boolean){
  const edge=tone(c,.473),outline=tone(c,.323)
  const rise=hood?.022:0
  const path:XYZ[]=[
    [s*.099,.345,-.129],[s*.113,.414+rise,-.091],[s*.125,.438+rise,-.061],
    [s*.13,.45+rise,-.022],[s*.13,.448+rise,.021],[s*.127,.434+rise,.068],
    [s*.118,.411+rise*.54,.103],[s*.114,.364,.118],[s*.114,.312,.118],
    [s*.118,.274,.111],[s*.142,.223,.094],[s*.169,.178,.042],
    [s*.174,.141,-.051],[s*.157,.117,-.104],[s*.11,.095,-.177],
  ]
  if(compact){
    // 아래쪽 양끝을 짧은 배낭의 좌우 안으로 가져와 달릴 때도 끊어지지 않게 한다.
    path[0]=[s*.09,.288,-.166]
    path[12]=[s*.174,.146,-.041]
    path[13]=[s*.156,.153,-.118]
    path[14]=[s*.093,.174,-.207]
  }
  const at=(u:number,v:number):XYZ=>{
    const k=Math.min(path.length-2,Math.floor(v*(path.length-1)))
    const a=path[Math.max(k-1,0)],b=path[k],d=path[k+1],e=path[Math.min(k+2,path.length-1)]
    const f=v*(path.length-1)-k
    const sample=(j:number)=>b[j]+.5*f*(d[j]-a[j]+f*(2*a[j]-5*b[j]+4*d[j]-e[j]+f*(-a[j]+3*b[j]-3*d[j]+e[j])))
    const delta=(j:number)=>d[j]-a[j]+f*(e[j]-b[j]-d[j]+a[j])
    const y=delta(1),z=delta(2),l=Math.max(.001,Math.hypot(y,z))
    const angle=(u-.5)*tau
    const depth=.011*softSquare(Math.cos(angle))
    return [sample(0)-.0227*softSquare(Math.sin(angle)),sample(1)+depth*z/l,sample(2)-depth*y/l]
  }
  t.material=CANVAS
  const steps=t.low?7:(path.length-1)*(t.studio?2:1)
  t.surface(u=>Math.cos((u-.5)*tau)>.53?edge:outline,t.low?4:t.studio?12:8,steps,at,0,weave.clothUV(weave.strap,.12,.79))
  if(t.low)return
  const trim=mixTone(c,'#fffddd',.163)
  for(const u of [.403,.597]){
    stitch(t,trim,.31,.614,16,v=>{
      const [x,y,z]=at(u,v)
      return [x,y+.0008,z+.0016]
    },.00089)
  }
  // 조절 버클도 어깨끈과 같은 곡면의 중심에 맞춘다.
  const x=.115*s
  t.material=HARD
  t.rows(navy,[[.264,.023,.008,.121,x],[.269,.029,.012,.121,x],
    [.304,.029,.012,.126,x],[.31,.022,.011,.126,x]],t.studio?12:8,.24)
  t.material=CANVAS
  t.rows(c,[[.273,.018,.003,.133,x],[.302,.018,.003,.138,x]],8,.143)
  t.material=HARD
  t.link(navy,[x-.023,.285,.137],[x+.023,.285,.137],.004,.004,5)
  if(t.studio){
    t.material=METAL
    t.link('#f4c789',[x-.018,.335,.13],[x+.018,.335,.13],.002,.002,5)
  }
}

function sling(t:Tailor,c:string,top:number){
  const edge=tone(c,.537)
  const raised=top>=6
  // 가슴 장식과 갑옷은 대각선 위로 솟아 있다. 버클을 바깥쪽으로 옮기고
  // 보석 아래에서 허리까지 이어지는 끈을 같은 곡선 위에 붙인다.
  const lift=top===8||top===9?.026:raised?.012:0
  const x=raised?-.105:-.084,y=raised?.328:.365,z=raised?.148+lift:.151
  t.material=CANVAS
  const strap:XYZ[]=[[-.132,.373,-.157],[-.126,.452,-.071],[-.126,.474,.016],[-.123,.448,.085+lift],
    [-.113,.397,.138+lift],[x,y,z],[raised?-.076:-.011,raised?.249:.296,raised?.17:.164],
    [raised?.012:.054,raised?.173:.239,raised?.182:.155],[.102,raised?.146:.198,raised?.151:.128],
    [.153,.161,.083],[.177,.157,.013],[.177,.154,-.089],[.151,.155,-.159]]
  const curve=t.studio?new CatmullRomCurve3(strap.map(p=>new Vector3(...p))):undefined
  piping(t,edge,curve?curve.getPoints(44).map(p=>p.toArray()):strap,.022,[0,.75,.557],.537)
  piping(t,edge,[[-.132,.373,-.152],[-.058,.33,-.148],[.042,.275,-.163],[.116,.24,-.179]],.02)
  if(t.low)return
  t.material=HARD
  const dx=raised?.006:.012
  t.link(navy,[x-dx,y+.015,z],[x+dx,y-.015,z+.005],.027,.027,8)
  t.material=METAL
  t.link(brass,[x+dx-.015,y-.016-dx,z+.025],[x+dx+.015,y-.016+dx,z+.025],.004,.004,6)
}

function starPocket(t:Tailor,c:string,l:number,w:number,m:number){
  const edge=tone(c,.486),lit=tone(c,1.192)
  t.material=CANVAS
  t.rows(edge,[[-l+.023,w*.721,.032,-.104],[-l+.039,w*.88,.046,-.106],
    [-.151,w*.875,.046,-.106],[-.129,w*.761,.029,-.105]],m,.469)
  t.rows(c,[[-l+.028,w*.68,.031,-.121],[-l+.044,w*.832,.039,-.119],[-.158,w*.839,.039,-.121],
    [-.137,w*.73,.028,-.119]],m,.416)
  const cy=-.226
  if(!t.low){
    t.rows(lit,[[-.165,w*.839,.041,-.121],[-.156,w*.838,.04,-.121]],m,.416)
    t.rows(edge,[[-.151,w*.855,.041,-.12],[-.143,w*.823,.039,-.118]],m,.435)
    t.material=METAL
    t.link(brass,[-.125,-.144,-.151],[-.122,-.153,-.167],.008,.009,8)
    t.link('#ffb731',[-.122,-.152,-.167],[-.115,-.193,-.169],.007,.012,8)
    t.material=CANVAS
    // 가운데 별 자수에 받침, 테두리와 원형 박음질을 넣는다.
    t.oval(edge,[0,cy,-.156],[.102,.097,.014],t.studio?28:16,5)
    t.oval(navy,[0,cy,-.16],[.096,.092,.015],t.studio?28:16,6)
    stitch(t,cream,0,tau,33,a=>[.088*Math.sin(a),cy+.084*Math.cos(a),-.168],.0011)
    t.material=HARD
    t.rows('#f9fbf2',[[-.228,.028,.028,-.056,w+.012],[-.168,.032,.032,-.056,w+.012],
      [-.116,.032,.032,-.056,w+.012],[-.105,.023,.023,-.056,w+.012]],10)
    t.rows('#f79552',[[-.108,.026,.026,-.056,w+.012],[-.087,.027,.027,-.056,w+.012]],10)
    t.rows('#2c778c',[[-.127,.033,.033,-.056,w+.012],[-.121,.033,.033,-.056,w+.012]],10)
    t.material=CANVAS
    t.rows(edge,[[-.296,.026,.047,-.056,w],[-.274,.051,.063,-.056,w],[-.179,.054,.064,-.056,w]],12)
    t.rows(lit,[[-.188,.054,.065,-.056,w],[-.169,.055,.066,-.056,w]],12)
    // 가방을 여는 금속 고리와 천 손잡이.
    piping(t,edge,[[-.053,-.017,-.042],[-.046,.004,-.053],[-.033,.017,-.06],
      [.033,.017,-.06],[.046,.004,-.053],[.053,-.017,-.042]],.009)
    t.material=HARD
    t.rows(cream,[[-.103,.057,.013,-.122],[-.068,.057,.013,-.122]],10,.227)
    t.rows('#267e75',[[-.09,.032,.006,-.13],[-.082,.032,.006,-.13]],8,.127)
  }
  t.material=HARD
  t.star('#db8415',0,cy-.003,-.174,.088,-1)
  t.star('#ffd240',0,cy+.002,-.18,.081,-1)
  if(!t.low)t.oval('#fff7b1',[.013,cy+.019,-.193],[.01,.011,.004],8,4)
}

function satchel(t:Tailor,c:string,w:number,l:number,m:number){
  t.material=CANVAS
  const f=tone(c,1.133)
  t.rows(tone(c,.63),[[-l*.661,w*.779,.022,-.107],[-l*.519,w*.976,.03,-.104],[-.021,w*.893,.033,-.085]],m,.473)
  t.rows(f,[[-l*.637,w*.797,.021,-.118],[-l*.536,w*.952,.03,-.113],[-.04,w*.969,.033,-.097],[-.013,w*.78,.024,-.079]],m,.448)
  t.material=HARD
  t.rows('#623c35',[[-l*.819,.013,.014,-.118],[-l*.767,.024,.016,-.129],
    [-l*.645,.024,.018,-.141],[-l*.397,.024,.013,-.146]],t.low?4:10,.453)
  if(!t.low){
    t.material=METAL
    t.oval('#ffcc63',[0,-l*.624,-.159],[.017,.017,.007],12,6)
    t.oval('#ad6f28',[0,-l*.624,-.166],[.006,.006,.003],9,4)
    for(const s of [-1,1]){
      const st=(p:number):XYZ=>[s*w*p,-l*(.561-.04*p),-.143+.003*p]
      stitch(t,cream,.21,.763,9,st,.0014)
    }
  }
}

// 현장학습용 작은 각진 배낭. 금구와 덮개를 모두 본체에 붙여 책상 고리에 걸어도 모양이 같다.
function tripBag(t:Tailor,c:string){
  const n=t.low?4:t.studio?20:12
  const edge=tone(c,.48),light=mixTone(c,'#fffbbe',.104)
  const leather='#984e39',tan='#d9874a'
  t.material=CANVAS
  t.rows(c,[[-.258,.138,.061,-.018],[-.252,.152,.079,-.018],[-.221,.154,.083,-.018],
    [-.041,.154,.083,-.018],[-.016,.151,.078,-.018],[-.006,.131,.055,-.018]],n,.315)
  t.rows(edge,[[-.264,.145,.069,-.019],[-.255,.155,.081,-.019],[-.231,.156,.085,-.019]],n,.318)
  t.rows(light,[[-.141,.132,.016,-.105],[-.129,.148,.024,-.1],[-.04,.154,.03,-.09],
    [-.016,.146,.053,-.053],[.001,.131,.069,-.025]],n,.317)
  if(!t.low){
    t.rows(edge,[[-.149,.131,.018,-.102],[-.143,.143,.028,-.099],[-.133,.146,.028,-.098]],n,.342)
    piping(t,leather,[[-.053,-.014,-.012],[-.053,.011,-.012],[-.041,.028,-.011],
      [.041,.028,-.011],[.053,.011,-.012],[.053,-.014,-.012]],.011,[0,0,1],1.032)
    stitch(t,cream,-.092,.092,22,x=>[x,-.126,-.125+.002*x*x/.0084],.0012)
    // 주머니에 넣은 탐사 수첩의 모서리와 짧은 책갈피.
    t.rows(navy,[[-.218,.014,.049,-.026,.152],[-.094,.014,.049,-.026,.153]],8,.269)
    t.rows('#ffe7a8',[[-.148,.012,.046,-.024,.154],[-.093,.012,.046,-.024,.154]],8,.229)
    t.rows('#fa6654',[[-.167,.014,.008,-.009,.157],[-.087,.014,.008,-.009,.157]],6,.234)
    t.rows(edge,[[-.237,.021,.051,-.021,.15],[-.23,.026,.065,-.021,.15],[-.142,.026,.065,-.021,.15]],n,.463)
    t.rows(light,[[-.151,.027,.066,-.021,.15],[-.138,.027,.066,-.021,.15]],n,.46)
  }
  for(const s of [-1,1]){
    const x=s*.099
    t.material=HARD
    t.rows(leather,[[-.222,.009,.006,-.106,x],[-.209,.017,.01,-.107,x],
      [-.178,.017,.011,-.112,x],[-.112,.017,.009,-.124,x],[-.068,.017,.009,-.122,x]],t.low?4:8,.264)
    t.material=METAL
    if(t.low){
      t.rows(brass,[[-.184,.021,.006,-.121,x],[-.151,.021,.006,-.124,x]],4,.246)
      continue
    }
    t.rows(tan,[[-.146,.013,.004,-.135,x],[-.046,.013,.005,-.129,x]],8,.232)
    for(const d of [-1,1]){
      const y=-.168+d*.018,z=-.122-d*.004
      t.link(brass,[x-.021,y,z],[x+.021,y,z],.0046,.0046,6)
      t.link(brass,[x+d*.02,-.185,-.118],[x+d*.02,-.151,-.126],.0046,.0046,6)
    }
    t.link('#ffe791',[x,-.167,-.124],[x,-.144,-.134],.0035,.0036)
    t.oval(brass,[x,-.071,-.135],[.006,.006,.004],8,4)
    t.oval('#522f3c',[x,-.201,-.117],[.003,.003,.002],6,4)
  }
  t.material=CANVAS
  if(!t.low){
    t.oval(navy,[0,-.074,-.122],[.047,.046,.01],t.studio?18:10,4)
    t.oval(cream,[0,-.074,-.126],[.041,.04,.01],t.studio?18:10,4)
    stitch(t,cream,0,tau,26,a=>[.044*Math.sin(a),-.074+.043*Math.cos(a),-.127],.0011)
    t.material=HARD
    t.oval('#ff9c31',[.015,-.061,-.136],[.011,.011,.004],8,4)
  }else{
    const print=(color:string,cx:number,cy:number,z:number,r:number,n:number)=>{
      t.surface(color,n,1,(u,v)=>[cx-r*v*Math.sin(u*tau),cy+r*v*Math.cos(u*tau),z])
    }
    print(cream,0,-.074,-.13,.043,8)
    print('#ff9c31',.015,-.061,-.135,.011,6)
  }
  for(const s of [-1,1]){
    const y=s<0?-.054:-.07
    t.surface(s<0?'#20877a':'#145971',1,1,(u,v)=>[s*.009+(.5-u)*(.045-.044*v),-.092+v*(y+.092),-.138-.001*s])
  }
}

export function bag(t:Tailor,look:Look,pelvis:Bone,spine:Bone){
  const m=t.low?4:t.studio?26:12
  const c=pigment('bagColor',look.bagColor),edge=tone(c,.479)
  const small=look.bag===2,flap=look.bag===1
  const straps=t.joint('어깨끈',spine)
  const base=-(size.torso*.78+.019)
  const anchor=small?new Vector3(.124,.281,base):new Vector3(0,look.bag===4?.349:.392,base)
  const pack=t.joint('책가방',pelvis,anchor.x,anchor.y,anchor.z)
  const hook=t.joint('의자 걸이',pack)
  if(look.bag===3)return {anchor,pack,hook,straps}
  t.at(straps)
  if(small)sling(t,c,look.top)
  else for(const s of [-1,1])shoulder(t,s,c,look.top===0,look.bag===4)
  t.at(hook)
  t.material=CANVAS
  const loop:XYZ[]=[[-.031,-.022,.021],[-.025,.018,.124],[.025,.018,.124],[.031,-.022,.021]]
  for(let i=1;i<loop.length;i++)t.link(edge,loop[i-1],loop[i],.012,.012,t.low?4:7)
  t.at(pack)
  if(look.bag===4){
    tripBag(t,c)
    return {anchor,pack,hook,straps}
  }
  const w=small?.126:flap?.181:.172,l=small?.191:flap?.299:.346
  const p=flap?.356:small?.597:.467
  const inside=t.studio?w*.926:w
  if(t.low){
    // 배낭 안판과 겉판의 바깥 윤곽을 한 단면에 잇는다.
    t.rows(c,[[-l,w*.82,.071,-.02],[-l+.036,w*1.08,.121,-.02],
      [-.051,w*1.08,.122,-.021],[.002,w*.78,.069,-.012]],6,p)
  }else{
    t.rows(t.studio?tone(c,.754):edge,[[-l,inside*.731,.051],[-l+.021,inside*.951,.077],[-l+.061,inside,.085],
      [-.053,inside,.082],[-.019,inside*.897,.071],[.002,inside*.621,.046]],m,p)
    t.rows(c,[[-l+.004,w*.719,.054,-.037],[-l+.027,w*.964,.079,-.037],[-l+.047,w,.084,-.039],
      [-.064,w,.081,-.044],[-.036,w*.943,.079,-.041],[-.009,w*.817,.059,-.038],
      [.001,w*.58,.046,-.033]],m,p)
  }
  if(small||flap)satchel(t,c,w,l,m)
  else starPocket(t,c,l,w,m)
  return {anchor,pack,hook,straps}
}
