import {riseAt} from './terrain.ts'
import * as THREE from 'three'
import type {TownArt} from './art'
import {Wall} from './buildings'
import {TAU,landmarks,segments,starsRoom,lakeStops,type Pair} from './map'
import {Paint,corners,mix,offset,point,ring,shade,sun,type V} from './paint'
import {bench,lamp} from './street'

const dark=0x36565b,ivory=0xfff2d4,orange=0xd2654d,gold=0xf0b14b,teal=0x278476
const pine=0x315c63,cedar=0x9d5439,brown=0x6c4535
export function frame(art:TownArt,x:number,z:number,yaw:number,w:number) {
  return new Wall(art,offset(x,z,-w*.5,0,yaw),offset(x,z,w*.5,0,yaw))
}

/** 정차 표시는 이 지점에서 보이는 가상 승강장이다. 실도로의 실제 정류장 표지와 형태를 구별한다. */
export function stops(art:TownArt){
  if(starsRoom)for(const stop of lakeStops){
    // 호수공원 산책길 위에는 벽과 기둥을 세우지 않고 탑승 위치를 색으로 표시한다.
    const {x,z}=stop,p=art.brush(x,z)
    p.disk(x,.028,z,1.58,1.58,0xe5bc68,40)
    p.disk(x,.036,z,1.47,1.47,0xfffae2,40)
    p.disk(x,.044,z,1.32,1.32,0x287d78,40)
    p.floor(x,.052,z,1.24,1.39,ivory)
    p.floor(x,.057,z-.14,1.07,.59,0x24525a)
    p.floor(x,.06,z-.55,.53,.09,0xf4ba47)
    for(const side of [-1,1]){
      p.disk(x+side*.39,.057,z+.41,.105,.105,gold,14)
      p.floor(x+side*.38,.052,z+.75,.2,.2,0x274c51)
    }
    p.box(x,1.58,z-1.45,2.41,.49,.116,0x1e615c)
    p.box(x,1.85,z-1.45,2.45,.064,.143,0xfac153)
    art.sign(stop.id==='bus7'?'호수공원 셔틀':'호수 동쪽 셔틀',x,1.58,z-1.38,1.92,.264,0,ivory)
    for(const side of [-1,1])p.rod([x,1.12,z-1.45],[x+side*.21,1.36,z-1.45],.045,0xffca58,7)
  }
  const colors=[0x318c78,0x6e9044,0xb6644f,0x6185b3,0x328999,0x3b6da0,0xc87935]
  for(const stop of landmarks.filter(l=>l.id.startsWith('bus'))){
    const seq=Number(stop.id.slice(3)),c=colors[seq]
    // 운정초는 승하차점과 셔틀 목적지를 보존하고 지붕과 기둥만 보도 서쪽 잔디로 물린다.
    const schoolBay=seq===0&&!!art.data.boundary
    const yaw=schoolBay ? .92 : [0,1.12,.51,.08,.49,.32,.31][seq]
    const [x,z]=seq===5?[582.17,-525.46]:offset(stop.x,stop.z,0,-2.56,yaw)
    const w=frame(art,x,z,yaw,3.72),p=w.p
    art.sun?.awning(x,z,4.08,1.81,yaw)
    const tile=art.brush(x,z,'tile')
    if(schoolBay){
      // 대각선 대기선에서 보도 안쪽 경계까지 같은 바닥으로 연결한다.
      const [a,b]=w.xy(-2.27,1.41),[c,d]=w.xy(2.27,1.41)
      tile.quad([a,-.016,b],[63.35,-.016,b],[63.35,-.016,d],[c,-.016,d],0xeee5d2)
      art.walk.preferred.segment([stop.x,stop.z],[64.62,stop.z],.86)
      art.shelters.push({x,z,rx:2.01,rz:2.21,top:2.51})
    }
    tile.floor(x,-.009,z,4.54,2.84,0xeee5d2,yaw)
    w.box(0,.038,-.192,3.92,.104,1.23,0xe6c999,0xa7896c)
    w.box(0,.491,-.535,3.71,.751,.122,0x6b897d)
    w.glass(0,1.414,-.545,3.46,1.242,6,0xa6dad9)
    for(let j=-4;j<=4;j++)w.box(j*.401,1.45,-.51,.035,1.396,.061,0x548079)
    for(const s of [-1,1]) {
      w.box(s*1.801,1.104,-.535,.126,2.17,.147,dark)
      w.box(s*1.8,1.171,.508,.095,2.362,.102,dark)
      w.box(s*1.79,.438,-.018,.08,.137,1.22,c)
      w.p.rod(w.at(s*1.8,1.782,-.541),w.at(s*1.8,2.132,.752),.04,dark,7)
      const a=w.xy(s*1.8,.49)
      art.walk.solid.dot(...a,.096)
    }
    const [bx,bz]=w.xy(-.276,-.024)
    bench(art,bx,bz,yaw,0xd3935a)
    w.box(1.162,1.211,-.331,.833,1.388,.135,ivory)
    w.box(1.162,1.762,-.255,.827,.205,.061,c)
    w.text(schoolBay?'빠른이동':'마을버스',1.164,1.77,-.217,.603,.16,0xffffff)
    w.panel(1.064,1.094,-.243,.043,.841,c)
    for(let j=0;j<6;j++){
      const y=.745+j*.144
      w.panel(1.064,y,-.213,.106,.087,seq%6===j?orange:teal)
      w.panel(1.283,y,-.219,.213,.028,0x707d73)
    }
    for(let j=0;j<10;j++){
      const v=j*.181-.875
      const y=2.43-.165*(v+.181)**2
      const y1=2.43-.165*(v+.362)**2
      p.quad(w.at(-2.04,y,v),w.at(2.04,y,v),w.at(2.04,y1,v+.181),w.at(-2.04,y1,v+.181),j%3===1?sun(c,.16):c)
      for(const u of [-2,-1,0,1,2])p.beam(w.at(u,y+.024,v),w.at(u,y1+.024,v+.181),.043,.052,ivory)
    }
    w.box(0,2.085,.893,4.093,.316,.116,0x253f47)
    w.box(0,2.235,.902,4.115,.067,.145,gold)
    w.text(stop.name,0,2.074,.96,Math.min(2.43,stop.name.length*.239),.248,ivory)
    for(const s of [-1,1])w.box(s*1.858,2.078,.953,.112,.121,.084,0xffc968)
    w.shadow(0,.18,3.81,1.978)
    const post=schoolBay?2.191:-2.191
    const [u,v]=w.xy(post,.53)
    p.post(u,v,0,2.54,.052,dark,9)
    p.post(u,v,0,.441,.127,c,9)
    p.rod(w.at(post,2.5,.489),w.at(post,2.5,.586),.394,ivory,20)
    p.rod(w.at(post,2.5,.583),w.at(post,2.5,.596),.339,c,20)
    w.text('B',post,2.533,.61,.373,.42,ivory)
    art.walk.solid.dot(u,v,.139)
    art.walk.solid.polygon(corners(x,z,3.73,1.1,yaw))
    for(let j=0;j<10;j++){
      const [a,b]=w.xy(j*.34-1.53,1.225)
      tile.floor(a,-.005,b,.301,.235,0xeeb649,yaw)
    }
  }
}

/** 시비가 있는 새암공원. 문장은 이 게임을 위해 만든 짧은 문구다. */
function poetry(art:TownArt){
  const x=-586,z=-58
  const lines=[
    ['새암공원','걸음을 늦추면','풀잎이 책장을 넘긴다'],
    ['아침','단풍나무 끝에','가장 먼저 켜지는 불빛'],
    ['바람','흰 구름 살며시','우리 어깨를 짚고 간다']
  ]
  for(const [i,u,v,t] of [[0,x,z,.59],[1,x-4.07,z+1.48,.87],[2,x+3.28,z-2.714,.17]]){
    const w=frame(art,u,v,t,2.23),p=w.p,k=i?.82:1
    const cap=0x91938c
    w.box(0,.142,0,2.323*k,.36,.911,0xa79a82,0x7b6e60)
    w.box(0,.333,0,2.14*k,.118,.758,0xe4c999,0xb3a888)
    w.box(0,1.275*k,0,2.019*k,1.94*k,.351,0x716e58,0x676450)
    w.box(0,1.353*k,.19,1.833*k,1.642*k,.122,0x344d52,0x20343e)
    w.box(0,2.225*k,0,2.169*k,.131,.487,cap)
    w.box(0,2.323*k,0,2.08*k,.085,.431,0xbac0b2)
    for(const s of [-1,1]){
      w.box(s*.947*k,1.338*k,.218,.049,1.703*k,.057,0xe1ca95)
      for(const j of [-1,1])p.rod(w.at(s*.84*k,1.338*k+j*.704*k,.237),w.at(s*.84*k,1.338*k+j*.704*k,.268),.034,gold,8)
    }
    w.text(lines[i][0],0,1.866*k,.258,lines[i][0].length*.241*k,.253*k,0xffdb93)
    w.panel(0,1.632*k,.26,.68*k,.019,0xb2c9bc)
    w.text(lines[i][1],0,1.366*k,.258,.922*k,.163*k,ivory)
    w.text(lines[i][2],0,1.089*k,.258,1.493*k,.165*k,ivory)
    for(let j=-3;j<4;j++){
      const a=j*.123
      p.beam(w.at(a-.012,.776*k,.267),w.at(a+.077,.811*k+Math.sin(j*.862)*.034,.267),.042,.026,0x7cc99b)
    }
    w.shadow(0,.04,2.131,1.211)
    art.walk.solid.polygon(corners(u,v,2.26*k,.851,t))
  }
  const p=art.brush(x,z,'tile')
  p.disk(x+.51,-.018,z+.759,4.63,2.56,0xe5d4ad,22,.644)
  for(let j=-4;j<=4;j++) {
    const s=j/4
    p.disk(x+.943+s*4.06,-.011,z+1.946-s*2.485,.567,.402,j%2?0xedddbc:0xf7e4bb,9,.54)
  }
  bench(art,-590.02,-54.2,.98)
  lamp(art,-580.46,-60.31,.907)
}

function pavilion(art:TownArt){
  const x=-520,z=-540
  const p=art.brush(x,z)
  const at=(i:number,h:number,r:number)=>point(offset(x,z,r,0,-TAU*(i+.5)/8),h)
  p.extrude(ring(x,z,3.09,3.09,8,Math.PI/8),-.062,.306,0xcdbea7,0x94897d,0xefdabc)
  p.extrude(ring(x,z,2.847,2.847,8,Math.PI/8),.224,.23,0x996240,brown,0xd59c5e)
  art.shadow(x,z,4.03,3.57)
  art.shadow(x,z,3.756,3.61)
  art.walk.solid.dot(x,z,2.74)
  const low=0x387467
  for(let i=0;i<8;i++){
    const base=at(i,.39,2.307)
    p.post(base[0],base[2],.392,.316,.213,0xcab9a1,8,.162)
    p.post(base[0],base[2],.689,1.902,.129,0xb65337,10,.116)
    p.post(base[0],base[2],2.419,.211,.169,0x337667,9,.23)
    for(const [h,r,color,width] of [[2.568,2.311,cedar,.213],[2.744,2.445,teal,.185],[2.871,2.623,0x8caf79,.174],[2.947,2.662,0xc56e43,.131]]){
      p.beam(at(i,h,r),at(i+1,h,r),width,width,color)
    }
    if(i!==0&&i!==1){
      for(const [h,c] of [[.612,cedar],[1.017,low],[1.119,orange]])p.beam(at(i,h,2.297),at(i+1,h,2.297),.119,.081,c)
      for(let j=1;j<6;j++){
        const a=at(i,.622,2.297),b=at(i+1,.622,2.297),f=j/6
        p.post(a[0]*(1-f)+b[0]*f,a[2]*(1-f)+b[2]*f,.614,.395,.029,cedar,6)
      }
    }
    // 지붕은 평면 원뿔 대신 처마가 살짝 솟는 여러 단의 기와로 잇는다.
    const roof=(j:number,n:number):V=>{
      const a=at(i,0,1),b=at(i+1,0,1),t=j/11
      const size=[3.46,3.13,2.61,1.77,.973,.405][n]
      const y=[3.016,3.075,3.181,3.487,3.934,4.316][n]+Math.pow(2*t-1,2)*[.223,.208,.173,.091,.043,.01][n]
      return [x+((a[0]-x)*(1-t)+(b[0]-x)*t)*size,y,z+((a[2]-z)*(1-t)+(b[2]-z)*t)*size]
    }
    for(let j=0;j<11;j++){
      for(let n=0;n<5;n++){
        const c=mix(0x365c64,0x6d9290,(j%3)*.118+n*.081)
        p.quad(roof(j,n),roof(j+1,n),roof(j+1,n+1),roof(j,n+1),c)
        p.rod(roof(j,n),roof(j,n+1),j===0?.074:.027,j===0?0x6e8d88:0x426a72,5,j===0?.058:.021,false)
      }
      p.beam(roof(j,0),roof(j+1,0),.123,.096,0x263e4a)
      const a=roof(j,0)
      p.ellipsoid(a[0],a[1]-.088,a[2],.089,.065,.089,j%2?gold:0x85aba1,6,3)
    }
    const a=roof(0,0)
    if(i%2===0){
      p.post(a[0],a[2],a[1]-.549,.451,.012,brown)
      p.ellipsoid(a[0],a[1]-.56,a[2],.116,.152,.116,0xf9b957,10,5)
      p.post(a[0],a[2],a[1]-.914,.237,.018,orange)
    }
  }
  p.post(x,z,4.247,.211,.527,pine,8,.321)
  p.post(x,z,4.436,.28,.289,0x527774,8,.096)
  p.ellipsoid(x,4.771,z,.15,.16,.15,gold,10,6)
  bench(art,-514.012,-539.5,-.42)
  lamp(art,-518.15,-533.7,.85)
}

function wind(art:TownArt){
  const x=-61,z=-664,p=art.brush(x,z)
  const tint=[0xe57055,0x3fa797,0xf8b437,0x548fcc,0xe88b78,0x9cba63]
  const tile=art.brush(x,z,'tile')
  tile.disk(x,-.016,z,5.4,2.733,0xeedbb7,32,.27)
  for(const [j,u,v,h,r] of [[0,x,z,2.53,1.293],[1,x-3.4,z-.303,1.684,.821],[2,x+3.534,z-1.196,1.977,.936]]){
    p.post(u,v,-.036,.213,r*.63,0xb4926d,12,r*.52)
    p.post(u,v,.167,.107,r*.54,ivory,12)
    p.post(u,v,.234,h-.093,.103,0x946337,10,.075)
    p.post(u,v,.31,.87,.121,0x5f986e)
    art.walk.solid.dot(u,v,r*.516)
    art.shadow(u,v,r*1.148,r*.927)
    const blades=new Paint()
    for(let i=0;i<6;i++) {
      const a=i*TAU/6
      const local=(s:number,w:number,d:number):V=>[r*(Math.cos(a)*s-Math.sin(a)*w),r*(Math.sin(a)*s+Math.cos(a)*w),r*d]
      const c=tint[(i+j*2)%6]
      blades.quad(local(0,0,0),local(.44,-.168,.042),local(.944,-.136,.108),local(.81,.232,.086),c)
      blades.tri(local(.944,-.136,.108),local(.952,.183,.061),local(.81,.232,.086),c)
      blades.quad(local(.091,0,.103),local(.211,.138,.187),local(.81,.232,.086),local(.384,.241,.064),sun(c,.39))
      blades.tri(local(.018,0,.003),local(.384,.241,.064),local(.81,.232,.086),shade(c,.21))
    }
    blades.ellipsoid(0,0,.131*r,.171*r,.171*r,.082*r,ivory,12,6)
    blades.ellipsoid(0,0,.221*r,.083*r,.083*r,.048*r,gold,10,5)
    const mesh=new THREE.Mesh(blades.build(),art.material('solid'))
    mesh.position.set(u+.141,h+riseAt(u,v),v+.295)
    mesh.rotation.y=.31
    art.add(mesh)
    art.animators.push(t=>{if(mesh.visible)mesh.rotation.z=(j%2?-1:1)*(.84*t+Math.sin(t*.45)*.28+j*.75)})
  }
  bench(art,-54.78,-659.243,-.91)
  lamp(art,-66.02,-662.26,.93)
}

export function* parkScenes(art:TownArt) {
  poetry(art)
  yield .31
  pavilion(art)
  yield .72
  wind(art)
  const w=frame(art,580,-136.3,.21,2.4)
  w.box(0,1.287,0,2,.618,.141,teal)
  w.box(0,1.614,0,2.089,.085,.221,ivory)
  w.text('소리천',0,1.283,.078,1.136,.354,ivory)
  for(const u of [-.819,.819])w.box(u,.61,0,.086,1.24,.087,cedar)
  art.walk.solid.segment(w.xy(-.86,0),w.xy(.86,0),.079)
}
