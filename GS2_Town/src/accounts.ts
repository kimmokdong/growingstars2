import {esc,pad,toast} from './data'
import {post,expired,protectIME} from './sign-in'
import './accounts.css'

type Row={slot:string;id:string;nickname:string;online:boolean;devices:number}
export type List={revision:number;code:string;rows:Row[];hours:{enabled:boolean;start:string;end:string;weekends:boolean}}
type Tab={root:HTMLElement;view:(slot:string)=>void;saved:()=>void;leave:()=>void}
const path='/api/accounts'
export async function loadAccounts():Promise<List>{
 const res=await fetch(path,{cache:'no-store'})
 if(res.status===401)expired()
 if(!res.ok)throw Error('계정 목록을 불러오지 못했어요.')
 return res.json()
}
export async function accounts(tab?:Tab){
 let data:List
 try{data=await loadAccounts()}catch{toast('연결을 확인하고 다시 열어 주세요.');return}
 if(document.querySelector('#accounts')||tab&&!tab.root.isConnected)return
 const d=tab?document.createElement('section'):document.createElement('dialog')
 d.id='accounts'
 d.setAttribute('aria-labelledby','ac-title')
 d.innerHTML=`<form autocomplete="off" novalidate>
 <div class="ac-head"><div><h2 id="ac-title">학생 계정</h2><p>실명 대신 별명을 써 주세요.</p></div>
 ${tab?'':`<div class="ac-code">반 코드 <strong></strong><button type="button" id="ac-copy">학생 접속 링크 복사</button></div>
 <div><button type="button" id="ac-new">새 코드 만들기</button>
 <label><input type="checkbox" id="ac-forget"> 학생 기기 인증도 지우고 로그아웃</label></div>`}</div>
 <div class="ac-tools">
 <label>아이디 앞부분 <input id="ac-prefix" placeholder="star" maxlength="14"></label>
 <label>공통 비밀번호 <input type="password" autocomplete="new-password" id="ac-common" placeholder="4자 이상" maxlength="256"></label>
 <button type="button" id="ac-fill">한꺼번에 만들기</button><span>빈 줄만 채웁니다.</span>
 <button type="button" id="ac-paste">표 붙여넣기</button></div>
 <div class="ac-import" hidden><label>번호, 별명, 아이디, 비밀번호 순서로 복사해 붙여넣으세요.
 <textarea rows="2" spellcheck="false"></textarea></label><button type="button" id="ac-read">표에 옮기기</button></div>
 <p>별명은 한글·영문·숫자·공백 1~8자, 아이디는 한글·영문·숫자·-·_ 2~16자입니다. 비밀번호를 비워 두면 기존 비밀번호를 유지합니다.</p>
 <div class="ac-scroll" tabindex="0" role="region" aria-label="학생 24자리">
 <table><thead><tr><th>번호</th><th>별명</th><th>아이디</th><th>비밀번호</th><th>접속 상태 · 로그인한 기기</th><th>계정 관리</th></tr></thead>
 <tbody>${Array.from({length:24},(_,i)=>{
  const n=pad(i+1),slot='s'+n,row=data.rows.find(r=>r.slot===slot)
  const cell=(key:string,label:string,v='',password=false)=>`<td><input aria-label="${n}번 ${label}" name="${key}" value="${esc(v)}" ${password?'type="password" autocomplete="new-password" placeholder="'+(row?'변경할 때만':'4자 이상')+'"':''}></td>`
  return `<tr data-slot="${slot}"><th scope="row">${n}</th>${cell('nickname','별명',row?.nickname)}${cell('id','아이디',row?.id)}${cell('password','비밀번호','',true)}
   <td class="ac-status"></td><td>${tab&&row?'<button type="button" data-cmd="view">보기</button>':`${row?'<button type="button" data-cmd="password">비밀번호 바꾸기</button> <button type="button" data-cmd="revoke">모든 기기 로그아웃</button> ':''}<button type="button" data-cmd="delete">${row?'계정 지우기':'줄 비우기'}</button>`}</td></tr>`
 }).join('')}</tbody></table></div>
 <div class="ac-foot"><span role="status">표를 확인하고 저장해 주세요. 계정을 지워도 해당 번호의 게임 기록은 남습니다.</span>
 ${tab?'':'<button type="button" id="ac-close">닫기</button>'}<button type="submit" id="ac-save">모두 저장</button></div></form>`
 if(tab)tab.root.replaceChildren(d)
 else document.body.append(d)
 const form=d.querySelector('form')!,note=d.querySelector<HTMLElement>('[role=status]')!
 const rows=[...d.querySelectorAll<HTMLTableRowElement>('tbody tr')]
 const el=(id:string)=>d.querySelector<HTMLInputElement>('#ac-'+id)!
 const field=(row:Element,key:string)=>row.querySelector<HTMLInputElement>('[name='+key+']')!
 const exists=(r:Element)=>data.rows.some(v=>v.slot===r.getAttribute('data-slot'))
 const empty=(r:Element)=>['id','password','nickname'].every(k=>!field(r,k).value)
 let busy=false,dirty=false
 protectIME(form)
 const status=(list:List)=>{
  if(!tab)d.querySelector('strong')!.textContent=list.code
  for(const row of rows){
   const r=list.rows.find(v=>v.slot===row.getAttribute('data-slot'))
   const label=row.querySelector('.ac-status')!
   label.textContent=r?(r.online?'접속 중':'미접속')+' · '+r.devices+'대':'빈자리'
   label.classList.toggle('ac-on',!!r?.online)
  }
 }
 status(data)
 const timer=setInterval(async()=>{
  if(busy)return
  try{const next=await loadAccounts();if(next.revision===data.revision)status(next)}catch{}
 },6000)
 const dispose=()=>{clearInterval(timer);d.remove()}
 const changed=()=>dirty||!!area.value||!!el('common').value||!!el('prefix').value
 const canLeave=()=>!busy&&(!changed()||confirm('저장하지 않은 내용을 닫을까요?'))
 if(d instanceof HTMLDialogElement){
  d.onclose=dispose
  d.oncancel=e=>{if(!canLeave())e.preventDefault()}
  el('close').onclick=()=>{if(canLeave())d.close()}
 }
 const mark=(r:Element,reason='')=>{
  r.classList.toggle('ac-wrong',!!reason)
  for(const input of r.querySelectorAll('input'))input.setAttribute('aria-invalid',String(!!reason))
  r.querySelector('th')!.title=reason
 }
 form.oninput=e=>{
  const r=(e.target as Element).closest('tr')
  if(r){dirty=true;mark(r);r.classList.remove('ac-deleted')}
 }
 if(!tab)el('copy').onclick=async()=>{
  const link=location.origin+'/#code='+data.code
  try{await navigator.clipboard.writeText(link);note.textContent='학생 접속 링크를 복사했어요. 우리 반에만 알려 주세요.'}
  catch{prompt('학생 접속 링크를 복사하세요.',link)}
 }
 el('fill').onclick=()=>{
  const prefix=el('prefix').value,password=el('common').value
  if(!/^[a-zA-Z0-9가-힣_-]{1,14}$/.test(prefix)||[...password].length<4){
   note.textContent='아이디 앞부분과 4자 이상의 공통 비밀번호를 확인하세요.';return
  }
  let count=0
  rows.forEach((r,i)=>{
   if(exists(r)||!empty(r))return
   field(r,'nickname').value='새싹'+pad(i+1)
   field(r,'id').value=prefix+pad(i+1)
   field(r,'password').value=password
   mark(r);count++
  })
  dirty||=count>0
  el('common').value=''
  note.textContent=count+'줄을 채웠어요. 별명과 아이디를 확인하고 저장하세요.'
 }
 const area=d.querySelector('textarea')!,box=d.querySelector<HTMLElement>('.ac-import')!
 el('paste').onclick=()=>{box.hidden=!box.hidden;if(!box.hidden)area.focus()}
 const paste=(text:string)=>{
  const lines=text.replace(/\r/g,'').replace(/\n+$/,'').split('\n').map(s=>s.split('\t'))
  const numbers=new Set<number>()
  for(const cols of lines){
   const n=Number(cols[0])
   if(cols.length!==4||!/^\d{1,2}$/.test(cols[0])||n<1||n>24||numbers.has(n)){
    note.textContent='1~24번을 한 번씩만 쓰고, 네 칸을 탭으로 나눠 주세요.'
    if(rows[n-1])mark(rows[n-1],'번호 또는 칸 확인')
    return
   }
   numbers.add(n)
  }
  for(const [n,name,id,pw] of lines){
   const row=rows[+n-1]
   field(row,'nickname').value=name;field(row,'id').value=id;field(row,'password').value=pw
   mark(row);row.classList.remove('ac-deleted')
  }
  area.value='';box.hidden=true;dirty=true
  note.textContent=lines.length+'줄을 옮겼어요. 표를 확인하고 저장하세요.'
  field(rows[+lines[0][0]-1],'nickname').focus()
 }
 el('read').onclick=()=>paste(area.value)
 form.onpaste=e=>{
  const text=e.clipboardData?.getData('text')??''
  if(text.includes('\t')){e.preventDefault();paste(text)}
 }
 const send=async(action:string,extra:object)=>{
  if(busy)return
  busy=true
  form.inert=true
  note.textContent='적용하고 있어요.'
  try{
   const res=await post(path,{action,revision:data.revision,...extra})
   const result=await res.json()
   if(res.status===401)return expired()
   if(!res.ok){
    for(const row of rows)if(result.rows?.includes(row.getAttribute('data-slot')))mark(row,result.error)
    note.textContent=result.error;return
   }
   data=result;status(data)
   if(action==='save'){dirty=false;if(d instanceof HTMLDialogElement)d.close();else tab!.saved();toast('학생 계정을 저장했어요.');return}
   if(!tab)el('forget').checked=false
   note.textContent=action==='rotate'?'새 반 코드를 만들었어요.':'해당 학생의 모든 기기에서 로그아웃했어요.'
  }catch{note.textContent='연결을 확인하고 다시 해 주세요.'}
  finally{busy=false;form.inert=false;if(d.isConnected)el('save').focus()}
 }
 if(!tab)el('new').onclick=()=>{
  const forget=el('forget').checked
  if(confirm(forget?'새 반 코드를 만들고 모든 학생 기기를 로그아웃할까요?':'새 코드를 만들까요? 이전 링크는 쓸 수 없어요.'))void send('rotate',{forget})
 }
 form.onclick=e=>{
  const b=(e.target as Element).closest<HTMLButtonElement>('button[data-cmd]'),r=b?.closest('tr')
  if(!b||!r)return
  if(b.dataset.cmd==='view'){tab?.view(r.dataset.slot!);return}
  command(r,b.dataset.cmd!)
 }
 function command(r:HTMLTableRowElement,cmd:string){
  if(cmd==='password'){
   field(r,'password').focus()
   note.textContent='새 비밀번호를 적고 저장하면 이 학생은 모든 기기에서 로그아웃됩니다.'
  }else if(cmd==='revoke'){
   if(confirm('이 학생을 모든 기기에서 바로 로그아웃할까요?'))void send('revoke',{slot:r.dataset.slot})
  }else if(!exists(r)||confirm('저장하면 계정을 지웁니다. 이 번호의 게임 기록은 남아서 다음 사용자가 이어받습니다. 계속할까요?')){
   for(const input of r.querySelectorAll('input'))input.value=''
   mark(r);r.classList.toggle('ac-deleted',exists(r));dirty=true
   note.textContent='모두 저장을 눌러야 반영됩니다.'
  }
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const ids=new Map<string,Element>()
  const values=[]
  for(const r of rows){
   mark(r)
   if(empty(r)&&(!exists(r)||r.classList.contains('ac-deleted')))continue
   const id=field(r,'id').value,nickname=field(r,'nickname').value,password=field(r,'password').value
   if(!/^[a-zA-Z0-9가-힣_-]{2,16}$/.test(id)||!nickname.trim()||!/^[a-zA-Z0-9가-힣 ]{1,8}$/.test(nickname)||
      ((!exists(r)||password)&&[...password].length<4)||password.length>256)mark(r,'입력 형식 확인')
   const other=ids.get(id.toLowerCase())
   if(other){mark(other,'아이디 중복');mark(r,'아이디 중복')}
   ids.set(id.toLowerCase(),r)
   values.push({slot:r.getAttribute('data-slot'),id,nickname,password})
  }
  const bad=d.querySelector('.ac-wrong')
  if(bad){
   note.textContent='표시한 줄의 입력 형식과 중복 아이디를 확인해 주세요.'
   field(bad,'id').focus();return
  }
  void send('save',{rows:values})
 }
 if(d instanceof HTMLDialogElement)d.showModal()
 return {dispose,canLeave,changed,run:(slot:string,cmd:string)=>{
  const r=rows.find(r=>r.dataset.slot===slot)
  if(r&&!busy)command(r,cmd)
 }}
}
