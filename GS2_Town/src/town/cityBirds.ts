import * as T from 'three'
import type {TownArt} from './art.ts'
import type {MapData} from './map.ts'
import {Paint,type V} from './paint.ts'
import {gradeX,gradeZ,riseAt} from './terrain.ts'
import {advanceFlock,gatheringPlaces,pigeonPose} from './cityFlock.ts'

const silver=0xb8c5d2,slate=0x526079,ink=0x333953,feet=0xd96b68

// 부리 쪽이 +Z. 가슴의 청록색 띠와 흰 콧등, 꼬리 끝의 검은 띠로 먼 곳에서도 형태가 읽힌다.
export function pigeon(){
  const body=new Paint(),head=new Paint(),leg=new Paint()
  body.ellipsoid(0,0,-.024,.117,.113,.188,silver,9,5)
  body.ellipsoid(0,-.014,.062,.107,.106,.124,0xd6dae4,7,4)
  body.ellipsoid(0,.037,.088,.094,.108,.098,slate,7,4)
  body.ellipsoid(0,.063,.106,.092,.073,.086,0x447f81,7,3)
  body.ellipsoid(0,.093,.121,.078,.052,.072,0x776192,7,3)
  for(let i=-2;i<=2;i++){
    const at=(t:number,d:number):V=>[.018*i+t*.017*i+d,.02+.021*t-.002*i*i,-.144-.17*t+.005*i*i]
    body.quad(at(0,-.023),at(.76,-.021),at(.76,.021),at(0,.023),i%2?slate:0x717e93)
    body.quad(at(.76,-.021),at(1,-.016),at(1,.016),at(.76,.021),ink)
  }
  head.ellipsoid(0,.005,.005,.082,.086,.089,slate,9,5)
  head.ellipsoid(0,.031,.004,.079,.064,.084,0x697c96,7,4)
  head.rod([0,-.004,.062],[0,-.024,.153],.031,0x303449,5,.005,false)
  head.ellipsoid(0,.008,.09,.025,.013,.022,0xfff8e4,5,2)
  for(const s of [-1,1]){
    head.ellipsoid(s*.068,.016,.043,.019,.021,.021,0xfeb143,5,2)
    head.ellipsoid(s*.077,.016,.048,.014,.014,.014,0x191d2f,4,2)
    head.ellipsoid(s*.086,.022,.053,.005,.005,.005,0xffffff,3,2)
  }
  leg.rod([0,.104,0],[0,.017,-.019],.012,feet,6,.008)
  for(const dx of [-.029,0,.029])leg.rod([0,.016,-.019],[dx,.009,dx?.032:.047],.008,feet,4,.004)
  leg.rod([0,.016,-.019],[0,.01,-.048],.007,feet,4,.004)
  return [body.build(),head.build(),leg.build()]
}

function wing(s:number){
  const shoulder=new Paint(),hand=new Paint()
  const edge=(x:number,z:number,y=0):V=>[s*x,y,z]
  shoulder.ellipsoid(s*.075,.004,-.021,.117,.038,.075,0xb4becc,10,5)
  for(let i=0;i<6;i++){
    const x=.032*i,z=-.119+.006*Math.cos(i*1.83)
    shoulder.quad(edge(x-.023,-.018),edge(x-.014,z),edge(x+.014,z-.008),edge(x+.022,-.017),i%2?0x8493a9:0xa7b4c8)
  }
  for(const x of [.092,.141])shoulder.rod(edge(x,.026,.021),edge(x+.019,-.101,.022),.009,ink,5,.013)
  // 손목부터 뻗는 첫째날개깃은 길이가 서로 다르고 쉴 때는 꼬리 쪽으로 포개진다.
  for(let i=0;i<7;i++){
    const z=.041-.028*i,len=.25-.0046*(i-1)**2
    const base=edge(-.026,z,.006),tip=edge(len,z-.062,-.014)
    const near=edge(len*.74,z-.022,.009),far=edge(len*.71,z-.081,-.004)
    hand.quad(base,near,tip,far,i<2?ink:slate)
    hand.tri(base,far,edge(-.024,z-.046),0x7c8b9d)
    hand.tri(base,near,edge(-.025,z+.018),i%2?0xd1dbe0:0x99a7b8)
  }
  return [shoulder.build(),hand.build()]
}

export function cityBirds(art:TownArt,data:MapData){
  const groups=gatheringPlaces(data,art.walk,art.shelters)
  if(!groups.length)return
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const material=art.occluder(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  const shade=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 vOffset;
      varying float contact;
      void main(){
        vOffset=uv-.5;
        contact=instanceMatrix[1].y;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vOffset;
      varying float contact;
      void main(){
        float r=dot(vOffset,vOffset);
        gl_FragColor=vec4(.063,.106,.16,contact*(1.-smoothstep(.008,.25,r)));
      }`
  })
  const capacity=6
  const parts:T.InstancedMesh[]=[]
  function batch(g:T.BufferGeometry,name:string,count=capacity,m:T.Material=material){
    const mesh=new T.InstancedMesh(g,m,count)
    mesh.name='동네 비둘기 · '+name
    mesh.visible=false;mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    parts.push(mesh)
    art.root.add(mesh)
    return mesh
  }
  const [body,head,foot]=pigeon()
  const trunk=batch(body,'몸'),face=batch(head,'머리'),feet=batch(foot,'발',capacity*2)
  const wings=[-1,1].map(s=>{
    const [a,b]=wing(s)
    return {s,arm:batch(a,'날개'),tip:batch(b,'깃 끝')}
  })
  const shadow=batch(new T.PlaneGeometry(.48,.69).rotateX(-Math.PI/2),'발밑',capacity,shade)
  const pose=new T.Object3D(),joint=new T.Object3D(),arm=new T.Matrix4(),matrix=new T.Matrix4()
  const tint=new T.Color(),bounds=new T.Sphere(undefined,1.2)
  function put(mesh:T.InstancedMesh,m:T.Matrix4){
    mesh.setColorAt(mesh.count,tint)
    mesh.setMatrixAt(mesh.count++,m)
  }
  let last=0
  art.animators.push((t,p)=>{
    const sky=art.sun?.sky,range=art.range,frame=art.inspection
    const dt=Math.min(.09,Math.max(0,t-last))
    last=t
    for(const mesh of parts){mesh.visible=false;mesh.count=0}
    if(range>4.25||sky?.rain||sky?.snow||(sky?.dark??0)>.72)return
    const radius=Math.min(45,range*17)
    for(const group of groups){
      if(Math.hypot(group.x-p.x,group.z-p.z)>radius+9)continue
      if(!reduced.matches)advanceFlock(group,dt,!frame&&range===1?p:undefined)
      else for(const b of group.birds)if(b.action!=='feed'){
        if(b.action==='fly'){b.x=b.to.x;b.z=b.to.z}
        b.action='feed';b.age=0
      }
      for(const b of group.birds){
        if(trunk.count===capacity||Math.hypot(b.x-p.x,b.z-p.z)>radius)continue
        const x=b.x,z=b.z,y=riseAt(x,z)
        bounds.center.set(x,y+.74,z)
        if(frame&&!frame.intersectsSphere(bounds))continue
        const q=pigeonPose(b),k=b.size,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
        const floor=y-.022,hover=floor+q.lift
        tint.setHex(b.seed<1.8?0xfbdcbd:b.seed<3.7?0xceddf3:0xfffbef)
        pose.position.set(x,hover+k*(.18-q.squat+.009*Math.abs(q.stride)),z)
        pose.rotation.set(q.tilt,b.yaw,q.bank,'YXZ')
        pose.scale.setScalar(k);pose.updateMatrix()
        put(trunk,pose.matrix)
        joint.position.set(0,.136-.112*q.dip-.055*q.open,.122+.021*q.dip+.062*q.open+.018*q.stride)
        joint.rotation.set(1.06*q.dip-q.tilt*.27,q.look,0,'YXZ')
        joint.updateMatrix()
        put(face,matrix.multiplyMatrices(pose.matrix,joint.matrix))
        for(const w of wings){
          const side=w.s,fold=1-q.open
          joint.position.set(side*.087,.048,.081)
          joint.rotation.set(-fold*1.58,side*fold*1.47,side*(q.beat-.135*fold),'YZX')
          joint.updateMatrix()
          arm.multiplyMatrices(pose.matrix,joint.matrix)
          put(w.arm,arm)
          joint.position.set(side*.163,0,0)
          joint.rotation.set(0,side*.14*q.open,side*(q.wrist+.064*fold),'YZX')
          joint.scale.z=.44+.56*q.open
          joint.updateMatrix()
          put(w.tip,matrix.multiplyMatrices(arm,joint.matrix))
          const stride=q.stride*side,u=side*.043*k,v=k*(stride*.066-.074*q.open)
          joint.position.set(x+c*u+s*v,hover+k*(Math.max(0,stride)*.033+.071*q.open),z-s*u+c*v)
          joint.rotation.set(q.open*.82,b.yaw,0,'YXZ')
          joint.scale.setScalar(k);joint.updateMatrix()
          put(feet,joint.matrix)
          joint.scale.setScalar(1)
        }
        // 지면 경사에 맞춘 그림자를 이륙할 때 조금씩 작고 옅게 만든다.
        const a=k*(1-.19*q.lift),gx=gradeX(x,z),gz=gradeZ(x,z)
        matrix.set(a*c,0,a*s,x,a*(c*gx-s*gz),.45/(1+2.8*q.lift),a*(s*gx+c*gz),y+.009,-a*s,0,a*c,z,0,0,0,1)
        shadow.setMatrixAt(shadow.count++,matrix)
      }
    }
    for(const mesh of parts)if(mesh.count){
      mesh.visible=true
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  })
}
