import * as T from 'three'
import { clamp, turn } from './motion'
import { WARN_TIME, type Enemy } from './simulation'
import type { Style } from './world'

type Vertex = [number,number,number]
function paper(style: Style, seed: number, fist=false) {
  const points: number[] = [], colors: number[] = []
  const tint = new T.Color()
  const tri = (a: Vertex,b: Vertex,c: Vertex,hex: number,amount = 1) => {
    points.push(...a,...b,...c)
    for (let i=0; i<3; i++) colors.push(...tint.setHex(hex).multiplyScalar(amount).toArray())
  }
  const noise = (a:number) => (Math.sin(a * 73.641 + seed * 65.1) + 1) / 2
  const texture = style === 'A' ? [0xbb77ed,0xba6fe2,0xc585ed,0xb469db] :
    style === 'C' ? [0x9455bb,0x8750ac,0xab79ce,0xa26ac9] : [0x964fc4,0x9d58c5,0x9e59cc,0xad6fd2]
  // 공유하는 꼭짓점은 같은 위치로 접고, 일부 면을 대각선 안으로 다시 눌러 종이 구김을 만든다.
  const source = new T.IcosahedronGeometry(1, fist ? 0 : style === 'A' ? 2 : 1)
  const coord = source.getAttribute('position')
  const vertex = (i:number): Vertex => {
    const x = coord.getX(i), y = coord.getY(i), z = coord.getZ(i)
    const r = 1 + (noise(x*4.74+y*6.32+z*8.27)-.5) * (style==='A'?.056:.246)
    return [.344*x*r,.348*y*r,.318*z*r]
  }
  for (let i=0; i<coord.count; i+=3) {
    const a = vertex(i), b = vertex(i+1), c = vertex(i+2)
    const hex = texture[Math.floor(noise(i)*3.999)]
    if (i%12===0 && style!=='A') {
      const k = (i%24===0?.92:1.1) / 3
      const j:Vertex = [(a[0]+b[0]+c[0])*k,(a[1]+b[1]+c[1])*k,(a[2]+b[2]+c[2])*k]
      tri(a,b,j,hex,.86)
      tri(b,c,j,hex,1.09)
      tri(c,a,j,hex)
    } else tri(a,b,c,hex)
  }
  source.dispose()
  if(!fist) {
    if(style!=='A') {
      tri([-.21,.23,.098],[.012,.397,.03],[.086,.248,.194],0xe7a9ff)
      tri([.012,.397,.03],[.086,.248,.194],[.239,.201,.063],0x9a59c6)
      tri([-.239,.169,.159],[-.397,.063,-.036],[-.264,-.139,.117],0xb474df)
      tri([.219,.136,.199],[.368,.127,.014],[.289,-.077,.144],0x8141a9)
      tri([-.292,-.146,.126],[-.024,-.332,.064],[-.061,-.238,.184],0x9e56c1)
    }
    // 검은 테두리 안에 황금색 눈을 넣어 작은 크기에서도 표정이 읽히게 한다.
    for(const side of [-1,1]) {
      const eye = (scale:number, bias:number, color:number) => {
        const coords = [[.012,-.067],[.256,.087],[.227,-.077],[.158,-.143],[.077,-.13]]
        const v = coords.map(([x,y])=>[(.13+(x-.13)*scale)*side,-.05+(y+.05)*scale,.357-bias-x*.21] as Vertex)
        tri(v[0],v[1],v[2],color,1.36)
        tri(v[0],v[2],v[3],color,1.31)
        tri(v[0],v[3],v[4],color,1.24)
      }
      eye(1,.011,0x240d3a)
      eye(.72,0,0xffd318)
    }
  } else {
    for(let j=0;j<3;j++) {
      const f = .27 - j*.154
      tri([-.198,f,.191],[.227,f-.067,.165],[.112,f-.122,.259],0xd999e7)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  return geometry
}

// 경고판의 폭은 좌우 0.6m 피격 거리와 같다. 채움이 앞으로 진행한 뒤 돌진한다.
function dangerLane() {
  const geometry = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const material = new T.ShaderMaterial({
    uniforms:{ progress:{value:0}, extent:{value:0} },
    transparent:true,depthWrite:false,
    vertexShader:`
    varying vec2 st;
    void main(){
      st=vec2(uv.x,1.-uv.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    uniform float progress;
    uniform float extent;
    varying vec2 st;
    void main(){
      vec2 p=vec2((st.x-.5)*1.28,(st.y-.5)*extent);
      float l=max(.0,extent*.5-.62);
      float r=length(vec2(p.x,max(0.,abs(p.y)-l)));
      float fade=1.-smoothstep(.585,.618,r);
      float border=smoothstep(.543,.57,r);
      float filled=smoothstep(st.y-.012,st.y+.015,progress*1.1);
      float stripes=step(.61,fract(st.y*extent*3.8+abs(p.x)*2.6));
      float pulse=.5+.5*sin(26.*progress);
      vec3 base=mix(vec3(.82,.012,.039),vec3(1.,.158,.018),filled);
      vec3 c=mix(base,vec3(1.,.142,.063),border);
      float arrow=1.-smoothstep(.036,.06,abs(fract((st.y*extent+abs(p.x)*.76)*1.72-progress*1.35)-.5));
      arrow*=1.-smoothstep(.19,.22,abs(p.x));
      float highlight=max(1.-smoothstep(.013,.024,abs(r-.52)),arrow);
      c=mix(c,vec3(1.,.79,.467),highlight);
      gl_FragColor=vec4(c,fade*min(1.,.28+stripes*.12+filled*.21+border*.46+pulse*.09+highlight*.5));
      #include <colorspace_fragment>
    }`
  })
  const mesh = new T.Mesh(geometry,material)
  mesh.renderOrder = 3
  return mesh
}

export class Crumple {
  root = new T.Group()
  material = new T.MeshLambertMaterial({ vertexColors:true, side:T.DoubleSide })
  body: T.Mesh
  fists: T.Mesh[] = []
  lane = dangerLane()
  altitude = 0
  constructor(style: Style, index: number) {
    this.body = new T.Mesh(paper(style,index+3),this.material)
    this.root.add(this.body)
    for (let i=0;i<2;i++) {
      const fist = new T.Mesh(paper(style,i+1,true),this.material)
      fist.scale.set(.37,.4,.38)
      this.fists.push(fist)
      this.root.add(fist)
    }
  }
  pose(m:Enemy,time:number) {
    const t = time * 3.11 + m.variant * 2.26
    this.root.visible = !!m.hp
    this.lane.visible = m.state === 'warn'
    if (!m.hp) return
    const warning = this.lane.visible ? clamp(1-m.clock/WARN_TIME) : 0
    const rush = m.state === 'rush', rest = m.state === 'rest'
    const face = Math.PI/4 + (m.variant ? -.22 : -.13)
    const fighting = m.state === 'warn' || rush
    this.altitude = .616 + Math.sin(t)*.055 + (rest?-.121:0) + warning * .054
    const lean = clamp(m.flinch/.2)
    this.root.position.set(m.x, this.altitude, m.z)
    this.root.rotation.set(-.51+(rush?.37:0) + (rest?.4:0),face + (fighting?clamp(turn(face,m.yaw),-.82,.82):.1*Math.sin(t*.61)),.06*Math.sin(t*1.3)+lean*.34,'YXZ')
    this.body.rotation.set(0,Math.sin(t*.75)*.028,-warning*.14)
    const squash = (rush ? .17 : warning*.14) + lean*.18
    this.body.scale.set(1+squash*.54,1-squash,1+squash*.33)
    this.material.emissive.setHex(m.blink>0 ? 0xffeccc : 0xff3013)
    this.material.emissiveIntensity = m.blink>0 ? .92 : warning*.34
    this.fists.forEach((f,i)=>{
      const sign = i ? 1 : -1
      f.position.set(sign*(.465 + .03*Math.sin(t) - (rush?.18:0)),-.13 + Math.sin(t*1.47+i)*.053+warning*.24,rush?.35:.11 + warning*.088)
      f.rotation.set(-.32,sign*.7,t*.15+sign*.18)
    })
    if (this.lane.visible) {
      const extent = m.range + 1.24
      this.lane.position.set(m.x+Math.sin(m.yaw)*m.range/2,.041,m.z+Math.cos(m.yaw)*m.range/2)
      this.lane.rotation.y = m.yaw
      this.lane.scale.set(1.28,1,extent)
      this.lane.material.uniforms.extent.value = extent
      this.lane.material.uniforms.progress.value = warning
    }
  }
}
