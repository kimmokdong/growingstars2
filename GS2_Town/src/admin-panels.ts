import {categories,labels,zones,esc,online,className,clock,left,modes,byId,type Teacher,type Person} from './data'
import {icon} from './icons'
import type {Link} from './sync'
import {protectIME} from './sign-in'

export const tabs={today:'수업',check:'확인할 것',pupils:'학생',set:'설정'}
export type Tab=keyof typeof tabs
export const pupils=(s:Teacher)=>s.pupils.filter(p=>!p.empty)
export const diaries=(s:Teacher)=>(s.reviews??[]).filter(d=>!d.checked)
export const roles=(s:Teacher)=>pupils(s).filter(p=>!p.checked)
const symbols={today:'teacher',check:'check',pupils:'users',set:'settings'}
export const button=(key:string,label:string,i='',primary=false)=>`<button type="button" class="t-btn${primary?' primary':''}" data-do="${key}">${i?icon(i):''}${label}</button>`
export const heading=(i:string,label:string,extra='')=>`<div class="ad-head"><h2>${icon(i)}${label}</h2>${extra}</div>`
export const template=()=>`
 <header class="t-top">
  <div class="t-brand"><img src="/mark.svg" width="42" height="42" alt=""><div><small>그로잉스타즈 2 · 교사</small><h1>${className}</h1></div></div>
  <span id="t-mode" class="t-mode"><i></i><span></span><b></b></span>
  <div id="t-count"></div>
  <button data-do="broadcast" class="t-btn t-send">${icon('broadcast')}방송 보내기</button>
  <button id="t-call" class="t-btn primary"></button>
 </header>
 <div id="ad-warning" role="alert" hidden>학급 기록을 저장하지 못했습니다. 최근 변경이 남지 않았을 수 있습니다. 서버 저장 공간과 권한을 확인하세요.</div>
 <div id="ad-recall" role="status" hidden></div>
 <div class="ad-body">
  <nav role="tablist" aria-label="학급 관리" aria-orientation="vertical">${(Object.keys(tabs) as Tab[]).map(k=>`<button role="tab" id="tab-${k}" data-go="${k}" aria-controls="ad-${k}">${icon(symbols[k])}${tabs[k]}${k==='check'?'<b id="ad-badge" aria-hidden="true" hidden></b>':''}</button>`).join('')}</nav>
  <div class="ad-content">
   <section id="ad-today" role="tabpanel" aria-labelledby="tab-today">
    <section class="ad-card">
     ${heading('play','활동 열고 닫기','<span>켠 활동만 학생에게 열립니다.</span>')}
     <div class="ad-actions">
      <div class="t-row">${categories.map(k=>`<button class="t-switch" role="switch" data-item="${k}"><i></i>${labels[k]}<b>0</b></button>`).join('')}</div>
      <div class="t-row">${button('lesson','수업 시작','teacher')+button('free','자유 활동 열기','clock')+button('tag','얼음땡 열기','wave')}</div>
     </div>
     <div id="ad-live" hidden></div>
     <div id="ad-tag" hidden></div>
    </section>
    <section class="ad-card">${heading('users','우리 반 학생','<span>초록색이 접속 중입니다. 누르면 기록과 계정을 볼 수 있습니다.</span>')}
     <div id="ad-grid"></div>
     <p class="ad-empty" id="ad-none" hidden>학생 탭에서 우리 반 계정을 만들어 주세요.</p>
    </section>
   </section>
   <section id="ad-check" role="tabpanel" aria-labelledby="tab-check" hidden>
    <section class="ad-card">${heading('book','하루 기록',button('all-notes','모두 확인'))}<div id="ad-notes"></div><p class="ad-empty">확인할 기록이 없습니다.</p></section>
    <section class="ad-card">${heading('badge','오늘의 역할',button('roles','역할 정하기','pencil')+button('all-roles','모두 확인'))}<div id="ad-roles"></div><p class="ad-empty">확인할 역할이 없습니다.</p></section>
   </section>
   <section id="ad-pupils" role="tabpanel" aria-labelledby="tab-pupils" hidden></section>
   <section id="ad-set" role="tabpanel" aria-labelledby="tab-set" hidden></section>
  </div>
 </div>
 <dialog id="t-dialog" aria-labelledby="t-title"></dialog>`

export function dialog(title:string,symbol:string,content:string,ok:string,submit:(data:FormData)=>Promise<boolean>,wide=false){
 const d=byId<HTMLDialogElement>('t-dialog')
 d.className=wide?'t-wide':''
 d.innerHTML=`<form class="t-form"><header><h2 id="t-title">${icon(symbol)}${esc(title)}</h2><button aria-label="닫기" type="button" class="t-square" data-close>${icon('close')}</button></header>
  <div class="t-fields">${content}<p role="alert"></p></div>
  <div class="t-actions"><button type="button" class="t-btn" data-close>취소</button><button type="submit" class="t-btn primary" id="t-submit">${ok}</button></div></form>`
 const form=d.querySelector('form')!
 const message=d.querySelector<HTMLElement>('[role=alert]')!
 const save=byId<HTMLButtonElement>('t-submit')
 let edited=false
 const canClose=()=>!save.disabled&&(!edited||confirm('저장하지 않은 내용을 닫을까요?'))
 protectIME(form)
 form.oninput=()=>{edited=true;form.dataset.dirty='true'}
 for(const b of form.querySelectorAll<HTMLButtonElement>('[data-close]'))b.onclick=()=>{if(canClose())d.close()}
 d.oncancel=e=>{if(!canClose())e.preventDefault()}
 form.onsubmit=async e=>{
  e.preventDefault()
  if(save.disabled)return
  save.disabled=true
  try{
   if(await submit(new FormData(form)))d.close()
   else message.textContent=byId('toast').textContent||'다시 확인해 주세요.'
  }catch(error){message.textContent=error instanceof Error?error.message:'연결을 확인해 주세요.'}
  finally{save.disabled=false}
 }
 d.onclose=()=>d.replaceChildren()
 d.showModal()
 return {d,canClose}
}

function setText(el:Element,text:string){if(el.textContent!==text)el.textContent=text}
const where=(p:Person)=>p.online?zones[p.zone]:'비접속'
export function updateTime(link:Link<Teacher>){
 const s=link.state,until=s.until||s.returnAt
 setText(byId('t-mode').querySelector('b')!,until?left(until,link.now()):'')
}
export function update(s:Teacher&{saveWarning?:boolean}){
 const list=pupils(s),notes=diaries(s),pending=roles(s)
 byId('ad-warning').hidden=!s.saveWarning
 const mode=byId('t-mode')
 mode.className='t-mode '+s.mode
 setText(mode.querySelector('span')!,modes[s.mode])
 setText(byId('t-count'),'접속 '+s.count+' / 등록 '+list.length+'명')
 const recall=s.mode==='recall',call=byId('t-call')
 if(call.dataset.do!==(recall?'keep':'recall')){
  call.dataset.do=recall?'keep':'recall'
  call.innerHTML=recall?icon('revert')+'복귀 취소':icon('bell')+'교실로 모이기'
 }
 const home=list.filter(p=>p.online&&p.zone==='class').length
 byId('ad-recall').hidden=!recall
 setText(byId('ad-recall'),`복귀 완료 ${home}명　·　정리 중 ${s.count-home}명`)
 const count=notes.length+pending.length,badge=byId('ad-badge')
 if(badge.textContent!==String(count)){
  badge.hidden=count===0
  badge.textContent=String(count)
  byId('tab-check').setAttribute('aria-label',tabs.check+' '+count+'건')
 }
 for(const k of categories){
  const b=document.querySelector<HTMLButtonElement>('[data-item="'+k+'"]')!
  b.setAttribute('aria-checked',String(s.enabled[k]))
  setText(b.querySelector('b')!,String(s.doing[k]))
 }
 const live=byId('ad-live')
 live.hidden=!s.broadcast
 if(s.broadcast)setText(live,'방송 중　'+s.broadcast.text)
 byId('ad-none').hidden=!!list.length
 const grid=byId('ad-grid')
 for(const b of grid.querySelectorAll<HTMLElement>('[data-view]'))if(!list.some(p=>p.id===b.dataset.view))b.remove()
 for(const [i,p] of list.entries()){
  let b=grid.querySelector<HTMLButtonElement>('[data-view="'+p.id+'"]')
  if(!b){
   b=document.createElement('button');b.dataset.view=p.id
   b.innerHTML='<small>'+p.id.slice(1)+'</small><strong></strong><span></span>'
   grid.insertBefore(b,grid.children[i]??null)
  }
  b.classList.toggle('present',p.online)
  setText(b.querySelector('strong')!,p.name)
  setText(b.querySelector('span')!,where(p))
 }
 // 입력 중인 답장은 다른 창에서 확인해도 지우지 않는다.
 const feed=byId('ad-notes'),tasks=byId('ad-roles')
 const existing=new Map([...feed.querySelectorAll<HTMLElement>('article')].map(item=>[item.dataset.note!,item]))
 const open=new Set(notes.map(n=>n.id))
 for(const [id,item] of existing){
  if(open.has(id))continue
  if(item.querySelector('input')!.value||item.contains(document.activeElement)){
   item.querySelector('button')!.disabled=true
   setText(item.querySelector('small')!,'다른 창에서 확인했거나 내용이 바뀌었습니다.')
  }else item.remove()
 }
 for(const n of notes){
  const name=list.find(p=>p.id===n.student)!.name
  let item=existing.get(n.id)
  if(!item){
   item=document.createElement('article')
   item.dataset.note=n.id
   item.innerHTML=`<div><strong></strong><time>${esc(n.day)}</time></div><small>${esc(n.question)}</small><p>${esc(n.text)}</p>
   <div><input maxlength="80" placeholder="답장 쓰기 (선택 · 80자)"><button class="t-btn primary" data-review>확인</button></div>`
   feed.append(item)
  }
  setText(item.querySelector('strong')!,name)
  item.querySelector('input')!.setAttribute('aria-label',name+'에게 답장')
 }
 for(const r of tasks.querySelectorAll<HTMLElement>('article'))if(!pending.some(p=>p.id===r.dataset.role))r.remove()
 for(const [i,p] of pending.entries()){
  let row=tasks.querySelector<HTMLElement>('[data-role="'+p.id+'"]')
  if(!row){
   row=document.createElement('article');row.dataset.role=p.id
   row.innerHTML='<strong></strong><span></span><button class="t-btn" data-done>했어요</button>'
   tasks.insertBefore(row,tasks.children[i]??null)
  }
  setText(row.querySelector('strong')!,p.name)
  setText(row.querySelector('span')!,p.role)
 }
 for(const [key,off] of [['all-notes',!notes.length],['all-roles',!pending.length],['roles',!list.length],['lesson',s.mode==='lesson']] as const)
  document.querySelector<HTMLButtonElement>('[data-do="'+key+'"]')!.disabled=off
}

export function personSheet(link:Link<Teacher>,p:Person,run?:(slot:string,cmd:string)=>void){
 const log=link.state.logs.filter(e=>e.student===p.id).slice(0,7)
 const {d,canClose}=dialog(p.id.slice(1)+'번 '+p.name,'student',`
  <div class="t-person"><div>${where(p)}<span>${p.checked?'역할 확인 완료':'역할 확인 전'}</span></div>${esc(p.role)}</div>
  <section><h3>최근 활동</h3>${log.map(e=>'<p>'+clock(e.ts)+'　'+esc(e.text)+'</p>').join('')||'<p>아직 활동 기록이 없습니다.</p>'}</section>
  <label>개인 메모 · 교사만 볼 수 있어요<textarea name="memo" rows="3" maxlength="220">${esc(p.note)}</textarea></label>
  ${online?'<div class="t-row ad-manage">'+['비밀번호 바꾸기','모든 기기 로그아웃','계정 지우기'].map((word,i)=>'<button class="t-btn" type="button" data-cmd="'+['password','revoke','delete'][i]+'">'+word+'</button>').join('')+'</div>':''}`,
  '메모 저장',fd=>link.send('memo',{student:p.id,text:fd.get('memo')}),true)
 for(const b of d.querySelectorAll<HTMLButtonElement>('[data-cmd]'))b.onclick=()=>{
  if(canClose()){d.close();run?.(p.id,b.dataset.cmd!)}
 }
}
