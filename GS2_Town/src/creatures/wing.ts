import type { Bone } from 'three'
import { type Toy, type V, type Frame, cream, gold, metal, plastic, paper, felt, pi } from './rig.ts'

const blue='#304270',jade='#087777',sky='#4bd0be',brick='#e84544'

function leaf(t:Toy,wing:Bone,s:number,i:number){
  const page=t.joint('책장',wing,s*.046,.012,.019+.037*i)
  // 제본에서 멀어질수록 가볍게 말리는 종이. 그림과 목차 탭도 같은 면을 따라간다.
  const w=.953-.076*i,h=.624-i*.023,d=.0115
  const pos=(u:number,v:number,dz=0):V=>{
    const round=.061*Math.pow(Math.abs(2*v-1),9)*u**9
    const x=s*(w*u-round)
    const y=(v-.5)*h*(1-.062*u)+.035*u*u+.006*Math.sin(pi*u)
    const z=.058*Math.sin(pi*u)+.109*(.714-v)*u**3+.009*u*i+dz
    return [x,y,z]
  }
  const colour=[cream,'#ffe1a1','#fff2cc','#fff9e9'][i]
  t.material=paper
  t.surface(colour,12,6,(u,v)=>pos(s>0?u:1-u,v,d))
  t.surface('#eac07d',12,6,(u,v)=>pos(s>0?1-u:u,v,-d))
  t.surface('#ca8e52',6,1,(u,v)=>pos(1,s>0?u:1-u,(v-.5)*d*2))
  for(const k of [0,1]){
    t.surface('#dfad69',12,1,(u,v)=>pos((s===1)===(k===0)?u:1-u,k,(v-.5)*d*2))
  }
  if(i===3){
    const line=(c:string,a:number,b:number,v:number,r:number)=>{
      t.tube(c,Array.from({length:7},(_,j)=>pos(a+(b-a)*j/6,v,d+.001)),r,paper,9,5)
    }
    line(jade,.221,.668,.81,.018)
    for(let j=0;j<4;j++)line('#ba864b',.207,[.764,.629,.769,.476][j],.649-j*.113,.008)
    line('#edb545',.272,.732,.147,.006)
    const star=pos(.814,.797,d+.018)
    t.material=metal
    t.star(gold,...star,.044,1)
  }else{
    const v=[.844,.562,.321][i],tab=t.joint('책갈피',page,...pos(1,v,-.011))
    tab.rotation.z=s*.082
    t.ball([brick,'#efa93b',sky][i],[0,0,0],[.074,.056,.011],felt,.414,10,6)
    t.ball(cream,[s*.042,.004,0],[.009,.024,.012],paper,.593,8,4)
  }
  return {page,i}
}

export function bookWing(t:Toy,body:Bone,s:number){
  const wing=t.joint('책 날개',body,s*.386,.277,-.061)
  t.ball(jade,[s*.508,0,-.041],[.531,.351,.059],felt,.319,20,12)
  const cover=t.joint('날개 표지',wing,s*.552,0,-.1)
  cover.rotation.y=pi
  const outline:V[]=[]
  for(const k of [1,-1]){
    outline.push([k*.379,.284*k,-.007],[k*.434,.249*k,-.007],[k*.443,0,-.007],[k*.434,-.249*k,-.007],[k*.379,-.284*k,-.007],[0,-.288*k,.001])
  }
  t.tube(gold,[...outline,outline[0]],.011,metal,48,6)
  t.badge(0,0,.006,.132)
  for(const k of [1,-1]){
    t.tube(cream,[[k*.15,0,0],[k*.271,0,-.002],[k*.333,0,-.003]],.007,paper,7,6)
    for(const j of [1,-1]){
      t.tube(gold,[[k*.294,j*.276,-.007],[k*.335,j*.189,-.003],[k*.436,j*.155,-.007]],.009,metal,9,6)
      t.material=metal
      t.star(gold,.366*k,.217*j,.002,.026,1)
    }
  }
  const pages=Array.from({length:4},(_,i)=>leaf(t,wing,s,i))
  t.at(wing)
  t.ball(blue,[s*.064,.007,.046],[.094,.372,.139],felt,.662,16,10)
  for(const j of [-1,0,1])t.ball(gold,[s*.064,.248*j,.046],[.098,.024,.143],metal,.742,14,6)
  t.ball(sky,[s*.064,.008,.18],[.018,.162,.007],plastic,.441,10,6)
  return (f:Frame)=>{
    const open=Math.min(1,f.wind+f.rush)
    // 디딘 발 쪽으로 기울어도 아래쪽 모서리가 바닥에 닿지 않도록 날개를 들어 준다.
    wing.position.y=.277+.063*f.walk+.042*f.hit
    wing.rotation.set(.108*f.breath,s*(.292-.165*open-.43*f.fire),s*(-.709+.955*open-.408*f.fire+.051*f.breath),'YXZ')
    for(const {page,i} of pages){
      const flick=.128*Math.sin(f.t*9+i)*f.fire
      page.rotation.set(.019*i*open,s*(-.019*i-.101*i*open),s*(.046*i+.127*i*open+flick))
    }
  }
}
