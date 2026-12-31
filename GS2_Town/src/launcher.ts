import {icon} from './icons'
import {className,demoNote} from './data'
import './launcher.css'

const roles=[
 ['student','pupil','학생 게임','내 모습으로 등교하고 동네를 탐험해요.','처음 등교 · 체험 이어하기'],
 ['teacher','teacher','교사 관리자','활동을 열고 하루 기록을 확인해요.','방송 보내기 · 교실로 모이기'],
 ['tv','screen','교실 TV','시간표와 우리 반의 전시를 함께 봐요.','교실 화면 · 전체 화면'],
]
const tours=[
 ['creature-eraser','첫 등교','교사와 TV를 먼저 열고 학생 게임에서 <b>처음 등교</b>를 고르세요. 머리와 옷을 정한 뒤 <b>Space</b>를 길게 누르고 문 앞에서 <b>E</b>를 누르면 복도로 나가요.'],
 ['fish-sunny','소리천 낚시','학생 화면에서 <b>M → 소리천 낚시</b>를 고르세요. 안내를 따라 게임 셔틀을 타고 물가로 가요. 찌가 잠길 때 <b>E</b>로 낚아채고, 초록일 때만 꾹 눌러요.'],
 ['creature-owl','방해꾼 전투','<b>M → 도전</b>에서 첫걸음부터 골라 보세요. <b>J</b>로 두 번 공격하고 <b>K</b>로 회피해요. 방해꾼이 모이면 <b>U</b>로 비법을 써요.'],
 ['school-gift-explore','풍경 엽서','<b>M → 풍경</b>에서 장소를 정하세요. 안내가 끝나면 주변에서 단서와 닮은 곳을 직접 찾아요. 카메라 표시가 보이면 <b>E</b>로 엽서를 만들어요.'],
 ['school-gift-fish','반 전시관','<b>Home</b>으로 돌아가 책상에서 기념품을 고르고 <b>반에 공유</b>를 누르세요. <b>M → 전시대 · 전시관</b>을 따라가면 반 친구들의 작품이 기다려요.']
]
const extra=[
 ['student?who=s01','학생 A 한별','student'],
 ['student?who=s06','학생 B 솔빛','student'],
 ['student?who=s07','학생 C 해든','student'],
 ['student?who=s08','학생 D 새나','student'],
 ['student?who=s09','학생 E 누리','student'],
 ['student?room=neighbor','다른 반 학생','student'],
 ['teacher?room=neighbor','다른 반 교사','teacher'],
 ['student?room=studio&crowd=1','24명 그래픽 시험','users'],
 ['tv?flat=1','가벼운 TV 좌석도','tv']
]
function demo(app:Element,role:string){
 const teacher=role==='teacher'
 app.innerHTML=`<div class="start-hub demo-hub">
  <header><img src="/mark.svg" width="44" height="44" alt=""><h1>그로잉스타즈 <em>2</em></h1>
   ${role!=='guest'?'<button id="logout">로그아웃</button>':''}</header>
  <section class="hub-cover">
   <div class="hub-sky"><i></i><i></i><i></i><i></i><i></i></div>
   <div class="hub-copy"><h2>${teacher?'우리 반 <em>체험</em>':'체험 학급에 입장해요'}</h2></div>
   <img src="/launch/friends.webp" width="1552" height="680" alt="">
  </section>
  <p>${demoNote}</p>
  ${teacher?`<nav><a href="/teacher?room=stars">교사 관리</a><a href="/tv?room=stars">교실 TV</a><a href="/student?room=stars&who=s01">학생으로 체험</a></nav>`:`<form>
   <label for="id">아이디</label>
   <input id="id" name="id" autocomplete="username" autocapitalize="none" required autofocus>
   <label for="password">비밀번호</label>
   <input id="password" name="password" type="password" autocomplete="current-password" required>
   <button>입장하기</button>
  </form>`}
  <p aria-live="polite"></p>
 </div>`
 const message=app.querySelector('[aria-live]')!
 const logout=app.querySelector('#logout')
 if(logout)logout.addEventListener('click',async()=>{
  try{
   const res=await fetch('/api/logout',{method:'POST'})
   if(res.ok||res.status===401){location.replace('/');return}
  }catch{}
  message.textContent='연결을 확인하고 다시 시도해 주세요.'
 })
 const form=app.querySelector('form')
 if(!form)return
 const button=form.querySelector('button')!
 form.onsubmit=async e=>{
  e.preventDefault()
  button.disabled=true
  message.textContent=''
  try{
   const res=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))})
   const data=await res.json()
   if(res.ok){location.replace(data.who?'/student?room=stars&who='+data.who:'/');return}
   message.textContent=data.error
  }catch{message.textContent='연결을 확인하고 다시 시도해 주세요.'}
  button.disabled=false
  form.querySelector<HTMLInputElement>('#password')!.select()
 }
}
export function start(){
 document.title='그로잉스타즈 2 · 운정'
 const app=document.querySelector('#app')!
 app.className='hub'
 const role=document.documentElement.dataset.demo
 if(role)return demo(app,role)
 app.innerHTML=`<div class="start-hub">
  <header>
   <img src="/mark.svg" width="44" height="44" alt=""><h1>그로잉스타즈 <em>2</em></h1>
   <span>운정초 ${className}</span>
   <nav><button id="how">${icon('keyboard')}조작 안내</button>
   <a target="_blank" href="/assets-lab" rel="noopener">${icon('book')}3D 에셋 도감</a></nav>
  </header>
  <main>
   <section class="hub-cover">
    <div class="hub-sky"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="hub-copy">
     <small>${icon('pin')} 파주 운정초 · 운정 전체 지도</small>
     <h2>우리 반과 함께<br><em>운정</em>을 탐험해요!</h2>
    </div>
    <img src="/launch/friends.webp" width="1552" height="680" alt="한별과 보라, 통통 지우개와 책장 올빼미">
   </section>
   <div class="launch-links">${roles.map(([key,art,title,intro,note])=>`
    <a href="/${key}?room=stars" target="_blank" rel="noopener">
     <div class="hub-card"><h3>${title}</h3><p>${intro}</p></div>
     <img width="500" height="500" alt="" src="/launch/${art}.webp">
     <span>${note}<i>${icon('arrow')}</i></span>
    </a>`).join('')}</div>
   <section class="hub-tour">
    <h3>${icon('compass')} 체험 길잡이</h3>
    <div role="group" aria-label="체험 순서">${tours.map(([,name],i)=>`<button data-tour="${i}" aria-pressed="${!i}">${name}</button>`).join('')}</div>
    <aside aria-live="polite"><img width="80" height="80" alt=""><p></p></aside>
   </section>
  </main>
  <footer>
   <p>${icon('home')} 저장 학급 · 이 PC에 자동 저장됩니다. 가상 학생으로 체험하세요.</p>
   <button id="classmates">${icon('users')} 다른 학생으로 등교 ${icon('arrow')}</button>
   <button id="more">900m 시연반과 기기 시험 ${icon('arrow')}</button>
  </footer>
  <dialog><header><h2></h2><button aria-label="닫기">${icon('close')}</button></header><article></article></dialog>
 </div>`
 // 기존 주소를 직접 열면 시연 도구가 모두 보인다.
 const admin=app.querySelector<HTMLAnchorElement>('.launch-links a[href^="/teacher"]')!
 admin.onclick=e=>{
  e.preventDefault()
  window.open(admin.href+'&view=admin','_blank','noopener')
 }
 const choice=Array.from(app.querySelectorAll<HTMLButtonElement>('[data-tour]'))
 function tour(i:number){
   choice.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
   const [art,,how]=tours[i]
   app.querySelector('aside img')!.setAttribute('src','/catalog/'+art+'.webp')
   app.querySelector('aside p')!.innerHTML=how
 }
 choice.forEach((b,i)=>b.onclick=()=>tour(i))
 tour(0)
 const d=app.querySelector('dialog')!
 const show=(title:string,body:string)=>{
   d.querySelector('h2')!.textContent=title
   d.querySelector('article')!.innerHTML=body
   d.showModal()
 }
 d.querySelector('button')!.onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d)d.close()}
 app.querySelector<HTMLButtonElement>('#how')!.onclick=()=>show('키보드와 터치',`
  <div class="hub-keys">${[['WASD · 방향키','걸어가기'],['Shift','천천히 걷기'],['M','지도와 도감'],['Space 꾹','길 따라 걷기'],['E','문과 물건 사용'],['Home','내 자리로'],['1 · 2 · 3 · 4','무기 · 잠자리채 · 탐지기 · 돋보기'],['J','도구 쓰기'],['K','회피'],['U · I','첫 번째 · 두 번째 비법'],['Tab','다른 대상 고르기'],['B · P','가방 · 학생증'],['G','친구 인사'],['Esc','메뉴와 닫기']].map(([key,label])=>`<span><kbd>${key}</kbd>${label}</span>`).join('')}</div>
  <p><b>P → 기념사진</b>에서 내 캐릭터와 풍경을 찍어요. 손 모양 버튼이나 <b>G</b>로 가까운 친구에게 인사해요.</p>
  <p>태블릿은 왼쪽 스틱과 오른쪽 행동 버튼을 함께 써요. ‘길 따라 걷기’를 길게 누르면 안내선을 따라가요.</p>
  <p>화면의 길과 셔틀은 게임용으로 구성했어요. 실제 길 찾기에는 사용하지 마세요.</p>`)
 app.querySelector<HTMLButtonElement>('#classmates')!.onclick=()=>show('저장 학급 · 학생 선택',`
  <p>새 창에서 같은 반 친구로 들어와요. 학생 번호마다 책상과 기록이 따로 남아요.</p>
  <nav class="hub-classmates">${Array.from({length:24},(_,i)=>{const n=String(i+1).padStart(2,'0')
   return `<a href="/student?room=stars&who=s${n}" target="_blank" rel="noopener">${n}번</a>`
  }).join('')}</nav>`)
 app.querySelector<HTMLButtonElement>('#more')!.onclick=()=>show('900m 시연 학급',`
  <p>아래 시연반은 저장 학급과 분리되며 서버를 끄면 초기화됩니다.</p>
  <nav class="demo-links">${roles.map(([key,,title])=>`<a href="/${key}" target="_blank" rel="noopener">${title} ${icon('arrow')}</a>`).join('')}</nav>
  <nav>${extra.map(([path,text,i])=>`<a href="/${path}" target="_blank" rel="noopener">${icon(i)}${text}${icon('arrow')}</a>`).join('')}</nav>
  <p>24명 그래픽 시험은 별도 학급에서 캐릭터 24명을 한 화면에 그려요. 기기 24대의 접속 성능은 따로 측정해야 해요.</p>`)
}
