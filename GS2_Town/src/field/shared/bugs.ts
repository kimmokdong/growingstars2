import type {Habitat} from './ground.ts'

import {bugCards} from './wildCards.ts'

const original={
 butterfly:{name:'배추흰나비',mm:42,patterns:['한 점','두 점','금빛 줄','물결 끝'],note:'날개를 두 번 떨고 꽃 사이를 날아요.',place:'꽃밭'},
 hopper:{name:'메뚜기',mm:34,patterns:['연두 띠','갈색 점','노랑 줄','초록 줄'],note:'몸을 낮췄다가 바라보는 쪽으로 뛰어요.',place:'풀밭'},
 stag:{name:'사슴벌레',mm:52,patterns:['밤색 등','검은 점','구리 줄','금빛 끝'],note:'더듬이를 움직이며 나무줄기를 오르내려요.',place:'참나무'}
}
export const habits=['한곳에 오래 머물러요','자주 자리를 옮겨요','눈치가 빨라요','느긋해요']
export type HabitatKind=Habitat['kind']|'water'
type Motion='fly'|'jump'|'climb'|'crawl'|'swim'
type Info=typeof original.butterfly & {home:HabitatKind;motion:Motion;portrait:number;model?:string}
export type Species=keyof typeof original|typeof bugCards[number][0]
export const classic=['butterfly','hopper','stag'] as const
export const species={} as Record<Species,Info>
const locations={flowers:'꽃밭',grass:'풀밭',oak:'참나무',water:'데크 물가'}
const notes={
 fly:'천천히 다가가 앉을 때를 기다려요.',jump:'뛰는 방향을 보고 착지할 때를 노려요.',
 climb:'나무 반대편으로 숨지 않도록 걸어서 다가가요.',crawl:'풀잎 사이를 걸어갈 때 앞쪽을 노려요.',swim:'데크 가까이 다가올 때 물가에서 채를 휘둘러요.'
}
bugCards.forEach(([model,name,mm,,move],portrait)=>{
 const id=classic.find(key=>original[key].name===name)??model
 const water=['skate','swim','submerge'].includes(move)||name==='나비잠자리'
 const motion:Motion=move==='jump'?'jump':move==='climb'||move==='signal'?'climb':
  water&&move!=='patrol'?'swim':['nectar','bask','patrol','sip'].includes(move)?'fly':'crawl'
 const home=water?'water':motion==='fly'?'flowers':motion==='climb'?'oak':'grass'
 const data={home,motion,portrait} as const
 species[id]=id in original?{...original[id as keyof typeof original],...data}:
  {...data,model,name,mm,place:locations[home],patterns:['기본색','서늘한 빛','따뜻한 빛','풀빛'],note:notes[motion]}
})
export const guestKinds=(home:HabitatKind)=>(Object.keys(species) as Species[]).filter(k=>species[k].model&&species[k].home===home)
export type Bug={id:string;species:Species;mm:number;pattern:number;habit:number;place:string;at:number}
export type Book={count:number;best:number;patterns:number[];seen:('rest'|'feed')[];first:number}
export type Collection={box:Bug[];book:Partial<Record<Species,Book>>}
export type Point={x:number;z:number}
export type Aim=Point & {yaw:number}
export type Perch=Aim & {h:number;index?:number}
export type Scout=Point & {speed:number;wait:number}
export type Segment=Omit<Bug,'at'|'place'> & {
 habitat:string;seed:number;mode:string;from:Perch;to:Perch;t0:number;dur:number
 jumps?:number;escape?:boolean;tree?:Point
}
export const capacity=16
export const contact=200
export const recovery=700
export const variant=(b:Pick<Bug,'species'|'pattern'>)=>b.species+'-'+b.pattern
export function parseVariant(key?:string|null){
 const m=/^([a-z0-9-]+)-([0-3])$/.exec(key??'')
 if(m&&Object.hasOwn(species,m[1]))return {species:m[1] as Species,pattern:Number(m[2])}
}
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const angle=(a:Point,b:Point)=>Math.atan2(b.x-a.x,b.z-a.z)
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const clamp=(v:number)=>Math.min(1,Math.max(0,v))
const ease=(v:number)=>clamp(v)**2*(3-2*clamp(v))
const lerp=(a:number,b:number,u:number)=>a+(b-a)*u
const offset=(p:Point,yaw:number,d:number)=>({x:p.x+d*Math.sin(yaw),z:p.z+d*Math.cos(yaw)})
const rand=(seed:number)=>((Math.imul(seed,1664525)+1013904223)>>>0)
const unit=(seed:number)=>rand(seed)/4294967296
export const mouth=(a:Aim)=>offset(a,a.yaw,1.1)

export function sites(h:Habitat):Perch[]{
 const [x,z]=h.center
 const count=h.kind==='flowers'?9:h.kind==='grass'?10:1
 return Array.from({length:count},(_,index)=>{
  const yaw=index*2.4+.36
  const d=h.kind==='oak'?h.r+.06:index===0?0:h.r*(.28+.6*Math.sqrt(index/count))
  return {...offset({x,z},yaw,d),yaw,index,h:h.kind==='oak'?.54:h.kind==='flowers'?.39:.13}
 })
}

export function position(b:Segment,now:number){
 const {from:a,to:c,mode}=b
 const phase=clamp((now-b.t0)/b.dur)
 const u=mode==='jump'?phase:ease(phase)
 let x=lerp(a.x,c.x,u),z=lerp(a.z,c.z,u),h=lerp(a.h,c.h,u)
 let yaw=a.yaw+turn(c.yaw-a.yaw)*u
 if(mode==='fly'){
  const wave=Math.sin(Math.PI*phase)
  const side=wave*(unit(b.seed)-.5)*1.25
  x+=Math.cos(yaw)*side
  z-=Math.sin(yaw)*side
  const peak=b.escape?2.15:1.5
  h=lerp(a.h,peak,ease(phase/(b.escape?.16:.48)))+(c.h-peak)*ease((phase-.65)/.35)
 }else if(mode==='jump')h+=.83*4*phase*(1-phase)
 else if(mode==='crouch')h-=.054*ease(phase)
 else if(b.tree){
  const radius=distance(a,b.tree)
  const point=offset(b.tree,yaw,radius)
  x=point.x;z=point.z
 }
 return {x,z,h,yaw,phase,mode}
}

export function hit(b:Segment,a:Aim,now:number){
 const p=position(b,now)
 const gap=distance(mouth(a),p)
 if(gap>.58||p.h>1.35||b.mode==='hidden'||b.mode==='hide'||b.mode==='alert')return false
 return !b.tree||Math.abs(turn(angle(b.tree,a)-p.yaw))<=55*Math.PI/180
}

export function aimAt(list:Segment[],a:Aim,now:number){
 const tip=mouth(a)
 return list.filter(b=>hit(b,a,now)).sort((b,c)=>distance(position(b,now),tip)-distance(position(c,now),tip))[0]
}

export function miss(list:Segment[],a:Aim,now:number){
 const nearest=list.map(b=>({b,p:position(b,now)})).sort((b,c)=>distance(b.p,a)-distance(c.p,a))[0]
 if(!nearest||distance(nearest.p,a)>2.8)return '조금 더 가까이'
 const {b,p}=nearest
 if(b.tree&&(b.mode==='hide'||b.mode==='hidden'||Math.abs(turn(angle(b.tree,a)-p.yaw))>55*Math.PI/180))return '나무 반대편으로 숨었어요'
 if(b.mode==='alert'||b.escape&&p.h>1.35)return '걸어서 다가가 봐요'
 if(p.h>1.35)return '너무 높아요. 내려올 때를 기다려요'
 if(Math.abs(turn(angle(a,p)-a.yaw))>.55)return '다른 쪽을 보고 있어요'
 return '조금 더 가까이'
}

function segment(b:Segment,mode:string,now:number,dur:number,from:Perch,to=from):Segment{
 return {...b,mode,t0:now,dur,from,to,seed:rand(b.seed),escape:undefined}
}

function rest(b:Segment,now:number,p:Perch){
 const u=unit(b.seed)
 if(species[b.species].motion==='fly'){
  const dur=2600+2000*clamp(u+[.25,-.25,0,.12][b.habit])
  return segment(b,'rest',now,Math.round(dur),p)
 }
 if(species[b.species].motion==='climb'){
  const h=p.h>.8?.5:1.1
  return segment(b,'climb',now,[6200,3900,4600,5700][b.habit],p,{...p,h})
 }
 if(['crawl','swim'].includes(species[b.species].motion))return segment(b,'rest',now,1800+Math.round(2300*u),p)
 const jumps=b.jumps??0
 return segment(b,'rest',now,jumps===3?3000:jumps?1000:[6200,3200,4800,5600][b.habit],p)
}

export function spawn(b:Segment,now:number,arrival:boolean){
 const p=b.to
 if(!arrival||species[b.species].home==='water')return rest(b,now,p)
 if(species[b.species].motion==='fly')return segment(b,'fly',now,2600,{...offset(p,p.yaw+Math.PI,5),h:1.5,yaw:p.yaw},p)
 if(species[b.species].motion==='climb')return segment(b,'climb',now,3100,{...p,h:.12},p)
 return segment(b,'walk',now,2400,{...offset(p,p.yaw+Math.PI,2.2),h:p.h,yaw:p.yaw},p)
}

function fly(b:Segment,now:number,flowers:Perch[],escape:boolean){
 const from=b.to
 const options=flowers.filter(p=>p.index!==from.index)
 options.sort((a,c)=>distance(c,from)-distance(a,from))
 const to=options[escape?0:Math.floor(unit(b.seed)*options.length)]??from
 const yaw=angle(from,to)
 const dur=escape?2200:2000+Math.round(unit(rand(b.seed))*1000)
 return {...segment(b,'fly',now,dur,{...from,yaw},{...to,yaw}),escape}
}

function jump(b:Segment,now:number){
 const jumps=(b.jumps??0)+1
 const from={...b.to,h:b.to.h-.054}
 const to={...b.to,...offset(from,from.yaw,2.2+.4*(jumps-1))}
 return {...segment(b,'jump',now,500,from,to),jumps}
}

// 구간이 끝나면 예정된 시각부터 이어서 계산한다. 놀라는 순간만 실제 접근 시각을 쓴다.
export function advance(b:Segment,now:number,near:Scout[],places:Perch[],walkable:(p:Point)=>boolean):Segment{
 const end=b.t0+b.dur
 if(now>=end){
  if(b.mode==='alert'||b.mode==='rest'&&species[b.species].motion==='fly')return fly(b,end,places,b.mode==='alert')
  if(b.mode==='crouch')return jump(b,end)
  if(b.mode==='hide')return segment(b,'hidden',end,3500,b.to)
  if(b.mode==='hidden')return segment(b,'return',end,600,b.to,{...b.to,yaw:b.to.yaw-Math.PI})
  if(b.mode==='rest'&&['crawl','swim'].includes(species[b.species].motion)){
   const options=places.filter(q=>q.index!==b.to.index&&distance(q,b.to)<3)
   const dest=options[Math.floor(unit(b.seed)*options.length)]??b.to
   const yaw=angle(b.to,dest)
   return segment(b,'walk',end,1800+Math.round(1400*unit(rand(b.seed))),{...b.to,yaw},{...dest,yaw})
  }
  if(b.mode==='rest'&&species[b.species].motion==='jump'){
   if(b.jumps&&b.jumps<3&&near.some(q=>distance(q,b.to)<=2.7))return segment(b,'crouch',end,450,b.to)
   const yaw=b.to.yaw+1.2+unit(b.seed)*2.6
   const p={...b.to,yaw}
   const to={...p,...offset(p,yaw,1.4)}
   return walkable(to)?segment({...b,jumps:0},'walk',end,1800,p,to):rest({...b,jumps:0},end,p)
  }
  return rest(b,end,b.to)
 }
 const p=position(b,now)
 if(species[b.species].motion==='fly'&&b.mode==='rest'){
  const wait=[700,700,520,860][b.habit]
  if(near.some(q=>distance(p,q)<=2.4&&q.speed>1.7||distance(p,q)<=1.05&&q.wait>=wait))return segment(b,'alert',now,400,b.to)
 }
 if(species[b.species].motion==='climb'&&b.mode==='climb'&&near.some(q=>distance(q,b.tree!)<=3&&q.speed>1.7)){
  const from={...b.from,h:p.h}
  return segment(b,'hide',now,600,from,{...from,yaw:from.yaw+Math.PI})
 }
 if(species[b.species].motion==='jump'&&(b.mode==='walk'||b.mode==='rest'&&!b.jumps)&&near.some(q=>distance(q,p)<=2.7)){
  const from={...b.to,x:p.x,z:p.z}
  return segment(b,'crouch',now,450,from)
 }
 return b
}
