import * as T from 'three'
import { art,panel,Parts,tau,type V } from '../school/craft.ts'
import { glow,seed } from '../school/surfaces.ts'
import { makeFish } from '../river/fish.ts'
import { fishBy,type FishId } from '../river/species.ts'
import { cabinet,caption,ink,painted,quarter,signboard,type Display } from './trim.ts'
import { cases,labels } from './layout.ts'

const tracks:Record<string,[number,number,number,number,number,number]>={
  silver:[.445,2.172,1.471,.68,.0,.088],
  sunny:[.586,1.861,1.307,.49,2.13,.117],
  koi:[.734,1.468,1.313,.391,4.16,.065],
  loach:[.493,1.139,1.097,.553,3.319,.064],
}
function tank(root:T.Group,p:Parts) {
  const back=art(832,370,c=>{
    const rnd=seed(27421)
    const g=c.createLinearGradient(0,0,0,370)
    g.addColorStop(0,'#85f1ed');g.addColorStop(.185,'#48c8d1');g.addColorStop(.702,'#1b91ab');g.addColorStop(1,'#166079')
    c.fillStyle=g;c.fillRect(0,0,832,370)
    for(let i=0;i<17;i++) {
      const x=40+rnd()*860
      c.fillStyle=i%2?'#dcffef23':'#dffafe1e'
      c.beginPath();c.moveTo(x,0);c.lineTo(x+14+rnd()*70,0);c.lineTo(x-155,350);c.lineTo(x-236,350);c.fill()
    }
    for(let j=0;j<90;j++) {
      const a=rnd()*832,b=rnd()*55
      c.strokeStyle='#fafff29a';c.lineWidth=.83+rnd()*2.2
      c.beginPath();c.moveTo(a,b);c.bezierCurveTo(a-2,b+6,a+24,b-6,a+58,b+.73);c.stroke()
    }
    for(let i=0;i<119;i++) {
      c.fillStyle=i%2?'#d7fff583':'#ceffff75'
      c.beginPath();c.arc(rnd()*832,24+rnd()*314,rnd()*2+.34,0,tau);c.fill()
    }
    for (let i=0;i<30;i++) {
      const x=rnd()*848-6, h=34+rnd()*133
      c.fillStyle=i%3?'#166b8275':'#1d7a8e80'
      c.beginPath();c.moveTo(x-21,370);c.quadraticCurveTo(x-34,305,x,370-h);c.quadraticCurveTo(x+28,305,x+6,370);c.fill()
    }
    glow(c,580,9,390,210,'#edfff93a')
  })
  panel(root,'소리천 물빛',[0,1.624,-.518],[3.801,1.729],back)
  // 전면은 비워 두고 가장자리의 빛만 보인다. 유리 때문에 비늘이나 지느러미가 사라지지 않는다.
  const front=art(768,336,c=>{
    const g=c.createLinearGradient(0,0,0,336)
    g.addColorStop(0,'#bdffff58');g.addColorStop(.19,'#e8ffff04');g.addColorStop(.78,'#b6f6ff06');g.addColorStop(1,'#67d9ef88')
    c.fillStyle=g;c.fillRect(0,0,768,336)
    c.fillStyle='#ffffff26'
    for (const [x,w] of [[53,14],[75,46],[622,12],[716,77]]) {
      c.beginPath();c.moveTo(x,0);c.lineTo(x+w,0);c.lineTo(x+w-189,336);c.lineTo(x-189,336);c.fill()
    }
    for (const x of [0,758]) {
      c.fillStyle='#c3fff7a1';c.fillRect(x,0,10,336)
      c.fillStyle='#fffde2ba';c.fillRect(x+3,0,3,336)
    }
  })
  panel(root,'유리 가장자리',[0,1.63,.538],[3.807,1.64],front,[0,0,0],false,true).renderOrder=4
  const glass=new T.MeshBasicMaterial({color:0x8de6ee,transparent:true,opacity:.21,side:T.DoubleSide,depthWrite:false})
  glass.forceSinglePass=true
  const ripples=art(768,208,c=>{
    const rnd=seed(1241)
    const g=c.createLinearGradient(0,0,0,208)
    g.addColorStop(0,'#0796bd92');g.addColorStop(.52,'#39e7e857');g.addColorStop(1,'#2bbedc65')
    c.fillStyle=g;c.fillRect(0,0,768,208)
    for(let i=0;i<56;i++) {
      const x=rnd()*768,y=rnd()*208
      c.beginPath();c.moveTo(x,y)
      c.bezierCurveTo(x+8,y+7,x+20,y-7,x+42*rnd(),y)
      c.strokeStyle=i%2?'#fffdf38a':'#d8ffff68';c.lineWidth=1.7+rnd()*1.1;c.stroke()
    }
  })
  panel(root,'수면의 잔물결',[0,2.411,0],[3.805,1.049],ripples,[-quarter,0,0],false,true).renderOrder=3
  for(const side of [-1,1]){
    const pane=new T.Mesh(new T.PlaneGeometry(1.05,1.639),glass)
    pane.rotation.y=side*quarter;pane.position.set(side*1.892,1.624,0);root.add(pane)
    for(const z of [-.535,.538]) {
      p.box(0x276f74,[side*1.901,1.634,z],[.083,1.749,.079],'metal')
      p.box(0xf8c37a,[side*1.898,1.634,z+.045],[.023,1.71,.018])
    }
    p.box(0xd9fff2,[side*1.835,2.435,0],[.026,.015,.88])
    for(const [y,w,tint] of [[2.478,.084,ink],[2.544,.047,0xffcb73]]) {
      p.box(tint,[0,y,side*.545],[3.999,w,.115],'wood')
      p.box(tint,[side*1.936,y,0],[.127,w,1.012],'wood')
    }
  }
  p.slab(0x79bdb5,0x499b91,[0,.832,0],[3.814,.145,1.085],.035)
  p.box(0xd3fff4,[0,2.419,.539],[3.74,.019,.042])
  p.box(0x569da6,[0,2.386,.532],[3.758,.031,.021])
  const rnd=seed(81896)
  for(let i=0;i<64;i++) {
    const x=rnd()*3.67-1.829,z=rnd()*.88-.44,s=.025+rnd()*.044
    p.foliage([0xefcc95,0xb4826d,0x759d99,0xdbb578][i%4],[x,.915,z],[s,.77*s,s*1.41])
  }
  for(const d of [-1,1]){
    for(let i=0;i<3;i++) {
      const x=d*(1.341+.188*i),r=.235-i*.015
      p.foliage([0x4b7674,0x849d8b,0x4a6d6c][i],[x,.953,.313-.238*i],[r,.147+.082*i,r], [0,.29,.48*d])
      for(let j=0;j<5;j++){
        const a=-1.52+.847*j
        const bottom:V=[x,.92,-.183]
        const mid:V=[x+.092*Math.sin(a),1.141+.192*i,-.262+.124*Math.cos(a)]
        const tip:V=[x+.115*Math.sin(a)+.068*Math.cos(2*a),mid[1]+.161+.218*rnd(),mid[2]-.124]
        const tint=[0x4bb5a1,0x66bd85,0x8ac87b][(j+i)%3]
        p.rod(tint,bottom,mid,.018,5);p.rod(tint,mid,tip,.014,5)
        p.foliage(tint,tip,[.06,.156,.027],[.205,a,.567*Math.cos(a)])
      }
    }
  }
}

// 같은 어종을 여러 명이 공유해도 활성 수족관의 그 어종은 한 마리뿐이다.
export function aquarium():Display {
  const root=new T.Group(), p=new Parts(), b=cases.fish
  const live=new Map<FishId,ReturnType<typeof makeFish>>()
  cabinet(p,b.w,b.d,.813,0x246e77)
  tank(root,p)
  signboard(root,p,[0,2.811,-.464],2.313,labels.fish,'#1a6476')
  const label=caption(root,p,[0,.537,b.d/2+.023],3.216,labels.fish,.268)
  painted(root,p,'황동 수조와 자갈, 수초')
  const air=new Parts()
  for(let i=0;i<12;i++) {
    const x=i%2?1.087:-1.169,y=(i*.618%1)*1.31
    const r=.014+.02*(i%3)/3,at=x+.051*Math.sin(i*1.17)
    air.orb(0x85e4de,[at,y,0],[r,r,r])
    air.orb(0xe8fff0,[at+r*.364,y+r*.424,r*.81],[r*.42,r*.41,r*.31])
  }
  const bubbles=painted(root,air,'작은 공기 방울')
  function tick(t:number) {
    bubbles.position.set(.036*Math.sin(t*.91),.994+.047*Math.sin(t*1.54),.266)
    for (const [id,fish] of live) {
      const [s,y,r,rate,phase,dy]=tracks[id]
      const a=t*rate+phase
      const forward=r*Math.cos(a), sideways=-.164*Math.sin(a)
      const u=Math.sin(a)
      fish.root.position.set(r*u,y+dy*Math.sin(1.31*a)-s*fish.pivot,.15*Math.cos(a)-.073*u)
      fish.root.rotation.y=Math.atan2(forward,sideways-.073*Math.cos(a))
      fish.swim(t*.781+phase,.58+.263*Math.abs(u))
    }
  }
  function update({fish}:Parameters<Display['update']>[0]) {
    for(const [id,item] of live) if(!fish.includes(id)) {
      item.dispose();live.delete(id)
    }
    for(const id of fish) if(!live.has(id)) {
      if(!tracks[id]){
       const i=fish.findIndex(f=>f===id)
       tracks[id]=[.36,1.2+(i*.613%1)*.97,1.36,.38+.1*(i%4),i*2.39,.078]
      }
      const model=makeFish(fishBy(id))
      model.root.scale.setScalar(tracks[id][0])
      live.set(id,model);root.add(model.root)
    }
    label(fish.length?fish.length>5?'우리 반 물고기 '+fish.length+'종':fish.map(id=>fishBy(id).name).join('  ·  '):'낚시한 물고기를 전시해 보세요')
  }
  return {root,update,tick,dispose(){
    for(const item of live.values()) item.dispose()
    live.clear()
  }}
}
