import { InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, type Group, type Vector3 } from 'three'
import { art, panel, Parts, sign, text, type V } from './craft.ts'
import { LAB, labStations, labTables, specialDoors, SPECIAL_WIDTH } from './layout.ts'
import { glow, seed, windowLight } from './surfaces.ts'
import { plant } from './objects.ts'
import { keepInView } from './visibility.ts'

const ink=0x263746, trim=0x526778, white=0xf6f5e8, blue=0x326a88
const down: V = [-Math.PI/2,0,0]

export function exitMat(root: Group,p: Parts,zone:'lab'|'gym') {
  const {exitX:x,exitZ:z}=specialDoors.find(d=>d.to===zone)!
  for(const s of [-1,1]){
    p.box(blue,[x+s*SPECIAL_WIDTH/2,.36,z],[.175,.72,.184],'metal')
    p.box(0xffbd52,[x+s*SPECIAL_WIDTH/2,.75,z],[.192,.066,.19])
  }
  p.slab(0x37747a,ink,[x,.009,z-.714],[2.39,.018,1.29],.07,'mat')
  sign(root,'복도  ↓',[x,.024,z-.714],1.34,.413,'#235563','#f4fff9',down)
}

// 키와 바퀴까지 구성한 1석을 복제한다. 화면도 한 장을 공유한다.
function stations(root:Group,focus:Vector3,distant:boolean) {
  const pc=new Parts('play')
  const key=(color:number,x:number,z:number,w:number)=>pc.top(color,[x,.8225,z],w,.024)
  const light=(color:number,x:number,y:number,z:number,w:number,h:number)=>
    pc.face(color,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z])
  pc.slab(ink,trim,[0,.784,-.137],[.365,.028,.225],.043,undefined,!distant)
  pc.box(trim,[0,.938,-.18],[.063,.336,.069],'metal')
  pc.box(ink,[0,1.196,-.149],[.754,.459,.055],'metal')
  light(0xb8c6ce,0,.979,-.112,.098,.009)
  light(0x79f3c6,.336,.98,-.112,.019,.01)
  pc.slab(ink,trim,[-.049,.795,.203],[.507,.036,.176],.017)
  if (!distant) for(let j=0;j<5;j++)for(let i=0;i<15;i++){
    if(j===4&&i>2&&i<10)continue
    key(i===14&&j===2?0x56b1b8:0x66747d,-.274+i*.032,.145+.029*j,.027)
  }
  key(trim,-.081,.261,.205)
  pc.slab(0x577481,ink,[.365,.783,.175],[.21,.012,.238],.032,'mat',!distant)
  pc.orb(ink,[.361,.811,.171],[.046,.034,.073])
  pc.top(0xc5cfd2,[.361,.846,.147],.01,.026)
  pc.rod(ink,[.36,.81,.113],[.42,.794,-.069],.006)
  pc.rod(ink,[.42,.794,-.069],[.38,.779,-.302],.006)
  pc.disc(trim,[.388,.782,-.3],.038,7)
  pc.box(0x374551,[.537,.437,-.087],[.202,.486,.433],'metal')
  pc.box(ink,[.537,.428,.136],[.179,.451,.028])
  light(0x74d3fa,.537,.581,.155,.03,.03)
  for(let j=0;j<7;j++)light(trim,.537,.25+.023*j,.154,.117,.009)
  if (!distant) {
    // 헤드셋과 거치대
    pc.rod(trim,[-.52,.776,-.163],[-.52,1.165,-.163],.018)
    pc.rod(ink,[-.52,.779,-.163],[-.52,.798,-.163],.082)
    pc.disc(ink,[-.52,.799,-.163],.082,10)
    for(let i=0;i<6;i++){
      const pt=(j:number):V=>[-.52+.116*Math.cos(Math.PI*j/6),1.05+.124*Math.sin(Math.PI*j/6),-.13]
      pc.rod(ink,pt(i),pt(i+1),.017)
    }
    for(const s of [-1,1]){
      pc.orb(ink,[-.52+s*.118,1.033,-.13],[.046,.079,.07])
      pc.bud(0x508ba8,[-.52+s*.149,1.038,-.13],[.02,.062,.055])
    }
  }
  const chair=new Parts('play')
  if (!distant) for(let i=0;i<5;i++){
    const a=i*Math.PI*.4,x=Math.sin(a)*.251,z=Math.cos(a)*.251
    chair.rod(trim,[0,.14,0],[x,.082,z],.026)
    chair.bud(ink,[x,.05,z],[.04,.048,.044])
  }
  chair.post(trim,[0,.263,0],.051,.315)
  chair.slab(0x417f98,0x244b66,[0,.447,0],[.49,.114,.476],.087,'mat')
  chair.box(trim,[0,.609,.209],[.084,.382,.054],[-.157,0,0])
  chair.box(blue,[0,.875,.256],[.472,.405,.082],[-.153,0,0])
  for(let i=0;i<4;i++){
    const y=.812+i*.041,z=.3+i*.006
    chair.face(0x264d65,[-.16,y-.0085,z],[.16,y-.0085,z],[.16,y+.0085,z],[-.16,y+.0085,z])
  }
  const screens=art(512,288,c=>{
    const g=c.createLinearGradient(0,0,477,310)
    g.addColorStop(0,'#0e3961');g.addColorStop(1,'#3dafc7');c.fillStyle=g;c.fillRect(0,0,512,288)
    for(let i=0;i<3;i++){
      c.fillStyle=['#70ded8','#427eaf','#233d76'][i]
      c.beginPath();c.moveTo(0,188+i*26);c.bezierCurveTo(203,293,311,47+i*50,512,108+i*54)
      c.lineTo(512,288);c.lineTo(0,288);c.fill()
    }
    for(let i=0;i<4;i++){c.fillStyle=i%2?'#ffda88':'#f3ffff';c.fillRect(17,16+i*47,22,20)}
    text(c,'운정초등학교',265,109,33,'#ffffff')
    c.fillStyle='#162941';c.fillRect(0,270,512,18)
  })
  const N=labStations.length
  const instances=(p:Parts,name:string)=>{
    const sample=p.mesh(root,name)
    sample.removeFromParent()
    const obj=new InstancedMesh(sample.geometry,sample.material,N)
    obj.castShadow=obj.receiveShadow=true
    obj.name=name;root.add(obj);keepInView(obj,focus)
    return obj
  }
  const pcs=instances(pc,'학생용 컴퓨터 24대'),chairs=instances(chair,'컴퓨터실 회전의자 24개')
  const displays=new InstancedMesh(new PlaneGeometry(.703,.397),new MeshBasicMaterial({map:screens}),N)
  displays.name='학생용 모니터 화면'
  const matrix=new Matrix4()
  labStations.forEach(({x,z},i)=>{
    pcs.setMatrixAt(i,matrix.identity().setPosition(x,0,z))
    displays.setMatrixAt(i,matrix.setPosition(x,1.205,z-.118))
    chairs.setMatrixAt(i,matrix.makeRotationY(.148*Math.sin(i*34)).setPosition(x,0,z+.762+.058*Math.cos(i*5)))
  })
  root.add(displays)
  keepInView(displays,focus)
}

export function computerRoom(root:Group,focus:Vector3,distant=false){
  const p=new Parts(),walls=new Parts(),{w,d}=LAB
  const resolution=distant?640:1280
  const tiles=art(resolution,resolution,c=>{
    c.scale(resolution/w,resolution/d)
    c.translate(w/2,d/2)
    const rng=seed(281)
    c.fillStyle='#96a2a4';c.fillRect(-7,-6.9,w,d)
    for(let i=0;i<24;i++)for(let j=0;j<24;j++){
      const x=-7+i*w/24,z=-6.9+j*d/24
      c.fillStyle=i===0||i===23||j===0||j===23?'#568696':i===10||i===13?'#a0c4c7':['#cddcda','#d7e2e0','#d9e3df'][Math.floor(rng()*3)]
      c.fillRect(x+.004,z+.004,w/24-.008,d/24-.008)
    }
    for(let i=0;i<5;i++)windowLight(c,-7,-5.74+2.45*i,2.24,7,1)
    for(const {x,z} of labStations){
      glow(c,x,z,1.36,.81,'#162f4473');glow(c,x,z+.77,.46,.36,'#20394885')
    }
  })
  walls.box(0x82979e,[0,-.184,0],[w+.19,.355,d+.18])
  panel(root,'컴퓨터실 이중 바닥',[0,0,0],[w,d],tiles,down,true)
  walls.box(0xfaf3e1,[0,1.81,-6.983],[14.22,3.62,.165],'plaster')
  walls.box(0x9dc5c8,[0,.559,-6.85],[14,1.11,.112],'plaster')
  for(const y of [.113,1.128,3.59])walls.box(blue,[0,y,-6.79],[14,.101,.104],'rail')
  walls.box(0xf4e9d2,[-7.07,.47,0],[.14,.94,d],'plaster')
  walls.box(0xf4e9d2,[-7.07,3.24,0],[.14,.78,d],'plaster')
  walls.box(0xc7dbdc,[7,.24,0],[.168,.48,d],'plaster')
  walls.box(blue,[7,.51,0],[.18,.064,d],'metal')
  for(const s of [-1,1]) walls.box(0x7f9eac,[s*4.12,.2,6.89],[5.75,.4,.136],'metal')
  for(let i=0;i<=5;i++){
    const z=-6.125+i*2.45
    walls.box(white,[-7,1.9,z],[.237,2.15,.166],'metal')
    if(i===5)break
    for(let j=1;j<3;j++) walls.box(white,[-7,1.88,z+.817*j],[.136,2.06,.062],'metal')
    walls.box(white,[-6.93,.954,z+1.225],[.316,.085,2.45],'rail')
    for(let j=0;j<(i%2?6:10);j++)walls.box(0x97bbc0,[-6.883,2.931-j*.068,z+1.225],[.088,.035,2.243],[0,0,.32])
    walls.rod(white,[-6.84,2.89,z+.177],[-6.84,1.621,z+.177],.011)
  }
  for(const s of [-1,1])walls.box(0xf4e9d2,[-7,1.88,s*6.51],[.15,2.09,.78],'plaster')
  p.box(ink,[0,2.013,-6.738],[4.56,2.181,.132],'metal')
  p.box(0x194b5a,[0,2.013,-6.657],[4.429,2.056,.052])
  sign(root,'컴퓨터실',[0,2.185,-6.618],2.46,.633,'#194b5a')
  sign(root,'운정초등학교',[0,1.61,-6.618],1.61,.3,'#194b5a','#94e2d5')
  for(const s of [-1,1]){
    p.box(0xe9f4e6,[s*3.314,1.978,-6.758],[2.025,1.985,.117],'metal')
    p.box(ink,[s*5.35,2.91,-6.713],[.435,.656,.288],'metal')
    for(const y of [2.769,3.04])p.post(trim,[s*5.35,y,-6.55],.119,.046,16,[Math.PI/2,0,0])
  }
  // 파일 보관장, 네트워크 장비와 케이블 트레이
  for(let i=0;i<4;i++){
    const x=-6.386+i*.691
    p.box(0xb8c8c7,[x,1.024,-6.461],[.68,2.034,.721],'metal')
    p.box(0xe5e9dd,[x,1.062,-6.08],[.645,1.884,.052],'metal')
    p.box(trim,[x+.211,.955,-6.038],[.04,.234,.038])
    for(let j=0;j<3;j++)p.box(trim,[x,1.816-.049*j,-6.05],[.318,.02,.018])
  }
  for(let i=0;i<2;i++){
    const x=4.928+i*1.116
    p.box(trim,[x,1.048,-6.32],[1.062,2.08,.945],'metal')
    for(let j=0;j<11;j++){
      const y=.218+j*.164
      p.box(ink,[x,y,-5.833],[.946,.132,.081])
      for(let k=0;k<9;k++)p.box((k*j)%4?0x91df96:0xedaf5d,[x-.372+.063*k,y,-5.783],[.033,.029,.011])
    }
  }
  plant(p,-6.55,0,5.85,1.65)
  p.box(0x528098,[0,.483,-5.51],[2.653,.921,.811],'metal')
  p.slab(white,trim,[0,.951,-5.51],[2.761,.071,.935],.05,'wood')
  p.box(ink,[-.4,1.308,-5.436],[.875,.515,.079],'metal')
  p.box(trim,[-.4,1.155,-5.403],[.132,.328,.138])
  sign(root,'교사용', [0,.658,-5.092],.748,.263,'#285370')
  for(const {x,z,w,d} of labTables){
    p.slab(0xf5e4c2,blue,[x,.734,z],[w,.073,d],.035,'wood')
    p.box(0x7397a9,[x,.452,z-.293],[w-.062,.386,.048],'metal')
    p.box(trim,[x,.58,z-.209],[w-.22,.07,.152],'metal')
    for(const dx of [-2.146,-.739,.739,2.146]) {
      p.box(0x99b6c2,[x+dx,.354,z],[.073,.691,.703],'metal')
      p.box(trim,[x+dx,.045,z],[.1,.087,.769])
    }
  }
  if (!distant) exitMat(root,p,'lab')
  walls.mesh(root,'컴퓨터실 창과 블라인드',false)
  keepInView(p.mesh(root,'교탁 · 방송 스피커 · 실습대 · 장비실'),focus)
  stations(root,focus,distant)
}
