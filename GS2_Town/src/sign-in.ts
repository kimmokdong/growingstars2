import './sign-in.css'

type Status={setup:boolean;trusted:boolean;slot?:string;rest?:string;opens?:number;now:number}
const status=async():Promise<Status>=>{
 const response=await fetch('/api/status',{cache:'no-store'})
 if(!response.ok)throw Error('서버 연결을 확인해 주세요.')
 return response.json()
}
let leaving=false
export function expired(){
 if(leaving)return
 leaving=true
 sessionStorage.setItem('gs2-login','로그인이 끝났어요. 다시 로그인해 주세요.')
 location.replace(location.pathname)
}
export async function logout(){
 if(!confirm('이 기기에서 로그아웃할까요?'))return
 leaving=true
 try{
  const res=await post('/api/logout',{})
  if(res.ok||res.status===401){location.replace(location.pathname);return}
 }catch{}
 leaving=false
 alert('연결을 확인하고 다시 로그아웃해 주세요.')
}
export const post=(path:string,body:unknown)=>fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
export function protectIME(form:HTMLFormElement){
 let composing=false
 form.addEventListener('compositionstart',()=>composing=true)
 form.addEventListener('compositionend',()=>composing=false)
 form.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&(composing||e.isComposing||e.keyCode===229))e.preventDefault()
 })
 form.addEventListener('submit',e=>{if(composing){e.preventDefault();e.stopImmediatePropagation()}},true)
}

export async function enter(page:string,pending?:string):Promise<string>{
 const teacher=page==='/teacher'||page==='/tv'
 let code=pending??new URLSearchParams(location.hash.slice(1)).get('code')??''
 history.replaceState(null,'',location.pathname+(teacher&&/^#(today|check|pupils|set)$/.test(location.hash)?location.hash:''))
 let state=await status()
 const notice=sessionStorage.getItem('gs2-login')??''
 sessionStorage.removeItem('gs2-login')
 const app=document.querySelector('#app')!
 if(!teacher&&state.rest){
  app.className='sign-in'
  app.innerHTML='<section class="si-scene"><img alt="" src="/launch/friends.webp"></section><section class="si-card" role="status"><h2>우리 반</h2><p id="si-rest"></p></section>'
  while(state.rest){
   document.getElementById('si-rest')!.textContent=state.rest
   await new Promise(r=>setTimeout(r,Math.max(500,Math.min(5000,(state.opens??0)-state.now))))
   try{state=await status()}catch{}
  }
  app.replaceChildren()
 }
 if(state.slot&&(state.slot==='teacher')===teacher)return state.slot
 const setup=teacher&&state.setup
 const title=setup?'선생님 첫 설정':teacher?'선생님 로그인':'우리 반 로그인'
 const needsCode=!teacher&&!state.trusted
 document.title=title+' · 그로잉스타즈 2'
 app.className='sign-in'
 app.innerHTML=`<section class="si-scene"><h1>그로잉<span>스타즈 <em>2</em></span></h1>
  <img alt="" src="/launch/friends.webp"></section>
 <form class="si-card" aria-labelledby="si-title">
  <div class="si-badge"><img src="/mark.svg" width="32" height="32" alt="">그로잉스타즈 2</div>
  <h2 id="si-title">${title}</h2>
  ${setup?'<label>설정 코드<input type="password" name="setup" autocomplete="off" required></label>':''}
  ${teacher?'':'<label>아이디<input name="id" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="16" required></label>'}
  <label>${setup?'새 비밀번호 · 10자 이상':'비밀번호'}<input type="password" name="password" autocomplete="${setup?'new':'current'}-password" maxlength="256" required></label>
  ${needsCode?'<label id="si-code">반 코드 · 이 기기에서 처음 한 번만<input type="password" name="code" autocomplete="off" maxlength="8"></label>':''}
  <p role="alert" id="si-notice"></p>
  <button type="submit">${setup?'설정하고 시작하기':'로그인'} <span aria-hidden="true">→</span></button>
 </form>`
 const form=app.querySelector('form')!,button=form.querySelector('button')!
 const note=form.querySelector<HTMLElement>('#si-notice')!
 note.textContent=notice
 const input=form.querySelector<HTMLInputElement>('[name=code]')
 if(input&&code){input.value=code;input.parentElement!.hidden=true}
 code=''
 protectIME(form)
 form.querySelector('input')!.focus()
 return new Promise<string>(resolve=>{
  form.onsubmit=async e=>{
   e.preventDefault()
   if(button.disabled)return
   const fields=Object.fromEntries(new FormData(form))
   if(input&&!input.value.trim()){
    note.textContent='반 코드를 입력해 주세요.';input.focus();return
   }
   button.disabled=true
   try{
    const res=await post('/api/login',{...fields,role:teacher?'teacher':'student'})
    const data=await res.json()
    if(res.ok){
     form.reset()
     app.replaceChildren()
     resolve(data.slot)
     return
    }
    if(res.status===403&&!teacher){resolve(enter(page,input?.value));return}
    if(input)input.parentElement!.hidden=false
    note.textContent=data.error
   }catch{note.textContent='연결을 확인하고 다시 해 주세요.'}
   finally{button.disabled=false}
  }
 })
}
