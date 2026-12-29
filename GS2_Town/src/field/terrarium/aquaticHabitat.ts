import * as T from 'three'
import {seed} from '../../school/surfaces.ts'
import {optics,tint,water} from './aquaticOptics.ts'
import {groundMaterial,loadSea,materials,modest,Stage,type Bed,type Kit,type Stuff} from './aquaticKit.ts'
import {launch,settle,type Shore} from './aquaticReef.ts'
import {blades,bush,stem} from './aquaticPlants.ts'
import {yAt} from './aquaticGround.ts'

export {yAt}
const {sin,cos,PI,abs}=Math
type Point=[number,number,number]
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// 가까운 바닥은 촘촘하고 먼 바닥은 성긴 그물.
function ground(scene:T.Scene,bed:Bed){
 const n=120,pos:number[]=[],nor:number[]=[],idx:number[]=[],up=vec(0,1,0)
 const coord=(i:number)=>{const a=i/n-.5;return 23*a+150*a*a*a}
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=coord(i),z=coord(j),d=.05
  pos.push(x,yAt(x,z),z)
  up.set(yAt(x-d,z)-yAt(x+d,z),2*d,yAt(x,z-d)-yAt(x,z+d)).normalize()
  nor.push(up.x,up.y,up.z)
  if(i<n&&j<n){const a=j*(n+1)+i;idx.push(a,a+n+1,a+1,a+n+1,a+n+2,a+1)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
 g.setIndex(idx)
 const mesh=new T.Mesh(g,groundMaterial(bed))
 mesh.receiveShadow=true
 mesh.name='물결 자국이 남은 바닥'
 scene.add(mesh)
}

// 물에 깎인 뿌리. 스캔한 나무껍질 무늬를 굽은 가지에 감고 옹이와 골을 따로 새긴다.
function driftwood(s:Stage){
 const {rng}=s,tone=new T.Color(1,1,1)
 function root(radius:number,...nodes:Point[]){
  const path=new T.CatmullRomCurve3(nodes.map(p=>vec(...p))),long=path.getLength(),phase=rng()*PI*2,knots=[rng(),rng(),rng()]
  const rows=Math.ceil(long*(radius>.2?9:7)),sides=radius>.3?20:radius>.11?13:8
  s.wood.tube(path,rows,sides,(t,u)=>{
   const v=u*PI*2+1.4*t*long*.4+phase
   const gnarl=knots.reduce((q,k,i)=>q+.32*Math.exp(-(((t-k)*long/.24)**2))*Math.max(0,cos(v-i*2.1-phase)),0)
   return radius*(.20+.80*(1-t)**.62)*(t>.985?.55:1)*(1+.13*sin(3*v+sin(t*9)*.8)+.07*sin(7*v+t*long*2)+.06*sin(t*long*5+phase)+gnarl)
  },(t,u)=>({c:tone,ao:.62+.38*Math.min(1,path.getPointAt(t).y*.8)-.16*Math.max(0,sin(3*(u*PI*2+1.4*t*long*.4+phase)))}),0,
  [Math.max(1,Math.round(radius*4.4)),long/1.35])
  const a=nodes[0]
  s.paint(a[0],a[2],radius*2.2,.6)
 }
 root(.52,[-4.71,.17,-1.91],[-3.89,1.18,-1.86],[-3.51,2.09,-1.84],[-2.57,2.68,-1.99],[-1.78,2.86,-2.1],[-.46,3.56,-2.31])
 root(.27,[-3.72,1.82,-1.83],[-3.09,2.55,-1.8],[-3.04,3.27,-1.65],[-2.68,3.88,-1.57],[-2.74,4.22,-1.45])
 root(.112,[-3.01,3.32,-1.65],[-2.48,3.59,-1.67],[-2.01,4.07,-1.71])
 root(.145,[-2.43,2.66,-1.97],[-1.72,2.51,-2.05],[-1.03,2.74,-2.07])
 root(.067,[-1.32,3.15,-2.21],[-1.05,3.56,-2.17],[-1.03,4.1,-2.05])
 root(.31,[-3.8,1.36,-1.8],[-3.27,1.22,-1.49],[-2.75,.54,-1.2],[-1.8,.35,-1.38],[-1.23,.17,-1.22])
 root(.24,[-4.59,.8,.68],[-3.3,.72,.78],[-2.68,.43,.49],[-2.29,.15,.53])
 root(.12,[-3.77,.67,.76],[-3.27,.92,1.03],[-2.76,1.33,1.37])
 root(.41,[4.45,.43,-2.04],[3.87,1.34,-1.84],[3.12,1.75,-1.77],[2.59,1.72,-1.78],[1.54,1.1,-1.92],[.73,.57,-2.19])
 root(.17,[3.07,1.78,-1.76],[2.36,2.18,-1.68],[1.85,2.19,-1.78],[1.41,2.55,-1.72])
 root(.085,[2.4,2.14,-1.71],[2.32,2.62,-1.69],[2.45,2.92,-1.74])
 root(.22,[4.86,.72,1.6],[3.74,.95,1.34],[3.01,.48,1.75],[2.45,.61,1.92],[1.99,.21,1.84])
 // 양옆의 바위에서 자라난 뿌리가 높이 4m 부근에서 서로 걸린다.
 root(.56,[-3.04,1.56,-4.99],[-2.32,2.62,-4.8],[-2.02,3.34,-4.77],[-.81,4.03,-4.99],[.31,4.14,-4.86],[1.35,3.87,-4.87],[2.48,3.1,-4.8])
 root(.48,[3.01,1.47,-4.88],[2.4,2.98,-4.89],[1.88,3.53,-4.9],[1.18,3.95,-4.66],[.22,4.01,-4.68],[-.86,4.29,-4.87],[-1.62,4.25,-4.85])
 root(.21,[-2.56,2.33,-4.69],[-2.47,3.28,-4.54],[-2.67,4.17,-4.42],[-2.47,4.76,-4.3])
 root(.12,[-1.92,3.43,-4.72],[-1.88,4.27,-4.64],[-2.27,4.96,-4.74])
 root(.145,[2.29,3.13,-4.74],[2.07,4.14,-4.83],[1.55,4.44,-4.84],[1.38,4.94,-5.03])
 root(.097,[.42,4.06,-4.94],[.98,3.72,-4.59],[1.07,3.4,-4.49],[1.32,3.21,-4.36])
 root(.29,[-3.47,1.52,-11.89],[-2.74,1.27,-11.73],[-1.47,1.14,-11.88],[-.81,.71,-11.66],[.34,.45,-11.4])
 root(.19,[-2.07,1.19,-11.85],[-1.41,1.63,-12.02],[-.62,1.96,-12.07],[.09,2.72,-12.27])
 root(.095,[-1.45,1.58,-12.01],[-1.27,2.34,-12.08],[-.84,2.7,-12.23])
 root(.36,[3.92,1.24,-11.77],[3.07,1.97,-11.84],[2.48,2.49,-11.86],[2.01,3.4,-11.91],[1.26,3.84,-12.09])
 root(.18,[2.47,2.45,-11.84],[2,2.49,-11.72],[1.63,2.08,-11.62],[.57,1.81,-11.81])
 root(.12,[2.32,2.72,-11.89],[2.32,3.51,-11.65],[2.77,4.37,-11.83])
}

// 강 구역의 풍경. 뒤쪽은 긴 잎, 중간은 마디 줄기와 넓은 잎, 앞쪽은 낮은 풀로 깊이를 만든다.
function riverbed(s:Stage,arch:Stage){
 const {rng}=s
 const big=['rock0','rock2','rock4','rock5','rock3','rock1'] as const
 const beds:[number,number,number,number,number][]=[[-4.75,-1.34,3.1,1.1,0],[-3.52,-2.55,2.5,1.05,2],[-4.61,1.04,2.7,.8,3],[-3.56,1.46,1.35,.9,1],[-2.78,-2.12,1.8,.7,4],[4.82,.37,2.6,1.05,2],
  [4.33,-2.34,3.2,1.1,0],[3.33,-2.49,1.9,1.35,2],[2.68,-2.07,1.3,.9,3],[3.86,1.77,1.6,.8,1],[2.91,1.55,1.1,.7,3],[-1.86,-2.93,1.6,.6,4],
  [-3.24,-4.94,2.7,1.6,2],[3.24,-4.94,2.8,1.7,2],[-2.67,-4.36,1.6,1.2,3],[2.67,-4.36,1.6,1.3,3],[-4.42,-8.07,2.8,1.4,0],[4.42,-8.07,2.8,1.4,2],[-4.7,-10.48,3.2,1,0],[4.7,-10.48,3.2,1,4],
  [-3.84,-12.1,2.8,1.4,2],[3.84,-12.1,2.8,1.1,0],[-2.34,-12.2,2.0,.9,3],[2.34,-12.2,2.0,.9,1],[-1.2,-13.3,2.4,.5,4],[1.5,-13.3,2.4,.5,4],[-5.6,-15.2,4.2,1.1,0],[-2.6,-15.8,3.6,.8,2],[.4,-16,3.8,.6,0],[3.0,-15.6,3.6,.9,3],[6.0,-15.2,4.2,1.1,2],[-5.0,13.2,3.2,1,0],[-1.6,14,2.6,.6,3],[1.9,13.7,2.4,.7,4],[5.2,13.1,3.4,1,2]]
 for(const [x,z,size,flat,kind] of beds)s.rock(big[kind],x,z,size*s.between(.92,1.08),{flat,sink:.14})
 for(const q of [-1,1]){s.rock('rock2',q*3.9,6.9,2.7,{sink:.12});s.rock('rock3',q*2.9,6.6,1.7,{sink:.12});s.rock('rock4',q*4.95,7.3,2.8,{sink:.12})}
 driftwood(arch)
 // 자갈은 물살이 느린 바위 곁에 모이고 가운데에는 모래길이 남는다.
 for(let i=0;i<64;i++){
  const x=s.between(-7,7),z=s.between(-14.5,9),bend=x+.5*sin(z*1.1)
  s.paint(x,z,s.between(.5,1.5),abs(bend)<1.1?.22:.78,1,s.between(.5,1.6))
 }
 for(let i=0;i<620*(modest?.5:1);i++){
  const x=s.between(-6.5,6.5),z=s.between(-13.5,7.5),heap=abs(x+.43*sin(z*1.4))>1.75
  if(!heap&&rng()>.22)continue
  s.plant(s.pick(['stone0','stone1','stone2','stone3']),x,z,(.05+.40*rng()**4)*(heap?1:.42),{sink:.24,follow:.8,b:Math.floor(rng()*0xffffff),a:s.pick([0xffffff,0xe0d0ba,0xb9bdba,0xd6b896,0xa9a39c])})
 }
 const thick=modest?.6:1
 // 앞쪽 가운데는 낮게, 양옆과 뒤는 높게.
 const room=(x:number,z:number)=>abs(x)<1.5?.32:z>-1.6&&z<2.3&&abs(x)<2.5?.55:abs(x)<2.4?1.5:5
 const vallis=['val0','val1','val2'],moist=['hyd0','hyd1','egeria'],feather=['cerat0','myrio','myrio2','cerat1'],red=['ludw0','ludw1','rotala0','rotala1']
 for(let i=0;i<72*thick;i++){
  const q=i%2?1:-1,x=q*s.between(3.1,6.6),z=s.between(-3.9,1.1)
  blades(s,vallis,x,z,s.between(2.4,5.4),5,0xd6dcb0,.105,{lean:.10})
 }
 for(let i=0;i<54*thick;i++){
  const x=s.pick([-1,1])*s.between(2.2,5.4),z=s.between(-12.6,-4.2)
  blades(s,vallis,x,z,s.between(1.2,4.6),5,0xe6f0c8,.11,{lean:.12})
 }
 for(let i=0;i<64*thick;i++){const x=s.between(-6.5,6.5);blades(s,vallis,x,s.between(-15.8,-13.4),s.between(1.8,3.6)+abs(x)*.28,5,0xb8c890,.10,{lean:.16})}
 for(let i=0;i<30*thick;i++)stem(s,feather,s.between(-5,5),s.between(-14.8,-13),s.between(1.2,2.8),0xd8f0c8)
 for(let i=0;i<118*thick;i++){
  const q=i%2?1:-1,x=q*s.between(2.5,5.2),z=rng()<.6?s.between(-3.4,1.6):s.between(-12.4,-4.4),h=Math.min(room(x,z),s.between(.8,3.3))
  stem(s,rng()<.55?moist:feather,x,z,h,s.pick([0xffffff,0xf0ffd8,0xd8f0c8]))
 }
 // 붉은 여뀌바늘은 몇 군데에만 모아 심어 초록 사이에서 눈에 띄게 한다.
 for(const [x,z,n,h] of [[-3.15,-2.7,9,2.3],[3.0,-2.95,8,1.9],[-3.75,1.05,6,1.3],[3.95,.95,6,1.5],[2.9,-11.4,8,2.6],[-2.2,-6.0,6,1.5],[-3.7,-9.6,6,1.8]])
  for(let i=0;i<n*thick;i++)stem(s,red,x+s.between(-.42,.42),z+s.between(-.35,.35),h*s.between(.6,1.1),0xffffff,1.05)
 for(let i=0;i<44*thick;i++){
  const x=s.pick([-1,1])*s.between(1.75,4.4),z=rng()<.65?s.between(-2.6,2.5):s.between(-11.5,-4),size=s.between(.5,1.25)
  if(!s.free(x,z,size*.3)||size*.8>room(x,z)+.35)continue
  s.claim(x,z,size*.3);s.plant(s.pick(['sword0','sword1','sword2','sword0','round0','round2']),x,z,size,{follow:.25,a:s.pick([0xffffff,0xe6f2c0]),sink:.04})
 }
 for(let i=0;i<150*thick;i++){
  const x=s.between(-4.6,4.6),z=rng()<.7?s.between(-3,2.9):s.between(-12,-4)
  if(abs(x)<1.25&&rng()>.12)continue
  bush(s,rng()<.55?['crypto']:['java','crypto'],x,z,Math.min(room(x,z),s.between(.16,.5)),s.pick([0xffffff,0xe8f0c0,0xf0d8b0]),{sway:.2,gain:1.25})
 }
 // 나무와 바위에 붙어 사는 물고사리와 이끼.
 for(const [x,y,z,r] of [[-3.65,1.94,-1.36,1.0],[-2.92,2.80,-1.86,.75],[-3.1,.69,.94,.55],[3.49,1.62,-1.62,1.0],[2.4,1.60,-1.77,.6],[3.83,.83,1.54,.6],[-2.2,3.02,-4.6,1.3],[-1.52,3.98,-4.75,1.2],[-.68,4.40,-4.73,1.0],[.23,4.46,-4.70,.9],
  [1.34,4.15,-4.62,1.2],[1.92,3.70,-4.71,1.3],[-2.12,1.2,-11.8,.9],[2.48,2.45,-11.87,.7]] as [number,number,number,number][]){
  arch.put(s.pick(['fern0','fern1','fern2','fern3']),x,y,z,r,{a:s.pick([0xffffff,0xd6f0b0])})
  for(let i=0;i<5;i++)bush(arch,['java'],x+s.between(-.25,.25),z+s.between(-.12,.12),r*s.between(.35,.6),0xffffff,{y:y-.05,sway:.15,gain:1.3})
 }
 for(let i=0;i<58*thick;i++)blades(s,vallis,s.between(-7.5,7.5),s.between(11.4,14.6),s.between(1.6,4.6),5,0xc4d29a,.105,{lean:.14})
 for(let i=0;i<34*thick;i++)stem(s,i%4?feather:red,s.between(-6,6),s.between(11.4,13.4),s.between(.9,2.6),0xffffff)
 for(const q of [-1,1])for(let i=0;i<9;i++)stem(s,i%3?moist:red,q*s.between(2.3,4.7),s.between(6,7.1),s.between(.8,1.7),0xffffff)
}

function currents(scene:T.Scene){
 const rng=seed(162),pos:number[]=[],props:number[]=[]
 for(let i=0;i<920;i++){
  const deep=i>=590
  const bubble=i<106||deep&&i<682
  const right=i%3===0
  const x=bubble?(deep?(right?2.61:-1.88):(right?2.81:-3.07))+(rng()-.5)*.23:rng()*12-6
  const y=rng()*5.58
  const z=bubble?(deep?(right?-6.44:-11.23):(right?.25:-.96))+(rng()-.5)*.34:rng()*7-(deep?11:4)
  pos.push(x,y,z)
  props.push((bubble?.48:.028)*(.73+rng()*.49),bubble?.021+.087*rng()**3:.007+.014*rng(),bubble?1:0)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('drift',new T.Float32BufferAttribute(props,3))
 const size=new T.Vector2()
 const material=new T.ShaderMaterial({
  uniforms:{riverTime:water.seaTime,heights:{value:size}},transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec3 drift;
   uniform vec2 heights;
   uniform float riverTime;
   varying vec2 vAlpha;
   void main(){
    vec3 p=position;
    float d=mod(position.y+riverTime*drift.x,5.68);
    float tide=sin(riverTime*.73+p.z*5.+position.y*8.5);
    p.y=.16+d;
    p.x+=sin(d*2.7+position.y)*.095+tide*.088+drift.z*d*.044;
    p.z+=tide*.12;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vAlpha=vec2(drift.z,smoothstep(.05,.59,-mv.z)*(1.-smoothstep(8.,17.,-mv.z))*smoothstep(.0,.5,d)*(1.-smoothstep(5.4,5.68,d)));
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(heights.y*.5*projectionMatrix[1][1]*drift.y*(1.+d*.05)/max(.12,-mv.z),1.,88.);
   }`,
  fragmentShader:`
   varying vec2 vAlpha;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=length(p);
    if(r>1.)discard;
    float light=(1.-r)*.8;
    vec3 tint=vec3(.94,1.,.86);
    if(vAlpha.x>.5){
     float spec=1.-smoothstep(.08,.32,distance(p,vec2(-.37,-.49)));
     float rim=smoothstep(.47,.94,r);
     tint=mix(vec3(.12,.45,.47),vec3(.68,1.,1.),.54-.41*p.y+spec);
     light=(.056+rim*.67+spec*.95)*(1.-smoothstep(.91,1.,r));
    }
    gl_FragColor=vec4(tint,vAlpha.y*light);
   }`
 })
 const points=new T.Points(geometry,material)
 points.name='산소 방울과 부유하는 작은 입자'
 points.frustumCulled=false
 points.onBeforeRender=r=>{r.getDrawingBufferSize(size)}
 scene.add(points)
}


// 산호 바다의 전체 화면을 처음 열 때 덜 멈칫하도록, 강을 보는 동안 산호와 암초의 재질과 무늬를 하나씩 미리 그려 둔다.
// 따라보기는 초점용 화면에 따로 그리므로 그 재질은 처음 볼 때 준비된다.
function warm(scene:T.Scene,kit:Kit,stuff:Stuff,alive:()=>boolean){
 const jobs:[string,(s:Stage)=>void][]=[
  ['crust',s=>s.put('stone3',0,-4,0,.01)],['crust',s=>s.put('lace~',0,-4,0,.01)],
  ['rock',s=>s.soft.tube(new T.LineCurve3(vec(0,-4,0),vec(0,-3.99,0)),1,3,()=>.001,()=>({c:new T.Color(1,1,1)}))]
 ]
 const next=()=>{
  const job=jobs.shift()
  if(!job||!alive())return
  const s=new Stage(kit,1),g=new T.Group()
  job[1](s);s.build(g,stuff,job[0] as 'rock'|'crust')
  g.traverse(o=>{o.frustumCulled=false})
  scene.add(g)
  window.setTimeout(()=>{g.removeFromParent();g.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});next()},420)
 }
 window.setTimeout(next,500)
}

export function aquaticHabitat(scene:T.Scene){
 scene.background=new T.Color(0x1688a5)
 scene.fog=new T.Fog(0x197b8f,4,21)
 tint('river',scene)
 optics(scene)
 const key=new T.DirectionalLight(0xfff7e2,2.5)
 key.position.set(-4.8,10,1.9)
 key.castShadow=true
 key.shadow.mapSize.setScalar(modest?1024:2048)
 Object.assign(key.shadow.camera,{left:-6.8,right:6.8,top:6.2,bottom:-5.6,near:.12,far:23})
 key.shadow.normalBias=.024
 key.shadow.bias=-.0005
 key.shadow.radius=2.2
 key.shadow.camera.updateProjectionMatrix()
 const rim=new T.DirectionalLight(0xbdf3ff,.55)
 rim.position.set(4.2,6.4,5.5)
 scene.add(key,rim,new T.HemisphereLight(0xd9f4ff,0x7d9a92,1.9))
 const none=()=>({value:null as T.Texture|null})
 const bed:Bed={seaCover:none(),bedA:none(),bedAN:none(),bedB:none(),bedBN:none(),bedWave:none(),bedTint:{value:new T.Color(1,1,1)},bedTintB:{value:new T.Color(1,1,1)},bedLook:{value:new T.Vector4(0,0,.6,0)}}
 ground(scene,bed)
 currents(scene)
 const root=new T.Group()
 root.name='강 구역의 풍경';root.userData.freshwater=true
 scene.add(root)
 const shore:Shore={scene,bed,stock:Promise.resolve(null)}
 // 자료를 받는 동안 관찰 화면을 닫았으면 만들지 않는다.
 if(typeof document!=='undefined')shore.stock=loadSea().then(({kit,maps})=>{
  const drop=()=>{for(const m of Object.values(maps))m?.dispose()}
  if(!root.parent||!kit){drop();return null}
  water.seaCaustic.value=maps.caustic
  const stuff=materials(maps),s=new Stage(kit,48594)
  stuff.plant.addEventListener('dispose',drop)
  const wood=new Stage(kit,48594),arch=new T.Group()
  wood.rng=s.rng
  arch.name='여울의 유목과 물고사리'
  riverbed(s,wood)
  s.build(root,stuff,'rock')
  wood.build(arch,stuff,'rock')
  root.add(arch)
  const cover=s.cover()
  stuff.plant.addEventListener('dispose',()=>cover.dispose())
  const stock={kit,maps,stuff,bed,root,arch,cover,relief:s.relief}
  settle(bed,maps,'river',cover)
  warm(scene,kit,stuff,()=>!!root.parent)
  return stock
 }).catch(e=>{console.warn('물속 풍경을 놓지 못했어요.',e);return null})
 launch(shore)
 return (seconds:number)=>{water.seaTime.value=seconds%4096}
}
