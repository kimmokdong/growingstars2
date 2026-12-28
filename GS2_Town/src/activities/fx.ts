import * as T from 'three'
import {Painted,mesh,ring,flat,groundShade,clamp,tau} from './art'
import type {Point} from '../town'
import {drawing} from './course-art'

export type Phase='watch'|'approach'|'signal'|'rush'|'rest'|'defeated'
export type Animation={phase:Phase;beat:number;hit:number;hp:number;time:number;speed:number}
export const alertWidth=.645
export function paperTrouble(){
 const root=new T.Group(),body=new T.Group(),shell=new T.Group(),eyes=new T.Group()
 root.name='구깃이';root.add(body);body.add(shell,eyes)
 const shade=mesh(root,new T.PlaneGeometry(1.12,.89).rotateX(-Math.PI*.5),groundShade(),0,.029)
 const g=new T.IcosahedronGeometry(.443,1)
 const attr=g.getAttribute('position'),n=new T.Vector3()
 const light=['#f5f3ff','#f8f0ff','#b8b3de','#dad5ed','#ebe2ff','#fffdf6','#cbc4eb']
 const colors=new Float32Array(attr.count*3)
 for(let i=0;i<attr.count;i++){
   n.fromBufferAttribute(attr,i)
   const r=1+.082*Math.sin(n.x*43+n.y*9.2+n.z*13.7)+.076*Math.cos(n.x*25.1+n.z*37.1)
   attr.setXYZ(i,n.x*r,n.y*r*.955,n.z*r*.97)
   new T.Color(light[(Math.floor(i/3)*11+3)%light.length]).toArray(colors,i*3)
 }
 g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeVertexNormals()
 const sheet=mesh(shell,g,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}))
 const folds=new Painted()
 const flap=(pos:number[],color:string)=>{
   const ge=new T.BufferGeometry()
   ge.setAttribute('position',new T.Float32BufferAttribute(pos,3));ge.computeVertexNormals()
   folds.add(ge,color)
 }
 for(const s of [-1,1]){
   flap([s*.18,.22,.07,s*.39,.19,.11,s*.46,.55,-.11],'#edeaff')
   flap([s*.33,.21,-.23,s*.16,.25,.045,s*.46,.55,-.11],'#a398cb')
   flap([s*.47,-.04,-.205,s*.314,0,.24,s*.578,.11,.05],'#c1addd')
   flap([s*.405,.13,.07,s*.314,0,.24,s*.578,.11,.05],'#f2eeff')
   flap([s*.055,.145,.38,s*.248,.083,.314,s*.319,.243,.24],'#a39bc8')
   folds.box('#897aba',s*.15,.263,.289,.132,.016,.031,s*.3,.39*s)
   folds.oval('#594968',s*.178,-.353,.14,.147,.12,.147,.11*s,0,7)
 }
 folds.build(shell)
 const p=new Painted()
 for(const d of [-1,1]){
   p.oval('#392f55',.151*d,.019,.39,.118,.128,.065,.15*d,d*.35,10)
   p.oval('#ffad6a',.157*d,.005,.447,.057,.064,.021,.15*d,d*.35)
   p.oval('#ffffec',.15*d,.018,.463,.025,.027,.01)
   p.box('#372955',.139*d,.123,.421,.243,.052,.078,.34*d,.35*d)
   p.oval('#e891a3',.247*d,-.091,.339,.049,.018,.016,0,d*.6)
   p.box('#483465',d*.05,-.12,.414,.108,.027,.026,0,-.46*d)
 }
 p.build(eyes,true)
 const surprise=new Painted().box('#9b3824',0,.764,0,.121,.308,.109).box('#ffec84',0,.78,.02,.087,.283,.13).oval('#ffd13a',0,.53,0,.068,.068,.068).build(body,true)
 const stars=new Painted()
 for(let i=0;i<3;i++){
  const a=i*tau/3
  stars.add(new T.OctahedronGeometry(.083),'#ffd83f',Math.sin(a)*.33,.526+Math.cos(a)*.02,Math.cos(a)*.33)
 }
 const dizziness=stars.build(body,true)
 function pose(p:Animation){
   const {time,beat:b,phase,hit}=p
   const walk=phase==='approach',guard=phase==='signal',jump=phase==='rush',stun=phase==='rest'
   const step=.5+.5*Math.sin(time*(walk?13.4:5.8))
   body.position.y=.48+step*(walk?.121:.035)+(jump?.07:0)-(guard?.09*b:stun?.048:0)+hit*.072
   body.rotation.z=walk?.113*Math.sin(time*6.7):stun?.142*Math.sin(time*16):.03*Math.sin(time*3.6)
   body.rotation.x=jump?.26:guard?-.21-.14*b:stun?.15*(1-b)-.13:-.198
   const squish=(guard?.23*b:stun?.131:0)+hit*.18
   body.scale.set(1+squish*.53,1-squish,jump?1.23:1)
   if(phase==='defeated'){body.scale.multiplyScalar(Math.max(0,1-b*b));body.rotation.z=b*2.15;body.position.y+=Math.sin(b*Math.PI)*.47}
   shell.rotation.x=jump?b*tau:0
   shell.rotation.z=guard?Math.sin(time*54)*.033:0
   sheet.material.emissive.setRGB(hit*.84,hit*.6,hit*.36)
   eyes.scale.y=!guard&&!stun&&Math.sin(time*1.82)>.992?.07:1
   eyes.visible=!jump
   surprise.visible=guard
   dizziness.visible=stun;dizziness.rotation.y=time*4.4
   shade.visible=phase!=='defeated'
 }
 return {root,pose}
}
export function warningTexture(){
 return drawing(256,768,c=>{
   c.fillStyle='#f96441a8';c.fillRect(0,0,256,768)
   c.strokeStyle='#8b241b';c.lineWidth=13;c.strokeRect(6,5,244,758)
   c.strokeStyle='#ffeda2';c.lineWidth=5;c.strokeRect(8,7,240,754)
   for(let k=0;k<5;k++){
    c.lineWidth=34;c.strokeStyle=k===4?'#fff9cf':'#fff6bfcb'
    const y=89+k*138
    c.beginPath();c.moveTo(48,y-38);c.lineTo(128,y+12);c.lineTo(208,y-38);c.stroke()
   }
 })
}
export function telegraph(parent:T.Group){
 const root=new T.Group();parent.add(root)
 // 위치를 확정한 순간의 사각형을 계속 사용한다. 가로 폭은 실제로 부딪히는 반경과 같다.
 const g=new T.PlaneGeometry(alertWidth*2,1).rotateX(-Math.PI*.5).translate(0,0,.5)
 const floor=mesh(root,g,new T.MeshBasicMaterial({map:warningTexture(),transparent:true,depthWrite:false,opacity:.94}),0,.072)
 const charge=mesh(root,new T.PlaneGeometry(alertWidth*1.78,1).rotateX(-Math.PI*.5).translate(0,0,.5),flat('#ff6540',.28),0,.078)
 floor.renderOrder=4;charge.renderOrder=5;root.visible=false
 return {root,show:(p:Point,yaw:number,len:number)=>{
    root.visible=true;root.position.set(p.x,0,p.z);root.scale.z=len;root.rotation.y=yaw
   },tick:(beat:number)=>{
    charge.scale.z=clamp(beat)
    charge.material.opacity=.17+beat*.28
    floor.material.opacity=.85+.15*Math.sin(beat*Math.PI*6)
   }}
}
// 24개 이하의 실제 손끝 위치로 두께가 줄어드는 띠를 만든다. 정지 시에는 외곽 효과가 스스로 사라진다.
export class Ribbon{
 root=new T.Group()
 private values:{a:T.Vector3;b:T.Vector3;t:number}[]=[]
 private g=new T.BufferGeometry()
 private xyz=new T.BufferAttribute(new Float32Array(24*6),3)
 private rgba=new T.BufferAttribute(new Float32Array(24*8),4)
 private obj:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
 private middle=new T.Vector3()
 private last=new T.Vector3()
 constructor(){
   const idx:number[]=[]
   for(let j=0;j<46;j+=2)idx.push(j,j+1,j+2,j+1,j+3,j+2)
   this.g.setAttribute('position',this.xyz);this.g.setAttribute('color',this.rgba);this.g.setIndex(idx);this.g.setDrawRange(0,0)
   this.obj=mesh(this.root,this.g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}))
   this.obj.frustumCulled=false;this.obj.renderOrder=8
 }
 clear(){this.values.length=0;this.g.setDrawRange(0,0)}
 sample(t:number,h:Point,tip:T.Object3D|undefined,ruler:boolean,spell:boolean){
   const a=this.values
   if(tip){
    tip.getWorldPosition(this.last)
    if(!a.length||a.at(-1)!.b.distanceToSquared(this.last)>.00005){
      this.middle.set(h.x,.67,h.z).lerp(this.last,spell?.35:ruler?.49:.6)
      a.push({a:this.middle.clone(),b:this.last.clone(),t})
    }
   }
   const duration=spell?.213:.157
   while(a.length>24||a.length&&a[0].t<t-duration)a.shift()
   const len=a.length
   if(len<2){this.g.setDrawRange(0,0);return}
   const inner=new T.Color(spell?'#17dcab':ruler?'#156cdb':'#ff7720')
   const outer=new T.Color(spell?'#fffee6':ruler?'#d7fcff':'#fff7ad')
   for(let i=0;i<len;i++){
    const q=a[i],f=clamp(1-(t-q.t)/duration)
    this.middle.copy(q.b).lerp(q.a,f)
    this.xyz.setXYZ(i*2,this.middle.x,this.middle.y,this.middle.z)
    this.xyz.setXYZ(i*2+1,q.b.x,q.b.y,q.b.z)
    this.rgba.setXYZW(i*2,inner.r,inner.g,inner.b,Math.sqrt(f)*.57)
    this.rgba.setXYZW(i*2+1,outer.r,outer.g,outer.b,Math.sqrt(f)*.99)
   }
   this.g.setDrawRange(0,6*(len-1));this.rgba.needsUpdate=this.xyz.needsUpdate=true
 }
}
export class StarWave{
 root=new T.Group()
 private field=ring(this.root,1,.073,'#ffe991',0,.101,0,.97)
 private edge=ring(this.root,.785,.023,'#fffdec',0,.12,0,.76)
 private shine:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>
 private wisps:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]=[]
 constructor(){
  const art=drawing(384,384,c=>{
   const glow=c.createRadialGradient(192,192,17,192,192,190)
   glow.addColorStop(0,'#fffaca70');glow.addColorStop(.54,'#69faca11');glow.addColorStop(.93,'#5ff6f4ae');glow.addColorStop(1,'#faffeb00')
   c.fillStyle=glow;c.fillRect(0,0,384,384)
   c.strokeStyle='#eeffffc9';c.lineWidth=3;c.beginPath()
   for(let i=0;i<=10;i++){
    const a=i*Math.PI/5,r=i%2?62:142
    c.lineTo(192+Math.sin(a)*r,192+Math.cos(a)*r)
   }
   c.closePath();c.stroke()
   for(let i=0;i<10;i++){
     const a=i*tau/10
     c.save();c.translate(192+Math.cos(a)*168,192+Math.sin(a)*168);c.rotate(a)
     c.beginPath();c.moveTo(13,0);c.lineTo(0,6);c.lineTo(-13,0);c.lineTo(0,-6);c.closePath();c.fillStyle='#fff4a7';c.fill();c.restore()
   }
  })
  this.shine=mesh(this.root,new T.PlaneGeometry(2,2).rotateX(-Math.PI*.5),new T.MeshBasicMaterial({map:art,transparent:true,depthWrite:false}),0,.123,0)
  for(let k=0;k<6;k++){
   const xyz=[],idx=[]
   for(let i=0;i<=24;i++){
    const a=i/24,u=k*tau/6+a*1.49,h=.178+Math.pow(a,2)*.82
    const r=(1-.23*a)*(k%2?.89:1)
    xyz.push(Math.cos(u)*r,h,Math.sin(u)*r,Math.cos(u)*(r-.041),h+.172*Math.sin(a*Math.PI),Math.sin(u)*(r-.041))
    const n=i*2
    if(i<24)idx.push(n,n+1,n+2,n+1,n+3,n+2)
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx)
   this.wisps.push(mesh(this.root,g,flat(k%2?'#9ef9da':'#fffddf',.97)))
  }
  this.root.visible=false
 }
 tick(p:Point,u:number,max:number){
   const r=max*(.12+.88*Math.sin(Math.min(1,u/.554)*Math.PI*.5))
   this.root.visible=u>.08&&u<.94
   this.root.position.set(p.x,0,p.z)
   this.root.scale.set(r,.8+u*.61,r)
   this.root.rotation.y=-tau*1.19*u
   const f=clamp((.94-u)/.36)
   for(const m of [this.field,this.edge,this.shine,...this.wisps])m.material.opacity=f*.94
   return r
 }
}
