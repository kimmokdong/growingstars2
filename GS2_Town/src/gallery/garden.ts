import { Group } from 'three'
import { insect } from '../activities/art.ts'
import {createBug} from '../field/bugs/model.ts'
import {parseVariant,species} from '../field/shared/bugs.ts'
import { art,panel,Parts,release,tau,type V } from '../school/craft.ts'
import { cases,labels } from './layout.ts'
import { brass,cabinet,caption,ink,linen,maple,painted,quarter,signboard,teal,type Display } from './trim.ts'

function blossom(p:Parts,x:number,z:number,h:number,s:number,c:number) {
  p.rod(0x578748,[x,.817,z],[x,h,z],.018)
  for(const d of [-1,1]) p.foliage(d>0?0x599755:0x8cb344,[x+d*.08,h-.131,z],[.143,.035,.064],[0,d*.36,d*.68])
  for(let i=0;i<8;i++) {
    const a=tau*i/8
    p.orb(c,[x+.078*s*Math.sin(a),h,z+.079*s*Math.cos(a)],[.049*s,.039*s,.091*s],[0,a,0])
  }
  p.orb(0xffb433,[x,h+.026,z],[.067*s,.056*s,.069*s])
}
export function garden():Display {
  const root=new Group(),p=new Parts(),b=cases.life
  const live=new Map<0|1,ReturnType<typeof insect>>()
  const pins=new Map<string,ReturnType<typeof createBug>>()
  cabinet(p,b.w,b.d,.789,0x62824f)
  const back=art(640,330,c=>{
    const g=c.createLinearGradient(0,0,0,330)
    g.addColorStop(0,'#d8f0da');g.addColorStop(.66,'#fff0ad');g.addColorStop(1,'#b8d77a')
    c.fillStyle=g;c.fillRect(0,0,640,330)
    c.fillStyle='#ffcc68';c.beginPath();c.arc(529,86,52,0,Math.PI*2);c.fill()
    for (let j=0;j<2;j++) for(let i=0;i<6;i++) {
      c.fillStyle=!j?'#82b798':'#60a680'
      c.beginPath();c.arc(i*153-22,352+Math.sin(i*73+j)*62+j*94,187,Math.PI,tau);c.fill()
    }
  })
  panel(root,'나비집 안쪽 무늬',[0,1.526,-.558],[2.708,1.464],back)
  p.box(teal,[0,1.52,-.617],[2.809,1.518,.088],'wood')
  for(const s of [-1,1]) {
    p.box(0x295c47,[s*1.366,1.529,-.535],[.076,1.481,.092],'metal')
    p.box(maple,[s*1.365,.888,-.018],[.083,.187,1.166],'wood')
    for(const j of [-1,1]) {
      const z=j>0?.372:-.523
      p.rod(teal,[s*1.324,.852,z],[s*1.324,2.068,z],.027)
      let prev:V=[s*1.324,2.068,z]
      for(let k=1;k<=10;k++){
        const a=k*quarter/10
        const end:V=[s*1.324*Math.cos(a),2.068+.58*Math.sin(a),z]
        p.rod(brass,prev,end,.023);prev=end
        if(j>0&&k%4===0)p.rod(teal,[end[0],end[1],-.525],end,.016)
      }
    }
  }
  signboard(root,p,[0,2.619,.435],2.283,labels.life,'#416943')
  p.slab(0x81a853,0x546a45,[0,.874,-.042],[2.648,.139,.994],.075)
  for(let j=0;j<21;j++) {
    const a=j*1.77
    const x=.107*(j-10),z=-.281+.163*Math.sin(a),h=1.025+.093*Math.cos(j*2.89)
    p.foliage([0x8cbe60,0x43886b,0x639d5c][j%3],[x,h,z],[.135,.293,.106],[.26,a,Math.cos(a)*.6])
  }
  for (const [i,x] of [-1.052,-.806,-.598,-.187,.22,.578,.916,1.028].entries()) {
    blossom(p,x,.009+.168*Math.sin(i*2),1.161+.096*(1+Math.sin(i*3.64)),(i%3)?.772:1.164,[0xfffedf,0xffea89,0xf4a1a8][i%3])
  }
  // 열린 수첩과 실제 구멍을 낸 확대경. 손잡이가 마루 너머로 빠져나오지 않게 눕혀 둔다.
  p.slab(0x9f623d,0x643f30,[.532,.979,.34],[.713,.066,.436],.019,'wood')
  for(const s of [-1,1]) {
    p.slab(linen,0xdfb987,[.532+s*.169,1.024,.34],[.33,.035,.406],.012)
    for(let i=0;i<5;i++)p.box(0x71ada2,[.532+s*.169,1.043,.239+.064*i],[.28,.003,.005])
  }
  const rim:V=[-.617,1.031,.376]
  for(let j=0;j<21;j++) {
    const at=(a:number):V=>[rim[0]+Math.sin(a)*.142,rim[1],rim[2]+Math.cos(a)*.142]
    p.rod(ink,at(tau*j/21),at(tau*(j+1)/21),.015)
  }
  p.rod(brass,[-.739,1.023,.414],[-.862,1.01,.468],.029)
  p.rod(ink,[-.863,1.01,.468],[-1.143,1.01,.583],.045)
  const card=caption(root,p,[0,.534,b.d/2+.027],2.356,labels.life,.263)
  painted(root,p,'매화색 들꽃과 나비 온실')
  return {root,
    update({life,variants=[]}){
      for(const [kind,w] of live) if(!life.includes(kind)){release(w.root);live.delete(kind)}
      for(const kind of life) if(!live.has(kind)){
        const w=insect(kind);live.set(kind,w);root.add(w.root)
        w.root.name=kind?'하늘빛 날개나비':'햇살무늬 나비'
        w.root.scale.setScalar(.825)
      }
      for(const [key,model] of pins)if(!variants.includes(key)){model.dispose();pins.delete(key)}
      for(const [i,key] of variants.entries()){
        const bug=parseVariant(key)!
        const model=pins.get(key)??createBug(bug.species,bug.pattern,species[bug.species].mm)
        pins.set(key,model)
        root.add(model.root)
        model.root.position.set((i%6-2.5)*.413,1.15+Math.floor(i/6)*.34,.35)
        model.root.rotation.x=-.87
        model.root.scale.setScalar(.72)
        model.pose({t:0,mode:'rest'})
      }
      const names=[...life.map(k=>k?'하늘빛 날개나비':'햇살무늬 나비'),...[...pins.values()].map(m=>m.root.name)]
      card([...new Set(names)].join(' · ')||'동네에서 만난 곤충을 전시해요')
    },
    tick(t){
      for(const [kind,w] of live) {
        const a=t*.714+kind*2.21
        w.root.position.set((kind?.548:-.548)+.232*Math.cos(a),1.676+.129*Math.sin(a*1.69),.073+.237*Math.sin(a))
        w.root.rotation.set(.902+.118*Math.sin(2*a),-.442*Math.sin(a),.061*Math.cos(a),'YXZ')
        w.flap(.34+.399*Math.sin(11.71*t+kind)+.114*Math.cos(6.33*t))
      }
    },
  }
}
