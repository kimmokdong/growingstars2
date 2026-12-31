import {byId,online} from './data'
import {loadAccounts,type List} from './accounts'
import {expired,logout,post} from './sign-in'
import {heading,button,dialog} from './admin-panels'

export async function settings(root:HTMLElement){
 const tv=`<section class="ad-card">${heading('tv','교실 TV')}<a class="t-btn" href="/tv${online?'':'?room=stars'}" target="_blank" rel="noopener">TV 화면 열기</a></section>`
 if(!online){
  root.innerHTML=tv+'<section class="ad-card">'+heading('settings','저장 학급')+'<a class="t-btn" href="/teacher?room=stars">시연 도구 모두 보기</a></section>'
  return
 }
 const data=await loadAccounts()
 if(!root.isConnected)return
 root.innerHTML=`<section class="ad-card">
  ${heading('users','학생 접속 링크')}<p>학생은 처음 한 번 이 링크로 들어옵니다.</p>
  <div class="ad-code">반 코드 <strong></strong></div>
  <div class="t-row">${button('copy','링크 복사','arrow',true)}${button('rotate','새 코드 만들기')}</div>
  <label class="t-check"><input type="checkbox" id="ac-forget">학생 기기 인증도 지우고 로그아웃</label>
 </section>
 <section class="ad-card">
  ${heading('clock','이용 시간','<label class="t-check"><input type="checkbox" id="hours-enabled">사용</label>')}
  <p>한국 시각 기준입니다. 끄면 언제든 들어올 수 있습니다.</p>
  <form id="ad-hours">
   <div class="t-row"><label>시작 <input required type="time" name="start"></label><label>끝 <input required type="time" name="end"></label></div>
   <label class="t-check"><input type="checkbox" name="weekends">주말에도 열기</label>
   <button class="t-btn primary">이용 시간 저장</button>
  </form>
 </section>
 ${tv}
 <section class="ad-card">${heading('shield','교사 계정')}<div class="t-row">${button('password','비밀번호 바꾸기')+button('logout','로그아웃')}</div></section>
 <p id="ad-result" role="status"></p>`
 const result=byId('ad-result')
 const forget=byId<HTMLInputElement>('ac-forget')
 const enabled=byId<HTMLInputElement>('hours-enabled')
 const form=byId<HTMLFormElement>('ad-hours')
 const start=form.querySelector<HTMLInputElement>('[name=start]')!,end=form.querySelector<HTMLInputElement>('[name=end]')!,weekends=form.querySelector<HTMLInputElement>('[name=weekends]')!
 enabled.checked=data.hours.enabled
 start.value=data.hours.start;end.value=data.hours.end;weekends.checked=data.hours.weekends
 const code=root.querySelector('strong')!
 code.textContent=data.code
 let busy=false
 async function save(action:string,extra:object,label:string){
  if(busy)return false
  busy=true
  try{
   const response=await post('/api/accounts',{action,revision:data.revision,...extra})
   const value=await response.json()
   if(response.status===401)expired()
   if(!response.ok)throw Error(value.error)
   Object.assign(data,value as List)
   code.textContent=data.code
   result.textContent=label
   return true
  }finally{busy=false}
 }
 const action=(key:string)=>root.querySelector<HTMLButtonElement>('[data-do="'+key+'"]')!
 action('copy').onclick=async()=>{
  const url=location.origin+'/#code='+data.code
  try{await navigator.clipboard.writeText(url);result.textContent='학생 접속 링크를 복사했습니다. 우리 반에만 알려 주세요.'}
  catch{prompt('학생 접속 링크를 복사하세요.',url)}
 }
 const problem=(e:Error)=>{result.textContent=e.message||'연결을 확인해 주세요.'}
 action('rotate').onclick=async()=>{
  if(!confirm(forget.checked?'새 반 코드를 만들고 모든 학생 기기를 로그아웃할까요?':'새 코드를 만들까요? 이전 링크는 쓸 수 없어요.'))return
  try{if(await save('rotate',{forget:forget.checked},'새 반 코드를 만들었습니다.'))forget.checked=false}catch(e){problem(e as Error)}
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  const hours={enabled:enabled.checked,start:start.value,end:end.value,weekends:weekends.checked}
  try{await save('hours',{hours},hours.enabled?'이용 시간을 저장했습니다.':'이용 시간 제한을 껐습니다.')}catch(e){problem(e as Error)}
 }
 action('logout').onclick=logout
 action('password').onclick=()=>dialog('교사 비밀번호 바꾸기','shield',`
  <label>현재 비밀번호<input name="current" type="password" autocomplete="current-password" required maxlength="256"></label>
  <label>새 비밀번호 · 10자 이상<input name="password" type="password" autocomplete="new-password" required minlength="10" maxlength="256"></label>
  <p>다른 교사 기기와 TV는 로그아웃됩니다.</p>`,'변경',fd=>save('password',Object.fromEntries(fd),'비밀번호를 바꾸고 다른 기기를 로그아웃했습니다.'))
 return ()=>enabled.checked!==data.hours.enabled||weekends.checked!==data.hours.weekends||start.value!==data.hours.start||end.value!==data.hours.end
}
