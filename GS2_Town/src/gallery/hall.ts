import * as T from 'three'
import { art, panel, Parts, text, tau, type Brush, type V } from '../school/craft.ts'
import { glow, seed } from '../school/surfaces.ts'
import { plant } from '../school/objects.ts'
import { cases, extent } from './layout.ts'
import { brass, edge, emblem, gold, ink, lantern, linen, maple, painted, quarter, round, signboard, star, teal, walnut } from './trim.ts'

const W=extent.x*2, D=extent.z*2, roof=4.027
const localFloor:V=[-quarter,0,0]
function inlay(ctx:Brush) {
  const c=ctx
  c.save();c.translate(-.649,.225);c.rotate(Math.PI/4)
  const r=1.513
  for (const [size,color] of [[r,'#734b33'],[r-.016,'#f9d985'],[r-.06,'#387a70'],[r-.136,'#f9e7ad'],[r-.16,'#62ae99'],[r-.345,'#9bccb0'],[r-.39,'#297e75']] as const) {
    c.beginPath();c.arc(0,0,size,0,tau);c.fillStyle=color;c.fill()
  }
  for(let i=0;i<32;i++) {
    c.save();c.rotate(i*tau/32)
    c.fillStyle=i%2?'#a9e1c3':'#fff3ca'
    c.beginPath();c.ellipse(0,r-.244,.04,.06,.68,0,tau);c.fill()
    c.restore()
  }
  for (let i=0;i<8;i++){
    const ray=i%2?.724:.935
    c.save();c.rotate(tau*i/8)
    c.fillStyle=i%2?'#aaddc3':'#fff5d2'
    c.beginPath();c.moveTo(-.155,-.248);c.lineTo(0,-ray);c.lineTo(.155,-.248);c.closePath();c.fill()
    c.fillStyle=i%2?'#81bea8':'#f0b251'
    c.beginPath();c.moveTo(0,-.22);c.lineTo(0,-ray);c.lineTo(.155,-.248);c.closePath();c.fill()
    c.restore()
  }
  c.fillStyle='#224d51';c.beginPath();c.arc(0,0,.374,0,tau);c.fill()
  c.strokeStyle='#ffe595';c.lineWidth=.032;c.stroke()
  star(c,0,.014,.284,'#ffcc53')
  for (let i=0;i<120;i++){
    const a=tau*i/120
    c.strokeStyle='#fffac53a';c.lineWidth=.004;c.beginPath();c.arc(0,0,r-.092,a,a+.025);c.stroke()
  }
  c.restore()
}

function skylight(c:Brush,x:number,z:number,w:number,d:number,tilt:number) {
  c.save();c.translate(x,z);c.transform(1,tilt,-tilt*.29,1,0,0)
  const beam=c.createLinearGradient(0,0,w,.2)
  beam.addColorStop(0,'#ffe9b52e');beam.addColorStop(.22,'#fff3bb77')
  beam.addColorStop(.72,'#fff8d58b');beam.addColorStop(1,'#fdfbd333')
  c.fillStyle=beam
  for (let i=0;i<3;i++) for(let j=0;j<2;j++) c.fillRect(w*i/3,d*j/2,w/3-.071,d/2-.083)
  c.restore()
}
function floor(c:Brush) {
  const rnd=seed(831617)
  c.save(); c.scale(c.canvas.width/W,c.canvas.height/D)
  c.fillStyle='#db9d61';c.fillRect(0,0,W,D)
  const row=.268
  for(let j=0;j<32;j++) {
    const z=j*row
    for(let x=-rnd()*1.66;x<W;){
      const w=1.492+rnd()*.846
      const tone=c.createLinearGradient(0,z,0,z+row)
      tone.addColorStop(0,'#ffe9c5')
      tone.addColorStop(.038,'#f7ce91')
      tone.addColorStop(.915,'#f4c789')
      tone.addColorStop(1,'#e2a76d')
      c.fillStyle=tone;c.fillRect(x+.004,z+.003,w-.008,row-.007)
      c.fillStyle='rgba(167,82,50,'+rnd()*.196+')';c.fillRect(x+.004,z+.003,w-.008,row-.007)
      for(let k=0;k<9;k++) {
        const u=x+rnd()*.39*w,v=z+.026+rnd()*.2
        c.beginPath();c.moveTo(u,v)
        c.bezierCurveTo(u+.18,v+.034*rnd(),u+.42,v-.027*rnd(),u+w*(.15+.43*rnd()),v+.007)
        c.lineWidth=.004+rnd()*.006;c.strokeStyle=k%3?'#ad70491e':'#fff4bc3e';c.stroke()
      }
      x+=w
    }
  }
  c.translate(W/2,D/2)
  for (const side of [-1,1]) {
    for (const [u,w] of [[.18,.063],[.251,.022]] as const) {
      c.fillStyle='#b77b4c'
      c.fillRect(-W/2+u,side*(D/2-u)-w/2,W-2*u,w)
      c.fillRect(side*(W/2-u)-w/2,-D/2+u,w,D-2*u)
    }
  }
  glow(c,-.647,.243,1.76,1.768,'#6a3b2084')
  inlay(c)
  skylight(c,-3.83,-.31,6.8,2.29,-.346)
  skylight(c,-3.48,2.66,5.169,1.49,-.365)
  for (const b of Object.values(cases)){
    c.save();c.translate(b.x,b.z);c.rotate(-b.angle)
    const n=Math.ceil(b.w/.224)
    for(let j=0;j<n;j++) {
      const u=(j+.5)*b.w/n-b.w/2
      glow(c,u+.10,-.147,.62,b.d/2+.66,'#67391b44')
      glow(c,u,.01,.359,b.d/2+.231,'#4b281cd4')
    }
    c.restore()
  }
  for(const [x,z,s] of [[-4.27,-3.604,.72],[4.334,3.58,.889],[-.108,3.87,.252],[2.19,3.87,.252]])glow(c,x,z,s,s*.84,'#734333ad')
  for(let k=0;k<4;k++) {
    const w=k%2?D:W, d=k%2?W:D
    c.save();c.rotate(k*Math.PI/2)
    const g=c.createLinearGradient(0,-d/2,0,-d/2+.415)
    g.addColorStop(0,'#653c246a');g.addColorStop(.43,'#75401b13');g.addColorStop(1,'#6a3d1e00')
    c.fillStyle=g;c.fillRect(-w/2,-d/2,w,.416);c.restore()
  }
  c.restore()
}

function arch(p:Parts,x:number,y:number,z:number,r:number,h:number) {
  let prev:V=[x+r,y,z]
  for(let i=1;i<=16;i++) {
    const a=Math.PI*i/16
    const end:V=[x+Math.cos(a)*r,y+Math.sin(a)*h,z]
    p.rod(0xe4af71,prev,end,.034,6)
    if(i%4===0&&i<16)p.rod(0xffeed2,[x,y,z],end,.024,5)
    prev=end
  }
}
function transom(root:T.Group,p:Parts,x:number,width:number,length:number) {
  const z=-length/2+.058,y=3.153
  const panes=art(512,145,c=>{
    const g=c.createLinearGradient(0,0,0,145)
    g.addColorStop(0,'#a3d3e6');g.addColorStop(.69,'#cce5e4');g.addColorStop(1,'#f7edc5')
    c.fillStyle=g;c.fillRect(0,0,512,145)
    c.fillStyle='#fffcea99'
    for (const u of [114,190,321,349,444]) {
      c.beginPath();c.moveTo(u,0);c.lineTo(u+53,0);c.lineTo(u-115,145);c.lineTo(u-172,145);c.fill()
    }
    for (let k=0;k<36;k++) {
      c.fillStyle=k%2?'#a4cca573':'#77b9a57a'
      c.beginPath();c.arc(19*k,164+29*Math.sin(k*.71),22+k%19,0,tau);c.fill()
    }
  })
  panel(root,'반원 천창 · 유백 유리',[x,y+.387,z],[width,.758],panes)
  const step=width/3
  for (let i=0;i<3;i++) {
    const u=x+(i-1)*step
    arch(p,u,y+.09,z+.035,step/2-.052,.584)
    p.box(0xffefce,[u,y+.03,z+.039],[step-.031,.056,.057],'wood')
  }
  for(let i=0;i<4;i++)p.box(linen,[x+(i-1.5)*step,y+.384,z+.061],[.064,.848,.094],'metal')
  p.box(maple,[x,y-.034,z+.032],[width+.08,.107,.148],'wood')
}
function wall(parent:T.Group,w:number,d:number,side:boolean) {
  const root=new T.Group();parent.add(root)
  if(side)root.rotation.y=quarter
  const p=new Parts()
  p.box(0xffe9bd,[0,roof/2,-d/2-.051],[w+.24,roof,.14],'plaster')
  p.box(0x75ac97,[0,.553,-d/2+.012],[w,1.106,.094],'rail')
  p.box(walnut,[0,.086,-d/2+.060],[w,.174,.117],'wood')
  p.box(maple,[0,1.112,-d/2+.078],[w,.098,.112],'wood')
  p.box(0x2b7468,[0,roof-.02,-d/2+.054],[w+.156,.194,.289],'wood')
  p.box(0xffd588,[0,roof-.126,-d/2+.153],[w+.13,.059,.115],'wood')
  p.box(0x397d70,[0,3.027,-d/2+.121],[w,.105,.188],'wood')
  for (const s of [-1,1]) {
    p.box(edge,[s*(w/2-.073),1.964,-d/2+.084],[.185,3.915,.169],'wood')
    p.box(0xf4bf88,[s*(w/2-.074),1.955,-d/2+.157],[.116,3.871,.051],'wood')
    p.box(brass,[s*(w/2-.071),.147,-d/2+.107],[.23,.195,.257],'metal')
  }
  for (const k of [-1,1]) transom(root,p,k*w*.244,w*.458,d)
  if(!side){
    signboard(root,p,[.227,3.535,-d/2+.327],3.269,'우리 반 작은 전시관','#14524b',.517)
    for(const s of [-1,1]) {
      p.rod(brass,[.227+s*1.25,3.563,-d/2+.29],[.227+s*1.25,3.994,-d/2+.19],.017)
      lantern(p,.227+s*3.984,3.921,-d/2+.28,.734)
      emblem(p,[.227+s*1.872,3.536,-d/2+.14],.168)
    }
  }else{
    for (const x of [-3.73,-.655,3.159]) lantern(p,x,3.995,-d/2+.49,.754)
  }
  painted(root,p,'살구색 벽과 천창 틀')
}

function entrance(root:T.Group,p:Parts) {
  for(const side of [-1,1]){
    const x=1.04+side*1.15
    p.box(teal,[x,.275,3.87],[.196,.55,.202],'wood')
    p.slab(maple,edge,[x,.54,3.87],[.251,.07,.261],.031,'wood')
    p.orb(gold,[x,.652,3.87],[.083,.097,.083])
  }
  p.slab(0x24504e,ink,[1.04,.006,3.592],[1.988,.014,.85],.044)
  const map=art(670,268,c=>{
    round(c,0,0,670,268,14,'#276b65');round(c,8,8,654,252,13,'#f8cb83');round(c,16,16,638,236,12,'#2c7971')
    text(c,'나가는 곳',335,107,82,'#fffaeb')
    for (const x of [121,549]){
      c.fillStyle='#ffdc78';c.beginPath();c.moveTo(x-31,81);c.lineTo(x+31,81);c.lineTo(x,125);c.closePath();c.fill()
    }
    for (let k=0;k<23;k++)c.fillRect(67+k*24,196,12,6)
  })
  panel(root,'출구 안내 매트',[1.04,.0148,3.592],[1.959,.813],map,localFloor)
  p.box(0xffdc91,[1.04,.022,4.09],[2.192,.054,.108],'metal')
}

export function hall(root:T.Group) {
  const base=new Parts()
  base.slab(0xa4623e,0x965e41,[0,-.187,0],[W+.124,.344,D+.124],.057,'wood')
  base.slab(0x317362,ink,[0,-.36,0],[W+.197,.12,D+.197],.065,'wood')
  base.slab(maple,brass,[0,-.059,0],[W+.124,.039,D+.124],.055)
  panel(root,'자작나무 마루와 자수 방석',[0,0,0],[W,D],art(1536,1280,floor),localFloor,true)
  for(const s of [-1,1]){
    const a=s<0?-W/2:-.11+2.30,b=s<0?-.11:W/2
    base.box(edge,[(a+b)/2,.041,D/2-.026],[b-a,.111,.124],'wood')
    base.box(0xffd190,[(a+b)/2,.102,D/2-.026],[b-a,.033,.144],'wood')
  }
  base.box(edge,[W/2-.026,.041,0],[.116,.111,D],'wood')
  base.box(0xffd190,[W/2-.026,.102,0],[.146,.035,D],'wood')
  entrance(root,base)
  painted(root,base,'전시관 단면과 출입구')
  wall(root,W,D,false)
  wall(root,D,W,true)
  const garden=new Parts()
  plant(garden,-4.243,0,-3.597,2.19,0xd6804d,2)
  plant(garden,4.3,0,3.531,2.146,0xf3ac66,1)
  for (const s of [-1,1]) {
    const side=s<0
    const x=side?-4.442:4.343, z=side?-3.526:-3.691
    garden.post(teal,[x,2.955,z],.143,.22,10)
    garden.post(maple,[x,3.046,z],.165,.054,10)
    for(let k=0;k<3;k++){
      const a=k*tau/3
      garden.rod(ink,[x,3.948,z],[x+.127*Math.sin(a),3.022,z+.127*Math.cos(a)],.011,4)
      for(let j=0;j<5;j++) {
        const q=a+j*.47
        const u:V=[x+(.131+j*.042)*Math.sin(q),3.106-j*(.106+k*.013),z+(.134+j*.041)*Math.cos(q)]
        garden.foliage([0x90b45e,0x428973,0x76b774][(j+k)%3],u,[.104,.119,.081],[.37,a,.617-j*.19])
      }
    }
  }
  painted(root,garden,'흙빛 화분과 늘어뜨린 잎',true)
}
