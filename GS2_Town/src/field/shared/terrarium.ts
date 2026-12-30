import {classic,species,type Bug,type Species} from './bugs.ts'

export type Friend=Pick<Bug,'id'|'species'|'mm'|'habit'|'pattern'|'at'> & {name:string;giver:string;hidden?:boolean}
export const food={flowers:'꽃꿀',grass:'풀잎',oak:'수액'}
export type Zone=keyof typeof food
export const zones:Record<Species,Zone>=Object.fromEntries(Object.entries(species).map(([id,s])=>[id,s.home==='water'?'grass':s.home])) as Record<Species,Zone>
export type Feed={zone:Zone;at:number;previous?:{zone:Zone;at:number}}
export const acceptsFood=(bug:Pick<Friend,'species'>)=>classic.some(id=>id===bug.species)
export type Tank={list:Friend[];feed:Feed|null;recent:Friend|null}
export const cooldown=10000
export const observeTime=1200
export const hiddenName='이름 쉬는 중'
export const TERRARIUM={x:-5.1,z:-.45,w:.58,d:1.66}
export const terrariumSpot={kind:'terrarium' as const,x:TERRARIUM.x,z:TERRARIUM.z,range:.8,label:'우리 반 테라리움'}

export function nearTank(q:{x:number;z:number}){
 const dx=q.x-TERRARIUM.x,dz=q.z-TERRARIUM.z
 return dx>=TERRARIUM.w/2+.19&&Math.hypot(dx,dz)<=terrariumSpot.range
}
export const names=[
 '구름이','콩이','햇살이','별이','달이','반디','도토리','단추','솜이','살구',
 '호두','초롱이','바람이','나래','이슬이','송이','햇님','복숭아','방울이','두리',
 '봄이','여름이','가을이','겨울이','씨앗이','새싹이','꽃비','솔방울','풀잎이','단비',
 '보리','구슬이','모래','오디','하루','푸름이','노을이','달콩이','조약돌','봄비'
]

export function nameError(value:unknown){
 if(typeof value!=='string'||!value.trim())return '별명을 적어 주세요.'
 if(value.length>8)return '별명은 여덟 글자까지 적어 주세요.'
 if(!/^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 ]+$/.test(value))return '한글, 영문, 숫자, 띄어쓰기만 써 주세요.'
 const plain=value.replaceAll(' ','').toLowerCase()
 if(/\d{5}/.test(plain))return '연락처처럼 숫자 다섯 개를 이어 쓰지 말아 주세요.'
 if(/시[발바빨]|씨[발바빨]|십[알발]|ㅅㅂ|ㅆㅂ|병신|븅신|ㅂㅅ|개새|새끼|꺼져|미친|좆|존나|지랄|ㅈㄹ|닥쳐|엿먹|죽어|바보|멍청|찐따|찌질|왕따|극혐|못생|뚱[땡보]|fuck|shit|bitch|asshole|sibal|ssibal/.test(plain))
  return '친구에게 상처가 되는 말은 빼 주세요.'
 return ''
}

// 목록을 한 바퀴 돌 때까지 여섯 마리씩 보여 주고, 직접 고른 친구는 마지막 자리에 넣는다.
export function visible(list:Friend[],t:number,selected?:string){
 if(list.length<=6)return list
 const start=Math.floor(t/20000)*6%list.length
 const view=Array.from({length:6},(_,i)=>list[(start+i)%list.length])
 const pick=list.find(b=>b.id===selected)
 if(pick&&!view.includes(pick))view[5]=pick
 return view
}

export function television(tank:Tank,t:number, fixed=false){
 const {list,recent}=tank
 const arrival=recent&&t>=recent.at&&t-recent.at<6000?recent:null
 if(!fixed&&!arrival&&(!list.length||Math.floor(t/20000)%2===0))return null
 const step=fixed?Math.floor(t/5000):Math.floor(t/40000)*4+Math.floor(t/5000)%4
 return {arrival,focus:arrival??list[step%list.length]}
}

const smooth=(x:number)=>{
 const u=Math.max(0,Math.min(1,x))
 return u*u*(3-2*u)
}
const blend=(a:number,b:number,u:number)=>a+(b-a)*u
const weight=(ms:number)=>smooth((ms-400)/1400)*(1-smooth((ms-9500)/1900))
export const targets={flowers:{x:-.51,y:.19,z:.09},grass:{x:0,y:.049,z:.11},oak:{x:.51,y:.25,z:.094}}

// 유리장 바닥 가운데를 원점으로 삼는다. 이전 먹이에서 돌아오는 중에도 위치를 이어 준다.
// 먹이로 다가가는 순간과 먹는 동안을 한 가지 모습으로 관찰한다.
export const scene=(mode:string)=>mode==='rest'?'rest':mode==='feed'||mode==='eat'?'feed':undefined

// 같은 학급 시각과 개체 ID로 교실·관찰실·서버가 같은 행동 구간을 선택한다.
export function motionRoll(seed:number,step:number,channel:number){
 let n=seed^Math.imul(step,0x9e3779b1)^Math.imul(channel,0x45d9f3b)
 n=Math.imul(n^n>>>16,0x7feb352d)
 n=Math.imul(n^n>>>15,0x846ca68b)
 return ((n^n>>>16)>>>0)/4294967296
}

export function pose(bug:Pick<Friend,'id'|'species'|'habit'>,t:number,feed?:Feed|null){
 // 교실 먹이 세 종류에 반응하는 친구만 식사 기록을 남긴다. 물속 곤충은 풀잎을 따라 나오지 않는다.
 if(feed&&!acceptsFood(bug))feed=null
 let seed=0
 for(const c of bug.id)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
 seed=Math.imul(seed^seed>>>16,2654435761)>>>0
 const zone=zones[bug.species],target=targets[zone]
 const wing=zone==='flowers',jump=zone==='grass'
 const rand=(step:number,channel:number)=>motionRoll(seed,step,channel)
 const motion=species[bug.species].motion
 const stepMs=(wing?4440:jump?motion==='jump'?3510:4890:5690)*[1.24,.84,.98,1.13][bug.habit]*(.92+.18*rand(0,17))
 const local=t/stepMs+seed/4294967296
 const start=(i:number)=>i+.32*rand(i,1)
 let n=Math.floor(local)
 if(local<start(n))n--
 const elapsed=(local-start(n))*stepMs
 const interval=(start(n+1)-start(n))*stepMs
 // 짧은 이동 뒤 오래 쉬기도 하고, 가끔 긴 휴식 없이 탐색을 이어 간다.
 const base=wing?1850:jump?motion==='jump'?650:1940:2270
 const duration=Math.min(interval*.91,base*(.79+rand(n,2)*.88))
 const phase=Math.min(1,elapsed/duration),u=smooth(phase)
 const rise=Math.sin(Math.PI*phase)
 const span=wing?.097:jump?.128:.023
 const point=(i:number)=>target.x+span*(2*rand(i,3)-1)
 const height=(i:number)=>.095+rand(i,4)*.343
 const depth=(i:number)=>.121*rand(i,5)-.05
 const from=point(n),to=point(n+1)
 let x=blend(from,to,u)+(wing?.036*Math.sin(phase*2*Math.PI)*rise:0)
 let y=wing?.19+(.14+.132*rand(n,6))*rise:jump?.049+(.075+.052*rand(n,6))*rise:blend(height(n),height(n+1),u)
 let z=wing||jump?blend(depth(n),depth(n+1),u)+(wing?.074*rise:0):.094
 const heading=(i:number)=>Math.atan2(point(i+1)-point(i),depth(i+1)-depth(i))
 const dir=heading(n),turnTo=heading(n+1)-dir
 let yaw=jump||wing?dir+Math.atan2(Math.sin(turnTo),Math.cos(turnTo))*smooth((elapsed-interval+420)/420):Math.PI
 let mode=phase===1?'rest':wing?'fly':jump?'jump':'climb'
 const ms=feed?t-feed.at:0
 const prev=feed?.previous
 const before=prev?.zone===zone?weight(t-prev.at):0
 const active=feed?.zone===zone&&ms>=400
 const amount=active?blend(before,1,weight(ms)):before
 const turn=active?smooth((ms-400)/420)*(1-smooth((ms-9500)/1600)):0
 if(active||amount){
  const side=(seed%7-3)*.018
  const dx=target.x+side-x,dz=target.z-z
  const heading=Math.atan2(dx,dz)
  const delta=heading-yaw
  yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*turn
  x+=dx*amount
  y=blend(y,target.y,amount)
  z+=dz*amount
  if(active&&ms<1800)mode='feed'
  else if(amount>.99)mode='eat'
  else if(amount>0)mode=wing?'fly':jump?'walk':'climb'
 }
 return {x,y,z,yaw,phase,mode,step:n,duration,elapsed,interval,amount}
}
