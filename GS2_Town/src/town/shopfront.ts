import type { Wall } from './buildings'
import { mix, shade, sun } from './paint'

const ivory=0xfff3d5, paper=0xfffff2, brass=0xf4bc65, ink=0x334a50, honey=0xe8a06a
const jade=0x438474, red=0xe77261, green=0x95b960, blue=0x6aacbf, lilac=0xb697c4

// 창틀, 천, 상단 바탕색, 단면(차양천 / 둥근 지붕 / 접힌 천 / 금속 처마).
type Finish=[number,number,number,number]
const decor:Record<string,Finish>={
  market:[0x266b64,0x43a58d,0x225e56,2], cafe:[0x634136,0x47866e,0x325e51,0],
  bakery:[0x925132,0xdb7954,0x904735,1], snack:[0xb64e3e,0xed865c,0xb34a3b,2],
  dining:[0x343e53,0x546c82,0x363f52,0], fruit:[0x526936,0x99b951,0x526d35,1],
  pharmacy:[0x237c74,0x46a58b,0x197466,3], salon:[0x85576c,0xd78f97,0x865769,1],
  laundry:[0x386886,0x5ba3c2,0x346889,2], stationery:[0x855235,0xefb24b,0x276e74,0],
  tailor:[0x365572,0x7db0b3,0x30566b,0],
  nail:[0x96596e,0xeeb2bd,0x854e69,1],
  unmanned:[0x225774,0x59c7bf,0x164765,3],
  flowers:[0x49684f,0xe69093,0x4c7258,1], academy:[0x305369,0x5199ad,0x2a596c,3],
  estate:[0x844835,0xdaa25d,0x924b39,3], glasses:[0x375468,0x568597,0x334e61,3],
  book:[0x683f38,0xb95849,0x76433e,0], other:[0x645c78,0x9991c2,0x635a7a,2],
  toys:[0x80523c,0xef8a5c,0x30616b,0], studio:[0x375b61,0x5d9c95,0x365f67,3],
  scoops:[0x87516b,0xe58ca1,0x83506c,1], frost:[0x356b74,0x79b9c4,0x346474,1]
}

// 같은 업종이 나란히 입점한 경우에도 문·차양·간판이 한 덩어리로 이어지지 않게 한다.
const variants:Record<string,Finish[]>={
  academy:[decor.academy,[0x685071,0xa387af,0x714c72,2],[0x416964,0x5c9b85,0x316d5c,3],[0x6e4d34,0xd49858,0x905537,0]],
  dining:[decor.dining,[0x754331,0xd58250,0x943e32,2],[0x375b4d,0x679276,0x305843,3],[0x69453b,0xa35a50,0x69453b,1]],
  cafe:[[0x755440,0xc38253,0x734931,1],decor.cafe,[0x415976,0x6495ab,0x345368,0]],
  salon:[decor.salon,[0x695478,0x9c92b9,0x624e74,3],[0x824d51,0xd1896c,0x934c44,0]],
  snack:[decor.snack,[0x963e30,0xe8894a,0xa54b36,0],[0x844835,0xe4af58,0x7e5034,1]],
  other:[decor.other,[0x3d6d67,0x67a298,0x356761,3],[0x915951,0xe59676,0x8b4644,0]]
}

/** 벽과 같은 메시로 굽는 작은 부조. 좌표는 문장 또는 진열품의 중심에 대한 상대 크기다. */
export class Relief {
  constructor(readonly w:Wall,readonly x:number,readonly y:number,readonly z:number,readonly s:number){}
  at(x:number,y:number,k:number){return this.w.at(this.x+x*this.s,this.y+y*this.s,this.z+k*.003)}
  rect(x:number,y:number,b:number,h:number,c:number,k=0){
    this.w.panel(this.x+x*this.s,this.y+y*this.s,this.z+k*.003,b*this.s,h*this.s,c)
  }
  line(a:number,b:number,x:number,y:number,t:number,c:number,k=0){
    const r=t*.5/(Math.hypot(y-b,x-a)||1),u=-(y-b)*r,v=(x-a)*r
    this.w.p.quad(this.at(a-u,b-v,k),this.at(x-u,y-v,k),this.at(x+u,y+v,k),this.at(a+u,b+v,k),c)
  }
  pot(x:number,y:number,lower:number,upper:number,h:number,c:number,k=0){
    const b=y-h/2,t=y+h/2,lo=shade(c,.22)
    this.w.p.quad(this.at(x-lower/2,b,k),this.at(x+lower/2,b,k),this.at(x+upper/2,t,k),this.at(x-upper/2,t,k),
      c,undefined,[lo,lo,c,sun(c,.12)])
  }
  oval(x:number,y:number,r:number,h:number,c:number,k=0,n=10){
    // 원 둘레를 따라 삼각형을 채워 중심 정점 없이 곡선을 만든다.
    const at=(i:number)=>this.at(x+Math.cos(i*Math.PI*2/n)*r,y+Math.sin(i*Math.PI*2/n)*h,k)
    const a=at(0),lo=shade(c,.2),top=sun(c,.135)
    let b=at(1)
    for(let i=2;i<n;i++){
      const e=at(i)
      this.w.p.tri(a,b,e,c,[c,i-1>n/2?lo:top,i>n/2?lo:top])
      b=e
    }
  }
  case(x:number,y:number,b:number,h:number,c:number,depth=.049){
    // 보이는 두 옆면과 윗면에 실제 두께를 준다. 선반에 닿은 밑면과 벽 쪽 뒷면은 생략한다.
    const p=x-b/2,q=x+b/2,a=y-h/2,t=y+h/2,z=-depth/.003
    const lo=shade(c,.233),side=shade(c,.211)
    this.w.p.quad(this.at(p,a,0),this.at(q,a,0),this.at(q,t,0),this.at(p,t,0),c,undefined,[lo,lo,c,sun(c,.133)])
    this.w.p.quad(this.at(p,t,0),this.at(q,t,0),this.at(q,t,z),this.at(p,t,z),sun(c,.112))
    this.w.p.quad(this.at(q,a,0),this.at(q,a,z),this.at(q,t,z),this.at(q,t,0),side)
    this.w.p.quad(this.at(p,a,z),this.at(p,a,0),this.at(p,t,0),this.at(p,t,z),side)
  }
  jacket(c:number){
    this.pot(0,0,.783,.687,1.031,c)
    for(const t of [-1,1]){
      this.line(.294*t,.408,.549*t,-.14,.234,c)
      this.line(.271*t,.525,0,.118,.087,ink,1)
    }
    this.rect(0,-.179,.83,.127,ink,2)
    this.line(.042,-.181,.139,-.456,.082,ink,3)
  }
  nail(tint=0xe65f87){
    this.rect(-.04,.294,.272,.432,ink)
    this.rect(-.108,.31,.047,.352,0x79637b,1)
    this.rect(-.04,.071,.311,.079,brass,2)
    this.oval(-.04,-.166,.313,.254,ivory,1,24)
    this.rect(-.04,-.286,.59,.334,ivory,1)
    this.oval(-.04,-.18,.25,.193,tint,2,24)
    this.rect(-.04,-.29,.484,.236,tint,2)
    this.line(-.213,-.23,-.196,-.133,.039,paper,3)
    this.line(.34,.298,.34,.048,.046,brass,2)
    this.line(.233,.174,.447,.174,.046,brass,2)
  }
  house(){
    this.rect(0,-.114,.79,.58,honey)
    this.line(-.576,-.04,.043,.46,.16,red,1)
    this.line(-.043,.46,.576,-.04,.16,red,1)
    this.rect(0,-.214,.226,.377,ink,2)
  }
  lens(){
    for(const sign of [-1,1]){
      this.oval(.324*sign,0,.293,.282,ink)
      this.oval(.324*sign,0,.205,.199,blue,1,8)
      this.line(.324*sign-.071,-.063,.324*sign+.045,.09,.054,paper,2)
    }
    this.rect(0,.056,.197,.085,ink,1)
  }
  openBook(){
    this.rect(0,-.055,1.1,.722,ink)
    for(const t of [-1,1]){
      this.line(t*.036,-.034,t*.493,.069,.668,brass,1)
      this.line(t*.045,.027,t*.45,.125,.598,paper,2)
      for(const a of [-.128,.048])this.line(t*.114,a,t*.343,a+.059,.043,honey,3)
    }
  }
  blossom(petal:number){
    for(let i=0;i<5;i++){
      const a=1.571+i*1.257
      this.oval(.33*Math.cos(a),.33*Math.sin(a),.247,.248,petal,0,7)
    }
    this.oval(0,0,.197,.2,brass,1,8)
  }
  bear(){
    // 둥근 귀와 크림색 주둥이는 멀리서도 윤곽으로 읽히게 한다.
    const fur=0xcf8442
    for(const t of [-1,1]){
      this.oval(t*.408,.349,.21,.217,0x915633,0,9)
      this.oval(t*.408,.349,.12,.119,0xffb58c,1,8)
    }
    this.oval(0,-.024,.536,.49,fur,2,14)
    this.oval(0,-.201,.269,.214,0xffded0,3,10)
    for(const t of [-1,1])this.oval(t*.22,.033,.064,.082,0x352929,4,8)
    this.oval(0,-.141,.096,.074,0x472a25,5,8)
    this.line(0,-.198,0,-.286,.036,0x714433,5)
  }
  palette(){
    this.oval(-.055,.021,.585,.492,0xe4a166,0,12)
    this.oval(.216,-.236,.158,.14,ivory,1,9)
    const drops=[[.165,.296,0xb74f56],[-.142,.312,0xffdf57],[-.397,.11,0x31856e],[-.318,-.183,0x4681c1]]
    for(const [x,y,c] of drops)this.oval(x,y,.108,.104,c,1,7)
    this.line(.014,-.551,.406,.212,.092,ink,2)
    this.line(.315,.056,.414,.255,.141,paper,3)
    this.oval(.465,.313,.104,.141,0x326e85,4,8)
    this.w.p.tri(this.at(.382,.354,5),this.at(.541,.292,5),this.at(.545,.561,5),0x326e85)
  }
  cone(flavor=0xef708e,top=0xffbe58){
    this.pot(0,-.254,.052,.561,.734,0xd78b39)
    this.line(-.181,-.013,.088,-.274,.041,ivory,1)
    this.line(.166,.001,-.09,-.261,.041,ivory,2)
    this.oval(.121,.159,.279,.255,0x57bfa6,3)
    this.oval(-.154,.143,.267,.264,flavor,4)
    this.oval(0,.389,.247,.215,top,5)
    this.oval(-.069,.456,.089,.048,paper,6,7)
    this.rect(0,-.058,.611,.088,0x9e5c38,7)
  }
  shavedIce(topping=0xdb4758){
    this.line(.207,.024,.469,.521,.091,0xb66a40)
    this.oval(-.021,.102,.478,.349,0xb0dce7,1,12)
    this.oval(-.042,.153,.42,.324,paper,2,12)
    for(const [x,y] of [[-.236,.316],[.093,.382],[-.049,.19]])this.oval(x,y,.126,.121,topping,3,8)
    this.oval(-.033,.482,.092,.068,jade,4,7)
    this.pot(0,-.249,.564,1.081,.426,0x41889d,5)
    this.rect(0,-.035,1.129,.121,ink,6)
    this.rect(0,-.479,.548,.075,ink,6)
    this.line(-.269,-.182,.066,-.182,.049,ivory,6)
  }
  icon(type:string){
    switch(type){
      case 'toys':this.bear();break
      case 'studio':this.palette();break
      case 'nail':this.nail();break
      case 'unmanned':
        for(const d of [-1,1])this.line(.264*d,.27,.37*d,.53,.142,brass)
        this.oval(0,-.038,.478,.419,0x218c9a,1,14)
        for(const d of [-1,1]){
          this.oval(.17*d,.048,.069,.088,ink,2,8)
          this.rect(.107*d,-.214,.11,.115,paper,2)
        }
        this.rect(0,-.155,.451,.052,ink,3)
        break
      case 'scoops':this.cone();break
      case 'frost':this.shavedIce();break
      case 'market':
        this.line(-.37,.062,-.102,.506,.095,ink)
        this.line(.37,.062,.102,.506,.095,ink)
        this.pot(0,-.147,.767,1.081,.547,jade,1)
        this.rect(0,.155,1.18,.131,brass,2)
        for(const a of [-.24,0,.24])this.rect(a,-.156,.083,.284,ivory,2)
        break
      case 'cafe':
        this.oval(.359,-.062,.2,.216,0x80543f)
        this.oval(.359,-.062,.104,.107,ivory,1,8)
        this.pot(-.085,-.11,.593,.784,.526,0x80543f,2)
        this.oval(-.085,.149,.395,.08,honey,3)
        this.rect(-.061,-.438,.956,.087,jade)
        for(const a of [-.165,.073])this.line(a,.294,a+.077,.522,.074,0xb5804a)
        break
      case 'bakery':
        this.oval(0,0,.617,.363,0xcd7737,0,14)
        for(const x of [-.259,0,.259])this.line(x-.065,-.06,x+.05,.233,.101,ivory,1)
        break
      case 'snack':
        this.line(-.422,-.454,.413,.443,.082,ink)
        for(const x of [-.249,0,.249])this.oval(x,x,.183,.191,x===0?brass:red,1,8)
        break
      case 'dining':
        for(const a of [-.115,.129])this.line(a,.072,a+.239,.545,.079,ink)
        this.pot(0,-.124,.555,1.124,.625,0xb75038,1)
        this.rect(0,.133,1.147,.085,brass,2)
        this.rect(0,-.45,.506,.088,ink,2)
        break
      case 'fruit':
        this.oval(0,-.105,.476,.437,red,0,12)
        this.line(-.03,.212,.007,.51,.077,ink,1)
        this.oval(.213,.424,.185,.111,jade,1,8)
        this.oval(-.195,.063,.097,.071,ivory,2,7)
        break
      case 'pharmacy':
        this.rect(0,0,1.084,.388,0x138566)
        this.rect(0,0,.388,1.084,0x138566,1)
        break
      case 'salon':
        for(const a of [-1,1]){
          this.line(.253*a,-.25,-.348*a,.468,.107,ink)
          this.oval(.265*a,-.28,.197,.208,red,1)
          this.oval(.265*a,-.28,.093,.102,ivory,2,7)
        }
        break
      case 'tailor':
        for(const d of [-1,1]){
          this.oval(.211*d,-.251,.193,.186,red,0,12)
          this.oval(.211*d,-.251,.104,.098,paper,1,10)
          this.line(.103*d,-.109,-.365*d,.427,.089,ink,2)
        }
        this.oval(0,.014,.061,.061,brass,3,8)
        break
      case 'laundry':
        this.rect(0,0,.876,1,blue)
        this.oval(0,-.055,.34,.34,paper,1,12)
        this.oval(0,-.055,.253,.249,0x437896,2)
        this.rect(-.172,.382,.282,.09,paper,1)
        break
      case 'stationery':
        this.line(-.326,-.319,.321,.334,.306,brass)
        this.line(.262,.275,.389,.408,.306,red,1)
        this.w.p.tri(this.at(-.502,-.506,1),this.at(-.21,-.417,1),this.at(-.43,-.202,1),ink)
        break
      case 'flowers':this.blossom(0xd96673);break
      case 'music':
        this.rect(.312,.105,.099,.81,ink)
        this.rect(-.234,.049,.099,.772,ink)
        this.line(-.277,.365,.347,.482,.123,ink,1)
        for(const x of [-.377,.173])this.oval(x,x*.144-.292,.204,.141,ink,1,8)
        break
      case 'martial':
        this.jacket(blue)
        break
      case 'academy':
        this.rect(0,-.147,.721,.39,jade)
        this.w.p.quad(this.at(-.626,.189,1),this.at(0,-.107,1),this.at(.626,.189,1),this.at(0,.47,1),ink)
        this.rect(.51,-.078,.094,.561,brass,2)
        break
      case 'estate':this.house();break
      case 'glasses':this.lens();break
      case 'book':this.openBook();break
      default:
        this.rect(0,-.113,.913,.729,lilac)
        this.rect(0,.186,1.06,.17,0x76609b,1)
        for(const x of [-.13,.13])this.oval(x,.364,.17,.114,red,1,8)
        this.rect(0,-.105,.163,.76,brass,2)
    }
  }
}


// 작은 물건을 반복하는 대신 진열창 한 칸에 큰 완성품 한 점씩 놓는 업종.
const featureWindow=(type:string)=>type==='toys'||type==='studio'||type==='scoops'||type==='frost'||type==='tailor'||type==='nail'

// 선반의 단면과 매대 앞틀을 유리 뒤 서로 다른 깊이에 둔다.
function wares(w:Wall,type:string,x:number,y:number,s:number,i:number){
  const c=[red,brass,blue,green,lilac][i%5]
  const r=new Relief(w,x,y,.193,s)
  const row=(n:number,fn:(p:number,j:number)=>void)=>{
    for(let j=0;j<n;j++)fn((j+.5)/n-.5,j)
  }
  const binding=(n:number)=>{
    row(n,(p,j)=>{
      const h=.41+((i+j*2)%5)*.039,b=.88/n
      r.case(p,h/2,b,h,[red,0xf3b960,blue,ivory,jade,lilac][(i+j)%6])
      r.rect(p,h*.73,b*.73,.043,ivory,1)
      r.rect(p,.057,b*.87,.025,ink,1)
    })
  }
  switch(type){
    case 'toys':
      if(i%2===0){
        for(const t of [-1,1]){
          r.oval(.242*t,.307,.113,.146,0xbc723d,0,8)
          r.oval(.191*t,.116,.129,.117,0xa46138,1,8)
          r.oval(.196*t,.105,.079,.066,0xf9c68f,2,7)
        }
        r.oval(0,.278,.229,.231,0xdc9454,1)
        r.oval(0,.241,.144,.124,0xffdb9f,2,8)
        new Relief(w,x,y+s*.609,.203,s*.617).bear()
        r.rect(0,.36,.425,.078,0xcc4051,8)
        r.line(.089,.362,.182,.213,.088,0xe54f53,9)
      }else{
        // 두께가 있는 조립식 자동차. 유리, 바퀴, 허브는 차체 앞쪽으로 포갠다.
        r.case(-.083,.504,.514,.287,brass,.062)
        r.rect(-.084,.708,.471,.112,red)
        for(const t of [-1,1]){
          r.rect(-.087+t*.121,.514,.178,.176,ink,1)
          r.rect(-.087+t*.121,.525,.133,.114,0xa3dce6,2)
        }
        r.case(0,.287,.856,.226,0xeb6657,.057)
        r.rect(.379,.307,.091,.094,paper,1)
        for(const t of [-1,1]){
          r.oval(.261*t,.149,.148,.148,ink,2)
          r.oval(.261*t,.149,.078,.078,ivory,3,8)
        }
      }
      break
    case 'nail':
      for(let shelf=0;shelf<2;shelf++){
        const level=.08+shelf*.43
        r.case(0,level,.98,.066,0xf9dcbc)
        row(3,(p,j)=>new Relief(w,x+p*s,y+(level+.205)*s,.212,s*.31)
          .nail([0xeb6386,0x9671b6,0xf59073,0xb25467,0xeaabb8,0x7dbab3][(i+3*shelf+j)%6]))
      }
      break
    case 'tailor':{
      // 옷걸이에 건 셔츠, 앞섶과 단추를 창마다 다른 천 색으로 만든다.
      const fabric=[red,blue,lilac,jade][i%4]
      r.line(-.45,.974,.45,.974,.039,ink)
      r.line(0,.84,0,.98,.04,honey,1)
      for(const d of [-1,1]){
        r.line(0,.856,d*.298,.705,.054,brass,1)
        r.line(.148*d,.702,.379*d,.492,.216,fabric,2)
        r.line(.302*d,.459,.447*d,.587,.043,ivory,3)
      }
      r.case(0,.396,.454,.655,fabric)
      r.line(0,.721,0,.081,.025,ivory,3)
      for(const d of [-1,1])r.line(.137*d,.741,0,.602,.067,ivory,3)
      for(let k=0;k<3;k++)r.oval(0,.218+k*.136,.022,.022,ink,4,6)
      break
    }
    case 'scoops':case 'frost':
      if(type==='frost'||i%3===2){
        new Relief(w,x,y+.415*s,.19,s*.805).shavedIce(i%2?0xffaf33:0xdd4558)
      }else{
        r.case(0,.062,.569,.124,0x457f81)
        r.pot(0,.219,.233,.396,.286,ivory,1)
        new Relief(w,x,y+.501*s,.201,s*.749).cone(i%2?0x985c48:0xf1718c,i%2?0xff94ac:0xffbe58)
      }
      break
    case 'studio':
      if(i%2===0){
        // 나무 이젤에 작은 해와 산등성이가 그려진 수채화.
        for(const t of [-1,1])r.line(t*.301,.01,t*.052,.886,.069,0x9d6138)
        r.case(0,.536,.789,.52,ivory,.046)
        r.rect(0,.536,.686,.424,0x8ed1da,1)
        r.oval(.166,.615,.084,.082,0xffce62,2,9)
        r.w.p.tri(r.at(-.343,.319,3),r.at(.219,.319,3),r.at(-.104,.622,3),jade)
        r.w.p.tri(r.at(-.173,.319,4),r.at(.343,.319,4),r.at(.185,.517,4),green)
        r.rect(0,.246,.881,.067,0xde965c,5)
        r.rect(0,.811,.214,.07,brass,4)
      }else{
        for(const [j,tip] of [0xf35f5a,brass,blue].entries()){
          const u=(j-1)*.244,t=.745-j*.055
          r.line(u*.19,.205,u,t,.06,0xffdfa3)
          r.line(u*.84,t-.105,u,t,.079,ink,1)
          r.oval(u,t+.045,.068,.097,tip,2,7)
        }
        r.pot(0,.19,.342,.446,.381,0x4b9b9e,3)
        r.rect(0,.374,.477,.056,ivory,4)
        r.rect(0,.152,.369,.035,brass,4)
      }
      break
    case 'market':case 'pharmacy':case 'salon':
      if(type==='market'&&i%3===2){
        row(3,(p,j)=>{
          const col=[jade,blue,honey][j]
          r.case(p,.221,.286,.443,ivory)
          r.pot(p,.489,.291,.152,.102,col)
          r.rect(p,.187,.277,.213,sun(col,.194),1)
          r.rect(p,.313,.277,.042,col,1)
        })
        break
      }
      if(type==='salon'&&i%2===0){
        r.rect(0,.107,.061,.195,brass)
        r.rect(0,.042,.512,.067,brass)
        r.oval(0,.502,.352,.407,honey,1,12)
        r.oval(0,.502,.301,.351,0x9cbdc8,2,12)
        r.line(-.088,.413,.082,.626,.052,ivory,3)
        r.line(.011,.373,.126,.528,.027,paper,3)
        break
      }
      if(type==='pharmacy'&&i%3===0){
        row(3,(p,j)=>{
          const col=[jade,blue,green][j]
          r.case(p,.246,.272,.491,paper)
          r.rect(p,.412,.267,.078,col,1)
          r.rect(p,.117,.14,.024,ink,1)
          r.rect(p,.247,.117,.044,jade,1)
          r.rect(p,.247,.044,.117,jade,2)
        })
        break
      }
      row(4,(a,j)=>{
        const h=.302+.071*((i+j*2)%3),col=type==='pharmacy'?(j%2?ivory:0x88ceba):[red,green,blue,honey,lilac][(i+j)%5]
        r.pot(a,h*.49,.2,.182,h,col)
        r.rect(a,h+.019,.115,.087,j%2?brass:ivory,1)
        r.rect(a,h*.48,.176,h*.434,paper,1)
        if(type==='pharmacy'){
          r.rect(a,h*.48,.109,.034,jade,2);r.rect(a,h*.48,.037,.109,jade,2)
        }else r.rect(a,h*.48,.121,.036,shade(col,.28),2)
      })
      break
    case 'bakery':
      if(i%3===2){
        r.oval(0,.215,.328,.216,0xbc7138,0)
        for(const a of [-.198,.192])r.oval(a,.135,.197,.133,0xe09849,1,8)
        r.oval(0,.326,.122,.129,0xffc365,2,8)
      }else if(i%3===1){
        r.oval(0,.216,.442,.231,0xe59340,0,12)
        for(const a of [-.205,0,.205])r.line(a-.036,.197,a+.065,.374,.074,ivory,1)
      }else{
        r.pot(0,.165,.662,.658,.334,honey)
        r.rect(0,.328,.692,.106,ivory,1)
        r.rect(0,.148,.658,.058,0xffd4a8,1)
        for(const a of [-.176,.037,.227])r.oval(a,.44,.075,.084,red,2,8)
      }
      break
    case 'snack':case 'dining':case 'cafe':
      if(type==='cafe'&&i%3===1){
        // 크라프트 원두 봉지
        r.case(0,.323,.56,.639,honey)
        r.rect(0,.591,.591,.091,0xa3623d,1)
        r.rect(0,.316,.402,.31,ivory,1)
        r.oval(.016,.341,.097,.083,0x79452d,2,8)
        r.line(-.024,.279,.044,.401,.019,brass,3)
        r.rect(0,.209,.22,.021,ink,2)
      }else if(type==='cafe'&&i%3===2){
        r.pot(0,.256,.399,.572,.506,ivory)
        r.pot(0,.239,.466,.525,.216,jade,1)
        r.rect(0,.522,.606,.081,0x583b32,2)
        r.rect(0,.581,.499,.065,0x7b5039,2)
      }else if(type==='cafe'){
        r.oval(.225,.231,.18,.168,ivory)
        r.oval(.225,.231,.099,.092,ink,1,7)
        r.pot(-.055,.236,.404,.542,.386,i%2?ivory:brass,2)
        r.oval(-.055,.421,.268,.057,0x69422e,3)
        r.rect(0,.039,.831,.072,ivory,3)
      }else if(i%2===1){
        if(type==='snack'){
          for(const p of [-.153,0,.152]){
            r.line(p,.122,p*1.69,.728,.036,honey)
            for(const y of [.442,.572])r.oval(p*(1.06+y),y,.088,.093,red,1,7)
          }
          r.pot(0,.165,.481,.724,.326,ivory,2)
          r.rect(0,.122,.61,.07,red,3)
        }else{
          for(const p of [-.112,.124])r.line(p,.091,p+.22,.644,.049,brass)
          r.pot(0,.207,.477,.885,.398,red,1)
          r.rect(0,.343,.807,.067,ivory,2)
        }
      }else{
        r.pot(0,.192,.425,.886,.346,i%2?blue:ivory)
        r.rect(0,.33,.864,.046,red,1)
        r.oval(0,.369,.414,.088,honey,2)
        for(const a of [-.235,-.027,.206])r.oval(a,.439,.111,.076,type==='snack'?red:(a>0?green:ivory),3,7)
      }
      break
    case 'fruit':
      for(const a of [-.144,.144])r.oval(a,.438,.153,.168,c===blue||c===lilac?green:c,0,8)
      row(3,(p)=>r.oval(p,.252,.169,.163,[red,green,brass,0xd48491][i%4],1,8))
      r.pot(0,.084,.9,.968,.173,honey,2)
      r.rect(0,.138,.988,.045,ivory,3)
      break
    case 'flowers':
      if(i%3===0){
        for(const p of [-.232,0,.223]){
          r.line(p*.317,.249,p,p===0?.763:.482,.039,jade)
          r.oval(p,p===0?.693:.497,.136,.186,p<0?jade:green,1,8)
        }
        r.pot(0,.163,.463,.591,.313,honey,2)
        r.rect(0,.303,.594,.071,ivory,3)
        break
      }
      for(const a of [-.228,.033,.209]){
        const h=a<0?.51:a<.1?.634:.428
        r.line(a*.32,.2,a,h,.036,jade,0)
        r.oval(a,h,.134,.137,a<0?red:a<.1?brass:lilac,1,8)
        r.oval(a-.024,h,.056,.055,ivory,2,6)
      }
      r.pot(0,.142,.357,.518,.3,i%2?ivory:honey,2)
      r.rect(0,.268,.533,.068,0xcf744f,3)
      break
    case 'laundry':
      if(i%3===1){
        for(let j=0;j<4;j++){
          const t=j*.137+.057
          r.case(0,t,.724-j*.041,.118,[ivory,blue,ivory,lilac][j])
          r.rect(.19,t,.033,.114,ivory,1)
        }
        break
      }
      r.case(0,.355,.781,.718,ivory)
      r.oval(0,.296,.267,.268,blue,1,12)
      r.oval(0,.296,.203,.204,ink,2)
      r.line(-.09,.275,.03,.421,.056,blue,3)
      r.rect(-.16,.629,.245,.049,jade,2)
      break
    case 'estate':
      r.rect(0,.33,.792,.648,ivory)
      r.rect(0,.441,.62,.264,i%2?green:blue,1)
      r.rect(0,.371,.275,.154,paper,2)
      r.pot(0,.506,.401,.169,.117,red,3)
      for(let j=0;j<2;j++)r.rect(-j*.059,.218-.089*j,.588-.118*j,.034,ink,1)
      break
    case 'glasses':
      r.rect(0,.026,.514,.065,brass)
      r.rect(0,.168,.046,.27,ivory)
      new Relief(w,x,y+s*.309,.181,s*.688).lens()
      break
    case 'stationery':
      if(i%2)binding(4)
      else{
        row(5,(a,j)=>r.line(a*.4,.151,a*.75,.641-(j%3)*.062,.07,[green,red,brass,blue,paper][j]))
        r.pot(0,.162,.434,.582,.336,c,1)
        r.rect(0,.282,.577,.064,ivory,2)
      }
      break
    case 'martial':
      new Relief(w,x,y+s*.339,.187,s*.642).jacket(i%3?paper:blue)
      break
    case 'music':
      r.case(0,.337,.918,.669,i%2?ink:0x855040)
      r.rect(0,.223,.842,.257,paper,1)
      for(const a of [-.311,-.19,.036,.155,.264])r.rect(a,.276,.061,.146,ink,2)
      r.rect(0,.519,.251,.038,brass,1)
      break
    case 'academy':
      if(i%3===1){
        r.case(0,.297,.857,.588,0xc18b60)
        r.rect(0,.294,.761,.478,0x285d51,1)
        r.rect(-.157,.348,.136,.05,ivory,2)
        r.rect(-.157,.348,.051,.137,ivory,3)
        r.line(.069,.207,.191,.421,.035,brass,2)
        r.line(.175,.421,.306,.207,.035,brass,3)
        r.rect(.186,.207,.253,.039,brass,4)
      }else binding(5)
      break
    case 'book':
      if(i%4===0)new Relief(w,x,y+s*.313,.186,s*.744).openBook()
      else if(i%4===3){
        for(let j=0;j<3;j++){
          r.case(0,.079+.149*j,.861-.046*j,.145,[jade,red,brass][j])
          r.rect(.04,.079+.149*j,.637,.081,ivory,1)
        }
      }else binding(5)
      break
    default:new Relief(w,x,y+s*.318,.176,s*.676).icon('other')
  }
}

// 무인매장 유리 너머에 냉장고 두 칸, 봉지 과자, 셀프 계산기를 순서대로 배치한다.
function selfService(w:Wall,x:number,width:number,top:number){
  const step=width/4,navy=0x204359,mint=0x53c8bd
  const packs=[0xf5b846,0xde604a,0x67bb82,0xffe9ae,0x649cdd,0xab82bb]
  w.box(x,top/2,.139,width,top,.056,navy)
  w.box(x,.175,.218,width,.35,.207,mint)
  for(let i=0;i<4;i++){
    const u=x+(i-1.5)*step
    w.panel(u,1.405,.18,step-.07,2.07,i<2?0x497d94:0x375c6b)
    w.box(u,2.207,.356,step-.041,.281,.358,i===3?0xd28421:0x248d93)
    w.text(['음료','냉장','간식','셀프계산'][i],u,2.208,.542,i===3?.938:.514,.207,paper)
    if(i===3){
      w.box(u,.769,.252,.666,.886,.162,ivory)
      w.box(u,1.462,.283,.729,.932,.146,navy)
      w.panel(u,1.518,.359,.634,.684,0xa4e4df)
      w.panel(u,1.735,.364,.517,.077,0x1e7773)
      for(let j=0;j<6;j++)w.panel(u+(j%3-1)*.182,1.537-Math.floor(j/3)*.178,.366,.144,.128,packs[j])
      w.box(u,1.052,.364,.495,.092,.125,ink)
      w.panel(u,1.052,.429,.267,.024,0xff614f)
      w.panel(u,.819,.342,.291,.052,ink)
      continue
    }
    for(let row=0;row<3;row++){
      const y=.436+.532*row
      w.box(u,y,.221,step-.042,.061,.157,ivory)
      const n=i===2?3:5
      for(let j=0;j<n;j++){
        const px=u+(j+.5-n/2)*(step-.13)/n,c=packs[(i*3+row+j)%packs.length]
        const size=i===2?.286:.16
        w.box(px,y+.201,.225,size,.33,.092,c)
        w.panel(px,y+.199,.274,size*.77,.104,ivory)
        if(i===2)w.panel(px,y+.375,.274,size+.025,.05,sun(c,.15))
        else w.box(px,y+.402,.217,.099,.07,.076,i?mint:paper)
      }
    }
    if(i<2){
      w.panel(u+step*.38,1.226,.293,.034,1.574,0x9cd4df)
      w.box(u+(i?-.43:.43)*step,1.277,.318,.048,.458,.087,ivory)
    }
  }
}

function showWindow(w:Wall,x:number,width:number,top:number,type:string,variant:number,frame:number){
  if(type==='unmanned')return selfService(w,x,width,top)
  const ledge=.475,glazing=top-ledge,mid=ledge+glazing/2
  w.glass(x,mid,.125,width,glazing,variant+3,0xbbc9d1)
  w.wood(x,.253,.163,width,.413,0xebceb0)
  w.box(x,.107,.161,width,.124,.137,shade(frame,.15))
  w.box(x,ledge,.19,width+.052,.091,.196,ivory,0xd19f74)
  w.box(x,ledge+.047,.19,width+.079,.032,.215,honey)
  const panes=Math.max(1,Math.round(width/1.5)),step=width/panes
  const high=top>2.94
  const decorTop=high?2.375:top-.315
  const featured=featureWindow(type)
  const cottage=featured||['bakery','fruit','cafe','flowers','book','dining'].includes(type)
  for(let j=0;j<panes;j++){
    const px=x+(j+.5-panes/2)*step
    if(j)w.box(px-step/2,mid,.187,.056,glazing,.135,ivory,0xe7cda6)
    const n=featured?1:Math.max(2,Math.floor((step-.038)/.533))
    const s=Math.min(featured?1.008:.7,(step-.125)/n),floor=ledge+.077
    const shelf=floor+s*.83
    const row=(y:number,k:number)=>{
      w.box(px,y-.041,.167,step-.08,.067,.11,0xbb7645,0x774333)
      w.panel(px,y-.017,.225,step-.081,.021,ivory)
      for(let l=0;l<n;l++)wares(w,type,px+(l+.5-n/2)*s,y,s,featured?j:variant+k+j*n+l)
    }
    row(floor,0)
    if(['book','market','stationery','estate','glasses','pharmacy','fruit','academy'].includes(type))row(shelf,1)
    else if(!featured){
      const py=Math.min(1.826,1.61+Math.max(0,top-2.7)*.47,top-.482)-((j+variant)%2)*.069
      w.panel(px,(top+py)/2,.153,.021,top-py,ink)
      const pendant=new Relief(w,px,py,.16,.315)
      pendant.oval(0,-.186,.227,.198,0xffedaf)
      pendant.pot(0,0,.876,.352,.419,j%2?honey:0xe9aa59,1)
      pendant.rect(0,.213,.252,.128,ink,2)
    }
    // 처마 안쪽 윗창과 모서리에 부드러운 나무 괄호를 덧댄다.
    const glare=new Relief(w,px,decorTop,.135,1)
    if(high){
      for(const q of [-1,1])w.panel(px+step*q*.1667,(top+decorTop)/2,.15,.038,top-decorTop,ivory)
      w.panel(px,(top+decorTop)/2,.151,step,.038,ivory)
    }
    if(cottage){
      const trim=new Relief(w,px,decorTop,.233,1)
      for(const q of [-1,1]){
        const a=q*(step*.5-.02)
        const corner=(u:number,v:number)=>trim.at(a-q*u,v,0)
        for(let l=0;l<3;l++){
          const curve=(k:number)=>corner(.24-.24*Math.cos(k*Math.PI/6),-.24+.24*Math.sin(k*Math.PI/6))
          if(q===1)w.p.tri(corner(0,0),curve(l+1),curve(l),ivory)
          else w.p.tri(corner(0,0),curve(l),curve(l+1),ivory)
        }
        trim.line(a,-.29,a,.02,.029,ivory)
      }
    }else for(const d of [-.18,-.032])glare.line(d-.135,-.447,d+.114,-.034,d<-.1?.059:.023,0x99b9c1)
    w.box(px,decorTop,.174,step,.051,.12,ivory)
    w.panel(px,.294,.172,step-.135,.162,shade(frame,.233))
    w.wood(px,.303,.175,step-.17,.12,sun(frame,.074))
  }
}


// 천을 벽에서 처마 끝까지 휘게 하고, 앞자락은 각 폭마다 둥글게 떨어뜨린다.
function shadeRoof(w:Wall,x:number,y:number,width:number,tint:number,style:number,variant:number,detail:boolean,featured:boolean){
  const curved=style===1&&detail,solid=style===3
  // 창의 대표 작품을 48° 고도에서 볼 수 있게 낮은 차양의 돌출폭을 제한한다.
  const height=solid?.065:Math.min(featured?.184:curved?.375:.274,Math.max(.119,y-2.161))
  const reach=featured?Math.max(.194,Math.min(.42,(y-1.92)*.54)):Math.min(solid?.476:curved?.693:.638,Math.max(.371,y-1.74))
  const strips=solid?1:!detail?7:2*Math.max(2,Math.round(width/(variant%2?.871:.682)))+1
  const step=width/strips,steps=curved?4:1
  const point=(u:number,t:number)=>w.at(u,y-height*(curved?1-Math.cos(t*1.463):t),.204+reach*(curved?Math.sin(t*1.463):t))
  const front=.204+reach*(curved?.994:1),lip=y-height*(curved?.892:1)
  for(let j=0;j<strips;j++){
    const a=x-width*.5+j*step,b=a+step
    const c=j%2?(style===2?sun(tint,.36):ivory):tint
    for(let k=0;k<steps;k++){
      const p=k/steps,q=(k+1)/steps
      w.p.quad(point(a,q),point(b,q),point(b,p),point(a,p),c,undefined,
        [shade(c,q*.075),c,sun(c,.057),shade(c,.037)])
    }
    const face=shade(c,.094)
    if(detail&&(style===1||style===0)){
      const h=Math.min(.109,step*.29)
      for(let k=0;k<4;k++){
        const hem=(n:number)=>w.at(a+step*n/4,lip-.074-h*Math.sin(n*Math.PI/4),front)
        w.p.quad(hem(k),hem(k+1),w.at(a+step*(k+1)/4,lip,front),w.at(a+step*k/4,lip,front),face)
      }
    }else{
      w.panel(a+step/2,lip-.064,front,step,.129,face)
      w.panel(a+step/2,lip-.112,front+.004,step,.027,style===2?ivory:brass)
    }
  }
  for(const t of [-1,1]){
    const u=x+t*width/2
    for(let j=0;j<steps;j++)
      w.p.tri(point(u,j/steps),point(u,(j+1)/steps),w.at(u,lip-.085,.206),shade(tint,.35))
    w.p.tri(point(u,1),w.at(u,lip-.086,front),w.at(u,lip-.085,.206),shade(tint,.35))
  }
  if(detail)w.box(x,lip-.031,front-.047,width-.018,.073,.085,shade(tint,.268))
}

function entry(w:Wall,x:number,b:number,top:number,frame:number,variant:number,toward:number){
  const h=top>2.61?2.375:top,c=shade(frame,.2)
  const pull=x+toward*(b*.5-.143)
  w.box(x,h/2,.154,b,h,.085,frame,c)
  if(top-h>.164){
    const span=top-h-.079
    w.glass(x,h+span/2+.054,.168,b-.164,span,variant+1)
    if(span>.31)for(const t of [-1,1])w.panel(x+t*b/6,h+span*.5+.053,.186,.038,span,ivory)
    w.box(x,h,.191,b,.086,.089,ivory)
  }
  const pane=variant%2?.401:.609
  w.panel(x,(h+pane)/2,.201,b-.137,h-pane-.095,shade(c,.39))
  w.glass(x,(h+pane)/2,.207,b-.185,h-pane-.16,variant,0xe1e9ed)
  w.panel(x,(pane+.074)/2,.201,b-.18,pane-.15,shade(c,.38))
  w.wood(x,(pane+.104)/2,.206,b-.221,pane-.211,0xe7c899)
  w.box(x,pane,.22,b-.075,.049,.079,sun(frame,.32))
  w.box(x,.051,.183,b+.084,.085,.255,0xb58f6a)
  w.box(pull,1.073,.225,.086,.429,.081,c)
  w.box(pull,1.073,.275,.051,.337,.059,brass)
  for(const d of [-.144,.144])w.box(pull,1.073+d,.242,.071,.049,.09,brass)
  if(variant%3===0){
    for(const v of [-1,1])w.panel(x+v*(b-.139)/6,(h+pane)/2,.21,.035,h-pane-.128,ivory)
    w.panel(x,h-.495,.215,b-.159,.034,ivory)
  }else{
    const tag=new Relief(w,x-toward*.07,1.363,.219,.511)
    for(const d of [-1,1])tag.line(0,.537,d*.29,.13,.03,ink)
    tag.rect(0,0,.804,.393,honey,1)
    tag.rect(0,0,.724,.317,0x295f52,2)
    tag.rect(0,.052,.486,.041,paper,3)
    tag.rect(0,-.058,.301,.031,ivory,3)
  }
  w.mat(x,.559,b+.077,.495,mix(frame,ink,.38),.015)
}

export function fascia(w:Wall,x:number,b:number,y:number,h:number,name:string,type:string,tint:number,detail:boolean){
  const r=h*.388
  const light=type==='pharmacy'||type==='flowers'||type==='salon'||type==='stationery'||type==='glasses'||type==='laundry'
  const board=light?ivory:tint
  const font=light?shade(tint,.24):paper
  // 글꼴 아틀라스의 한글·숫자·띄어쓰기 간격에 맞춰 긴 이름을 칸 안에 맞춘다.
  const units=Array.from(name).reduce((n,c)=>n+(c===' '?.43:/[0-9A-Za-z]/.test(c)?.69:1),0)
  const tw=Math.max(.26,Math.min(b-.42-r*2.46,units*h*.531+.071))
  const th=Math.min(h*.889,tw*2.31/Math.max(units,1))
  const center=name?x-(tw+.125)*.5:x
  const textAt=x+r+.093
  w.box(x,y,.187,b-.059,h,.18,shade(tint,.242))
  if(detail){
    w.wood(x,y,.282,b-.089,h-.036,0xffd9ac)
    if(!light&&['cafe','bakery','dining','fruit','book'].includes(type))
      w.wood(x,y,.286,b-.183,h-.112,sun(board,.056))
    else w.panel(x,y,.286,b-.183,h-.112,board)
    w.box(x,y+h/2-.027,.23,b-.024,.057,.213,ivory,0xe0b282)
    w.box(x,y-h/2+.014,.226,b-.073,.048,.218,shade(tint,.334))
    for(const d of [-1,1]){
      const a=x+d*(b/2-.171)
      const mark=light?tint:brass
      w.panel(a,y,.291,.023,h-.22,mark)
      const margin=(b-tw)/2-r-.523
      if(margin>.387&&name){
        const length=Math.min(.984,margin-.126),inner=x+d*(tw*.5+r+.307)
        w.panel(inner+d*(length*.5+.089),y,.29,length,.017,mark)
        const pin=new Relief(w,inner,y,.291,.059)
        w.p.quad(pin.at(-1.19,0,0),pin.at(0,-.72,0),pin.at(1.19,0,0),pin.at(0,.72,0),mark)
      }
      for(const q of [-1,1])w.panel(a+d*.056,y+q*(h/2-.109),.298,.034,.034,brass)
    }
  }else w.panel(x,y,.285,b-.116,h-.081,board)
  const seal=new Relief(w,center,y,.29,r)
  seal.oval(0,-.036,1.005,1.006,light?tint:shade(tint,.474),0,detail?20:10)
  seal.oval(0,0,.924,.92,light?sun(tint,.244):brass,1,detail?20:10)
  seal.oval(0,0,.823,.829,ivory,2,detail?20:10)
  new Relief(w,center,y,.302,r).icon(type)
  if(!name)return
  if(detail&&!light)w.text(name,textAt+.01,y-.004,.293,tw,th,shade(tint,.49))
  w.text(name,textAt,y+.011,.298,tw,th,font)
}

/** 점포 한 칸. 건물 원래 경계와 바닥 높이를 유지한다. 같은 변형 번호는 같은 진열 순서를 쓴다. */
export function storefront(w:Wall, u:number, width:number, height:number, label:string, type:string, variant:number, detailed=true, independent=false){
  const k=Math.abs(Math.trunc(variant))
  if(type==='stationery'&&/완구|코코\s*동패/.test(label))type='toys'
  if(type==='cafe'){
    if(/빙수/.test(label))type='frost'
    else if(/아이스\s*크림|배스킨/.test(label))type='scoops'
  }
  if(type==='academy'&&/미술/.test(label)&&!/태권|합기도|검도|유도장|음악|피아노|바이올린/.test(label))type='studio'
  const colors=Object.hasOwn(variants,type)?variants[type]:undefined
  const style=colors?colors[k%colors.length]:Object.hasOwn(decor,type)?decor[type]:decor.other
  // 같은 교육 업종 안에서도 간판의 도복과 건반은 이름에 명시된 경우만 쓴다.
  if(type==='academy'){
    if(/태권|합기도|검도|유도장/.test(label))type='martial'
    else if(/음악|피아노|바이올린/.test(label))type='music'
  }
  const [main,cloth,ground,profile]=style
  const frame=k%5===1?sun(main,.128):main
  const awning=k%5===2?mix(cloth,ground,.243):cloth
  const h=Math.min(.932,Math.max(.621,height*.219))
  const top=height-h-.104
  const leaf=independent?Math.min(width*.29,type==='market'?1.87:type==='snack'?1.01:1.27):Math.min(1.297,Math.max(.94,width*.238))
  const side=k%2?1:-1
  const door=u+side*(width/2-leaf/2-.232)
  const divider=door-side*(leaf/2+.067)
  const size=width-leaf-.552
  const windowAt=u-side*(leaf+.12)/2
  w.box(u,top/2,.1,width-.041,top,.039,0x815837,0x4a4642)
  if(detailed){
    showWindow(w,windowAt,size,top,type,k,frame)
    entry(w,door,leaf,top,frame,k,-side)
    if(type==='unmanned'){
      w.panel(door,1.947,.308,leaf-.084,.326,0x13536b)
      w.text('무인마트',door,1.949,.316,leaf-.215,.244,ivory)
    }
    for(const x of [u-width/2+.112,divider,u+width/2-.112]){
      const cap=x===divider?.122:.172
      w.box(x,top/2,.171,cap,top,.184,ivory,0xd0a277)
      w.panel(x,top/2,.268,cap*.398,top-.068,0xffedc7)
      w.box(x,.171,.189,cap+.022,.338,.215,frame,shade(frame,.234))
      w.box(x,.344,.191,cap+.033,.042,.225,brass)
    }
    w.box(u,top-.01,.163,width-.035,.111,.235,frame)
    // 문옆 장식등은 손이 닿지 않는 문설주 위쪽에 붙인다.
    const lampY=Math.min(1.933,top-.395)
    if(profile!==3){
      w.box(divider,lampY,.305,.078,.186,.147,shade(frame,.358))
      w.box(divider,lampY,.397,.122,.184,.109,0xfff8ca,0xf7bf67)
      for(const t of [-1,1])w.box(divider,lampY+t*.094,.39,.148,.037,.137,shade(frame,.436))
      w.box(divider,lampY+.137,.391,.079,.047,.077,brass)
    }
  }else{
    w.glass(windowAt,top/2+.134,.127,size,top-.44,k,0xcbddde)
    w.panel(door,top/2,.131,leaf,top,frame)
    w.glass(door,top/2+.129,.143,leaf-.198,top-.585,k+1)
    w.panel(door-side*.32,1.058,.161,.058,.313,brass)
    w.panel(windowAt,.235,.16,size,.404,frame)
    w.panel(windowAt,.46,.173,size,.044,ivory)
    // 긴 상가의 간소화된 칸에도 창틀과 낮은 진열품은 남긴다.
    const panes=Math.max(1,Math.round(size/1.51)),step=size/panes
    for(let i=0;i<panes;i++){
      const x=windowAt+step*(i+.5-panes/2)
      if(i)w.panel(x-step/2,top/2+.144,.168,.055,top-.297,ivory)
      if(featureWindow(type)){
        wares(w,type,x,.487,Math.min(step-.15,.869),i)
        continue
      }
      for(let j=0;j<3;j++){
        const y=.161+.023*((k+i+j)%3),x0=x+(j-1)*step*.271
        const c=[ivory,awning,honey,green,blue][(k+i+j)%5]
        w.panel(x0,.477+y,.154,step*.226,y*2,c)
        w.panel(x0,.477+y*1.325,.158,step*.194,.052,c===ivory?main:ivory)
      }
    }
    for(const x of [u-width/2+.114,divider,u+width/2-.114])w.panel(x,top/2,.17,.135,top,ivory)
  }
  fascia(w,u,width,top+.037+h/2,h,label,type,ground,detailed)
  const full=profile===2||profile===3||width<3.95
  shadeRoof(w,full?u:windowAt,top-.024,full?width-.12:size+.137,awning,profile,k,detailed,featureWindow(type))
  w.shadow(u,.247,width*.67,.883)
}
