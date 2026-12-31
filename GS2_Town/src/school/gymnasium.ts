import type { PerspectiveCamera, Group, Vector3 } from 'three'
import { art, group, panel, Parts, sign, tau, text, type V } from './craft.ts'
import { mapleCourt } from './court.ts'
import { exitMat } from './computerRoom.ts'
import { keepInView } from './visibility.ts'
import { GYM, STAGE, specialDoors, SPECIAL_WIDTH } from './layout.ts'

const navy=0x1e435d, blue=0x2b6684, ink=0x172739, gold=0xe7aa4a
const oak=0xa66940, maple=0xd7a268, ivory=0xfff5dd, iron=0x455a68, steel=0x8da5b1
const pi=Math.PI

// 화면 위쪽을 무대 방향으로 고정한다. 벽 가까이 가면 시점을 안으로 당긴다.
export function frameGym(camera:PerspectiveCamera, x:number, z:number, aspect:number) {
  camera.aspect=aspect
  camera.fov=aspect<1?65:53
  const nearStage=Math.max(0,Math.min(1,(-z-7)/9))
  const inset=aspect<1?.92:.81
  camera.position.set(x*inset,4.42+nearStage*2.62,z+7.38)
  camera.rotation.set(-.245-nearStage*.304,0,0)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld(true)
}

function roof(root:Group){
  const p=new Parts('overhead'), light=new Parts()
  // 상현재와 하현재 사이를 삼각 가새로 잇고, 양쪽 벽의 기둥 위로 하중을 내린다.
  for(const s of [-1,1]){
    p.box(0xc4cdd1,[s*6.5,11.86,0],[13.21,.19,42.1],[0,0,-s*.118])
    for(let j=0;j<10;j++){
      const x=s*(.52+1.299*j)
      p.box(steel,[x,12.463-Math.abs(x)*.118,0],[.091,.151,42.02],'metal')
    }
    p.post(0x9babb4,[s*10.5,9.31,0],.256,41.9,12,[pi/2,0,0])
    for(let i=0;i<22;i++)p.post(iron,[s*10.5,9.31,-20+i*1.9],.278,.074,12,[pi/2,0,0])
  }
  for(let i=0;i<=9;i++){
    const z=-20.7+i*4.6
    p.box(iron,[0,9.92,z],[25.8,.19,.19],'metal')
    for(const s of [-1,1]){
      p.box(iron,[s*12.806,5.36,z],[.379,10.71,.358],'metal')
      p.rod(iron,[s*12.75,8.06,z],[s*10.94,9.93,z],.093)
      p.rod(iron,[0,12.28,z],[s*12.81,10.72,z],.117)
      for(let j=0;j<8;j++){
        const x=j*1.604
        p.rod(steel,[s*x,j%2?9.96:12.25-x*.122,z],[s*(x+1.604),j%2?12.25-(x+1.604)*.122:9.96,z],.062)
      }
    }
    if(i===9)continue
    for(const x of [-7.39,-2.47,2.47,7.39]){
      const y=9.6-Math.abs(x)*.032
      for(const a of [-.631,.631])p.rod(iron,[x,y,z+2.3+a],[x,12.48-Math.abs(x)*.118,z+2.3+a],.015)
      p.box(iron,[x,y,z+2.3],[.685,.14,1.765],'metal')
      light.box(0xfffce9,[x,y-.083,z+2.3],[.588,.052,1.658])
    }
  }
  p.mesh(root,'철골 지붕 트러스와 환기 덕트',false,false)
  const lamps=light.mesh(root,'고천장 LED 조명',false,false)
  lamps.material.emissive.setHex(0xfff6d9)
}

function envelope(root:Group,p:Parts){
  const sky=art(512,320,c=>{
    const g=c.createLinearGradient(0,0,0,320)
    g.addColorStop(0,'#88c8ee');g.addColorStop(.54,'#dcf6ff');g.addColorStop(1,'#ecf9d6')
    c.fillStyle=g;c.fillRect(0,0,512,320)
    c.fillStyle='#ffffff66';c.beginPath();c.moveTo(40,320);c.lineTo(192,0);c.lineTo(278,0);c.lineTo(122,320);c.fill()
    for(let i=0;i<32;i++){
      c.fillStyle=i%3?'#92c59266':'#afd08085'
      c.beginPath();c.arc(i*17,334+Math.sin(i*.52)*22,32+Math.sin(i)*8,0,tau);c.fill()
    }
  })
  p.box(0xe8e1ce,[0,6.11,-21.08],[26,12.46,.163],'plaster')
  for(const s of [-1,1]){
    const rot:V=[0,-s*pi/2,0]
    p.box(0xe1d4bc,[s*13.11,5.49,4],[.22,11,50],'plaster')
    p.box(0x8faeb6,[s*12.93,1.04,25],[.195,2.1,8],'plaster')
    p.box(iron,[s*12.84,2.15,25],[.27,.081,8],'metal')
    p.box(iron,[s*12.81,5.36,21.04],[.379,10.71,.358],'metal')
    p.box(0xbe8b51,[s*12.955,2.863,0],[.09,5.61,42],'wood')
    // 벽에 붙은 흡음재와 와이어는 실내를 향하는 면과 양쪽 모서리만 남긴다.
    const slat=(c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>{
      const a=s*(x-w/2),b=s*(x+w/2),l=z-s*d/2,r=z+s*d/2,lo=y-h/2,hi=y+h/2
      p.face(c,[a,lo,l],[a,lo,r],[a,hi,r],[a,hi,l])
      p.face(c,[b,lo,l],[a,lo,l],[a,hi,l],[b,hi,l])
      p.face(c,[a,lo,r],[b,lo,r],[b,hi,r],[a,hi,r])
    }
    for(let i=0;i<169;i++)slat(0x98623b,12.889,3.609,-21+i*.25,.032,3.55,.019)
    for(let j=0;j<42;j++)p.box(j%2?blue:0x306f8a,[s*12.82,.937,-20.5+j],[.169,1.807,.986],'mat')
    for(const y of [1.89,5.11,8.66])p.box(iron,[s*12.794,y,0],[.277,.114,42],'metal')
    for(let j=0;j<9;j++){
      const z=-18.4+4.6*j
      panel(root,'체육관 고창',[s*12.823,6.872,z],[4.078,3.354],sky,rot)
      for(const y of [5.234,6.884,8.553])p.box(ivory,[s*12.752,y,z],[.144,.109,4.135],'metal')
      for(let k=-2;k<=2;k++)p.box(ivory,[s*12.736,6.894,z+k],[.158,3.346,.083],'metal')
      for(let k=0;k<4;k++)p.box(0x8baeb2,[s*12.536,8.561-k*.079,z],[.319,.055,4.091],[0,0,s*.132])
      // 창문 보호망 고정 와이어
      for(let k=0;k<14;k++)slat(0xa0b9bb,12.49,6.835,z-1.95+k*.3,.009,3.606,.009)
    }
    for(const z of [-13.69,13.74]){
      p.box(iron,[s*12.596,1.386,z],[.151,2.776,2.532],'metal')
      for(const a of [-1,1]){
        p.box(0x477982,[s*12.49,1.309,z+.596*a],[.116,2.579,1.146],'metal')
        p.box(0xaccfcb,[s*12.412,1.694,z+.598*a],[.041,.861,.731])
        p.box(ivory,[s*12.345,1.061,z+.596*a],[.105,.047,.932],'metal')
      }
      sign(root,'비상구',[s*12.53,3.105,z],1.06,.373,'#22805f','#f4fff0',rot)
    }
  }
  entranceWall(p)
  p.box(0xb5c8c5,[0,-.168,23],[42,.095,4.03],'plaster')
  for(let i=-20;i<=20;i++)p.box(0x809da1,[i,-.117,23],[.011,.012,4.03])
  for(let i=1;i<5;i++)p.box(0x809da1,[0,-.117,21+i*.8],[42,.012,.011])
  p.box(0xb9a585,[4,.013,21],[2.31,.032,.25],'metal')
  exitMat(root,p,'gym')
}

function platform(root:Group,p:Parts){
  p.box(oak,[0,.537,-18.729],[19.166,1.062,4.625],'wood')
  p.box(0xf2c58b,[0,1.081,-18.728],[19.171,.097,4.637],'wood')
  for(let i=-23;i<=23;i++)p.box(0x884d31,[i*.407,.55,-16.393],[.026,.878,.025])
  p.box(0x233649,[0,5.23,-20.441],[18.866,8.15,.274])
  p.box(0xf0e6d0,[0,5.19,-20.288],[13.406,6.94,.113])
  for(const s of [-1,1]){
    p.box(oak,[s*11.23,.542,-19.88],[3.306,1.083,2.24],'wood')
    p.box(0xf2c58b,[s*11.23,1.08,-19.88],[3.306,.095,2.24],'wood')
    for(let i=0;i<STAGE.steps;i++){
      const y=STAGE.height*(i+1)/STAGE.steps,z=STAGE.front-i*STAGE.tread
      p.box(maple,[s*11.23,y/2,z-STAGE.tread/2],[3.3,y,STAGE.tread],'wood')
      p.box(0xf8d696,[s*11.23,y-.018,z],[3.29,.036,.045])
    }
    for(const a of [9.52,12.47]) {
      p.rod(iron,[s*a,1,-16.5],[s*a,2,-18.79],.049)
      for(let j=0;j<3;j++)p.post(iron,[s*a,.573+j*.469,-16.57-j*1.093],.042,.975)
    }
    p.box(0x99552e,[s*9.357,5.11,-17.23],[.386,8.207,.421],'wood')
    for(let j=0;j<16;j++){
      const x=s*(6.17+j*.186),z=-17.87-.285*Math.cos(j*1.65)
      p.post([0x842e46,0xa84253,0x722840][j%3],[x,4.868,z],.214,7.461,10)
      p.post(0xdbab60,[x,3.634,z],.227,.204,10)
    }
    p.box(ink,[s*10.887,6.809,-18.858],[1.342,2.286,.916],'metal')
    for(const y of [6.307,7.302])p.post(0x344552,[s*10.887,y,-18.351],.407,.115,18,[pi/2,0,0])
    for(const a of [-.491,.491])p.rod(iron,[s*10.887+a,7.883,-18.83],[s*10.887+a,10.377,-18.83],.037)
  }
  for(let i=-45;i<=45;i++)p.post(i%2?0x882944:0xa63e53,[i*.202,8.366,-17.477],.148,1.142,8)
  p.box(gold,[0,7.85,-17.315],[18.57,.084,.077])
  p.box(oak,[0,9.32,-17.33],[19.137,.837,.64],'wood')
  sign(root,'운정초등학교',[0,9.343,-16.993],4.66,.744,'#804926','#fff0c8')
  const flag=art(540,360,c=>{
    c.fillStyle='#fffdfa';c.fillRect(0,0,540,360);c.translate(270,180)
    c.rotate(Math.atan2(2,3))
    c.fillStyle='#174982';c.beginPath();c.arc(0,0,90,0,tau);c.fill()
    c.fillStyle='#c83747';c.beginPath();c.arc(0,0,90,pi,tau);c.arc(45,0,45,0,pi,true);c.arc(-45,0,45,0,pi);c.fill()
    c.rotate(-Math.atan2(2,3))
    for(const [x,y,mask] of [[-1,-1,0],[1,1,7],[1,-1,5],[-1,1,2]]){
      c.save();c.rotate(Math.atan2(y*2,x*3));c.fillStyle='#233142'
      for(let j=0;j<3;j++){
        const u=135+j*16.875
        if(mask&(1<<j)){c.fillRect(u,-45,11.25,42.19);c.fillRect(u,2.81,11.25,42.19)}
        else c.fillRect(u,-45,11.25,90)
      }
      c.restore()
    }
  })
  p.box(oak,[0,6.371,-20.16],[2.97,2.039,.168],'wood')
  panel(root,'무대 태극기',[0,6.371,-20.061],[2.79,1.86],flag)
  p.box(oak,[-4.86,1.755,-17.623],[1.04,1.28,.598],'wood')
  p.box(maple,[-4.86,2.445,-17.623],[1.21,.135,.744],'wood')
  p.rod(iron,[-4.861,2.501,-17.57],[-4.918,2.815,-17.75],.021)
  p.orb(ink,[-4.918,2.815,-17.75],[.058,.052,.091])
  const scoreboard=art(1024,434,c=>{
    c.fillStyle='#142636';c.fillRect(0,0,1024,434)
    text(c,'10:00',512,104,129,'#ffd269')
    text(c,'홈',170,93,70,'#eef6e9');text(c,'원정',854,93,70,'#eef6e9')
    text(c,'00',188,287,175,'#ff7350');text(c,'00',836,287,175,'#84ecc2')
    text(c,'1 쿼터',512,253,63,'#f7faf4');text(c,'24',512,352,88,'#ff7645')
  })
  p.box(iron,[12.46,3.58,-.021],[.243,2.344,5.567],'metal')
  panel(root,'경기 전광판',[12.326,3.58,-.021],[5.32,2.155],scoreboard,[0,-pi/2,0])
}

function basketball(root:Group,s:number,focus:Vector3) {
  const frame=group(root,s<0?'무대 쪽 골대':'입구 쪽 골대',[0,0,1+s*14])
  if(s>0)frame.rotation.y=pi
  const p=new Parts()
  p.slab(blue,navy,[0,.355,-2.343],[1.312,.693,1.848],.058,'mat')
  p.box(navy,[0,1.214,-1.925],[.689,1.613,.658],'mat')
  for(const x of [-.233,.233]){
    p.rod(iron,[x,1.03,-2.096],[x,3.04,-.318],.086)
    p.rod(steel,[x,3.04,-.318],[x,3.04,1.13],.079)
    p.rod(steel,[x,1.682,-1.784],[x,3.637,1.156],.052)
    p.rod(iron,[x,3.041,-.378],[x,3.638,1.15],.051)
  }
  for(const x of [-.91,.91])p.box(ivory,[x,3.471,1.201],[.048,1.106,.081])
  for(const y of [2.934,4.014])p.box(ivory,[0,y,1.201],[1.834,.057,.078])
  p.box(blue,[0,2.901,1.21],[1.89,.085,.106],'mat')
  for(const x of [-.297,.297])p.box(0xdb4c2b,[x,3.273,1.239],[.031,.446,.014])
  for(const y of [3.05,3.488])p.box(0xdb4c2b,[0,y,1.239],[.624,.032,.014])
  const point=(angle:number,y:number,r:number):V=>[r*Math.cos(angle),y,1.575+r*Math.sin(angle)]
  p.box(0xd94921,[0,3.045,1.307],[.147,.069,.205])
  for(let i=0;i<24;i++){
    const a=tau*i/24
    p.rod(0xf05e22,point(a,3.05,.23),point(a+tau/24,3.05,.23),.017)
    if(i%2===0)for(const dir of [-1,1])for(let j=0;j<4;j++){
      const net=(k:number)=>point(a+dir*k*pi/12,3.036-k*.101,.219-Math.min(k,3)*.029)
      p.rod(0xfff8e8,net(j),net(j+1),.005,4)
    }
  }
  const glass=panel(frame,'투명 백보드',[0,3.473,1.203],[1.8,1.061],null,[0,0,0],false,true)
  glass.material.color.setHex(0x9ed2dc);glass.material.opacity=.32
  keepInView(glass,focus)
  keepInView(p.mesh(frame,'농구대 · 림 · 그물'),focus)
}

function bleachers(p:Parts){
  for(let row=0;row<4;row++){
    const x=-10.103-row*.79,h=.332+row*.397
    p.box(0x839398,[x,h/2,0],[.797,h,24.48],'metal')
    p.box(maple,[x,h,0],[.791,.074,24.44],'wood')
    p.box(0xf1c382,[x+.373,h,0],[.047,.103,24.46],'rail')
    for(let j=0;j<42;j++){
      if([0,13,14,27,28,41].includes(j))continue
      const z=(j-20.5)*.568,tint=[0x287988,0x2d6994,0xe1a544][Math.floor(j/14)]
      p.box(tint,[x,h+.142,z],[.469,.176,.501],'mat')
      p.box(tint,[x-.232,h+.344,z],[.089,.384,.503],[0,0,.126])
    }
  }
  for(const z of [-12.11,12.11]){
    p.rod(iron,[-12.87,2.581,z],[-9.821,1.082,z],.041)
    for(let i=0;i<4;i++)p.post(iron,[-12.68+i*.793,2.066-i*.389,z],.034,.893)
  }
  // 매트와 뜀틀, 공 보관 카트, 대기 벤치
  for(let i=0;i<6;i++){
    p.slab(i%2?0x458aa2:0x3976a8,navy,[12.019,.124+i*.229,-10.746],[1.454,.23,2.96],.063,'mat')
    p.box(ivory,[11.28,.127+i*.229,-10.746],[.035,.052,.396])
    p.slab(i===5?0xe6d2a0:maple,oak,[12.027,.118+i*.207,-8.245],[1.361-i*.116,.207,1.231],.041,'wood')
    p.box(iron,[11.335+i*.058,.132+i*.207,-8.245],[.021,.063,.272])
  }
  for(const z of [-7.315,-5.821])for(const x of [11.451,12.491]){
    p.post(iron,[x,.665,z],.032,1.084)
    p.orb(iron,[x,.085,z],[.084,.096,.049])
  }
  for(let i=0;i<9;i++){
    for(const x of [11.45,12.49])p.rod(iron,[x,.189,-7.315+i*.186],[x,1.148,-7.315+i*.186],.013)
    for(const y of [.197,1.159])p.rod(iron,[11.45+i*.13,y,-7.315],[11.45+i*.13,y,-5.82],.013)
  }
  for(const y of [.189,.516,.846,1.15]){
    for(const z of [-7.315,-5.821])p.rod(steel,[11.438,y,z],[12.515,y,z],.024)
    for(const x of [11.45,12.49])p.rod(steel,[x,y,-7.315],[x,y,-5.821],.024)
  }
  for(let i=0;i<28;i++){
    const x=11.671+i%3*.295,z=-7.092+Math.floor(i/3)%4*.329,y=.365+Math.floor(i/12)*.31
    p.orb(i%4?0xd8652a:0xe9cc51,[x,y,z],[.149,.149,.149])
    p.post(0x5c3f2d,[x,y,z],.15,.013,14,[.2,0,i*.84])
  }
  for(const z of [4.346,8.61]){
    for(const dx of [-.261,0,.261])p.box(maple,[12.223+dx,.52,z],[.248,.067,4.092],'wood')
    for(const dz of [-1.689,0,1.689])p.box(steel,[12.223,.253,z+dz],[.654,.512,.095],'metal')
  }
}

function entranceWall(p:Parts) {
  const {exitX,exitZ}=specialDoors.find(d=>d.to==='gym')!
  for(const s of [-1,1]){
    const edge=exitX+s*SPECIAL_WIDTH/2, end=s*GYM.w/2
    p.box(blue,[(edge+end)/2,.301,exitZ-.013],[Math.abs(end-edge),.602,.142],'mat')
  }
  p.box(0x885334,[0,-.106,0],[GYM.w+.25,.201,GYM.d+.2],'wood')
}

export function gymnasium(root:Group,focus:Vector3,distant=false){
  mapleCourt(root,distant?28:60)
  const shell=new Parts(),furniture=new Parts('overhead')
  if(distant){
    // 복도 시점은 지붕과 카메라 쪽 벽을 걷어내고 코트와 실제 시설 위치를 유지한다.
    entranceWall(shell)
    shell.box(ivory,[0,5.1,-GYM.d/2-.08],[GYM.w,10.2,.16],'plaster')
    shell.box(blue,[-GYM.w/2,.36,0],[.165,.72,GYM.d],'mat')
    shell.box(oak,[GYM.w/2,1.55,0],[.13,3.1,GYM.d],'wood')
    for(let j=0;j<GYM.d;j++)shell.box(j%2?blue:0x306f8a,[GYM.w/2-.11,.937,-GYM.d/2+.5+j],[.169,1.807,.986],'mat')
    shell.box(iron,[GYM.w/2-.14,1.89,0],[.277,.114,GYM.d],'metal')
  }else{
    roof(root)
    envelope(root,shell)
  }
  platform(root,shell)
  shell.mesh(root,'체육관 벽면 · 흡음재 · 무대',false)
  bleachers(furniture)
  furniture.mesh(root,'계단식 관람석 · 체육 교구',true)
  basketball(root,-1,focus)
  basketball(root,1,focus)
}
