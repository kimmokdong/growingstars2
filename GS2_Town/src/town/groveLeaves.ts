import * as THREE from 'three'
import {random,TAU} from './map.ts'

export type GroveVertex={p:THREE.Vector3;n:THREE.Vector3;c:THREE.Vector3;u:number;v:number}
export type Face=(a:GroveVertex,b:GroveVertex,c:GroveVertex)=>void
const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
const {sin,cos}=Math

/** 그림자 → 안쪽 잎 → 햇빛을 받는 가장자리 잎 순으로 한 줄기씩 쌓는다.
 * 네 가지 크고 작은 다발이 잎맥과 수피·암석을 그리는 한 장의 지도에 들어간다. */
export function paintSprigs(c:CanvasRenderingContext2D){
  const rng=random(78412)
  const rgba=(r:number,g:number,b:number,a=1)=>'rgba('+[Math.floor(r),Math.floor(g),Math.floor(b),a]+')'
  c.clearRect(0,0,512,512)
  function blade(x:number,y:number,a:number,size:number,tone:number){
    c.save();c.translate(x,y);c.rotate(a)
    c.scale(size,size*(.73+rng()*.47))
    // 짧고 넓은 타원에 한쪽으로 기운 열린 끝을 둔다.
    c.beginPath();c.moveTo(-.3,.01)
    c.bezierCurveTo(-.06,-.36,.374,-.431,.643,-.233)
    c.quadraticCurveTo(.832,-.056,.574,.132)
    c.bezierCurveTo(.282,.347,-.129,.294,-.3,.01)
    c.fillStyle=rgba(tone*.536,tone*.622,tone*.697,.85);c.fill()
    c.translate(-.027,-.063)
    c.beginPath();c.moveTo(-.321,.017)
    c.bezierCurveTo(-.06,-.36,.372,-.406,.655,-.233)
    c.quadraticCurveTo(.824,-.073,.561,.131)
    c.bezierCurveTo(.254,.326,-.138,.288,-.321,.017)
    c.fillStyle=rgba(tone*1.075-13,tone,tone*.683+36);c.fill()
    c.beginPath();c.moveTo(-.3,0)
    c.bezierCurveTo(-.06,-.36,.37,-.406,.655,-.233)
    c.quadraticCurveTo(.72,-.163,.551,-.157)
    c.quadraticCurveTo(.071,-.068,-.3,.001)
    c.fillStyle=rgba(tone*1.183+9,tone*1.149,tone*.927,.94);c.fill()
    c.beginPath();c.moveTo(-.292,.017)
    c.quadraticCurveTo(.128,-.011,.529,-.153)
    c.strokeStyle=rgba(tone+50,tone+40,tone+13,.66);c.lineWidth=.034;c.stroke()
    c.restore()
  }
  for(let tile=0;tile<4;tile++){
    c.save();c.translate((tile%2)*256,Math.floor(tile/2)*256)
    c.beginPath();c.rect(5,5,246,246);c.clip()
    const stems=[
      [[34,133],[88,56],[172,42],[212,106],[156,167],[99,114]],
      [[52,89],[71,187],[109,34],[188,80],[214,143],[142,122]],
      [[54,165],[64,80],[139,65],[186,31],[200,160],[150,139]],
      [[50,136],[121,33],[195,128],[169,79],[107,162]]
    ][tile]
    for(const [k,[endX,endY]] of stems.entries()){
      const rootX=121+rng()*23,rootY=221-rng()*33
      const theta=Math.atan2(endY-rootY,endX-rootX)
      const span=Math.hypot(endY-rootY,endX-rootX)
      const n=Math.max(3,Math.floor(span/26))
      c.beginPath();c.moveTo(rootX,rootY);c.quadraticCurveTo((rootX+endX)*.48,(rootY+endY)*.494,endX,endY)
      c.strokeStyle='#645648';c.lineCap='round';c.lineWidth=3;c.stroke()
      for(let j=0;j<n;j++){
        const u=(j+.13+rng()*.42)/n
        for(const side of [-1,1]){
          const a=theta+(1.181-.453*u+rng()*.243)*side
          const x=rootX+cos(theta)*span*u+cos(a)*11
          const y=rootY+sin(theta)*span*u+sin(a)*13
          const tone=69+38*u+37*rng()+5*k
          blade(x,y,a,(49-17*u+rng()*11)*(tile===2?.812:1),tone)
        }
      }
      blade(endX,endY,theta+.38*rng(),27+12*rng(),128+31*rng())
    }
    c.restore()
  }
}

/** 원본 나뭇가지마다 가려진 내부와 펴진 잔가지들을 입체로 연결한다.
 * 모델의 UV 2 이상은 투명 윤곽을 가진 잎으로 표시하고 재질 생성 때 아틀라스 좌표로 옮긴다. */
export function crownFans(
  center:THREE.Vector3,half:THREE.Vector3,tint:THREE.Vector3,
  rng:()=>number,tri:Face,small=false,hedge=false
){
  const phase=rng()*TAU
  const tintAt=(light:number,variation=0)=>v(
    tint.x*(.651+light*.457+variation)+tint.z*.159,
    tint.y*(.53+light*.534),
    tint.z*(1.18+light*.149-variation*.498)
  ).multiplyScalar(light)
  const layers=hedge?[
    [3,.51,-.09,-.59,.904,2.31,1.93],
    [2,.31,.44,.46,1.14,1.93,1.68]
  ]:[
    // 나뭇가지 끝에서는 비스듬히 처지고, 위에서는 볕을 향해 다시 솟는다.
    [small?5:7,.548,-.294,-.901,.733,1.204,1.269],
    [small?5:8,.682,.065,-.295,.928,1.321,1.251],
    [small?4:7,.51,.391,.686,1.051,1.152,1.122],
    [small?2:4,.174,.592,.167,1.173,1.258,1.211]
  ]
  for(const [layer,[count,r,y,tilt,light,width,height]] of layers.entries()){
    const side=phase+layer*2.342+rng()*.7
    for(let j=0;j<count;j++){
      const a=side+(j+rng()*.434)*TAU/count
      const x=cos(a),z=sin(a),size=.884+rng()*.299
      const at=v(x*(r+rng()*.171-.053),y+rng()*.25-.087,z*(r+rng()*.186-.074))
      const b=a+rng()*.81-.405,k=tilt+rng()*.59-.295
      const across=v(-sin(b),rng()*.38-.19,cos(b)).multiplyScalar(width*size)
      const forward=v(cos(b)*cos(k),sin(k),sin(b)*cos(k)).multiplyScalar(height*size)
      const uv=Math.floor(rng()*4),flip=rng()<.5
      const base=light*(.818+.26*rng()),variation=rng()*.283-.141
      const pt=(u:number,w:number):GroveVertex=>{
        const p=at.clone().addScaledVector(across,u-.5).addScaledVector(forward,w-.5)
        const n=v(p.x,.594+p.y*.827,p.z).normalize()
        p.multiply(half).add(center)
        const c=tintAt(base*(.805+.347*w),variation)
        return {p,n,c,u:2+((uv%2)+(flip?1-u:u)*.976+.012)*.5,v:(Math.floor(uv/2)+(1-w)*.976+.012)*.25}
      }
      const l=pt(0,0),m=pt(0,1),o=pt(1,1),q=pt(1,0)
      tri(l,m,o);tri(l,o,q)
    }
  }
}

/** 기둥 없이 밑동을 공유하는 관목도 가로수와 같은 잎을 쓴다. */
export function shrub(tall:boolean,hedge=false){
  const rng=random(tall?437:1543),scale=tall?1:.698
  const data={position:[] as number[],normal:[] as number[],color:[] as number[],uv:[] as number[]}
  const tri:Face=(a,b,c)=>{
    for(const q of [a,b,c]){
      data.position.push(q.p.x,q.p.y,q.p.z)
      data.normal.push(q.n.x,q.n.y,q.n.z)
      data.color.push(q.c.x,q.c.y,q.c.z)
      data.uv.push(q.u,q.v)
    }
  }
  for(let i=0;i<5;i++){
    const angle=i*TAU/4+.374
    const r=i===4?.052:.239+rng()*.043
    const y=i===4?.465:.204+rng()*.074
    const center=v(cos(angle)*r,y*scale,sin(angle)*r)
    const tint=v(.141+rng()*.052,.31+rng()*.137,.072+rng()*.031)
    crownFans(center,v(.237+rng()*.065,(.18+y*.299)*scale,.272),tint,rng,tri,true,hedge)
  }
  const g=new THREE.BufferGeometry()
  for(const k of ['position','normal','color','uv'] as const)
    g.setAttribute(k,new THREE.Float32BufferAttribute(data[k],k==='uv'?2:3))
  return g
}
