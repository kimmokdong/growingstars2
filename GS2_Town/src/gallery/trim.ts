import { Group } from 'three'
import { art, panel, Parts, text, type V, type Brush } from '../school/craft.ts'
import type { Collection } from './layout.ts'

export const brass=0xd69638, gold=0xffcf68, linen=0xfff6de, ink=0x214748, mint=0x69b6a3
export const teal=0x217667, pale=0xffe7b1, maple=0xe8ae72, edge=0xad6844, walnut=0x764630
export const palette=[0xee7c54,0x5298b4,0xf5b44d,0x55a893,0x8c80b7,0xe6758e]
export const quarter=Math.PI/2
export type Display = {
  root:Group
  update:(collection:Collection)=>void
  tick?:(t:number,near:boolean)=>void
  dispose?:()=>void
}

export function painted(root:Group,p:Parts,name:string,cast=false) {
  const m=p.mesh(root,name,cast)
  m.material.side=0
  return m
}

export function round(ctx:Brush,x:number,y:number,w:number,h:number,r:number,color:string) {
  ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()
}
export function star(ctx:Brush,x:number,y:number,r:number,color:string) {
  ctx.fillStyle=color;ctx.beginPath()
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5, d=r*(i%2?.49:1)
    ctx.lineTo(x+d*Math.sin(a),y-d*Math.cos(a))
  }
  ctx.closePath();ctx.fill()
}
export function emblem(p:Parts,pos:V,r:number,face=0xffcf4e,side=0xe18d2e) {
  const [x,y,z]=pos
  const rim=(i:number,front:boolean):V=>{
    const a=Math.PI*i/5, d=r*(i%2?.49:1)
    return [x+d*Math.sin(a),y+d*Math.cos(a),z+(front?1:-1)*r*.129]
  }
  for (let i=0;i<10;i++) {
    const a=rim(i,true),b=rim(i+1,true),c=rim(i,false),d=rim(i+1,false)
    p.face(face,[x,y,z+r*.42],b,a)
    p.face(side,a,b,d,c)
    p.face(side,[x,y,z-r*.14],c,d)
  }
}

export function signboard(root:Group,p:Parts,at:V,width:number,name:string,color='#175c58',h=.357) {
  const [x,y,z]=at
  const w=Math.round(128*width/h)
  p.box(edge,[x,y,z-.04],[width+.093,h+.096,.09],'wood')
  p.box(gold,[x,y,z+.005],[width+.040,h+.039,.019],'metal')
  const tex=art(w,128,c=>{
    c.fillStyle=color;c.fillRect(0,0,w,128)
    star(c,53,65,20,'#ffda76');star(c,w-53,65,20,'#ffda76')
    text(c,name,w/2,69,79,'#fff5d7',w-172)
  })
  panel(root,name,[x,y,z+.017],[width,h],tex)
}

// 전시대 다섯 곳에서 안내판을 한 번 만들고 공개작이 달라질 때 글자만 다시 찍는다.
export function caption(root:Group,p:Parts,at:V,width:number,heading:string,h=.26) {
  const [x,y,z]=at, w=Math.round(128*width/h)
  p.box(brass,[x,y,z-.015],[width+.036,h+.036,.042],'metal')
  const map=art(w,128,()=>{})
  panel(root,heading+' · 작품 안내',[x,y,z+.009],[width,h],map)
  let previous=''
  return (message:string) => {
    if(previous===message||!map)return
    previous=message
    const c=(map.image as HTMLCanvasElement).getContext('2d')!
    c.fillStyle='#fff4d8';c.fillRect(0,0,w,128)
    round(c,29,33,7,62,3.5,'#e4af45')
    round(c,w-36,33,7,62,3.5,'#e4af45')
    text(c,message,w/2,67,64,'#214846',w-114)
    map.needsUpdate=true
  }
}

export function cabinet(p:Parts,w:number,d:number,top:number,c=teal,drawers=3) {
  for(const s of [-1,1]) for(const front of [-1,1]){
    const a:V=[s*(w/2-.206),.115,front*(d/2-.162)]
    p.box(walnut,a,[.129,.23,.131],'wood')
    p.box(brass,[a[0],.043,a[2]],[.139,.075,.142],'metal')
  }
  p.slab(c,ink,[0,.206,0],[w-.13,.105,d-.088],.052,'wood')
  p.slab(c,c,[0,top/2+.058,0],[w-.122,top-.289,d-.125],.046,'wood')
  const dw=(w-.259)/drawers
  for (let i=0;i<drawers;i++) {
    const x=(i-(drawers-1)/2)*dw,b=(d-.125)/2
    p.box(ink,[x,top*.544+.027,b],[dw-.011,top-.369,.046],'wood')
    p.box(c,[x,top*.544+.027,b+.025],[dw-.067,top-.427,.031],'wood')
    p.box(maple,[x,top-.235,b+.042],[dw*.69,.026,.016],'wood')
    p.post(brass,[x,.302,b+.069],.037,.074,10,[quarter,0,0])
    p.orb(gold,[x,.302,b+.097],[.058,.047,.025])
  }
  p.slab(edge,walnut,[0,top-.092,0],[w-.041,.084,d-.045],.059,'wood')
  p.slab(0xffda98,edge,[0,top-.045,0],[w,.09,d],.081,'wood')
}
export function folios(p:Parts,x:number,y:number,z:number,n:number,height=.389) {
  for (let i=0;i<n;i++) {
    const w=.066+.022*((i+3)%3)/3, h=height*(.782+.198*((i*13)%7)/6)
    const u=x+(i-(n-1)*.5)*.083
    p.box(palette[(i+1)%6],[u,y+h/2,z],[w,h,.239])
    p.box(linen,[u,y+h/2+.005,z-.011],[w-.011,h-.005,.219])
    p.box(pale,[u,y+h*.72,z+.12],[w*.82,.039,.007])
    p.box(ink,[u,y+h*.242,z+.12],[w*.74,.012,.008])
  }
}
export function ledge(p:Parts,x:number,y:number,z:number,w:number,d:number) {
  p.slab(0xffdc9c,edge,[x,y,z],[w,.081,d],.021,'wood')
  p.box(0xffe6ba,[x,y+.015,z+d*.5],[w-.064,.019,.014])
}
export function lantern(p:Parts,x:number,y:number,z:number,l:number) {
  p.post(ink,[x,y-l/2,z],.014,l)
  p.post(brass,[x,y-l,z],.068,.147,10)
  p.orb(0xffdf9a,[x,y-l-.071,z],[.173,.115,.173])
  p.orb(0xfffed4,[x,y-l-.113,z],[.125,.119,.122])
  p.post(edge,[x,y-l-.103,z],.19,.031,16)
}
