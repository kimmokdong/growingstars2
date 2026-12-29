import {lakeWalk} from './lakeWalk.ts'
import {hills} from './hills.ts'
import {tourStops,tourGroups} from './gardenTour.ts'
import {riseAt} from './terrain.ts'
import type {Game} from '../game'
import {type MapData,type Pair,type Point,pilot,preset,fullTown,trafficPilot,detailPilot,environmentPilot,brookDeck,getData} from './map.ts'

type Frame={a:Pair;b:Pair;n:Pair;stores:string[][]}
type Patch={id:number;omit?:boolean;xy:Pair[];number:string;levels:number;height:number;front?:Frame}
const ids=[642080908,642080891,642080899,642080898]
const near=(a:Pair,b:Pair)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.02

/** 벽 인덱스는 저장하지 않는다. 꼭짓점 순서가 반대여도 양 끝점과 바깥 방향을 동시에 확인한다. */
export function resolveEdge(xy:Pair[],f:Frame){
 const sign=Math.sign(xy.reduce((s,[x,z],i)=>{
  const [u,v]=xy[(i+1)%xy.length]
  return s+x*v-u*z
 },0))
 return xy.findIndex((a,i)=>{
  const b=xy[(i+1)%xy.length]
  if(!(near(a,f.a)&&near(b,f.b)||near(a,f.b)&&near(b,f.a)))return false
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
  return len>=3.5*Math.max(1,f.stores.length)&&sign*(dz*f.n[0]-dx*f.n[1])/len>.98
 })
}

/** Walking, 지면, 건물, 미니맵을 생성하기 전 한 번에 교체한다. */
export function applyPilot(core:MapData,packet:{version:number;items:Patch[]}){
 if(packet?.version!==1||packet.items.length!==ids.length||!ids.every(id=>packet.items.some(b=>b.id===id)))
  throw Error('검수 지도에서 8단지 3D 플레이를 먼저 눌러 주세요.')
 const pending=new Map(packet.items.map(b=>[b.id,b]))
 const features=core.features.flatMap(b=>{
  const p=pending.get(b.id)
  if(!p||b.layer!=='building')return [b]
  pending.delete(b.id)
  if(p.omit)return []
  const {xy,levels,height,front}=p
  if(xy.length<3||xy.length>64||!xy.every(([x,z])=>x>b.bounds[0]-9&&x<b.bounds[2]+9&&z>b.bounds[1]-9&&z<b.bounds[3]+9)||
      !(levels>=1&&levels<=130&&height>=1&&height<=450))throw Error('시범 건물 범위를 확인하세요.')
  const next={...b,xy,number:p.number.slice(0,12),surveyed:{levels,height}}
  const xs=xy.map(a=>a[0]),zs=xy.map(a=>a[1])
  next.bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
  if(b.kind==='commercial'){
   if(!front||front.stores.length>4)throw Error('대표 점포를 확인하세요.')
   const edge=resolveEdge(xy,front)
   if(edge===-1)throw Error('출입구가 새 윤곽과 일치하지 않습니다.')
   next.frontage={faces:[{edge,stores:front.stores}]}
   next.height=3.96;next.levels=1
  }else{
   const scaled=levels<=11?5:levels<=15?6:levels<=19?7:8
   next.levels=Math.min(levels,preset==='A'?10:preset==='C'?4:scaled)
   next.height=Math.max(3.2,Math.min(height,next.levels*3.12))
  }
  return [next]
 })
 if(pending.size)throw Error('시범 구역의 원본 ID가 달라졌습니다.')
 core.features=features
}

export async function visit(game:Game){
 if(game.zone==='class')await game.portalTo('hall')
 if(game.zone==='hall')await game.portalTo('yard')
 const town=game.stage.town
 if(!town||!game.outdoors||game.active)return
 const jump=(p:Point)=>{
  if(!game.outdoors||game.active)return false
  for(let i=0;i<76;i++){
   for(let j=0;j<(i?32:1);j++){
    const x=p.x+i*.4*Math.cos(j*Math.PI/16),z=p.z+i*.4*Math.sin(j*Math.PI/16)
    if(!town.walkable(x,z,.26)||!game.stage.can(x,z))continue
    game.hero.stop();game.hero.place({x,z});game.stage.refocus()
    if(fullTown)game.nav.set(p.x===29&&p.z===-3?'fish':'none')
    game.nav.reset()
    return true
   }
  }
  return false
 }
 const places:Record<string,Point>={'상가':{x:fullTown?74.13:92.85,z:-73.5},'815동':{x:106.2,z:-61},'뒷길':{x:107,z:-78.8},'쉼터':{x:109,z:-80.6},'놀이터':{x:18.1,z:7.6},'학교':{x:29,z:-3}}
 const stops:Record<string,[string,Point]>={
   '8':['8단지',places['상가']],front:['815동',places['815동']],back:['뒷길',places['뒷길']],
   brook:['실개천',brookDeck],station:['야당역',{x:629,z:-567.6}],shops:['상가골목',{x:518.12,z:-521}],
   cinema:['영화관',{x:528,z:-564.9}],mart:['이마트',{x:-787,z:-230.8}],
   fountain:['분수',{x:370,z:-1186.49}],park:['쉼터',{x:220,z:-1565}],lake:['호수공원',{x:211.395,z:-1607.649}],school:['학교',places['학교']]
 }
 if(trafficPilot)Object.assign(stops,{
   trafficSouth:['동서대로 건널목',{x:-79,z:85.99}],
   trafficGate:['운정초 신호등',{x:62.092,z:-8.86}],
   trafficJunction:['와석순환로 사거리',{x:68.054,z:-175.306}],
   trafficShops:['7·8단지 상가 앞',{x:63.057,z:-86.062}],
   trafficEntry:['7·8단지 입구',{x:63.788,z:-106.322}]
 })
 if(fullTown){
   for(const [key,{name,step:[x,z]}] of Object.entries(hills))stops[key]=[name,{x,z}]
   const {campusGate}=await import('./campuses')
   for(const f of (await getData()).features){
     const gate=campusGate(f)
     if(!gate)continue
     const [x,z]=gate.step(-3)
     stops['gate'+f.id]=[f.kind,{x,z}]
   }
   stops.fire=['119안전센터',{x:-375,z:-424}]
   stops.church=['삼마교회',{x:-437,z:-457}]
 }
 const requested=new URLSearchParams(location.search).get('start')||'8'
 const fly=environmentPilot&&requested.endsWith('-sky')
 const start=(fly?requested.slice(0,-4):requested).replace(/^envBefore-/,'')
 if(environmentPilot){
  if(detailPilot)Object.assign(stops,tourStops)
  Object.assign(stops,(await import('./environment')).scenicStops,(await import('./pilotObjects')).environmentStops)
  const q=new URLSearchParams(location.search),x=Number(q.get('ex')),z=Number(q.get('ez'))
  if(start==='envEdit'&&Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<2500&&Math.abs(z)<2500)
   stops.envEdit=['편집 위치',{x,z}]
 }
 const strip=document.createElement('div')
 strip.style.cssText='position:fixed;z-index:55;top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:5px;background:#143b3ceb;padding:6px 9px;border-radius:14px;color:white;font:bold 13px system-ui'
 strip.style.maxWidth='min(94vw,720px)'
 strip.style.flexWrap='wrap'
 if(fullTown){
  strip.style.left='46%'
  strip.style.maxWidth='min(53vw,765px)'
  strip.style.fontSize='clamp(11px,1vw,13px)'
  strip.style.width='max-content'
  strip.style.justifyContent='center'
 }
 strip.textContent=fullTown?'':pilot==='8'?'8단지':pilot==='original'?'기존 지도':pilot==='nohole'?'타원 제거 끔':'닫힌 옥상'
 if(pilot==='8'&&!fullTown){
  const menu=document.createElement('select')
  menu.title='같은 지점에서 비교 · 재접속 후 이어하기'
  menu.style.cssText='background:#ffdd86;color:#293f42;border:0;border-radius:8px;font:inherit;padding:5px'
  for(const [k,text] of [['A','A · 고층'],['B','B · 자동 높이'],['C','C · 미니어처'],['D','전체 · 고정 높이']]){
   menu.add(new Option(text,k,false,k===preset))
  }
  menu.onchange=()=>{
   const url=new URL(location.href)
   url.searchParams.set('style',menu.value)
   sessionStorage.setItem('pilot8.position',JSON.stringify([game.hero.x,game.hero.z]))
   location.replace(url)
  }
  strip.append(menu)
 }
 let fitStrip=()=>{}
 const extra=(key:string)=>key.startsWith('env')||key.startsWith('hill-')||key.startsWith('gate')||['front','back','park','fire','church','fountain','cinema'].includes(key)
 for(const [name,point] of fullTown?Object.entries(stops).filter(([k])=>environmentPilot?(trafficPilot?['envEntry','envRose','trafficGate','trafficJunction'].includes(k):['8','school'].includes(k)):!extra(k)).map(([,v])=>v):Object.entries(places)){
  const button=document.createElement('button')
  button.style.cssText='background:#fff9e9;border:0;color:#24554b;border-radius:9px;padding:5px 9px;font:inherit;cursor:pointer'
  button.textContent=name
  button.onclick=()=>{jump(point);button.blur()}
  strip.append(button)
 }
 if(fullTown){
  const more=document.createElement('select')
  more.title='다른 장소로 이동'
  more.style.cssText='border:none;padding:5px 3px;background:#ffdf8a;border-radius:9px;font:inherit;color:#214740'
  more.style.width=environmentPilot?'10em':'5.2em'
  more.add(new Option(environmentPilot?'전체 장소 이동':'더보기',''))
  if(environmentPilot){
   const compare=document.createElement('button')
   compare.textContent=detailPilot?'이전 모습 보기':'개선판 보기'
   compare.dataset.compare='';compare.title='같은 자리에서 두 시범판 비교'
   compare.style.cssText='background:#f8f1d6;color:#175951;border:none;border-radius:9px;font:inherit;cursor:pointer'
   compare.onclick=()=>{
    const url=new URL(location.href)
    url.searchParams.set('start',start)
    if(detailPilot)url.searchParams.set('detail','before')
    else url.searchParams.delete('detail')
    sessionStorage.setItem('pilot8.position',JSON.stringify([game.hero.x,game.hero.z]))
    sessionStorage.setItem('pilot8.north',String(game.stage.northUp))
    location.replace(url)
   }
   strip.append(compare)
   const north=sessionStorage.getItem('pilot8.north')
   if(north!==null){
    sessionStorage.removeItem('pilot8.north')
    if((north==='true')!==game.stage.northUp)document.getElementById(north==='true'?'s-north':'s-quarter')?.click()
   }
   const park=/^env(Park.*|Street.*|Rose|Blossom|WaterGarden|Pier|Arcade|Plaza|Avenue|Edit)$/
   const school=/Door|Road|Zone|Flag|Gate|School|Play|Chalk|Shade|Water$|Farm|West|Lot|Clock|Shuttle/
   for(const [label,keys] of [
    ...(detailPilot?tourGroups:[]),
    ['호수공원과 번화가',Object.keys(stops).filter(k=>park.test(k))],
    ['아파트 단지 안쪽',Object.keys(stops).filter(k=>k.startsWith('envBlock'))],
    ['7·8단지와 상가',Object.keys(stops).filter(k=>!(k in tourStops)&&k.startsWith('env')&&!k.startsWith('envBlock')&&!school.test(k)&&!park.test(k))],
    ['운정초 주변',Object.keys(stops).filter(k=>!(k in tourStops)&&k.startsWith('env')&&school.test(k))],
    ['다른 지역',Object.keys(stops).filter(k=>!k.startsWith('env'))]
   ] as const){
    const group=document.createElement('optgroup')
    group.label=label
    for(const k of keys)group.append(new Option(stops[k][0],k))
    more.append(group)
   }
  }else for(const key of Object.keys(stops).filter(extra))more.add(new Option(stops[key][0],key))
  more.onchange=()=>{if(more.value)jump(stops[more.value][1]);more.value='';more.blur()}
  strip.append(more)
  const resize=()=>{
   const narrow=innerWidth<1140
   const compact=innerWidth<1300
   strip.style.left=narrow?'50%':compact?'45%':'46%'
   strip.style.top=narrow?'auto':'10px'
   strip.style.bottom=narrow?'6px':'auto'
   strip.style.maxWidth=narrow?'50vw':compact?'50vw':'min(53vw,765px)'
   strip.style.gap=compact?'4px':'5px'
   strip.style.padding=compact?'5px 6px':'6px 9px'
   for(const btn of strip.querySelectorAll('button'))btn.style.padding=compact?'4px 5px':'5px 8px'
  }
  fitStrip=resize
  resize()
  addEventListener('resize',resize)
  addEventListener('pagehide',()=>removeEventListener('resize',resize),{once:true})
 }
 document.body.append(strip)
 const last=JSON.parse(sessionStorage.getItem('pilot8.position')||'null')
 sessionStorage.removeItem('pilot8.position')
 let site=false
 if(fullTown&&/^site--?\d+$/.test(start)){
  const data=await getData()
  const b=data.features.find(f=>f.layer==='building'&&f.id===Number(start.slice(5)))
  if(b){
   const front=b.frontage?.faces[0]?.edge??0
   for(let i=0;i<b.xy.length&&!site;i++){
    const j=(front+i)%b.xy.length,[x,z]=b.xy[j],[a,c]=b.xy[(j+1)%b.xy.length]
    const d=Math.max(.01,Math.hypot(a-x,c-z))
    for(const k of [2.1,-2.1]){
      const p={x:(x+a)/2+(z-c)*k/d,z:(z+c)/2+(a-x)*k/d}
      if(town.walkable(p.x,p.z,.26)&&jump(p)){site=true;break}
    }
   }
  }
 }
 if(!site&&(!last||!jump({x:last[0],z:last[1]})))jump(fullTown&&Object.hasOwn(stops,start)?stops[start][1]:places['상가'])
 const stats=document.createElement('button')
 stats.style.cssText='color:#fff;background:#234645;border:0;font:inherit;cursor:pointer'
 stats.textContent='성능'
 const detail=document.createElement('span')
 detail.hidden=true
 stats.onclick=()=>{detail.hidden=!detail.hidden;stats.blur()}
 strip.append(stats,detail)
 if(fullTown){
   strip.dataset.pilotBar=''
   await (await import('./flight')).flight(game,strip,stops,start,fly,jump)
   fitStrip()
 }
 // 지형 검수에서만 학생이 실제로 오른 높이를 읽는다. 일반 플레이 화면은 그대로 둔다.
 const meter=document.createElement('span')
 meter.style.cssText='position:absolute;top:calc(100% + 6px);left:50%;transform:translateX(-50%);padding:5px 12px;border-radius:13px;background:#164b43e8;color:#fff7d5;font-variant-numeric:tabular-nums;pointer-events:none;white-space:nowrap'
 meter.hidden=true
 if(fullTown)strip.append(meter)
 let px=game.hero.x,pz=game.hero.z,prev=riseAt(px,pz)
 const visitLake=town.root.userData.lakeGardens?lakeWalk(strip,jump):undefined
 const timer=setInterval(()=>{
  if(!strip.hidden&&game.outdoors&&!game.active)visitLake?.(game.hero)
  if(fullTown){
    const {x,z}=game.hero,y=riseAt(x,z),d=Math.hypot(x-px,z-pz)
    meter.hidden=y<.07||innerWidth<1140||!!strip.querySelector('.lake-pass:not([hidden])')
    if(!meter.hidden){
      const trend=d>.06&&d<4?(y-prev)/d:0
      const name=trend>.025?'↗ 오르막':trend<-.025?'↘ 내리막':'지면'
      meter.textContent=name+'　+'+y.toFixed(1)+' m'
    }
    px=x;pz=z;prev=y
  }
  strip.style.display=game.outdoors&&!game.active?'flex':'none'
  if(detail.hidden)return
  const s=game.stage.stats,fps=s.frames.at(-1)||0
  detail.textContent=[fps+' fps',fps?(1000/fps).toFixed(1)+'ms':'준비 중',s.calls+'회 그리기',s.triangles+' 삼각형',
   '활성 묶음 '+town.root.children.length,fullTown?'지면 +'+riseAt(game.hero.x,game.hero.z).toFixed(2)+' m':'가림 '+town.root.children.filter(m=>m.name.startsWith('옥상 · ')).length].join(' · ')
 },250)
 addEventListener('pagehide',()=>clearInterval(timer),{once:true})
 if(new URLSearchParams(location.search).has('qa')){
  Object.assign(window,{pilot8:{town,jump,strip,game,stops}})
 }
}
