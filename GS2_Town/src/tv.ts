import './tv.css'
import {gardenNames} from './field/shared/garden'
import './field/tag/tag.css'
import {TVField,screens} from './tv-field'
import {terrariumScreen} from './field/terrarium/tv.ts'
import './field/terrarium/style.css'
import type {Summary} from './field/shared/litter.ts'
import {pieceInfo} from './artworks'
import {Link} from './sync'
import {icon,picture} from './icons'
import {online,className,byId,clock,dateText,left,lessonLabel,timetable,labels,categories,esc,toast,query,type Public,type Exhibit} from './data'
import {seatGrid} from './school/layout'
import {createTVClass} from './school'

type Screen='home'|'lesson'|'recall'|'exhibit'|'break'
function screen(s:Public):Screen{
 if(s.mode==='recall')return 'recall'
 if(s.mode==='lesson'||s.program==='lesson')return 'lesson'
 if(s.program==='terrarium')return 'home'
 if(s.program!=='auto')return s.program
 return s.until||s.count?'break':'home'
}
const phrases={home:'오늘의 교실',lesson:'수업 중',recall:'교실 복귀',exhibit:'우리 반 전시',break:'자유 활동'}
const works=(list:Exhibit[],start=0,amount=4)=>{
 const full=amount===4
 return Array.from({length:Math.min(amount,list.length)},(_,i)=>{
   const index=list.length-1-(i+start)%list.length,p=list[index],{name,art,caption}=pieceInfo(p)
   const title=name===caption?labels[p.item]:caption
   const media=full?`<div class="v-paper">${art}</div>`:art
   return `<figure data-art-index="${index}" data-type="${p.item}" style="--r:${[1.34,-1.42,-.95,1.08][i%4]}deg">${media}<figcaption title="${caption}">${full?`<small>${title}</small><strong>${name}</strong>`:name}</figcaption></figure>`
 }).join('')
}
export async function start(){
 const preview=query.has('preview')
 const link=new Link<Public>('tv')
 await link.ready
 const app=byId('app')
 app.className='tv-screen'
 app.innerHTML=`<header class="v-head"><img src="/mark.svg" alt=""><h1>${className}</h1><span id="v-mode"></span><span id="v-date"></span><time id="v-clock"></time><button id="v-full">${icon('expand')} 전체 화면</button>${online?'<button id="v-logout">로그아웃</button>':''}</header>
 <section id="v-field" hidden></section>
 <div id="v-main">
  <section class="v-left">
    <div id="v-now"></div>
    <div id="v-next"></div>
    <div id="v-info"></div>
  </section>
  <section class="v-scene">
    <canvas id="v-room" aria-label="우리 반 3D 교실"></canvas>
    <div id="v-flat" hidden></div>
    <div id="v-corner"></div>
    <div id="v-garden" hidden></div>
    <div id="v-clean" hidden>우리 반이 정리한 동네 <strong></strong><span></span><i></i></div>
    <div id="v-banner"></div>
    <div id="v-exhibits"></div>
  </section>
  <section id="v-plan"></section>
  <section id="v-goal"></section>
 </div>
 <section id="v-bottom" role="status" aria-live="polite"></section>`
 const el=(id:string)=>byId('v-'+id)
  const tank=terrariumScreen(()=>link.now())
  screens.push(tank)
  const field=new TVField(el('field'),el('main'),()=>link.now())
 const clean=el('clean')
 const number=clean.querySelector('strong')!
 const recent=clean.querySelector('i')!
 let total=-1
 link.onField=data=>field.update(link.state,data)
 let model:ReturnType<typeof createTVClass>|undefined
 let prev='',minute='',workPage=-1,lastSection:Screen='home',lastRev=-1
 if(online)el('logout').onclick=async()=>{await (await import('./sign-in')).logout()}
 const full=el('full')
 full.hidden=preview
 function fullState(){
  full.innerHTML=document.fullscreenElement?icon('minimize')+' 나가기':icon('expand')+' 전체 화면'
  app.classList.toggle('is-full',!!document.fullscreenElement)
 }
 full.onclick=async()=>{
  try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await document.documentElement.requestFullscreen()
  }catch{toast('브라우저에서 F11을 눌러 전체 화면을 켜세요.')}
 }
 document.addEventListener('fullscreenchange',fullState)
 let idle=0
 function wake(){
  clearTimeout(idle);app.classList.remove('idle')
  idle=window.setTimeout(()=>app.classList.add('idle'),4000)
 }
 document.addEventListener('pointermove',wake);document.addEventListener('keydown',wake);wake()
 function drawSchool(s:Public){
  const data={season:s.season,seats:s.seats,shares:s.shares,board:s.board,layout:s.layout,me:'',gardenStage:s.campus?.stage}
  if(!model&&!query.has('flat')){
   try{model=createTVClass(byId<HTMLCanvasElement>('v-room'),data)}catch{ /* 2D 좌석도 사용 */ }
  }
  if(model){model.update(data);return}
  el('room').hidden=true;el('flat').hidden=false
  el('flat').dataset.layout=s.layout
  el('flat').dataset.size=String(s.seats.length)
  el('flat').innerHTML=s.seats.map((p,n)=>`<span class="${p.online?'online':''}" style="${seatGrid(s.layout,s.seats.length,n)}">${esc(p.name)}${p.display?icon('star'):''}</span>`).join('')
 }
 function schedule(s:Public,t:number,kind:Screen){
  if(online){
   const count=s.count,registered=s.size??0,stage=gardenNames[s.campus!.stage]
   el('plan').innerHTML='<div>'+icon('users')+'우리 반</div>'+[
    ['등록',registered+'명'],['접속',count+'명'],['착석',s.seats.filter(p=>p.seated).length+'명'],
    ['활동 중',categories.reduce((n,k)=>n+s.doing[k],0)+'명'],['반 전시',s.shares.length+'점'],
    ['정원',s.campus!.points+'점'],['동네 정리',(s.field?.litter?.total??0)+'개']
   ].map(([title,n])=>'<div><small>'+title+'</small><b>'+n+'</b></div>').join('')
   el('next').innerHTML=`<div><span>우리 반 정원</span><time>${s.campus!.points}점</time></div><p>${icon('leaf')}${stage}</p>`
   el('info').innerHTML=`<div class="v-participants">${icon('users')} 접속 <strong>${count} / ${registered}명</strong></div><div class="v-activities">${categories.map(k=>`<div>${picture(k)}<span>${labels[k]}</span><b>${s.enabled[k]?s.doing[k]:'–'}</b></div>`).join('')}</div>`
  }else{
  const {current,cur,next,name,idx,after}=timetable(t,s.timetable)
  const lesson=kind==='lesson'
  const subject=lesson&&cur?cur:next
  const caption=lesson&&cur?'이번 시간':idx<0?'다음 등교일':idx===0?'오늘 첫 시간':'다음 시간'
  el('plan').innerHTML=`<div>${icon('clock')}시간표<small>예시</small></div>`+s.timetable.map((r,i)=>`<div class="${current===i?'v-current':idx===i?'v-next':''}"><small>${lessonLabel(i)} · ${r.start}</small><b data-long="${r.subject.length>5}">${esc(r.subject)}</b></div>`).join('')
  el('next').innerHTML=`<div><span>${caption}</span><strong data-long="${subject.subject.length>6}">${esc(subject.subject)}</strong><time>${subject.start}</time></div><p data-long="${subject.bring.length>20}">${icon('bag')}<b>${esc(subject.bring)}</b></p>`
  if(kind==='break'){
   el('info').innerHTML=`<div class="v-participants">${icon('users')} 지금 참여 중 <strong>${s.count}명</strong></div><div class="v-activities">${categories.map(k=>`<div>${picture(k)}<span>${labels[k]}</span><b>${s.doing[k]}</b></div>`).join('')}</div>`
  }else{
   el('info').innerHTML=`<div class="v-food"><span>${icon('food')} 오늘 급식 <small>예시</small></span><b data-long="${s.menu.length>36}">${esc(s.menu)}</b></div><div class="v-weather"><span>${icon('sun')} 날씨 <small>예시</small></span><b data-long="${s.weather.length>16}">${esc(s.weather)}</b></div>`
  }
  }
  const name=online?phrases[kind]:timetable(t,s.timetable).name
  const isBreak=kind==='break', recall=kind==='recall'
  el('now').innerHTML=`<span>${recall?'정리할 시간':isBreak?s.until?'남은 자유 시간':'지금은 자유 활동':name}</span><strong id="v-number"></strong>${recall?'<small>초 후에 교실로 돌아가요</small>':''}`
  el('banner').innerHTML=kind==='lesson'?`<span>${icon('board')} 선생님 안내</span><p data-words="${s.board.length>58?'many':s.board.length>30?'medium':'few'}">${esc(s.board)}</p>`:kind==='recall'?`${icon('bell')}<strong>교실로 모여요</strong><p>하던 일을 정리하고<br>‘내 자리로’를 눌러 주세요.</p>`:''
 }
 function showWorks(s:Public,kind:Screen,t:number){
  const n=s.shares.length,isGallery=kind==='exhibit',limit=isGallery?4:3
  // 새 작품은 즉시 9초간 보이고, 이후 한 장씩 넘겨 120점도 4분 30초 이내에 모두 보인다.
  const elapsed=n?Math.max(0,t-s.shares[n-1].ts):0
  const pager=n>limit?Math.floor(elapsed/9000)*limit%n:0
  if(workPage===pager)return
  workPage=pager
  const out=el('exhibits')
  out.hidden=!isGallery&&(kind!=='break'||!n)
  out.innerHTML=isGallery?(n?`<div class="v-gallery" data-count="${Math.min(n,4)}">${works(s.shares,pager,4)}</div>`:`<div class="v-invite">${picture('explore')}<strong>첫 작품을 기다려요</strong><span>내 책상에 기념품을 놓고 ‘반에 공유’를 눌러 보세요.</span></div>`):`<div class="v-ribbon">${works(s.shares,pager,3)}</div>`
 }
 function refresh(){
  const s=link.state,t=link.now(),kind=screen(s)
  field.update(s)
  const label=el('field').querySelector('.v-tank')?'테라리움':phrases[kind]
  if(el('mode').textContent!==label)el('mode').textContent=label
  const newRev=prev!==s.epoch||lastRev!==s.rev
  const data:Summary|undefined=s.field?.litter
  clean.hidden=!data||kind!=='break'&&kind!=='home'
  if(data){
   if(prev!==s.epoch||total!==data.total){
    total=data.total
    number.textContent=total+'개'
    clean.querySelector('span')!.textContent='목표까지 '+(data.goal-total)+'개'
    recent.innerHTML=data.last?picture('litter-'+data.last.kind):''
    if(data.last&&t-data.last.at<1800&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
     number.animate([{transform:'scale(1)'},{transform:'scale(1.28)'},{transform:'scale(1)'}],320)
   }
   recent.hidden=!data.last||t-data.last.at>=1800
  }
  if(newRev){
   prev=s.epoch;lastRev=s.rev;workPage=-1
   app.dataset.view=kind;app.dataset.live=String(!!s.broadcast)
   drawSchool(s)
   el('corner').innerHTML=icon('users')+' '+s.count+'명'
   el('garden').hidden=!s.campus||(!s.persistent&&!s.campus.points)||!['home','break'].includes(kind)
   if(s.campus)el('garden').innerHTML=icon('leaf')+' 우리 반 정원　'+gardenNames[s.campus.stage]+' · '+s.campus.points+'점'
   const msg=s.broadcast?.text??s.board
   const quiet=kind==='recall'||kind==='lesson'
   el('bottom').hidden=quiet&&!s.broadcast
   el('bottom').dataset.words=msg.length>63?'many':msg.length>34?'medium':'few'
   el('bottom').innerHTML=`<span>${icon(s.broadcast?'broadcast':'board')}${s.broadcast?'선생님 방송':'오늘의 안내'}</span><p>${esc(msg)}</p>`
   const n=s.shares.length
   el('goal').innerHTML=`<div><span>${n>=4?'목표 달성':'우리 반 전시'}</span><strong>${n}<small>${n>4?'점':'/4'}</small></strong></div><div class="v-stars">${Array.from({length:4},(_,i)=>`<span class="${i<n?'filled':''}">${icon('star')}</span>`).join('')}</div>`
  }
  if(newRev||minute!==clock(t)||kind!==lastSection){
   minute=clock(t);lastSection=kind
   el('date').textContent=dateText(t);el('clock').textContent=minute
   schedule(s,t,kind)
  }
  const recall=kind==='recall',timed=kind==='break'&&!!s.until
  const value=recall?String(Math.max(0,Math.ceil((s.returnAt-t)/1000))):timed?left(s.until,t):minute
  if(el('number').textContent!==value)el('number').textContent=value
  showWorks(s,kind,t)
 }
 link.watch(refresh)
 setInterval(refresh,250)
 window.addEventListener('pagehide',e=>{if(!e.persisted){field.dispose();model?.dispose()}})
}
