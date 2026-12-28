import * as T from 'three'
import { disposeAll,groundShade,mesh,Painted,tau } from '../activities/art'
import { art,type Brush } from '../school/craft'
import { glow,seed } from '../school/surfaces'
import type { Specimen } from './models'

type Family=Specimen['family']
const paint={
  fish:{base:'#e1f4ec',edge:'#afdeda',tint:'#429fa6',pad:'#7dcaca',side:0x267585},
  wing:{base:'#f5f6cf',edge:'#d0e8c0',tint:'#93b35a',pad:'#add06a',side:0x558251},
  book:{base:'#fff4d7',edge:'#f5d39b',tint:'#d89947',pad:'#f3bb6b',side:0x996043},
}
function star(c:Brush,x:number,y:number,r:number) {
  c.beginPath()
  for(let i=0;i<8;i++) {
    const a=i*tau/8,d=i%2?r*.31:r
    c.lineTo(x+d*Math.sin(a),y+d*Math.cos(a)*1.15)
  }
  c.closePath();c.fill()
}
function paper(family:Family){
  const {base,edge,tint}=paint[family]
  return art(512,384,c=>{
    const rand=seed(7541)
    const g=c.createLinearGradient(0,0,75,384)
    g.addColorStop(0,base);g.addColorStop(.63,'#fffaf1');g.addColorStop(1,edge)
    c.fillStyle=g;c.fillRect(0,0,512,384)
    glow(c,246,108,246,261,'#fffefaec')
    for (let i=0;i<56;i++){
      const x=rand()*512,y=rand()*384
      c.fillStyle=i%2?'#ffffff94':tint+'2c'
      c.beginPath();c.arc(x,y,rand()*1.91+.47,0,tau);c.fill()
    }
    for(const [x,y,r] of [[54,128,7],[449,102,8],[399,52,3],[85,251,4],[473,252,4],[104,78,2.9]]){
      glow(c,x,y,r*3,r*3,'#fffef994')
      c.fillStyle=tint+'88'
      star(c,x,y,r)
    }
    if(family==='fish'){
      for(const [x,y,r] of [[48,212,13],[72,185,7],[456,198,14],[426,242,8],[466,166,6]]){
        c.lineWidth=1.7;c.strokeStyle='#77c8c667';c.beginPath();c.arc(x,y,r,0,tau);c.stroke()
        c.lineWidth=2.8;c.strokeStyle='#ffffffce';c.beginPath();c.arc(x,y,r*.71,3.7,4.54);c.stroke()
      }
    }
  })
}
// 얇은 단면은 한 메시로 합치고, 받침대의 간접광과 금박 눈금은 정적인 표면 한 장에 담는다.
function stand(group:T.Group,family:Family,r:number){
  const {side,pad}=paint[family]
  const rim=new Painted()
  for (const [top,bottom,y,height,color] of [
    [1,.947,-.108,.091,side],[1,.995,-.061,.022,0xf2b94e],[.983,1,-.028,.046,0xffeda5],
  ]){
    rim.add(new T.CylinderGeometry(top*r,bottom*r,height*r,64,1,true),color,0,y*r,0)
  }
  rim.build(group)
  const map=art(384,384,c=>{
    const g=c.createRadialGradient(194,191,64,192,192,192)
    g.addColorStop(0,'#fffbe2');g.addColorStop(.84,pad);g.addColorStop(1,'#fff2bd')
    c.fillStyle=g;c.fillRect(0,0,384,384)
    c.strokeStyle='#fffff4c9';c.lineWidth=2
    for(const rad of [161,183]){c.beginPath();c.arc(192,192,rad,0,tau);c.stroke()}
    c.fillStyle='#fffff2ec'
    for(let i=0;i<40;i++){
      const a=i*tau/40,x=192+Math.sin(a)*172,y=192+Math.cos(a)*172
      if(i%5===0)star(c,x,y,6.3)
      else{c.beginPath();c.arc(x,y,1.96,0,tau);c.fill()}
    }
  })
  const surface=mesh(group,new T.CircleGeometry(.986*r,64),new T.MeshBasicMaterial({map}),0,-.004*r,0)
  surface.rotation.x=-Math.PI/2
  const floor=mesh(group,new T.PlaneGeometry(r*2.9,r*2.67),groundShade(),0,-.16*r,.008)
  floor.rotation.x=-Math.PI/2
  floor.material.opacity=.66
}
export function studio(subject:Specimen){
  const scene=new T.Scene(),platform=new T.Group(),turntable=new T.Group()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,24)
  const key=new T.DirectionalLight(0xfff2d4,1.85),rim=new T.DirectionalLight(0xffebb5,1.04)
  key.position.set(-3,6,4.9)
  rim.position.set(3,4,-4.91)
  scene.add(new T.HemisphereLight(0xebf7ff,0xffddb5,1.68),key,rim,platform,turntable)
  const backdrop=paper(subject.family)
  scene.background=backdrop
  const r=subject.radius
  stand(platform,subject.family,r)
  const shade=mesh(platform,new T.PlaneGeometry(r*1.94,r*1.529),groundShade(),0,.006*r)
  shade.rotation.x=-Math.PI/2
  shade.material.opacity=subject.family==='book'?.96:.51
  turntable.add(subject.root)
  return {scene,camera,turntable,shade,dispose:()=>{
    subject.dispose()
    disposeAll(platform)
    backdrop?.dispose()
    scene.clear()
  }}
}
