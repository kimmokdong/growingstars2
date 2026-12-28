import { Group } from 'three'
import { makeCreature,creatureNames,type Kind } from '../creatures'
import { paperTrouble } from '../activities/fx.ts'
import { art,panel,Parts,release,text } from '../school/craft.ts'
import { glow } from '../school/surfaces.ts'
import { cases,labels } from './layout.ts'
import { cabinet,caption,gold,ink,ledge,painted,palette,round,signboard,star,type Display } from './trim.ts'

type Figure=Kind|'paper'
type Doll={root:Group;tick:(time:number)=>void;dispose:()=>void}
const slots:Figure[]=['ink','owl','ruler','eraser','paper','clip']
function spawn(kind:Figure):Doll {
  if(kind==='paper') {
    const toy=paperTrouble()
    return {root:toy.root,tick:time=>toy.pose({time,phase:'watch',speed:0,hit:0,beat:0,hp:1}),
      dispose:()=>release(toy.root)}
  }
  const toy=makeCreature(kind)
  return {root:toy.root,tick:time=>toy.pose({time,phase:'watch',hit:0,speed:0,progress:0}),dispose:toy.dispose}
}
export function shelf():Display {
  const root=new Group(),p=new Parts(),b=cases.battle
  const live=new Map<Figure,Doll>()
  cabinet(p,b.w,b.d,.716,0x62547a)
  p.box(ink,[0,1.796,-.466],[3.391,2.248,.131],'wood')
  p.box(0x574766,[0,1.779,-.376],[3.253,2.094,.071],'rail')
  // 실시간 광원 대신 선반의 뒷판 한 장에 여섯 개의 진열등을 그린다.
  const velvet=art(576,384,c=>{
    c.fillStyle='#3d324a';c.fillRect(0,0,576,384)
    for(const y of [96,263])for(const x of [103,288,473]){
      glow(c,x,y,127,143,'#e3b28a65')
      glow(c,x,y+49,74,52,'#31293f90')
      star(c,x-70,y-12,4,'#fff1bf4c')
      star(c,x+61,y+29,2.4,'#fee8ab4c')
    }
  })
  panel(root,'보랏빛 진열등',[0,1.779,-.337],[3.236,2.082],velvet)
  for(const d of [-1,1]){
    p.box(0xb2684f,[d*1.679,1.778,-.094],[.113,2.16,.819],'wood')
    p.box(0xf4c586,[d*1.669,1.778,.322],[.087,2.154,.058],'wood')
  }
  ledge(p,0,2.978,-.439,b.w,.182)
  signboard(root,p,[0,2.786,-.237],2.459,labels.battle,'#5c4873',.328)
  const say=caption(root,p,[0,.458,b.d/2+.013],2.75,labels.battle,.223)
  const tags=[0,1].map(row=>{
    const y=row?.815:1.729, z=row?.222:-.121, d=row?.61:.687
    ledge(p,0,y,z,3.328,d)
    const map=art(1152,84,()=>{})
    panel(root,'방해꾼 이름표',[0,y-.027,z+d/2+.014],[3.153,.187],map)
    for (let i=0;i<3;i++) {
      const x=(i-1)*1.049
      p.post(0x38394e,[x,y+.064,z],.301,.057,18)
      p.post(gold,[x,y+.098,z],.276,.016,18)
      p.post(palette[row*3+i],[x,y+.11,z],.249,.014,18)
    }
    return map
  })
  painted(root,p,'두 단 짜리 학용품 무대')
  let last='-'
  return {root,
    update({battle}){
      if(last===battle.join('|'))return
      last=battle.join('|')
      for(const [kind,toy] of live) if(!battle.includes(kind)){
        toy.root.removeFromParent();toy.dispose();live.delete(kind)
      }
      for(const kind of battle) if(!live.has(kind)){
        const idx=slots.indexOf(kind),toy=spawn(kind),row=idx>=3
        toy.root.position.set((idx%3-1)*1.049,(row?.815:1.729)+.117,row?.222:-.121)
        toy.root.rotation.y=-(idx%3-1)*.138
        toy.root.scale.setScalar(kind==='owl'?.404:kind==='paper'?.631:kind==='clip'?.548:.561)
        toy.tick(.37);live.set(kind,toy);root.add(toy.root)
      }
      for (const [i,map] of tags.entries()) {
        if (!map) continue
        const c=(map.image as HTMLCanvasElement).getContext('2d')!
        c.fillStyle='#5a4766';c.fillRect(0,0,1152,84)
        for(let j=0;j<3;j++){
          const kind=slots[i*3+j],shown=live.has(kind)
          round(c,j*384+14,9,356,66,17,shown?'#fff3d9':'#766382')
          text(c,shown?(kind==='paper'?'구깃이':creatureNames[kind]):'?',j*384+192,46,50,shown?'#49365b':'#fff3cb',308)
        }
        map.needsUpdate=true
      }
      say(battle.length?'어떤 학용품에서 태어났을까요?':'방해꾼 모형을 전시해 보세요')
    },
    tick(t,near){
      if (near) for(const [kind,toy] of live) toy.tick(t+slots.indexOf(kind)*.791)
    },
    dispose(){
      for(const toy of live.values()){toy.root.removeFromParent();toy.dispose()}
      live.clear()
    },
  }
}
