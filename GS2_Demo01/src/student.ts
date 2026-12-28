import './student.css'
import {Link} from './sync'
import {Stage,crowd} from './stage'
import {Controls,Effects,type Intent} from './controls'
import {Game,fields,type Prompt,type Prize} from './game'
import {Course} from './activities/course'
import {Battle} from './activities/battle'
import './activities/play.css'
import {icon,picture} from './icons'
import {openEditor,portrait,type Look} from './avatar'
import {mapView,place,outside,observationNotes,type Travel} from './navigation'
import {distance} from './activities/life'
import {getData} from './town/map'
import {byId,esc,toast,left,items,activities,labels,zones,className,who,type Student,type Item} from './data'
import {action,albumHTML,boardHTML,controlsHTML,deskHTML,drawerHTML,exhibitHTML,hudHTML,infoHTML,introHTML,menuHTML,photoHTML,prizeHTML,profileHTML,routesHTML} from './student-view'

export async function start(){
 fields.quest=g=>new Course(g)
 fields.battle=g=>new Battle(g)
 const app=byId('app')
 app.className='student'
 app.innerHTML=`<div class="s-boot"><img src="/mark.svg" width="70" alt="">교실로 가는 중이에요</div>`
 const link=new Link<Student>('student')
 const data=await link.ready
 app.innerHTML=`<canvas id="s-world" tabindex="-1" aria-label="3D 학교와 동네"></canvas>
 <section id="s-title">${introHTML(data)}</section>
 <section id="s-hud" hidden>${hudHTML()}</section>
 <div id="s-overlay" hidden><section role="dialog" aria-modal="true" aria-labelledby="s-panel-title" id="s-panel"></section></div>
 <div id="s-editor" hidden></div>
 <div id="s-messages"><div id="s-broadcast" hidden aria-live="polite"></div><div id="s-recall" hidden aria-live="assertive"></div></div>`
 const el=<T extends HTMLElement=HTMLElement>(id:string)=>byId<T>('s-'+id)
 const canvas=el<HTMLCanvasElement>('world'),hud=el('hud'),front=el('title'),overlay=el('overlay'),panel=el('panel'),studio=el('editor')
 const stage=new Stage(canvas,data),fx=new Effects()
 // 짧은 복귀 안내와 긴 방송의 높이를 따로 재서 진행 표시를 바로 아래로 보낸다.
 const notices=el('messages')
 const measureNotices=()=>{
   const bottom=notices.getBoundingClientRect().bottom
   app.style.setProperty('--notice-edge',Math.ceil(bottom+9)+'px')
   app.dataset.longNotice=String(bottom>innerHeight*.14)
 }
 new ResizeObserver(measureNotices).observe(notices)
 window.addEventListener('resize',measureNotices)
 const $=(s:string)=>app.querySelector<HTMLElement>(s)
 const changed=(e:HTMLElement,t:string)=>{
  if(e.dataset.content!==t){e.dataset.content=t;e.innerHTML=t}
 }
 let editing:ReturnType<typeof openEditor>|undefined
 let screen='',selected=-1,face='',faceKey='',renderKey='',lastMenu='',lastMask='',updateMap=0,lastSignal=0
 let focusBack:HTMLElement|null=null
 let stack:string[]=[]
 const game=new Game(link,stage,fx,{
  prompt:showPrompt,
  frame:draw,
  clear:dismiss,
  room:spot=>{
   if(spot.kind==='mirror'){editor('face',false);return}
   if(spot.kind==='desk')selected=spot.index!
   menu(spot.kind)
  },
  result:reward,
  intro:(item,location)=>display('intro',activities[item],item==='battle'?'shield':'badge',infoHTML(game.s,item,true)),
  sound:float
 })
 const input=new Controls(hud,()=>game.unlocked,intent)
 game.controls=input
 const state=()=>link.state
 const button=(key:string)=>app.querySelector<HTMLButtonElement>('[data-pick="'+key+'"]')
 const currentDesk=()=>game.s.seats.findIndex(p=>p.id===who)
 function showTitle(){
  front.hidden=false;hud.hidden=true;canvas.hidden=false;studio.hidden=true
  front.innerHTML=introHTML(state());button('first')?.focus({preventScroll:true})
 }
 function updateFace(){
  const look=stage.currentLook!
  const key=JSON.stringify(look)
  if(faceKey===key)return
  faceKey=key
  void portrait(look).then(url=>{
   if(key!==faceKey)return
   face=url;el('portrait').innerHTML=`<img src="${url}" alt="">`
   if(screen==='profile')menu('profile',true)
  }).catch(()=>{faceKey=''})
 }
 async function attend(look?:Look,first=false){
  if(game.busy)return
  dismiss()
  const initial=state().epoch
  if(!await game.join(look,first)||initial!==state().epoch)return
  front.hidden=true;hud.hidden=false;canvas.focus({preventScroll:true})
  updateFace();status()
  // 지도 원본은 작은 로컬 파일이다. 실제 3D 건물은 현관에 접근할 때 준비한다.
  void getData().catch(()=>{})
 }
 function editor(step:'face'|'outfit',first:boolean,look=stage.currentLook!){
  if(game.active||game.editor||game.busy||game.hero.live&&game.hero.action!=='happy'){
   toast('동작을 마친 뒤 바꿀 수 있어요.');return
  }
  dismiss();game.editor=true;input.clear();studio.hidden=false;hud.hidden=true;front.hidden=true
  const epoch=state().epoch
  const leave=()=>{
    game.editor=false;studio.hidden=true;editing=undefined
    hud.hidden=!game.playing;front.hidden=game.playing
    if(game.playing)canvas.focus({preventScroll:true})
    game.controls.clear()
  }
  editing=openEditor(studio,{look:{...look},step,first,
   onCancel:()=>{leave();if(first)menu('first');else menu(step==='face'?'profile':'bag')},
   onApply:async next=>{
    leave()
    if(epoch!==state().epoch)return
    if(first){await attend(next,true);return}
    if(await link.send('look',{look:next})){
      updateFace();fx.play('catch');toast('새 모습을 적용했어요.')
    }
   }})
 }
 function dismiss(){
  input.clear();screen='';stack=[]
  game.paused=false;overlay.hidden=true;panel.innerHTML='';stage.deskFocus=-1
  if(game.playing)canvas.focus({preventScroll:true})
  else if(focusBack?.isConnected)focusBack.focus({preventScroll:true})
 }
 function display(key:string,heading:string,i:string,body:string,variant='',keep=false){
  const old=screen,active=document.activeElement as HTMLElement|null
  if(!old)focusBack=active
  const pick=keep?active?.dataset.pick:''
  const scroll=keep?panel.scrollTop:0
  if(!keep&&old&&old!==key&&!['result','intro','desk','first'].includes(old))stack.push(old)
  if(!keep&&old&&old!==key&&['result','intro','desk','first'].includes(old))stack=[]
  game.paused=true;input.clear();screen=key
  overlay.hidden=false;overlay.className=variant
  stage.deskFocus=key==='desk'?selected:-1
  panel.innerHTML=`<header><h2 id="s-panel-title">${icon(i)}${heading}</h2><button class="s-cross" aria-label="닫기" data-pick="close">${icon('close')}</button></header><div class="s-body">${body}</div>`
  const preferred=pick?panel.querySelector<HTMLButtonElement>('[data-pick="'+pick+'"]:not(:disabled)'):null
  const focus=preferred??panel.querySelector<HTMLButtonElement>('.s-body [autofocus],.s-body button:not(:disabled)')??panel.querySelector('button')
  focus?.focus({preventScroll:true});panel.scrollTop=scroll
 }
 function menu(key:string,keep=false){
  const s=state()
  const view=(title:string,i:string,body:string,v='')=>display(key,title,i,body,v,keep)
  switch(key){
   case 'first':
    view('우리 반 확인','student',`<div class="s-intro-id"><img src="/mark.svg" alt=""><div><span>운정초 · 가상 학급</span><h3>${className}　${s.me.name}</h3></div></div><p>얼굴과 머리를 먼저 고르고, 다음에 옷과 가방을 맞춰요. 등교 후에도 다시 바꿀 수 있어요.</p>${action('setup','내 모습 만들기','arrow','s-major')+action('close','뒤로','back')}`)
    break
   case 'menu':view('잠깐 쉬기','menu',menuHTML(fx.enabled,!!game.active));break
   case 'help':view('조작 방법','keyboard',controlsHTML());break
   case 'board':view('오늘의 칠판','board',boardHTML(s));break
   case 'desk':view(selected===currentDesk()?'내 책상':s.seats[selected].name+'의 자리','desk',deskHTML(s,selected),'s-desk-panel');break
   case 'shelf':view('우리 반 전시','star',exhibitHTML(s));break
   case 'bag':view('내 가방','bag',drawerHTML(s,stage.currentLook!));break
   case 'profile':view('내 학생증','student',profileHTML(s,face));break
   case 'album':view('탐험 기록','album',albumHTML(s));break
   case 'map':{
    view('길 찾기','map',routesHTML(s,game.nav.option),'s-large')
    const map=el<HTMLCanvasElement>('map')
    void getData().then(()=>{
      if(map.isConnected)mapView(map.getContext('2d')!,game.outdoors?game.hero:place('entrance'),game.hero.yaw,614,false,state(),game.nav)
    }).catch(()=>toast('지도를 다시 열어 주세요.'))
    break
   }
   case 'home':case 'cancel':
    if(!game.active){if(key==='home')void game.cancel(true);else dismiss();break}
    view(key==='home'?'내 자리로 갈까요?':'활동을 그만할까요?','home',`<p>지금 하는 ${activities[game.active]}만 마무리하지 않고 떠나요. 이미 얻은 기념품은 그대로 있어요.</p>${action('close','계속하기','play')+action(key==='home'?'return':'end',key==='home'?'내 자리로':'그만하기','check','s-major')}`)
    break
  }
 }
 function reward(r:Prize){
   display('result',r.item==='life'?'곤충 관찰 카드':r.item==='explore'?'발견 도장 꾹!':'활동 성공','star',prizeHTML(r),'s-reward')
 }
 function intent(value:Intent){
  if(!game.unlocked)return
  if(['menu','profile','map','bag','home','cancel'].includes(value)){menu(value);return}
  game.intent(value)
 }
 async function click(key:string){
  const [cmd,a,b]=key.split(':')
  const item=a as Item
  const s=state()
  if(game.busy)return
  if(cmd!=='close')fx.play('tap')
  switch(cmd){
   case 'close':dismiss();return
   case 'continue':return attend()
   case 'setup':return editor('face',true)
   case 'outfit':case 'face':return editor(cmd,false)
   case 'sound':fx.enabled=!fx.enabled;fx.play('tap');menu('menu',true);return
   case 'end':case 'return':return game.cancel(cmd==='return')
   case 'begin':return game.enterActivity(item)
   case 'go':game.choose(a as Travel);return
   case 'item':return display('item',activities[item],'bag',infoHTML(s,item))
   case 'photo':return display('photo','동네 엽서','camera',photoHTML(s,a))
   case 'sit':await link.send('sit',{value:!s.me.sit});dismiss();return
   case 'put':case 'take':{
     if(await link.send('display',{item:cmd==='put'?item:null,point:b})){
       if(screen==='desk')menu('desk',true)
       if(cmd==='put'){fx.play('catch');stage.hero.play('happy',.85)}
       toast(cmd==='put'?items[item]+'을 책상에 놓았어요.':'가방으로 옮겼어요.')
     }
     return
   }
   case 'share':{
     if(!s.me.display||s.me.shared.includes(s.me.display as Item))return
     if(await link.send('share',{item:s.me.display})){
       if(screen==='desk')menu('desk',true)
       fx.play('catch');stage.hero.play('happy',.9);toast('우리 반 전시대와 TV에 올라갔어요.')
     }
     return
   }
   default:menu(cmd)
  }
 }
 let processing=false
 app.addEventListener('click',async e=>{
   const button=(e.target as Element).closest<HTMLButtonElement>('[data-pick]')
   if(!button||processing||button.disabled)return
   processing=true
   try{await click(button.dataset.pick!)}finally{processing=false}
 })
 overlay.addEventListener('pointerdown',e=>{if(e.target===overlay)dismiss()})
 window.addEventListener('keydown',e=>{
   if(game.editor||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey)return
   if(!screen&&game.playing){
    if(e.code==='Enter'&&document.activeElement===canvas&&!e.repeat){e.preventDefault();game.intent('interact')}
    return
   }
   const root=screen?panel:front
   const choices=Array.from(root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
   if(!choices.length)return
   const i=choices.findIndex(b=>b===document.activeElement)
   if(e.code==='Escape'&&!e.repeat&&screen){
     e.preventDefault()
     const prior=stack.pop()
     if(prior&&['menu','bag','album','profile'].includes(prior))menu(prior,true)
     else dismiss()
   }else if(e.code==='Tab'||e.code.startsWith('Arrow')){
     e.preventDefault()
     const amount=e.code==='ArrowLeft'||e.code==='ArrowUp'||e.shiftKey?-1:1
     choices[(i+amount+choices.length)%choices.length]?.focus()
   }else if(e.code==='Enter'&&!e.repeat&&i<0){e.preventDefault();choices[0]?.click()}
 })
 function showPrompt(p:Prompt|null){
  const btn=el<HTMLButtonElement>('interact')
  btn.hidden=!p
  if(p){
   const label=p.text
   if(btn.dataset.text!==label){
    btn.dataset.text=label
    btn.innerHTML=`<span>${p.item==='life'&&game.active?picture('net'):icon(p.icon)}</span><b>${esc(label)}</b><kbd>E</kbd>`
   }
  }
 }
 function status(){
  const s=state()
  hud.dataset.mode=s.mode;hud.dataset.phase=game.active??'roam'
  el('name').textContent=s.me.name
  el('crowd').hidden=!crowd
  el('zone').innerHTML=icon('pin')+zones[s.me.zone]
  el('minimap').hidden=!outside(s.me.zone)||!!game.active
  el('credit').hidden=!outside(s.me.zone)
  el('abilities').hidden=game.active!=='battle'
  el('stop').hidden=!game.active
  const notice=el('broadcast')
  notice.hidden=!s.broadcast
  if(s.broadcast)changed(notice,icon('broadcast')+'<span>'+esc(s.broadcast.text)+'</span>')
  const ret=el('recall')
  ret.hidden=s.mode!=='recall'
  if(!ret.hidden){
   changed(ret,`${icon('bell')}<span>교실로 모여요</span><b id="s-sec"></b>${game.playing&&!game.editor?'<button data-pick="home">지금 복귀</button>':''}`)
  }
  app.dataset.broadcast=String(!!s.broadcast)
  app.dataset.recall=String(s.mode==='recall')
  measureNotices()
  updateClock()
 }
 function updateClock(){
  const s=state(),t=link.now()
  const label=s.mode==='lesson'?'수업 중':s.mode==='recall'?'복귀 중':s.until?left(s.until,t):'자유 활동'
  if(el('time').textContent!==label)el('time').textContent=label
  if(s.mode==='recall'&&document.getElementById('s-sec'))el('sec').textContent=Math.max(0,Math.ceil((s.returnAt-t)/1000))+'초'
 }
 function marker(id:string,text:string,x:number,y:number,z:number){
  const elmt=el(id)
  const at=stage.screen(x,y,z)
  elmt.hidden=!at.inside||!text
  if(elmt.hidden)return
  changed(elmt,text)
  elmt.style.transform='translate(-50%,-100%) translate('+Math.round(at.x)+'px,'+Math.round(at.y)+'px)'
 }
 function float(msg:string,x:number,y:number,z:number,color?:string){
  const note=document.createElement('div'),loc=stage.screen(x,y,z)
  note.textContent=msg;note.className='s-pop'
  note.style.left=loc.x+'px';note.style.top=loc.y+'px';note.style.color=color??'#ffe15b'
  el('world-text').append(note)
  setTimeout(()=>note.remove(),940)
 }
 function draw(){
  const s=state(),h=game.hero,nav=game.nav,t=stage.time
  if(!game.playing||screen||game.editor)return
  const hp=Math.max(0,Math.round(h.hp))
  const key=[game.zone,hp,s.mode,game.active,game.s.rev].join()
  if(renderKey!==key){
   renderKey=key
   el('hp').textContent=hp+' / 100';el('health').style.width=hp+'%'
  }
  const showMini=!el('minimap').hidden
  if(showMini&&updateMap<=t){
    const map=el<HTMLCanvasElement>('mini')
    mapView(map.getContext('2d')!,h,h.yaw,56,true,s,nav)
    updateMap=t+.11
  }
  const dest=nav.target,steps=nav.path.length
  let note=game.progress,mark=false
  const walk=el('route')
  walk.hidden=!dest||!steps||!!game.active||s.me.sit
  if(dest){
    const d=nav.remaining(h)
    const label=icon('compass')+'<b>'+dest.label+'</b><small>'+Math.ceil(d)+' m</small>'
    changed(el('where'),label)
    if(showMini)el('distance').textContent=steps?dest.label:'도착'
    if(steps&&distance(h,dest)<6.15&&!game.active){
     // 쿼터뷰에서는 카메라 쪽에 있는 문 표식이 학생 위로 겹친다.
     // 캐릭터에 닿을 때만 머리 위 표식을 접고 화면 아래의 방향·거리 안내를 유지한다.
     const target=stage.screen(dest.x,1.33,dest.z)
     const foot=stage.screen(h.x,0,h.z)
     const head=stage.screen(h.x,1.88,h.z)
     const overlap=Math.abs(foot.x-target.x)<92&&target.y>head.y-15&&target.y<foot.y+42
     if(!overlap){
       marker('spotmark',icon('flag')+dest.label,dest.x,1.33,dest.z);mark=true
     }
    }
  }else if(showMini)el('distance').textContent='지도 보기'
  const arrival=game.welcome
  el('schoolnote').hidden=true
  if(arrival&&!game.outdoors&&game.zone==='class'&&distance(stage.currentSeat,h)<2&&!s.me.sit){
    const p=stage.currentSeat
    marker('schoolnote',icon('star')+'내 자리',p.x,1.18,p.z)
  }
  if(game.active==='life'){
    const bug=game.garden.close.bug
    if(!game.garden.locked&&game.garden.meadow.caught===null){
      marker('spotmark',icon('leaf')+(bug.landed?'앉았어요':'날아가는 중'),bug.x,bug.h+.4,bug.z);mark=true
    }
    note='천천히 다가가 곤충 쪽을 보고, 꽃에 앉았을 때 채집해요.'
  }else if(game.trial)note=game.trial.hint
  else if(s.me.sit)note='내 책상을 눌러 일어나거나 기념품을 놓아요.'
  else if(nav.clue&&game.outdoors&&!game.prompt){
    const p=nav.clue,dx=p.x-h.x,dz=p.z-h.z
    const compass=['오른쪽','오른쪽 아래','아래','왼쪽 아래','왼쪽','왼쪽 위','위','오른쪽 위']
    note=compass[(Math.round(Math.atan2(dx+dz,dx-dz)*4/Math.PI)+8)%8]+'에서 '+observationNotes[p.id]+'을 찾아요.'
  }else if(game.prompt?.place&&game.prompt?.item==='explore'){
    const p=game.prompt.place
    marker('spotmark',icon('camera')+p.name,p.x,1.9,p.z);mark=true
  }else if(game.zone==='class'&&arrival&&s.mode==='free'&&!game.active)note='내 책상을 살펴보거나 복도로 나가요. 길 찾기에서 목적지를 고를 수 있어요.'
  else if(s.mode==='lesson'&&!game.active)note='수업 시간이에요. 오늘의 칠판을 확인해 보세요.'
  else if(game.prompt?.item==='life'&&!game.active)note='꽃밭에서 곤충을 관찰해요.'
  if(!mark)el('spotmark').hidden=true
  const hint=el('hint')
  hint.hidden=!note||s.mode==='recall'
  if(note&&hint.textContent!==note)hint.textContent=note
  if(game.trial&&game.active==='battle'){
    const cd=game.trial.cooldown??0,b=$('#s-skill i')!
    if(cd>0)b.textContent=cd.toFixed(1)
    b.hidden=cd<=0
  }
 }
 function receive(s:Student,prev?:Student){
  game.sync(s,prev)
  if(prev&&s.epoch!==prev.epoch){
    editing?.dispose();editing=undefined;game.editor=false
    dismiss();showTitle();toast('선생님이 시연을 처음부터 시작했어요.')
  }
  if(s.me.online&&game.playing)updateFace()
  if(prev&&s.broadcast&&s.broadcast.at!==prev.broadcast?.at)fx.play('alert')
  status()
  if(!prev||!game.playing)return
  if(!game.active&&prev.me.activity&&screen==='cancel')dismiss()
  if(['profile','board','desk','shelf','map','bag'].includes(screen))menu(screen,true)
 }
 showTitle();link.watch(receive);setInterval(updateClock,230)
 game.loop()
}
