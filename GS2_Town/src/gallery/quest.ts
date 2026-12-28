import { Group } from 'three'
import { art,panel,Parts,release,tau,text } from '../school/craft.ts'
import { souvenir } from '../school/objects.ts'
import { bridge,beats } from '../activities/course-art.ts'
import { brass,cabinet,caption,edge,gold,ink,linen,maple,painted,palette,quarter,teal,type Display } from './trim.ts'
import { cases,labels } from './layout.ts'

const top=.754, scale=.17, offset=-.485
function playground(p:Parts) {
  // 8m 모험 공책의 출발·도착과 접이식 자 다리를 전시용 축척으로 연결한다.
  const x=(u:number)=>u*scale+offset,z=(v:number)=>v*scale
  p.slab(0x305170,0x25445d,[offset,top+.067,0],[1.43,.122,1.434],.052)
  for (const [a,b,w,d] of [[0,-.477,1.317,.357],[-.469,.469,.384,.395],[.473,.133,.332,1.029]]) {
    p.slab(linen,0xdbb17e,[a+offset,top+.144,b],[w,.051,d],.028)
    for(let j=0;j<Math.floor(d/.063);j++) p.box(0xafd9e2,[offset+a,top+.171,b-d/2+.049+j*.063],[w-.029,.004,.008])
  }
  for (let i=1;i<bridge.length;i++) {
    const a=bridge[i-1],b=bridge[i]
    const midX=x((a.x+b.x)/2),midZ=z((a.z+b.z)/2),h=top+.182
    const vertical=a.x===b.x
    p.box(0xffbe4a,[midX,h,midZ],[Math.abs(b.x-a.x)*scale+.113,.033,Math.abs(b.z-a.z)*scale+.113])
    for (let j=-2;j<=2;j++) {
      p.box(edge,[midX+(vertical?.031:.045*j),h+.019,midZ+(vertical?.046*j:.031)],vertical?[.046,.004,.007]:[.007,.004,.046])
    }
  }
  for(const [i,b] of beats.entries()){
    p.post(0xf39b2a,[x(b.x),top+.187,z(b.z)],.105,.026,16)
    p.post(i%2?0x67bb9c:0xffe38d,[x(b.x),top+.207,z(b.z)],.081,.017,16)
    p.post(linen,[x(b.x),top+.219,z(b.z)],.036,.012,8)
  }
  for(let i=0;i<9;i++) {
    const a=i*2.46
    p.orb(0x785494,[offset+.113+.064*Math.sin(a),top+.171,-.436+.104*Math.cos(a)],[.041,.014,.052])
  }
  p.box(0xfb8790,[offset-.041,top+.202,-.451],[.181,.068,.103],[0,.251,0])
  p.box(0xffdf9c,[offset-.082,top+.202,-.441],[.073,.072,.11],[0,.251,0])
  for (let i=0;i<7;i++) p.rod(0x91bed2,[offset-.66,top+.168,i*.17-.517],[offset-.737,top+.085,i*.17-.517],.017)
  for(const d of [-1,1]){
    const u=offset+d*.602
    p.post(brass,[u,top+.309,.556],.014,.276)
    p.orb(gold,[u,top+.457,.556],[.024,.024,.024])
    p.box(d<0?teal:0xe86943,[u+.053,top+.393,.555],[.11,.091,.018])
    p.box(linen,[u+.053,top+.393,.57],[.033,.033,.017],[0,0,.786])
  }
}
export function adventure():Display {
  const root=new Group(),p=new Parts(),b=cases.quest
  cabinet(p,b.w,b.d,top,0x386979,2)
  playground(p)
  p.slab(maple,edge,[.768,top+.041,0],[.923,.068,1.457],.059,'wood')
  p.slab(0x1b6059,ink,[.768,top+.073,0],[.87,.016,1.412],.038,'mat')
  const label=art(450,129,c=>{
    c.fillStyle='#215855';c.fillRect(0,0,450,129)
    text(c,labels.quest,225,73,62,'#fff3d7',372)
  })
  panel(root,labels.quest,[.768,top+.085,-.575],[.816,.235],label,[-quarter,0,0])
  for(let i=0;i<24;i++) {
    const x=.768+(i%4-1.5)*.198,z=-.273+Math.floor(i/4)*.163
    p.post(ink,[x,top+.087,z],.071,.011,12)
  }
  const say=caption(root,p,[0,.515,b.d/2+.013],2.236,labels.quest,.242)
  painted(root,p,'접이식 자 다리와 박자 발판',true)
  let last=-1,work:Group|undefined
  return {root,update({quest}){
    if(last===quest)return
    last=quest
    if (work) release(work)
    say(quest?'우리 반의 완주 배지':'모험을 마치고 배지를 전시해요')
    if(!quest)return
    work=new Group();root.add(work)
    const pins=new Parts()
    for(let i=0;i<quest;i++){
      const x=.768+(i%4-1.5)*.198,z=-.273+Math.floor(i/4)*.163
      pins.post(gold,[x,top+.105,z],.065,.03,14)
      pins.post(palette[(i+1)%6],[x,top+.123,z],.051,.014,12)
      for(let j=0;j<5;j++) {
        const a=j*tau/5
        pins.gem(0xffeca8,[x+.022*Math.sin(a),top+.136,z-.022*Math.cos(a)],[.011,.01,.024],[0,-a,0])
      }
    }
    painted(work,pins,'학급 완주 배지')
    const badge=souvenir('quest')
    badge.position.set(offset+.007,top+.156,.212)
    badge.scale.setScalar(1.481);work.add(badge)
  }}
}
