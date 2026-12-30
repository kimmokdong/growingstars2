import * as T from 'three'
import {seed} from './forestParts.ts'
import {insectPerch} from './forestProps.ts'
import {joints} from './meadowRig.ts'
import type {Life} from './ecology.ts'
import type {MeadowCard} from './meadowTypes.ts'

const {abs,cos,sin,PI,min,max,exp,sqrt}=Math
const {smoothstep,lerp}=T.MathUtils
const flowers=new Set(['ff-f2d648e6','ff-83be3dfb','orchid-mantis'])
const waterMoves=new Set(['skate','swim','submerge'])
function create(scene:T.Scene,c:MeadowCard,i:number,count:number,n:number){
 const {id,move,kind,pace,beat}=c
 const random=seed(n),between=(a:number,b:number)=>lerp(a,b,random())
 const water=waterMoves.has(move),swimmer=move==='swim',skater=move==='skate'
 const diving=id==='ff-95c3db9b'
 const butterfly=kind==='butterfly'||kind==='moth'
 const flies=beat>0&&kind!=='cicada'
 const site=water?'pond':move==='nectar'||flowers.has(id)||butterfly?'flower':
  move==='climb'||kind==='cicada'||move==='sip'||move==='hide'&&kind==='beetle'?'trunk':
  move==='dig'||move==='prowl'||kind==='roach'||kind==='cricket'||id==='ff-24e49a42'?'soil':'leaf'
 const twig=site==='trunk',bloom=site==='flower'
 const dragonfly=id==='ff-b8b1543c'
 const x0=dragonfly?1.42:water?(i-1)*2.17:(i-(count-1)/2)*2.57
 const y0=water?1.77:dragonfly?2.76:site==='soil'?.88:[2.28,1.68,2.48,1.58][i]
 const z0=water?[3.41,3.76,3.12][i]:dragonfly?1.66:[1.08,1.95,1.28,2.4][i]
 const tilt=twig?[.36,.52,.22][i%3]:0
 insectPerch(scene,site,x0,y0,z0,tilt,i)
 const root=new T.Group(),rig=joints(c)
 const size=(.62+min(1.18,sqrt(c.sizeMm/65))*.5)*(water?.94:kind==='cricket'?1.36:1)
 root.name=c.name
 root.scale.setScalar(size)
 root.userData={asset:id,joints:rig,pitch:water?1.02:butterfly||kind==='dragon'?.88:twig?.44:.53}
 scene.add(root)
 const walking=move==='trail'||move==='climb'||move==='prowl'
 const pounce=move==='lunge',hop=move==='jump'
 let state:'stop'|'go'|'act'='stop',last=0,start=0,duration=between(.45,2.1)
 let sx=0,ex=0,sz=0,ez=0,bend=0,height=0,pos=0,z=0,yaw=between(-.42,-.12)
 let phase=between(0,PI*2),stride=phase,wave=phase,frequency=1,liftNow=0
 let nextScan=0,left=0,right=0,scan=0,lead=0,lastAct=false
 let status='주변을 살피는 중'
 // 몸길이 안팎의 다음 지점을 고른다. 행동은 종에 따라 대기·이동·관찰 반응 사이에서 전환한다.
 function begin(t:number,request=false){
  // 날거나 헤엄칠 때는 이따금 멈추지 않고 짧게 연달아 탐색한다.
  const onward=state==='go'&&random()<(flies||swimmer?.35:walking?.21:.08)
  state=request?'act':state==='stop'?(lastAct||random()>.54?'go':'act'):onward?'go':'stop'
  start=t
  const act=state==='act'
  sx=ex=pos;sz=ez=z
  if(state==='stop'){
   duration=between(.64,walking||flies?2.6:5.4)/sqrt(pace+.3)
   status=water?(skater?'수면 위에 떠 있는 중':swimmer?'천천히 떠서 쉬는 중':'물속에서 기다리는 중'):
    pounce?'앞다리를 접고 기다리는 중':bloom?'꽃 위에 앉아 쉬는 중':twig?'나무껍질을 딛고 쉬는 중':'주변을 살피는 중'
   return
  }
  lastAct=act
  frequency=between(.8,1.18)
  const reach=flies||swimmer||skater?.69:bloom?.16:twig?.39:.54
  const dir=abs(pos)>.19&&random()>.19?-Math.sign(pos):random()<.5?-1:1
  ex=dir*between(.16,1)*reach
  if(abs(ex-sx)<reach*.16)ex*= -1
  ez=between(-1,1)*(flies?.31:water?.21:twig?.046:.096)
  duration=between(1.45,2.8)/sqrt(pace)
  bend=between(-.2,.2)
  height=between(.39,.82)
  if(act&&(move==='signal'||move==='bask'||pounce||move==='dig')){
   ex=pos;ez=z;duration=pounce?1.45:between(2.3,4.2)
  }else if(act&&move==='nectar'){ex=ez=0}
  else if(act&&hop)duration=between(.88,1.22)
  else if(skater)duration=between(.76,1.21)
  else if(water&&!swimmer)ex*=.48
  status=act?c.active:flies?'다음 자리를 찾아 날아가는 중':skater?'수면을 미끄러지는 중':swimmer?'물속을 헤엄치는 중':water?'물속에서 자리를 바꾸는 중':twig?'나무껍질을 짚고 걷는 중':'한 걸음씩 주변을 둘러보는 중'
 }

 function tick(t:number){
  const dt=min(.12,max(0,t-last));last=t
  if(t-start>=duration)begin(t)
  const u=min(1,max(0,(t-start)/duration))
  const act=state==='act',rest=state==='stop',jump=act&&hop,show=act&&move==='signal'
  const air=flies&&!rest&&!(act&&move==='bask')
  const p=jump?smoothstep(u,.2,.83):skater?smoothstep(u,0,.79):smoothstep(u,.08,.96)
  const arc=rest?0:sin(PI*p)
  const up=jump?4*p*(1-p):air?Math.pow(arc,.62):0
  const hit=pounce&&act?smoothstep(u,.34,.42)*(1-smoothstep(u,.46,.81)):0
  const dig=act&&move==='dig',eat=act&&(move==='graze'||move==='sip'||move==='nectar')
  const previous=pos
  pos=lerp(sx,ex,p);z=lerp(sz,ez,p)+(air||swimmer?bend*arc:0)
  const dx=ex-sx,walk=(!rest&&!air&&!jump&&!swimmer&&!skater)?min(1,abs(dx)*5)*arc:0
  // 방향을 바꾸기 전 발을 늦추고 멈춰 있을 때는 마지막 방향을 유지한다.
  const target=(dx<0?-PI:0)+(dx<0?.16:-.16)+bend*arc
  if(!rest&&abs(dx)>.03)yaw=lerp(yaw,target,1-exp(-dt*(jump?17:8.5)))
  phase+=dt*(1.29+pace*.51)
  if(t>=nextScan){
   nextScan=t+between(.27,1.15);scan=between(-.19,.19)
   left=between(-.042,.037);right=between(-.037,.042);lead=between(-.65,.65)
  }
  const response=1-exp(-dt*6)
  const effort=(.88+.12*sin(phase+lead))*frequency
  const sail=butterfly&&air?1-.85*smoothstep(sin(phase*1.53),.44,.94):1
  wave+=dt*2*PI*beat*effort*(air?1:.18)
  stride+=(abs(pos-previous)/size*25+dt*(swimmer||skater?8*pace:1.1))*effort
  const push=sin(stride),thrust=swimmer||skater?arc*(.064*push-.022):0
  const signal=show?sin(phase*25)*smoothstep(sin(phase*3),-.56,.21):0
  const sniff=sin(phase*3.41+lead),nibble=eat?(1+sin(phase*8))*.5:0
  const leg=walk*.041
  const ambush=act&&move==='submerge'&&kind==='bug'?.026*cos(phase*2.4):0
  const reach=hit*.116+(dig?.062*sin(phase*12):.002*sniff)+.01*nibble+ambush
  rig.legs.set(leg*push+(skater?thrust*.67:0),leg*cos(stride)*.7,reach,
   jump?-.091*up:diving?thrust:swimmer?thrust*.48:0)
  if(swimmer&&!diving)rig.legs.x+=thrust*.65
  const feel=rig.feelers,range=kind==='ant'||kind==='cricket'||/하늘소/.test(c.name)?1.43:.66
  feel.set(lerp(feel.x,left*range,response),lerp(feel.y,right*range,response),.017*sniff*range,
   .005*cos(phase*2.2)+(kind==='cicada'?.03*signal:0))
  const flap=air?(butterfly?.88:kind==='dragon'?.33:.53)*sail*(.21+.79*up):0
  const fold=butterfly?(air?.3:act&&move==='bask'?.035:.27+.18*sin(phase)):0
  rig.wings.set(fold+flap*sin(wave)+(kind==='cricket'?signal*.083:0),.035*flap*cos(phase*3.2),kind==='dragon'?.51*flap*cos(wave):0,
   (kind==='fly'||kind==='bee')?rig.height*.42:0)

  const sway=kind==='stick'?.049*sin(phase*1.61):kind==='mantis'?.015*sniff:0
  const along=pos+sway+(hit*.102+.003*sniff)*cos(yaw)
  // 비행 도중 관찰 버튼을 연달아 눌러도 현재 높이에서 다음 행동으로 이어진다.
  const lift=jump?height*up:air?up*(height+.07*sin(phase*5.2)):0
  liftNow=lerp(liftNow,lift,1-exp(-dt*(jump?38:16)))
  const restHeight=rig.height*size
  const bob=.0035*sin(phase*2.33)+walk*.009*abs(push)
  const surface=water?skater?-.018:swimmer?-.44+.13*sin(phase)+.084*arc:
   kind==='dragon'||id==='ff-aa71ef89'?-.826:-.55+.052*sniff:0
  const depth=site==='leaf'?-.12*z-.13*along*along:twig?-.046*along-.043-1.4*z*z:move==='dig'?-.039:0
  const normal=restHeight+depth+bob+liftNow+surface-(dig?.03*abs(push):0)
  root.position.set(x0+cos(tilt)*along-sin(tilt)*normal,y0+sin(tilt)*along+cos(tilt)*normal,z0+z)
  const stalk=move==='submerge'&&id==='ff-fadf83bb'?-.48-.14*sniff:0
  const pitch=stalk+up*(.25-.5*p)-.06*nibble-.105*hit-.024*walk*push+(show?.012*signal:0)
  const bank=up*bend*1.31+walk*.046*push+sway+.008*sniff
  // 곤충 자체의 방향을 기준으로 몸을 기울인 후 가지의 경사를 적용한다.
  root.rotation.set(bank,yaw+scan*.38+sin(phase)*.028,pitch,'YZX')
  if(tilt)root.quaternion.premultiply(slope)
 }
 const slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),tilt)
 tick(0)
 const radius=size*(kind==='bee'||kind==='cricket'||butterfly?.67:.58)
 return {actor:{root,radius},tick,react:()=>begin(last,true),state:()=>status}
}
export function meadowLife(scene:T.Scene,cards:MeadowCard[],n:number):Life{
 const group=cards.map((c,i)=>create(scene,c,i,cards.length,n+(i+1)*31051))
 return {actors:group.map(a=>a.actor),tick:t=>group.forEach(a=>a.tick(t)),state:i=>group[i].state(),react:i=>group[i].react()}
}
