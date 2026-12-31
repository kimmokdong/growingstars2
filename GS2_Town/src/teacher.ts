import './teacher.css'
import {gardenCard,reviewList} from './campus'
import {mountField} from './teacher-field'
import {pieceInfo,workCaption} from './artworks'
import {Link} from './sync'
import {seatGrid} from './school/layout'
import {online,demo,demoNote,byId,esc,toast,clock,dateText,pad,left,lessonLabel,room,className,programNames,zones,seasons,modes,layouts,categories,activities,names,labels,items,type Layout,type Item,type Person,type Teacher,type Entry} from './data'
import {icon,picture} from './icons'

const title = (i:string,text:string)=>icon(i)+'<span>'+text+'</span>'
const keys:Record<string,string>={presence:'등교와 접속',area:'구역 이동',return:'교실 복귀',notice:'안내와 방송',role:'개인 역할',campus:'하루 기록·성장',desk:'책상 전시·착석',share:'반 공유',seats:'좌석',mode:'운영 모드',style:'외모',...labels}
const input=(name:string,value:string,len:number,placeholder='')=>`<input name="${name}" value="${esc(value)}" maxlength="${len}" placeholder="${placeholder}" autocomplete="off" required>`
const options=(list:[string,string][],value:string)=>list.map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${esc(v)}</option>`).join('')
const tag=(p:Person)=>p.empty?'미등록':p.online?p.simulation?'모의':p.activity?labels[p.activity.item]+' 중':p.sit?'착석':zones[p.zone]:'비접속'
const tvUrl=online?'/tv':'/tv?room='+room

export async function start(){
 const link=new Link<Teacher>('teacher')
 await link.ready
 const app=byId('app')
 app.className='teacher'
 app.innerHTML=`
 <header class="t-top">
  <div class="t-brand"><img src="/mark.svg" width="42" height="42" alt=""><div><small>그로잉스타즈 2 · 교사</small><h1>${className}</h1></div></div>
  <div id="t-mode"></div><div id="t-count"></div>
  <time id="t-clock"></time>
  ${online?'<button data-do="accounts" class="t-btn">학생 계정</button>':''}
  <button data-do="field" class="t-btn">${title('map','동네 활동')}</button>
  <button data-do="broadcast" class="t-btn t-send">${title('broadcast','방송 보내기')}</button>
  <button id="t-call" data-do="recall" class="t-btn primary">${title('bell','교실로 모이기')}</button>
 </header>
 <div class="t-main">
  <div class="t-controls">
   <div class="t-row">
    <button class="t-btn" data-do="lesson">${title('board','수업 시작')}</button>
    <button class="t-btn" data-do="free">${title('clock','자유 활동')}</button>
    <div id="t-open" class="t-row"></div>
   </div>
   <div class="t-row">
    <button class="t-plain" data-do="campus">${title('book','하루 기록')}<b id="t-unread"></b></button>
    <button class="t-plain" data-do="board">${title('pencil','칠판 안내')}</button>
    <button class="t-plain" data-do="tv">${title('tv','TV 편성')}</button>
    <button class="t-square" data-do="settings" aria-label="${online?'학급 설정':'시연 설정'}" title="${online?'학급 설정':'시연 설정'}">${icon('settings')}</button>
   </div>
  </div>
  <div id="t-status" aria-live="polite" hidden></div>
  <main class="t-panels">
   <section class="t-card t-seating">
    <div class="t-panel-head"><h2>${icon('desk')}우리 반 자리</h2>
     <select id="t-layout" aria-label="좌석 배치">${options(Object.entries(layouts),link.state.layout)}</select>
     <button class="t-btn" id="t-swap" data-do="swap">${title('swap','자리 교환')}</button>
     <button class="t-square" id="t-undo" data-do="undo" aria-label="직전 좌석 변경 취소" title="직전 좌석 변경 취소">${icon('revert')}</button>
    </div>
    <div id="t-swapinfo" hidden></div>
    <div class="t-room">
      <div class="t-board"><span>칠 판</span></div>
      <div id="t-seats"></div>
    </div>
    <div class="t-legend"><span><i></i> 직접 접속</span>${online||demo?'':'<span><i></i> 모의 친구</span>'}<span><i></i> 비접속</span><span>${icon('star')} 개인 전시</span><small>자리를 눌러 역할·메모 확인</small></div>
   </section>
   <section class="t-card t-log">
    <div class="t-panel-head"><h2>${icon('clock')}활동 기록</h2><button data-do="shared" class="t-plain" id="t-shares"></button></div>
    <div class="t-row t-filters"><select id="t-student" aria-label="학생 필터">${options([['','모든 학생'],...link.state.pupils.map(p=>[p.id,pad(+p.id.slice(1))+' '+p.name] as [string,string])],'')}</select><select id="t-kind" aria-label="활동 필터">${options([['','모든 활동'],...Object.entries(keys)],'')}</select><button class="t-square" data-do="filters" title="필터 지우기" aria-label="필터 지우기">${icon('revert')}</button></div>
    <div id="t-feed" tabindex="0" role="region" aria-label="최근 활동"></div>
   </section>
  </main>
  <footer><div>${icon('shield')}${online?'온라인 학급 · 서버에 자동 저장':demo?demoNote:link.state.persistent?'저장 학급 · 이 PC에 자동 저장':'가상 학급 · 이 PC에서만 운영'}<span>역할과 일정은 예시입니다.</span></div><div>${online?'<button data-do="logout">로그아웃</button>':''}<button data-do="schedule">시간표 수정</button><a href="${tvUrl}" target="_blank" rel="noopener">TV 새 창 ${icon('arrow')}</a>${link.state.persistent?'':'<button data-do="reset">시연 초기화</button>'}</div></footer>
 </div>
 <dialog id="t-dialog" aria-labelledby="t-title"></dialog>`
 const dialog=byId<HTMLDialogElement>('t-dialog')
 const el=<T extends HTMLElement=HTMLElement>(id:string)=>byId<T>('t-'+id)
 const select=(id:string)=>el<HTMLSelectElement>(id)
 const person=(id:string)=>link.state.pupils.find(p=>p.id===id)!
 let swapping=false, chosen:string[]=[]
 let modalName='',lastFocus:HTMLElement|null=null
 let unmountField:(()=>void)|undefined
 const close=()=>{
   unmountField?.();unmountField=undefined
   dialog.close()
   dialog.innerHTML='';modalName=''
   if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true})
 }
 const show=(key:string,i:string,heading:string,body:string,ok?:string,wide=false)=>{
   unmountField?.();unmountField=undefined
   if(!dialog.open)lastFocus=document.activeElement as HTMLElement
   modalName=key;dialog.className=wide?'t-wide':''
   dialog.innerHTML=`<form class="t-form"><header><h2 id="t-title">${icon(i)}${heading}</h2><button type="button" class="t-square" data-do="close" aria-label="닫기">${icon('close')}</button></header><div class="t-fields">${body}</div>${ok?`<div class="t-actions"><button type="button" class="t-btn" data-do="close">취소</button><button type="submit" class="t-btn primary" id="t-submit">${ok}</button></div>`:''}</form>`
   if(!dialog.open)dialog.showModal()
   const focus=dialog.querySelector<HTMLElement>('[autofocus]')??dialog.querySelector<HTMLElement>('input:not([type=hidden]),textarea')??dialog.querySelector<HTMLElement>('#t-submit')??dialog.querySelector<HTMLElement>('button')
   focus?.focus()
   if(focus instanceof HTMLInputElement)focus.select()
 }
 const status=()=>{
  const s=link.state,active=s.pupils.filter(p=>p.online),home=active.filter(p=>p.zone==='class').length
  el('mode').innerHTML=`<span class="t-mode ${s.mode}"><i></i>${modes[s.mode]} <b id="t-left"></b></span>`
  el('count').innerHTML=`${icon('users')}<b>${s.count}</b> / ${s.size??s.pupils.length}명 ${room==='class24'?'<small>접속 시험</small>':active.some(p=>p.simulation)?`<small>모의 ${active.filter(p=>p.simulation).length}명 포함</small>`:''}`
  el('call').dataset.do=s.mode==='recall'?'keep':'recall'
  el('call').innerHTML=s.mode==='recall'?title('revert','복귀 취소'):title('bell','교실로 모이기')
  el('open').innerHTML=categories.map(k=>`<button role="switch" class="t-switch" data-do="toggle" data-val="${k}" aria-checked="${s.enabled[k]}" title="${activities[k]} ${s.enabled[k]?'닫기':'열기'}"><i></i>${labels[k]}${s.doing[k]?' '+s.doing[k]:''}</button>`).join('')
  const recall=s.mode==='recall'
  el('status').hidden=!s.broadcast&&!recall
  el('status').innerHTML=(recall?`<div class="t-return">${icon('bell')} 복귀 완료 ${home}명 <b>정리 중 ${active.length-home}명</b> 비접속 ${(s.size??s.pupils.length)-s.count}명 <button data-do="lesson">바로 수업 시작</button></div>`:'')+(s.broadcast?`<div class="t-live">${icon('broadcast')}<b>방송 중</b><span>${esc(s.broadcast.text)}</span><button data-do="clear">방송 내리기</button></div>`:'')
  el('shares').innerHTML=title('star','반 전시 '+s.shares.length+(s.shares.length>4?'점':'/4'))
  tick()
 }
 function tick(){
  const t=link.now(),s=link.state
  el('clock').innerHTML=dateText(t)+'　<b>'+clock(t,true)+'</b>'
  el('left').textContent=(s.until||s.returnAt)?left(s.until||s.returnAt,t):''
 }
 const seats=()=>{
  const s=link.state,grid=el('seats')
  select('layout').value=s.layout;select('layout').disabled=swapping
  el<HTMLButtonElement>('undo').disabled=swapping||!s.canUndo
  el('swap').innerHTML=swapping?title('close','교환 취소'):title('swap','자리 교환')
  el('swapinfo').hidden=!swapping
  el('swapinfo').innerHTML=chosen.length?`<b>${esc(person(chosen[0]).name)}</b> 학생과 바꿀 자리를 골라 주세요.`:'자리를 바꿀 두 학생을 차례로 선택하세요.'
  grid.dataset.layout=s.layout
  grid.dataset.size=String(s.seats.length)
  grid.innerHTML=s.seats.map((id,n)=>{
   const p=person(id),isOn=p.online,display=!p.empty&&p.display&&names[p.display]
   const xy=seatGrid(s.layout,s.seats.length,n,s.layout!=='single')
   return `<button class="t-seat ${isOn?p.simulation?'bot':'user':''} ${chosen.includes(id)?'chosen':''}" style="${xy}" data-do="seat" data-val="${id}" title="${pad(n+1)}번 자리 · ${esc(p.name)} · ${tag(p)}${display?' · '+display:''}"><em>${pad(n+1)}</em><b>${esc(p.name)}</b><small>${tag(p)}</small>${display?icon('star'):''}</button>`
  }).join('')+(s.layout==='u'?'<div class="t-u-space">발표 공간</div>':'')
 }
 const logs=()=>{
  const list=link.state.logs.filter(r=>(!select('student').value||r.student===select('student').value)&&(!select('kind').value||r.kind===select('kind').value))
  const feed=el('feed')
  feed.innerHTML=list.length?list.map(r=>`<button class="t-entry" data-do="entry" data-val="${r.id}"><time>${clock(r.ts,true)}</time><b>${r.student?esc(person(r.student).name):'교사'}</b><span>${esc(r.text)}${r.detail?'<small>'+esc(r.detail)+'</small>':''}</span>${icon('arrow')}</button>`).join(''):`<div class="t-empty">${icon('clock')}<h3>${link.state.logs.length?'조건에 맞는 기록이 없습니다.':'아직 활동 기록이 없어요.'}</h3><p>${link.state.logs.length?'다른 학생이나 활동을 선택해 보세요.':'학생이 등교하면 이곳에서<br>활동을 시간순으로 볼 수 있습니다.'}</p></div>`
 }
 const render=(s:Teacher,old?:Teacher)=>{
  if(old&&s.epoch!==old.epoch){
    swapping=false;chosen=[];close()
    select('student').value=select('kind').value=''
    toast(demo?demoNote:s.persistent?'저장 학급에 다시 연결했습니다.':'이 가상 학급의 시연을 초기화했습니다.')
  }
  if(swapping&&old&&(old.layout!==s.layout||old.seats.join()!==s.seats.join())){
    swapping=false;chosen=[];if(modalName==='exchange')close()
  }
  const active=document.activeElement as HTMLElement|null
  const focus=active?.dataset.do, v=active?.dataset.val
  if(online&&s.pupils.some((p,i)=>old?.pupils[i].name!==p.name||old.pupils[i].empty!==p.empty)){
   const filter=select('student'),value=filter.value
   filter.replaceChildren(new Option('모든 학생',''),...s.pupils.filter(p=>!p.empty).map(p=>new Option(pad(+p.id.slice(1))+' '+p.name,p.id)))
   filter.value=s.pupils.some(p=>p.id===value&&!p.empty)?value:''
  }
  status();seats();logs()
  const count=s.reviews?.filter(n=>!n.checked).length??0
  el('unread').textContent=count?String(count):''
  if(modalName==='campus'&&JSON.stringify(s.reviews)!==JSON.stringify(old?.reviews)){
   const target=el('notes')
   const picked=[...target.querySelectorAll<HTMLInputElement>('input[name=review]:checked')].map(n=>n.value)
   const reply=target.querySelector<HTMLInputElement>('[name=reply]')
   if(!picked.length&&!reply?.value&&document.activeElement!==reply)showNotes()
   else target.querySelector('[data-do=refresh-notes]')!.textContent='새 기록 확인'
  }
  if(focus&&!active?.isConnected)app.querySelector<HTMLButtonElement>('[data-do="'+focus+'"]'+(v?'[data-val="'+v+'"]':''))?.focus({preventScroll:true})
 }
 link.watch(render)
 setInterval(tick,500)
 for(const id of ['student','kind'])select(id).onchange=()=>{logs();el('feed').scrollTop=0}
 select('layout').onchange=async()=>{
  const value=select('layout').value as Layout
  if(await link.send('layout',{value}))toast(layouts[value]+'로 배치했습니다.')
  else seats()
 }
 const summary=(p:Person)=>`<div class="t-person"><div><strong>${esc(p.name)}</strong><b>${link.state.seats.indexOf(p.id)+1}번 자리</b><span>${p.online?p.simulation?'모의 친구':'직접 접속':'비접속'}</span></div>
 <p>${p.online?zones[p.zone]+' · ':''}${esc(p.latest)}${p.joined&&!p.simulation?'　'+clock(p.at):''}</p>
 <p>개인 전시　${p.display?names[p.display]:'없음'}　·　반 공유　${link.state.shares.filter(q=>q.owner===p.id).map(q=>items[q.item]).join(', ')||'없음'}</p></div>`
 const inspect=(p:Person)=>show('student','student','학생 정보',summary(p)+`
  <input type="hidden" name="student" value="${p.id}">
  <label>오늘의 역할 ${input('role',p.role,24)}</label>
  <label class="t-check"><input type="checkbox" name="checked" ${p.checked?'checked':''}>역할 완료 확인</label>
  <label>${icon('lock')} 교사만 보는 메모<textarea name="memo" maxlength="220" rows="3" placeholder="${online?'교사 화면에만 표시합니다.':'이 시연 중 교사 화면에만 표시합니다.'}">${esc(p.note)}</textarea></label>
  <button type="button" class="t-plain" data-do="filter" data-val="${p.id}">이 학생의 활동만 보기 ${icon('arrow')}</button>`,'변경 저장')
 const entry=(r:Entry)=>show('entry','clock','활동 상세',`<div class="t-detail"><small>${dateText(r.ts)} · ${clock(r.ts,true)} · ${r.zone?zones[r.zone]:'학급 전체'}</small><h3>${esc(r.text)}</h3><p>${esc(r.detail)}</p></div>`+(r.student?'<b>현재 상태</b>'+summary(person(r.student))+`<button class="t-btn" type="button" data-do="inspect" data-val="${r.student}">학생 정보 열기</button>`:''))
 const seat=(id:string)=>{
  if(!swapping&&person(id).empty)return toast('학생 계정에서 이 번호를 등록해 주세요.')
  if(!swapping)return inspect(person(id))
  if(chosen[0]===id){chosen=[];seats();return}
  if(!chosen.length){chosen=[id];seats();return}
  const a=chosen[0],b=id,from=link.state.seats.indexOf(a),to=link.state.seats.indexOf(b)
  const exchange=(n:number,p:string,q:string)=>`<div><small>${n+1}번 자리</small><span>${esc(person(p).name)} ${icon('arrow')} <b>${esc(person(q).name)}</b></span><small>${names[person(q).display??'']??'전시품 없음'}</small></div>`
  show('exchange','swap','자리 교환 미리보기',`<input type="hidden" name="a" value="${a}"><input type="hidden" name="b" value="${b}"><input type="hidden" name="from" value="${from}"><input type="hidden" name="to" value="${to}"><div class="t-exchange">${exchange(from,a,b)}${exchange(to,b,a)}</div><p>이름표와 전시품도 함께 옮깁니다. 밖에 있는 학생은 복귀할 때 새 자리로 돌아옵니다.</p>`,'교환 적용')
 }
 function schedule(){
  const s=link.state
  show('schedule','clock','시간표와 생활 안내',`<div class="t-table"><b>교시</b><b>시작</b><b>종료</b><b>과목</b><b>준비물</b>
  ${s.timetable.map((r,i)=>`<span>${lessonLabel(i)}</span><input name="start${i}" aria-label="${lessonLabel(i)} 시작" type="time" value="${r.start}" required><input name="end${i}" aria-label="${lessonLabel(i)} 종료" type="time" value="${r.end}" required>${input('subject'+i,r.subject,12)}${input('bring'+i,r.bring,34)}`).join('')}</div>
  <label>급식 · 예시 ${input('menu',s.menu,68)}</label><label>날씨 · 예시 ${input('weather',s.weather,26)}</label>`,'TV에 적용',true)
 }
 const preview=()=>online?'':`<div class="t-preview"><iframe src="${tvUrl}&preview=1" title="현재 송출 중인 TV" tabindex="-1"></iframe></div>`
 function broadcast(){
   const s=link.state
   show('broadcast','broadcast','방송 보내기',`<label>학생과 TV에 보낼 한 줄 안내　<small>최대 84자</small>${input('text',s.broadcast?.text??'',84,'오늘은 교실 뒤 전시대를 살펴보세요.')}</label>
   <div class="t-sample" aria-live="polite">${icon('broadcast')}<span id="t-sample"></span></div>
   <p>${s.broadcast?'새 방송을 보내면 현재 방송을 교체합니다.':'방송을 내릴 때까지 학생과 TV 화면에 표시됩니다.'}</p>
   ${s.broadcast?'<button type="button" class="t-btn" data-do="clear">지금 방송 내리기</button>':''}`,'방송 보내기')
   const f=dialog.querySelector<HTMLInputElement>('input')!
   const mirror=()=>el('sample').textContent=f.value||'방송 미리보기'
   f.oninput=mirror;mirror()
 }
 function television(){
  const s=link.state
  show('tv','tv','교실 TV 편성',`<div class="t-row">현재 화면 <a href="${tvUrl}" target="_blank" rel="noopener">새 창에서 열기 ${icon('arrow')}</a></div>${preview()}
   <div class="t-tabs">${Object.entries(programNames).map(([k,v])=>`<button type="button" data-do="program" data-val="${k}" aria-pressed="${s.program===k}">${v}</button>`).join('')}</div>
   <p>화면을 선택하면 즉시 반영됩니다. 수업·복귀 안내와 방송은 항상 우선합니다.</p>
   <button type="button" data-do="schedule" class="t-btn">시간표와 생활 안내 수정</button>`,undefined,true)
 }
 function showNotes(){
  const s=link.state
  show('campus','book','우리 반 하루 기록',`${gardenCard(s.campus!)}
   <div class="cp-heading"><span>${esc(s.campus!.question)}</span><button type="button" data-do="question" class="t-btn">질문 변경</button></div>
   <section id="t-notes">${reviewList(s)}</section>`,s.reviews?.some(n=>!n.checked)?'선택한 기록 확인':undefined,true)
  const all=dialog.querySelector<HTMLInputElement>('#cp-all')
  if(all)all.onchange=()=>dialog.querySelectorAll<HTMLInputElement>('[name=review]').forEach((box,i)=>box.checked=all.checked&&i<s.pupils.length)
 }
 const perform=async(action:string,v:string)=>{
  const s=link.state
  switch(action){
   case 'accounts':if(online)await (await import('./accounts')).accounts();return
   case 'logout':if(online)await (await import('./sign-in')).logout();return
   case 'close':return close()
   case 'campus':case 'refresh-notes':return showNotes()
   case 'question':
    return show('question','pencil','오늘의 질문',`<input type="hidden" name="day" value="${s.campus!.day}"><label>학생의 하루 기록에 표시할 질문 ${input('question',s.campus!.question,96)}</label><p>이미 제출한 기록은 원래 질문을 유지합니다. 다음 날에는 기본 질문으로 돌아옵니다.</p>`,'질문 적용')
   case 'field':
    show('field','map','동네 활동','<div id="t-field"></div>',undefined,true)
    unmountField=mountField(el('field'),link)
    return
   case 'broadcast':return broadcast()
   case 'tv':return television()
   case 'schedule':return schedule()
   case 'season':
    if(await link.send('season',{season:v}))dialog.querySelectorAll<HTMLElement>('[data-do=season]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===v)))
    return
   case 'program':
    if(await link.send('program',{value:v}))dialog.querySelectorAll<HTMLElement>('[data-do=program]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===v)));return
   case 'board':return show('board','board','칠판 안내',`<label>교실 칠판과 TV에 표시할 문장 <small>최대 110자</small><textarea rows="4" name="text" maxlength="110" required>${esc(s.board)}</textarea></label>`,'칠판에 쓰기')
   case 'free':return show('free','clock','자유 활동 열기',`<label>활동 시간 (분)<input type="number" name="minutes" min="0" max="120" step="1" value="10" required></label><div class="t-tabs">${[5,10,15,20,0].map(n=>`<button data-do="minutes" type="button" data-val="${n}">${n?n+'분':'제한 없음'}</button>`).join('')}</div><p>시간이 끝나면 10초간 정리 후 교실로 돌아옵니다. 0분은 시간 제한이 없습니다.</p>`,'자유 활동 시작')
   case 'minutes':dialog.querySelector<HTMLInputElement>('[name=minutes]')!.value=v;return
   case 'lesson':return show('lesson','board','바로 수업을 시작할까요?','<p>진행 중인 활동을 정리하고 학생을 내 자리로 옮깁니다. 10초의 정리 시간을 주려면 ‘교실로 모이기’를 사용하세요.</p>','바로 수업 시작')
   case 'recall':case 'keep':case 'clear':if(await link.send(action)&&dialog.open)close();return
   case 'toggle':return link.send('toggle',{item:v,enabled:!s.enabled[v as Item]})
   case 'seat':return seat(v)
   case 'inspect':return inspect(person(v))
   case 'entry':{const r=s.logs.find(r=>r.id===v);if(r)entry(r);return}
   case 'filter':select('student').value=v;select('kind').value='';logs();close();return
   case 'filters':select('student').value=select('kind').value='';logs();return
   case 'shared':return show('shared','star','우리 반 전시 '+s.shares.length+(s.shares.length>4?'점':'/4')+(s.shares.length>=4?' · 목표 달성':''),s.shares.length?`<div class="t-works">${s.shares.map(r=>`<figure>${pieceInfo(r).art}<figcaption>${workCaption(r)}<small>${esc(person(r.owner).name)} · ${clock(r.ts)}</small></figcaption></figure>`).join('')}</div>`:'<p>학생이 책상에 놓은 기념품을 직접 ‘반에 공유’하면 여기에 모입니다.</p>')
   case 'swap':swapping=!swapping;chosen=[];seats();return
   case 'undo':return link.send('undoSeats')
   case 'settings':return show('settings','settings',online?'학급 설정':'시연 설정',`<h3>교실 창밖과 동네의 계절</h3>
    <div class="t-tabs" aria-label="동네 계절">${Object.entries(seasons).map(([k,v])=>`<button type="button" data-do="season" data-val="${k}" aria-pressed="${s.season===k}">${v}</button>`).join('')}</div>
    <p>계절을 고르면 모두의 화면에 바로 적용돼요. 촬영한 엽서는 그대로 남아요.</p>
    <p>${online?'학생 계정에 등록된 학생만 등교합니다. 활동 결과는 서버에 저장됩니다.':demo?demoNote:s.persistent?'24명이 각자 등교하는 저장 학급입니다. 활동 결과는 이 PC에서 계속 이어집니다.':room==='class24'?'접속 부하 측정용 학급입니다.':'가상 24명 중 직접 조작하는 학생이 등교하면 모의 친구 4명도 교실에 나타납니다. 서버를 끄면 초기화됩니다.'}</p><button type="button" class="t-btn" data-do="schedule">시간표와 생활 안내</button>${s.persistent?'':'<button type="button" class="t-btn" data-do="reset">시연 초기화</button>'}`)
   case 'reset':return show('reset','revert','시연을 처음부터 시작할까요?','<p>현재 가상 학급에 연결된 세 화면이 초기화됩니다. 만든 외모와 활동, 전시, 좌석, 메모도 지워집니다.</p><label class="t-check"><input type="checkbox" name="ok" required>이 학급의 시연 기록을 지우겠습니다.</label>','시연 초기화')
  }
 }
 app.addEventListener('click',e=>{
  const b=(e.target as Element).closest<HTMLElement>('[data-do]')
  if(b){e.preventDefault();void perform(b.dataset.do!,b.dataset.val??'')}
 })
 dialog.oncancel=e=>{e.preventDefault();close()}
 dialog.onsubmit=async e=>{
   e.preventDefault()
   const key=modalName,submit=el<HTMLButtonElement>('submit')
   if(!submit||submit.disabled)return
   submit.disabled=true
   const fd=new FormData(e.target as HTMLFormElement)
   const field=(k:string)=>String(fd.get(k)??'').trim()
   const send=async()=>{
    switch(key){
     case 'question':return link.send('question',{day:field('day'),question:field('question')})
     case 'campus':return link.send('review',{ids:fd.getAll('review'),reply:field('reply')})
     case 'free':return link.send('free',{minutes:+field('minutes')})
     case 'lesson':return link.send('lesson')
     case 'reset':return link.send('reset',{confirm:fd.has('ok')})
     case 'exchange':return link.send('swap',{a:field('a'),b:field('b'),from:+field('from'),to:+field('to')})
     case 'broadcast':case 'board':return link.send(key,{text:field('text')})
     case 'student':{
      const student=field('student')
      const old=person(student).note
      if(!await link.send('role',{student,role:field('role'),checked:fd.has('checked')}))return false
      return field('memo')===old||link.send('memo',{student,text:field('memo')})
     }
     case 'schedule':return link.send('schedule',{rows:link.state.timetable.map((_,i)=>({start:field('start'+i),end:field('end'+i),subject:field('subject'+i),bring:field('bring'+i)})),menu:field('menu'),weather:field('weather')})
     default:return false
    }
   }
   const ok=await send()
   if(modalName!==key)return
   if(ok){
    if(key==='question')showNotes()
    else close()
    toast(key==='broadcast'?'학생과 TV에 방송을 보냈습니다.':key==='campus'?'선택한 학생에게 확인을 보냈습니다.':'변경 사항을 적용했습니다.')
   }
   else{submit.disabled=false;const err=byId('toast').textContent
    if(err){dialog.querySelector('.t-warning')?.remove();submit.parentElement?.insertAdjacentHTML('beforebegin','<p class="t-warning">'+esc(err)+'</p>')}}
 }
}
