import {fishingDeck,fullTown} from './town/map'
import {screenSide} from './town/compass'
import {directory,labelCard,library} from './gallery-view'
import './student.css'
import './field/neighborhood.css'
import './classTyping.css'
import {startTyping} from './classTyping'
import {schoolBook,notebook} from './campus'
import {lakeAlbum,cardScene,cardPicker} from './lakeBook'
import {cardIds,cardSite,subjects} from './field/shared/lakeCards'
import {deskEditorHTML,changeDeskStyle} from './deskEditor'
import './field/hud.css'
import './field/outings.css'
import './field/terrarium/style.css'
import './field/litter.css'
import {guideToBin} from './field/litter'
import {backpack,openPocket,pocketPosition,restorePocket} from './backpack'
import {seedPocket} from './seedPocket'
import './field/puzzle/hud.css'
import {studentCutout} from './avatar/portrait'
import {EditorDrafts} from './avatar/draft'
import {lookHint} from './avatar/options'
import './field/finder.css'
import './field/tag/tag.css'
import {menu as tagMenu} from './field/tag/hud.ts'
import {tools} from './field/motion'
import {detail} from './fieldbook'
import {bugHTML} from './field/bugs/view.ts'
import type {Bug} from './field/shared/bugs.ts'
import {greetPanel,greetings,greetingsLayer} from './greetings'
import type {Greeting} from './data'
import {photoFrame,attachCamera,type Lens} from './snap-view'
import type {SpecimenView} from './specimen'
import {guide,atlasCanvas,isAtlas,record} from './atlas'
import {trip,stopNotes} from './expeditions'
import {encounter} from './encounters'
import {Link} from './sync'
import {soundPanel,updateSound} from './soundPanel'
import {Stage,crowd} from './stage'
import {Controls,Effects,type Intent} from './controls'
import {Game,fields,type Prompt,type Prize} from './game'
import {Course} from './activities/course'
import {Fishing} from './river'
import './activities/play.css'
import {icon} from './icons'
import {coverArt,itemArt,skinFor,sticker,toolArt,supplySticker} from './student-art'
import {openEditor,portrait,type Look} from './avatar'
import {mapView,place,outside,nearestBus,observationNotes,closedGoal,type Travel} from './navigation'
import {distance} from './activities/life'
import {getData} from './town/map'
import {online,demo,demoNote,byId,esc,toast,secondsLeft,items,activities,labels,zones,className,who,type Student,type Item} from './data'
import {action,albumHTML,boardHTML,controlsHTML,deskHTML,exhibitHTML,hudHTML,infoHTML,introHTML,menuHTML,pathsResult,photoHTML,prizeHTML,profileHTML,routesHTML,treasures} from './student-view'
import './student-art/theme.css'
import './student-art/backpack.css'
import './student-art/field.css'
import './student-art/windows.css'
import './student-art/dialogue.css'
import './student-art/studio.css'
import './student-art/activities.css'

export async function start(){
 fields.quest=g=>new Course(g)
 fields.fish=g=>new Fishing(g)
 fields.battle=g=>{
   const id=g.me.activity!.site
   return encounter(g,id,place(id))
 }
 const app=byId('app')
 app.className='student'
 app.innerHTML=`<div class="s-boot">${sticker('bag')}교실로 가는 중이에요</div>`
 const link=new Link<Student>('student')
 const data=await link.ready
 app.innerHTML=`<canvas id="s-world" tabindex="-1" aria-label="3D 학교와 동네"></canvas>
 <section id="s-title">${introHTML(data)}</section>
  <section id="s-hud" hidden>${hudHTML(data)}</section>
 <div id="s-overlay" hidden><section role="dialog" aria-modal="true" aria-labelledby="s-panel-title" id="s-panel"></section></div>
 <div id="s-editor" hidden></div>
 <div id="s-messages"><div id="s-broadcast" hidden aria-live="polite"></div><div id="s-recall" hidden aria-live="assertive"></div></div>`
 const el=<T extends HTMLElement=HTMLElement>(id:string)=>byId<T>('s-'+id)
 const canvas=el<HTMLCanvasElement>('world'),hud=el('hud'),front=el('title'),overlay=el('overlay'),panel=el('panel'),studio=el('editor')
 const stage=new Stage(canvas,data),fx=new Effects()
 el('receipt').insertAdjacentHTML('beforebegin',`<button id="s-campus" data-pick="campus">${sticker('school')}오늘의 교실</button>`)
 // 짧은 복귀 안내와 긴 방송의 높이를 따로 재서 진행 표시를 바로 아래로 보낸다.
 const notices=el('messages')
 const measureNotices=()=>{
   const bottom=notices.getBoundingClientRect().bottom
   app.style.setProperty('--notice-edge',Math.ceil(bottom+9)+'px')
   app.dataset.longNotice=String(bottom>innerHeight*.14)
 }
 let noticeShape=''
 new ResizeObserver(measureNotices).observe(notices)
 window.addEventListener('resize',measureNotices)
 const $=(s:string)=>app.querySelector<HTMLElement>(s)
 const changed=(e:HTMLElement,t:string)=>{
  if(e.dataset.content!==t){e.dataset.content=t;e.innerHTML=t}
 }
 let editing:ReturnType<typeof openEditor>|undefined
 const drafts=new EditorDrafts()
 let welcomeTimer=0
 function cancelWelcome(){
  if(welcomeTimer)window.clearTimeout(welcomeTimer)
  welcomeTimer=0
 }
 let screen='',selected=-1,face='',faceKey='',renderKey='',lastMenu='',lastMask='',updateMap=0,lastSignal=0
 const radar=el('radar'),views=el('views'),north=el('north'),quarter=el('quarter')
 for(const button of [north,quarter])button.onclick=()=>{
  if(!stage.canTurnView)return
  stage.northUp=button===north
  button.blur()
 }
 let focusBack:HTMLElement|null=null
 let stack:string[]=[]
 let model:SpecimenView|undefined
 let pageId=''
 let lastPocket:ReturnType<typeof pocketPosition>|undefined
 let returnSample:{item:Item;pick:string;list:number;body:number}|undefined
 let shooting:Lens|undefined
 let stopTyping:(()=>void)|undefined
 let plot:ReturnType<typeof import('./schoolPlot').openPlot>|undefined
 let nursery:ReturnType<typeof import('./nursery').openNursery>|undefined
 let boarding='',viewing='',treasure=''
 let draft:{day:string;id:string;text:string;card?:string}|undefined
 let site='',picked='',inField=false
 function noteDraft(s:Student){
  const day=s.campus!.day,note=s.me.journal!.notes.find(n=>n.day===day)
  if(!draft||draft.day!==day||draft.id!==(note?.id??'')){
   draft={day,id:note?.id??'',text:note?.text??'',card:note?.card}
  }
  return draft
 }
 panel.addEventListener('input',e=>{
  const area=e.target
  if(area instanceof HTMLInputElement&&(area.dataset.volume==='music'||area.dataset.volume==='effects')){
   const key=area.dataset.volume
   fx.change(key,area.valueAsNumber)
   updateSound(area,fx.levels,key)
  }
  if(area instanceof HTMLTextAreaElement&&area.id==='cp-text'){
   noteDraft(state()).text=area.value
   byId('cp-count').textContent=area.value.length+' / 180'
  }
 })
 panel.addEventListener('change',e=>{
  if(e.target instanceof HTMLInputElement&&e.target.dataset.volume==='effects')fx.play('select')
 })
 const game=new Game(link,stage,fx,{
  plot:()=>menu('school-plot'),
  prompt:showPrompt,
  frame:draw,
  clear:dismiss,
  flora:()=>menu('flora'),
  room:spot=>{
   if(spot.kind==='mirror'){editor('face',false);return}
   if(spot.kind==='desk')selected=spot.index!
   menu(spot.kind)
  },
  result:showReceipt,

  shuttle:from=>{boarding=from;menu('ride')},
  lake:id=>{
    game.field.hud.clear()
    site=id;inField=true;picked=''
    menu('lake-view')
  },
  see:id=>{viewing=id;menu(id==='library'?'library':'view')},
  sound:float
 })
 const input=new Controls(hud,()=>game.unlocked,intent)
 game.controls=input
 const state=()=>link.state
 const button=(key:string)=>app.querySelector<HTMLButtonElement>('[data-pick="'+key+'"]')
 const drawGreetings=greetingsLayer(el('world-text'))
 const peerLabels=new Map<string,HTMLElement>()
 function drawPeerLabels(s:Student){
  for(const [id,label] of peerLabels){
   if(stage.peers.has(id))continue
   label.remove()
   peerLabels.delete(id)
  }
  for(const [id,peer] of stage.peers){
   const root=peer.avatar.root,{x,z}=root.position
   const seat=s.seats[peer.index]
   const at=stage.screen(x,seat.seated?1.55:2,z)
   let label=peerLabels.get(id)
   if(!label){
    label=document.createElement('span')
    label.className='s-peer-id'
    label.textContent=seat.name
    el('world-text').append(label)
    peerLabels.set(id,label)
   }
   label.hidden=!root.visible||!at.inside||s.me.zone==='tag'||stage.greetings.has(id)
   if(!label.hidden)label.style.transform='translate('+Math.round(at.x)+'px,'+Math.round(at.y)+'px) translate(-50%,-100%)'
  }
 }
 const currentDesk=()=>game.s.seats.findIndex(p=>p.id===who)
 function showTitle(){
  cancelWelcome()
  front.hidden=false;hud.hidden=true;canvas.hidden=false;studio.hidden=true
  front.innerHTML=introHTML(state());(button('first')??button('continue'))?.focus({preventScroll:true})
 }
 let pendingJoin:{look?:Look;first:boolean}|undefined
 link.onOccupied=joining=>{
   if(!joining&&!game.playing)return
   if(game.playing){
    editing?.dispose();editing=undefined;game.editor=false
    dismiss();game.stopPlaying(state());showTitle()
   }
   const peer=who==='s01'?'솔빛으로':'한별로'
   display('occupied','다른 창에서 활동 중이에요','student',
    `<p><b>${esc(state().me.name)}</b>의 원래 창을 닫으면 이곳에서 이어 할 수 있어요. ${online?'':demo?'다른 아이디로 입장하려면 계정을 바꿔 주세요.':'함께 놀려면 다른 학생을 선택하세요.'}</p>
    ${action('retry-join','이 창에서 다시 시도','revert','s-major')}
    ${online?'':demo?'<a href="/?login=1">아이디 바꾸기</a>':action('other-student',peer+' 들어가기','student')}
    ${action('close','처음으로','back')}`)
 }
 function updateFace(){
  const look=stage.currentLook!
  const key=JSON.stringify(look)
  if(faceKey===key)return
  faceKey=key
  for(const id of ['#s-attack','#s-tools [data-action="tool1"]']){
   const old=document.querySelector(id+' .s-sticker')
   if(old)old.outerHTML=toolArt('weapon',look.weapon)
  }
  void portrait(look).then(url=>{
   if(key!==faceKey)return
   face=url;el('portrait').innerHTML=`<img src="${url}" alt="">`
   if(screen==='profile')menu('profile',true)
  }).catch(()=>{faceKey=''})
 }
 async function attend(look?:Look,first=false){
  if(game.busy)return
  dismiss()
  const initial=state().epoch,welcome=first&&!state().me.look
  pendingJoin={look,first}
  if(!await game.join(look,first)||initial!==state().epoch)return
  pendingJoin=undefined
  drafts.clear()
  front.hidden=true;hud.hidden=false;canvas.focus({preventScroll:true})
  updateFace();status()
  if(welcome&&state().mode!=='recall'&&state().me.zone==='class'){
   welcomeTimer=window.setTimeout(()=>{
    if(game.unlocked&&!screen&&!game.active&&state().mode!=='recall'&&state().me.zone==='class')menu('welcome')
   },700)
  }
  // 길 찾기용 지도를 먼저 읽고, 실제 3D 동네는 교실에서 여유가 생길 때 준비한다.
  void getData().catch(()=>{})
  if(import.meta.env.DEV){
   const {pilot}=await import('./town/map')
   if(['8','original','nohole','closed'].includes(pilot)){
    const {visit}=await import('./town/pilot')
    await visit(game)
   }
  }
 }
 function editor(step:'face'|'outfit',first:boolean,look=stage.currentLook!){
  if(!first&&state().mode!=='free'){toast(lookHint);return}
  if(game.active||game.editor||game.busy||game.hero.live&&game.hero.action!=='happy'){
   toast('동작을 마친 뒤 바꿀 수 있어요.');return
  }
  const origin=screen
  cancelWelcome()
  dismiss();game.editor=true;input.clear();studio.hidden=false;hud.hidden=true;front.hidden=true
  const epoch=state().epoch
  const leave=()=>{
    game.editor=false;studio.hidden=true;editing=undefined
    hud.hidden=!game.playing;front.hidden=game.playing
    if(game.playing)canvas.focus({preventScroll:true})
    game.controls.clear()
  }
  editing=openEditor(studio,{look,step,first,
   onCancel:()=>{leave();if(first)menu('first');else if(origin)menu(origin)},
   onApply:async next=>{
    leave()
    if(epoch!==state().epoch)return
    if(first){await attend(next,true);return}
    if(state().mode!=='free'){toast(lookHint);return}
    if(await link.send('look',{look:next})){
      updateFace();fx.play('star');toast('새 모습을 적용했어요.')
      if(origin&&!screen&&game.unlocked&&state().epoch===epoch)menu(origin)
    }
   }},drafts.open(look,first))
 }
 function souvenir(id:string){
   const s=state()
   if(s.me.activity||s.mode!=='free')return
   display('souvenir','기념사진','camera',photoFrame(s),'snap-modal')
   game.observing=true
   const target=panel.querySelector<HTMLCanvasElement>('[data-shot-view]')!
   void stage.readyTown().then(()=>{
     if(!target.isConnected)return
     shooting=attachCamera(target,stage,state(),id,()=>fx.play('camera'))
   }).catch(()=>{
     if(target.isConnected){dismiss();toast('풍경을 불러오지 못했어요. 다시 열어 주세요.')}
   })
 }
 function stopPage(){
   plot?.dispose();plot=undefined
   nursery?.dispose();nursery=undefined
   stopTyping?.();stopTyping=undefined
   shooting?.dispose();shooting=undefined
   model?.dispose();model=undefined
   game.observing=false
 }
 function rememberSample(pick:string){
  if(screen!=='item')return
  const list=panel.querySelector<HTMLElement>('.s-samples')
  if(list)returnSample={item:list.dataset.item as Item,pick,list:list.scrollTop,body:panel.querySelector('.s-body')!.scrollTop}
 }
 function inspect(id:string){
   const body=detail(state(),id)
   if(body)showModel('specimen','내 관찰 수첩',body,id)
 }
 function showModel(key:string,title:string,body:string,id:string){
   display(key,title,'book',body,'fb-modal')
   pageId=id
   game.observing=true
   const target=panel.querySelector<HTMLCanvasElement>('[data-specimen]')!
   // 장면은 멈추고 도감에 필요한 작은 모형만 그린다. 닫은 뒤 끝난 요청은 버린다.
   void import('./specimen').then(({mountSpecimen})=>{
     if(!target.isConnected)return
     model=mountSpecimen(target,target.dataset.specimen!)
     target.dataset.ready='yes'
   }).catch(()=>{
     if(!target.isConnected)return
     const preview=target.dataset.specimen?.startsWith('bug-')?panel.querySelector<HTMLImageElement>('.fb-log img'):null
     // 곤충 그림의 위치도 함께 복사해 대체 이미지에 표시한다.
     const still=preview?preview.cloneNode(true) as HTMLImageElement:new Image()
     still.alt='관찰 자료'
     if(!preview)still.src='/catalog/'+id+'.webp'
     target.replaceWith(still)
     panel.querySelectorAll<HTMLButtonElement>('.fb-controls button').forEach(b=>b.disabled=true)
     const help=panel.querySelector<HTMLElement>('.fb-help')
     if(help)help.innerText='모형을 지금 열 수 없어 사진으로 보여 줘요.'
     button(key==='bug'?'bag':'backbook')?.focus()
   })
 }
 function backbook(){
   if(stack.at(-1)==='item'&&returnSample){
    const {item,pick,list,body}=returnSample
    stack.pop();returnSample=undefined
    display('item',activities[item],'bag',infoHTML(state(),item),'',true)
    button(pick)?.focus({preventScroll:true})
    const cards=panel.querySelector('.s-samples')
    if(cards)cards.scrollTop=list
    panel.querySelector('.s-body')!.scrollTop=body
    return
   }
   if(stack.at(-1)==='journal')stack.pop()
   menu('journal',true)
   const focus=button('specimen:'+pageId)
   focus?.focus({preventScroll:true});focus?.scrollIntoView({block:'nearest'})
 }
 function dismiss(){
  stopPage()
  returnSample=undefined;lastPocket=undefined
  input.clear();screen='';stack=[]
  game.soundPanel='';game.paused=false;overlay.hidden=true;panel.innerHTML='';stage.deskFocus=-1;stage.galleryFocus=undefined
  if(game.playing)canvas.focus({preventScroll:true})
  else if(focusBack?.isConnected)focusBack.focus({preventScroll:true})
 }
 function display(key:string,heading:string,i:string,body:string,variant='',keep=false){
  cancelWelcome()
  const old=screen,active=document.activeElement as HTMLElement|null
  if(old==='bag')lastPocket=pocketPosition(panel)
  // 가방에서 연 상세 창은 돌아갈 때 방문 기록에 한 번 더 쌓지 않는다.
  const fromBug=key==='bag'&&old==='bug'
  if(key==='bag'&&old!=='bag'&&stack.at(-1)==='bag'){stack.pop();keep=true}
  if(fromBug)keep=true
  if(old!==key&&(isAtlas(key)||key==='ride'||key.startsWith('lake-')||['campus','typing','notebook'].includes(key)))byId('toast').hidden=true
  stopPage()
  if(!old)focusBack=active
  const pick=keep?active?.dataset.pick:''
  const scroll=keep?panel.querySelector('.s-body')?.scrollTop??0:0
  const priorPocket=key==='bag'&&keep?lastPocket:undefined
  if(!keep&&old&&old!==key&&!(isAtlas(key)&&isAtlas(old))&&!['result','desk','first'].includes(old))stack.push(old)
  if(!keep&&old&&old!==key&&['result','desk','first'].includes(old))stack=[]
  game.paused=true;input.clear();game.soundPanel=screen=key
  if(!keep&&old!==key){
   if(key==='bag')fx.play('bag')
   else if(['journal','album','notebook','lake-album','lake-select','lake-view','flora','specimen','treasures'].includes(key))fx.play('page')
  }
  overlay.hidden=false;overlay.className=variant
  overlay.dataset.page=key;overlay.dataset.skin=skinFor(key)
  if(key!=='decorate')stage.previewDesk(undefined)
  stage.deskFocus=key==='desk'||key==='decorate'?selected:-1
  stage.galleryFocus=key==='view'?stage.gallery?.spots.find(p=>p.id===viewing):undefined
  const back=stack.at(-1)==='bag'&&['item','treasures','album','lake-album','profile'].includes(key)
    ?`<button class="s-pack-back" data-pick="bag" aria-label="가방으로 돌아가기">${icon('back')}<span>가방</span></button>`:''
  panel.innerHTML=`<header><h2 id="s-panel-title">${coverArt(key,i)}${heading}</h2>${back}<span class="s-charm" aria-hidden="true">${sticker('charm')}</span><button class="s-cross" aria-label="닫기" data-pick="close">${icon('close')}</button></header><div class="s-body">${body}</div>`
  if(key==='decorate')panel.append(panel.querySelector('.ds-actions')!)
  const slot=key==='bag'?restorePocket(panel,priorPocket,fromBug?pageId:undefined):null
  const preferred=pick?panel.querySelector<HTMLButtonElement>('[data-pick="'+pick+'"]:not(:disabled)'):null
  const focus=slot??preferred??panel.querySelector<HTMLElement>('.s-body [autofocus]:not(:disabled)')??panel.querySelector<HTMLButtonElement>('.s-body button:not(:disabled)')??panel.querySelector('button')
  focus?.focus({preventScroll:true});panel.querySelector('.s-body')!.scrollTop=scroll
  if(!keep&&focus?.hasAttribute('autofocus'))focus.scrollIntoView({block:'nearest'})
 }
 function menu(key:string,keep=false){
  const s=state()
  const view=(title:string,i:string,body:string,v='')=>display(key,title,i,body,v,keep)
  switch(key){
   case 'first':
    view('우리 반 확인','student',`<div class="s-intro-id">${sticker('school')}<div><span>운정초${demo?' · 체험용 학급':s.persistent?'':' · 가상 학급'}</span><h3>${className}　${esc(s.me.name)}</h3></div></div><p>얼굴과 머리를 먼저 고르고, 다음에 옷과 가방을 맞춰요. 등교 후에도 언제든 다시 바꿀 수 있어요.</p>${action('setup','내 모습 만들기','arrow','s-major')+action('close','뒤로','back')}`)
    break
   case 'menu':{
    const options=game.field.modules.tag.active()?tagMenu(!!s.me.field?.tag?.watching):menuHTML(!!game.active,!game.active&&s.mode==='free')
    view('잠깐 쉬기','menu',soundPanel(fx.levels)+options+(online?action('logout','로그아웃','back') : ''))
    break
   }
   case 'greet':{
    if(s.mode!=='free'||game.active){toast(s.mode==='recall'?lookHint:'활동을 마친 뒤 인사해요.');return}
    view('친구에게 인사하기','wave',greetPanel())
    break
   }
   case 'help':view('조작 방법','keyboard',controlsHTML());break
   case 'board':view('오늘의 칠판','board',boardHTML(s));break
   case 'typing':
    if(s.me.zone==='class'&&s.mode==='free'&&!game.active){
     view('별빛 타자','keyboard','<section id="cp-type"></section>','cp-panel')
     stopTyping=startTyping(byId('cp-type'),link,()=>menu('campus',true),()=>fx.play('stamp'))
    }
    break
   case 'seed-bag':
    if(s.persistent&&s.me.journal&&s.campus)view('텃밭 주머니','leaf',seedPocket(s))
    break
   case 'school-plot':{
    if(!s.persistent||!s.enabled.life||s.mode!=='free'||game.active||!s.campus||!s.me.journal)return
    view('학교 텃밭','leaf','<section id="school-plot" aria-label="학교 텃밭">텃밭을 준비하고 있어요…</section>','plot-panel')
    const target=byId('school-plot')
    void import('./schoolPlot').then(({openPlot})=>{
     if(target.isConnected)plot=openPlot(target,link,game.hero,id=>game.choose(id),cue=>fx.play(cue))
    }).catch(()=>{if(target.isConnected)target.textContent='텃밭을 열지 못했어요. 다시 열어 주세요.'})
    break
   }
   case 'flora':{
    if(!s.persistent||s.mode!=='free'||game.active||!s.me.journal||!s.campus)return
    view('식물도감 · 성장과 씨앗','leaf','<section id="my-nursery" aria-label="식물 관찰">식물을 준비하고 있어요…</section>','nursery-panel')
    const target=byId('my-nursery')
    game.observing=true
    void import('./nursery').then(({openNursery})=>{
     if(target.isConnected)nursery=openNursery(target,link,()=>fx.play('leaf'))
    }).catch(()=>{if(target.isConnected)target.textContent='식물도감을 열지 못했어요. 창을 닫고 다시 열어 주세요.'})
    break
   }
   case 'campus':
    if(s.mode==='recall'||game.active||!s.campus||!s.me.journal){toast(s.mode==='recall'?lookHint:'활동을 마친 뒤 열어 주세요.');return}
    view('오늘의 교실','book',schoolBook(s),'cp-panel');break
   case 'notebook':{
    if(!s.me.journal||!s.campus||s.me.zone!=='class'||s.mode==='recall')return
    const current=s.me.journal.notes.find(n=>n.day===s.campus!.day)
    const page=draft?.day===s.campus.day&&draft.id===(current?.id??'')?draft:undefined
    view('하루 기록','pencil',notebook(s,page?.text,page?.card),'cp-panel')
    break
   }
   case 'lake-select':
    if(s.me.zone==='class'&&s.persistent&&s.me.journal?.cards?.length)view('그림엽서 고르기','pencil',cardPicker(s),'lk-panel')
    break
   case 'lake-album':
    if(s.persistent&&s.me.journal&&s.mode!=='recall'&&!game.active){
     inField=false
     view('호수공원 엽서첩','album',lakeAlbum(s),'lk-panel')
    }
    break
   case 'lake-view':
    if(s.persistent&&s.me.journal&&subjects.some(id=>id===site)){
     view(inField?'그림엽서 만들기':'호수공원 엽서첩','album',cardScene(s,link.now(),site,picked,inField),'lk-panel')
    }
    break
   case 'decorate':view('책상 꾸미기','desk',deskEditorHTML(s,stage.deskDraft),'s-desk-panel s-decor-panel');break
   case 'desk':view(selected===currentDesk()?'내 책상':esc(s.seats[selected].name)+'의 자리','desk',deskHTML(s,selected),'s-desk-panel');break
   case 'shelf':view('우리 반 전시','star',exhibitHTML(s));break
   case 'library':view('도서관 앞','album',library(s));break
   case 'view':{
    const lens=stage.gallery?.spots.find(p=>p.id===viewing)
    if(!lens){dismiss();return}
    view(lens.label,'album',labelCard(s,lens),'s-desk-panel g-focus')
    break
   }
   case 'bag':view('내 가방','bag',backpack(s,stage.currentLook!,game.field.tool,game.field.town,!!game.active));break
   case 'treasures':
    if(!keep)treasure=''
    view('보물 기록','star',treasures(s.me.field?.finder,treasure))
    break
   case 'welcome':case 'profile':
    view(key==='welcome'?'환영해요, '+esc(s.me.name)+'!':'내 학생증','student',
     profileHTML(s,stage.currentLook?studentCutout(stage.currentLook,'wave'):face,key==='welcome'))
    break
   case 'album':view('탐험 기록','album',albumHTML(s));break
   case 'map':case 'districts':case 'hunts':case 'scenes':case 'journal':case 'ride':{
    if(s.me.zone==='gallery'){view('우리 반 작은 전시관','album',directory(s,game.galleryGoal));break}
    const at=game.outdoors?game.hero:place('entrance')
    const ride=key==='ride'
    view(ride?place(boarding).name+' 정류장':'동네 안내',ride?'bus':'map',guide(s,key,game.nav,at,ride?boarding:''),'s-large a-guide')
    const map=el<HTMLCanvasElement>('map')
    if(map)void Promise.all([getData(),stage.groundReady]).then(()=>{
      if(map.isConnected)atlasCanvas(map.getContext('2d')!,key,at,game.hero.yaw,state(),game.nav,ride?boarding:'',stage.closed.areas)
    }).catch(()=>toast('지도를 다시 열어 주세요.'))
    break
   }
   case 'home':case 'cancel':
    if(!game.active){if(key==='home')void game.cancel(true);else dismiss();break}
    view(key==='home'?'내 자리로 갈까요?':'활동을 그만할까요?','home',`<p>지금 하는 ${activities[game.active]}만 마무리하지 않고 떠나요. 이미 얻은 기념품은 그대로 있어요.</p>${action('close','계속하기','play')+action(key==='home'?'return':'end',key==='home'?'내 자리로':'그만하기','check','s-major')}`)
    break
  }
 }
 let receipt:Prize|undefined,receiptUntil=0
 const card=el<HTMLButtonElement>('receipt')
 function showReceipt(r:Prize){
   receipt=r
   receiptUntil=stage.time+21
   const name=r.point?place(r.point).name:r.arena?trip(r.arena)?.title:r.fish?'물고기 관찰 · '+r.length+' cm':items[r.item]
   const detail=r.point?'풍경 기록':r.arena?'방해꾼을 물리쳤어요':r.fish?'관찰하고 놓아줬어요':r.fresh?'가방에 담았어요':'활동 기록을 남겼어요'
   card.innerHTML=`<span>${r.photo?'<img alt="" src="'+r.photo+'">':itemArt(r.arena||r.item)}</span><span><small>${icon('check')}${detail}</small><b>${esc(name??'새 기록')}</b></span><kbd>R</kbd>${icon('arrow')}`
   card.hidden=false
 }
 function hideReceipt(){receipt=undefined;card.hidden=true;card.replaceChildren()}
 function viewReceipt(){
   if(!receipt||!game.unlocked||game.active||card.hidden)return
   const r=receipt
   hideReceipt()
   reward(r)
 }
 card.addEventListener('click',viewReceipt)
 function viewFieldCard(){
  return game.unlocked&&game.field.hud.details(({title,body,art,bug,actions})=>{
   const buttons=bug&&findBug(bug.id)
    ?actions+action('bug:'+bug.id,'돌려 보기','play')+action('journal','내 도감 보기','book')+action('home','내 자리로','home')
    :action('close','닫기','check','s-major')
   display('field-card',esc(title),'star',`<div class="s-field-detail">${art??''}<p>${esc(body)}</p></div>`+buttons)
  })
 }
 el('field-card').addEventListener('click',viewFieldCard)
 function reward(r:Prize){
   if(r.arena||r.fish)return display('result',r.fish?'관찰하고 놓아줬어요':'도전을 마쳤어요',r.fish?'fish':'star',record(game.s,r),'s-reward')
   display('result',r.item==='life'?'곤충 관찰 카드':r.item==='explore'?'발견 도장 꾹!':'활동 성공','star',prizeHTML(r),'s-reward')
 }
 function intent(value:Intent){
  if(!game.unlocked)return
  if(game.field.modules.tag.active()&&value!=='menu'){game.intent(value);return}
  if(game.zone==='puzzle'&&['menu','cancel','interact','attack','tool1','tool2','tool3'].includes(value)){
   if(game.field.modules.puzzle.intent(value))return
  }
  if(['menu','profile','map','bag','home','cancel','greet'].includes(value)){menu(value);return}
  game.intent(value)
 }
 function findBug(id:string):Bug|undefined{
   return state().me.field?.bugs?.box.find((b:Bug)=>b.id===id)
 }
 function showBug(b:Bug){
   const s=state(),free=s.mode==='free'&&!s.me.activity
   const html=bugHTML(b,s.me.field?.bugs?.book[b.species]?.best??b.mm,!!game.field.modules.terrarium.donate,free&&s.me.zone==='class',free)
   showModel('bug','곤충통',html,b.id)
 }
 async function click(key:string){
  const [cmd,a,b]=key.split(':')
  const item=a as Item
  const s=state()
  if(game.busy)return
  if(cmd==='lake-next'||cmd==='lake-find'||cmd==='backbook')fx.play('page')
  else if(!['close','tool','music','sound','bag','journal','album','notebook','lake-album','lake-select','lake-open','flora','specimen','treasures','go','salute','submit-note','share','put','ride','lake-save','continue','setup'].includes(cmd))fx.play('select')
  switch(cmd){
   case 'decorate':
    if(s.mode==='free'&&screen==='desk'&&selected===currentDesk())menu('decorate')
    return
   case 'decor':
    if(screen!=='decorate')return
    if(a==='back'){menu('desk');return}
    if(a==='save'){
     if(stage.deskDraft&&await link.send('decorate',{decor:stage.deskDraft})&&screen==='decorate'){
      menu('desk');fx.play('block');toast('내 책상을 꾸몄어요.')
     }
    }else{stage.previewDesk(changeDeskStyle(s,stage.deskDraft,a,b));menu('decorate',true)}
    return
   case 'mission':
    if(screen==='campus'&&await link.send('mission',{mission:a,day:s.campus?.day})&&screen==='campus')menu('campus',true)
    return
   case 'lake-open':
    if(screen==='lake-album'&&subjects.some(id=>id===a)){
     site=a;inField=false
     picked=s.me.journal?.cards?.find(c=>cardSite(c.id)===site)?.id??''
     menu('lake-view')
    }
    return
   case 'lake-zoom':{
    const toggle=button('lake-zoom')
    if(screen!=='lake-view'||!toggle)return
    const zoom=overlay.classList.toggle('lk-wide')
    toggle.setAttribute('aria-pressed',String(zoom))
    toggle.querySelector('span')!.textContent=zoom?'돌아가기':'그림만 보기'
    toggle.focus({preventScroll:true})
    panel.querySelector('.s-body')!.scrollTop=0
    return
   }
   case 'lake-next':case 'lake-find':
    if(screen!=='lake-view'||!cardIds.includes(a)||cardSite(a)!==site)return
    if(!inField&&!s.me.journal?.cards?.some(c=>c.id===a))return
    picked=a;menu('lake-view',true)
    return
   case 'lake-save':
    if(screen!=='lake-view'||!inField||!picked||picked!==a||!game.field.town)return
    if(await link.send('lake-card',{card:picked})&&screen==='lake-view'&&inField&&picked===a){
     if(!state().me.journal?.cards?.some(c=>c.id===a))return
     fx.play('star')
     display('lake-view','그림엽서 만들기','album',cardScene(state(),link.now(),site,picked,true,true),'lk-panel',true)
    }
    return
   case 'lake-replay':
    if(screen==='lake-view'&&inField){
     dismiss();game.field.modules.neighborhood.replay(site)
    }
    return
   case 'lake-write':case 'lake-attach':case 'lake-remove':{
    if(!s.persistent||s.me.zone!=='class'||s.mode==='recall'||!s.me.journal||!s.campus)return
    if(s.me.journal.notes.some(n=>n.day===s.campus?.day&&n.checked))return
    if(cmd!=='lake-remove'&&!s.me.journal.cards?.some(c=>c.id===a))return
    noteDraft(s).card=cmd==='lake-remove'?undefined:a
    menu('notebook',true)
    panel.querySelector<HTMLTextAreaElement>('#cp-text')?.focus()
    return
   }
   case 'submit-note':{
    const area=byId<HTMLTextAreaElement>('cp-text')
    if(screen!=='notebook'||!area)return
    const {day,question,id}=area.dataset
    if(await link.send('diary',{text:area.value,day,question,id:id||null,card:noteDraft(s).card??null})){
     draft=undefined;fx.play('stamp')
     if(screen==='notebook'){menu('campus',true);toast('선생님께 하루 기록을 보냈어요.')}
    }
    return
   }
   case 'tag-join':case 'tag-pass':case 'tag-watch':case 'tag-leave':
    if(screen)dismiss()
    return game.field.modules.tag.command(cmd)
   case 'paths':case 'paths-last':
    dismiss()
    await game.field.modules.puzzle.start(cmd==='paths-last')
    return
   case 'treasure':
    if(screen==='treasures'&&s.me.field?.finder?.items[a]){
     treasure=a
     menu('treasures',true)
     panel.querySelector('.s-treasure-note')?.scrollIntoView({block:'nearest'})
    }
    return
   case 'pocket':{
    if(screen==='bag'){
     openPocket(panel,a)
     if(a==='tools')panel.querySelector<HTMLButtonElement>('.s-tool-bag button[aria-pressed=true]')?.focus({preventScroll:true})
    }
    return
   }
   case 'tool':{
    const tool=tools.find(t=>t===a)
    if(screen==='bag'&&tool){openPocket(panel,'tools');game.field.select(tool);menu('bag',true)}
    return
   }
   case 'close':dismiss();return
   case 'litter-route':dismiss();guideToBin(game);return
   case 'keepbug':
    game.field.hud.clear()
    if(screen==='bug')menu('bag')
    else if(screen)dismiss()
    return
   case 'bug':case 'donatebug':case 'releasebug':{
    const bug=findBug(a)
    if(!bug)return toast('곤충통에 없는 친구예요.')
    if(cmd==='bug')return showBug(bug)
    if(cmd==='donatebug'){
     if(screen)dismiss()
     game.field.modules.terrarium.donate?.(bug)
     return
    }
    if(screen!=='bug')showBug(bug)
    const result=await game.field.act('release',{id:a})
    if(!result.ok)return toast(result.reason??'잠시 뒤 다시 놓아줘요.')
    game.field.hud.clear()
    toast('잘 가! 관찰 기록은 도감에 있어요.')
    if(screen==='bug'&&pageId===a){
     panel.querySelectorAll('button').forEach(b=>b.disabled=true)
     if(model)model.release(()=>menu('bag'))
     else menu('bag')
    }
    return
   }
   case 'specimen':rememberSample(key);inspect(a);return
   case 'souvenir':souvenir(a??'entrance');return
   case 'backbook':backbook();return
   case 'turn':model?.turn(+a);return
   case 'motion':model?.play();return
   case 'salute':{
     if(screen!=='greet'||game.active||s.mode!=='free'||!Object.hasOwn(greetings,a))return
     dismiss()
     if(!await link.greet(s.me.zone,a as Greeting)&&game.playing&&state().mode==='free')toast('잠시 뒤 다시 인사해요.',1300)
     return
   }
   case 'logout':if(online)await (await import('./sign-in')).logout();return
   case 'continue':return attend()
   case 'retry-join':return attend(pendingJoin?.look,pendingJoin?.first)
   case 'other-student':{
    if(online||demo)return
    const url=new URL(location.href)
    url.searchParams.set('who',who==='s01'?'s06':'s01')
    location.replace(url);return
   }
   case 'setup':return editor('face',true)
   case 'outfit':case 'face':return editor(cmd,false)
   case 'sound':case 'music':
    fx.change(cmd==='music'?'music':'effects')
    if(cmd==='sound')fx.play('select')
    menu('menu',true)
    return
   case 'end':case 'return':
    if(cmd==='end'&&game.zone==='puzzle'){dismiss();game.field.modules.puzzle.intent('cancel');return}
    return game.cancel(cmd==='return')

    case 'visit':dismiss();return game.portalTo('gallery')
   case 'ride':return game.ride(boarding,a)
   case 'onfoot':game.nav.walkInstead();dismiss();return
   case 'go':game.choose(a as Travel);return
   case 'item':return display('item',activities[item],'bag',infoHTML(s,item))
   case 'photo':
    rememberSample(key)
    return display('photo','동네 엽서','camera',photoHTML(s,a,screen==='item'))
   case 'sit':await link.send('sit',{value:!s.me.sit});dismiss();return
   case 'put':case 'take':{
     if(await link.send('display',{item:cmd==='put'?item:null,point:item==='explore'?b:undefined,variant:item==='explore'?undefined:b})){
       if(screen==='desk')menu('desk',true)
       else if(screen==='bug'){selected=currentDesk();menu('desk')}
       if(cmd==='put'){fx.play('block');stage.hero.play('happy',.85)}
       toast(cmd==='put'?items[item]+'을 책상에 놓았어요.':'가방으로 옮겼어요.')
     }
     return
   }
   case 'share':{
     if(!s.me.display||s.me.shared.includes(s.me.display as Item))return
     if(await link.send('share',{item:s.me.display})){
       if(screen==='desk')menu('desk',true)
       fx.play('star');stage.hero.play('happy',.9);toast('우리 반 전시대와 TV에 올라갔어요.')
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
 window.addEventListener('keyup',e=>{if(e.code==='KeyR')game.field.modules.puzzle.key(false)})
 window.addEventListener('blur',()=>game.field.modules.puzzle.key(false))
 window.addEventListener('keydown',e=>{
   if(screen==='menu'&&e.target instanceof HTMLInputElement&&e.target.type==='range'){
    if(e.code==='Escape'){e.preventDefault();dismiss()}
    return
   }
   if(screen==='notebook'&&e.target instanceof HTMLTextAreaElement&&e.code==='Escape'&&!e.isComposing&&!e.repeat){
    e.preventDefault();menu('campus',true);return
   }
   if(game.editor||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||input.typing(e))return
   // 현재 메뉴에 보이는 단축키만 처리한다. 태그 경기나 소리 조절 중에는 다른 창을 열지 않는다.
   if(screen==='menu'&&!e.isComposing){
    const link=Array.from(panel.querySelectorAll<HTMLButtonElement>('button[data-hotkey]:enabled')).find(b=>b.dataset.hotkey===e.code)
    if(link){
     e.preventDefault()
     if(!e.repeat&&!processing)link.click()
     return
    }
   }
   if(screen==='bag'&&e.code==='KeyE'){
    e.preventDefault()
    if(!e.repeat&&!processing)dismiss()
    return
   }
   if(screen==='bag'&&/^Digit[1234]$/.test(e.code)){
    e.preventDefault()
    if(!e.repeat&&!processing)void click('tool:'+tools[Number(e.code.slice(-1))-1])
    return
   }
   // 키 하나를 길게 눌러도 '책상에 올리기'에서 '반에 공유'까지 이어지지 않게 한다.
   if(e.repeat&&(e.key==='Enter'||e.code==='Space')&&(screen||!game.playing)){e.preventDefault();return}
   // 활동 결과와 책상에서도 안내표의 귀환·지도 키가 바로 이어진다.
   // 공유는 사용자가 버튼을 직접 고른 경우에만 처리한다.
   if((screen==='result'||screen==='desk')&&game.playing&&!game.active&&!e.isComposing){
     const home=e.code==='Home'&&screen==='result'
     if(home||e.code==='KeyM'){
       e.preventDefault()
       if(!e.repeat&&!processing&&!game.busy)menu(home?'home':'map')
       return
     }
   }
   if(!screen&&game.playing){
    if(game.zone==='puzzle'&&e.code==='KeyR'){
     e.preventDefault()
     if(!e.repeat)game.field.modules.puzzle.key(true)
     return
    }
    if(e.code==='Tab'&&game.field.town&&game.field.targets.count>1){
     e.preventDefault()
     if(!e.repeat)game.intent('next')
     return
    }
    if(e.code==='KeyR'&&!e.repeat){
     if(!viewFieldCard()&&receipt)viewReceipt()
     e.preventDefault()
     return
    }
    if(e.code==='Enter'&&document.activeElement===canvas&&!e.repeat){e.preventDefault();game.intent('interact')}
    return
   }
   const root=screen?panel:front
   const choices=Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled),textarea,input,summary,[data-desk-focus],canvas[data-specimen],canvas[data-shot-view][tabindex="0"]')).filter(node=>node.getClientRects().length>0)
   if(!choices.length)return
   const i=choices.findIndex(b=>b===document.activeElement)
   if(e.code==='Escape'&&!e.repeat&&screen){
     e.preventDefault()
     if(screen==='school-plot'&&plot?.back())return
     if((screen==='flora')&&nursery?.back())return
     if(screen==='specimen'||screen==='photo'&&stack.at(-1)==='item'){backbook();return}
     if(screen==='bug'){menu('bag');return}
     if(screen==='decorate'){menu('desk');return}
     if(screen==='lake-view'&&overlay.classList.contains('lk-wide')){void click('lake-zoom');return}
     if(screen==='lake-select'){menu('notebook',true);return}
     if(screen==='lake-view'&&!inField){menu('lake-album',true);return}
     if(screen==='notebook'||screen==='typing'){menu('campus',true);return}
     const prior=stack.pop()
     if(prior&&(isAtlas(prior)||['menu','bag','album','profile'].includes(prior)))menu(prior,true)
     else dismiss()
   }else if(e.code==='Tab'||e.code.startsWith('Arrow')){
     e.preventDefault()
     const amount=e.code==='ArrowLeft'||e.code==='ArrowUp'||e.shiftKey?-1:1
     choices[(i+amount+choices.length)%choices.length]?.focus()
   }else if(e.code==='Enter'&&!e.repeat&&i<0){e.preventDefault();choices[0]?.click()}
 })
 function showPrompt(p:Prompt|null){
  const btn=el<HTMLButtonElement>('interact')
  const ready=p?.item==='battle'&&!game.active&&game.field.tool==='weapon'
  btn.hidden=!p||ready
  const abilities=el('abilities')
  const armed=game.active==='battle'||game.field.town&&game.s.enabled.battle&&game.field.tool==='weapon'
  abilities.hidden=!armed||game.retrying||game.sending
  if(!abilities.hidden&&ready){
    const cooldown=$('#s-skill i')!
    if(!cooldown.hidden)cooldown.hidden=true
  }
  if(p&&!ready){
   const label=p.text
   if(btn.dataset.text!==label){
    btn.dataset.text=label
    const art=label.includes('물 주기')?sticker('water'):label==='수액 젤 놓기'?supplySticker('gel'):
     label.endsWith(' 조사')?supplySticker('trail'):label.startsWith('분리배출')?supplySticker('recycle'):icon(p.icon)
    btn.innerHTML=`<span>${art}</span><b>${esc(label)}</b><kbd>E</kbd>`
   }
  }
 }
 function updateZoneLabel(){
  const s=state()
  const district=s.me.zone==='town'&&stage.active==='town'?nearestBus(game.hero,s):undefined
  const {x,z}=game.hero
  const garden=fullTown&&z< -1010?(Math.hypot(x-380,z+1173)<10?'호수공원 장미원':
    Math.hypot(x-370,z+1186)<14?'연꽃 쉼터':Math.hypot(x-316,z+1146)<12?'꽃시계 광장':
    x>=18&&x<148&&Math.abs(z+1547.48+.045*(x-21.8))<8?'호수공원 벚꽃길':'운정호수공원'):''
  const vicinity=fullTown&&stage.active==='town'?(garden?garden:Math.hypot(x+787,z+231)<87?'이마트 파주운정점':x>465&&z< -485?'야당역 일대':''):''
  const zoneName=game.active==='fish'?fishingDeck(game.hero,place('water')).name:vicinity? vicinity:trip(s.me.activity?.site??'')?place(s.me.activity!.site).name:
    district&&district.id!=='bus0'?district.name+' 일대':zones[s.me.zone]
  changed(el('zone'),icon('pin')+zoneName)
 }
 function status(){
  const s=state()
  hud.dataset.mode=s.mode;hud.dataset.phase=game.active??'roam';hud.dataset.zone=s.me.zone
  el('name').textContent=s.me.name
  el('level').textContent='Lv. '+(s.me.journal?.level??1)
  el('campus').hidden=s.me.zone!=='class'||!!game.active||s.mode==='recall'
  el('crowd').hidden=!crowd
  updateZoneLabel()
  el('minimap').hidden=!outside(s.me.zone)||game.active==='fish'
  el('credit').hidden=!outside(s.me.zone)
  el('greet').hidden=s.mode!=='free'||!!game.active
  updateActionButtons()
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
  // 여럿이 함께 놀 때 상태가 자주 바뀌므로 안내가 달라졌을 때만 화면을 다시 잰다.
  const shape=notice.hidden+'|'+(s.broadcast?.text??'')+'|'+ret.innerHTML.length+ret.hidden+game.playing
  if(shape!==noticeShape){noticeShape=shape;measureNotices()}
  updateClock()
 }
 function updateClock(){
  const s=state(),t=link.now()
  const label=s.mode==='recall'?secondsLeft(s.returnAt,t):''
  el('zone').hidden=!!label
  el('time').hidden=!label
  const text=label?'모이는 중 '+label:''
  if(el('time').textContent!==text)el('time').textContent=text
  if(label&&document.getElementById('s-sec'))el('sec').textContent=label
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
 function updateActionButtons(){
  const battle=game.active==='battle'||game.field.town&&game.s.enabled.battle&&game.field.tool==='weapon'
  el('abilities').hidden=!battle||game.retrying||game.sending
  el('stop').hidden=!game.active||game.sending
 }
 function draw(){
  const s=state(),h=game.hero,nav=game.nav,t=stage.time
  if(receipt&&(t>receiptUntil||!game.outdoors||game.active||!game.playing||s.mode!=='free'))hideReceipt()
  if(!game.playing||screen||game.editor)return
  if(demo)drawPeerLabels(s)
  drawGreetings(stage,s)
  marker('closed',stage.active==='town'?stage.closed.message(link.now()):'',h.x,stage.greetings.has(s.me.id)?2.45:1.95,h.z)
  const hp=Math.max(0,Math.round(h.hp))
  const key=[game.zone,hp,s.mode,game.active,game.s.rev,game.retrying,game.sending].join()
  if(renderKey!==key){
   updateActionButtons()
   renderKey=key
   el('hp').textContent=hp+' / 100';el('health').style.width=hp+'%'
  }
  const showMini=!el('minimap').hidden
  const direction=stage.viewDirection
  const hideViews=!showMini||!stage.canTurnView
  if(views.hidden!==hideViews)views.hidden=hideViews
  if(showMini&&radar.dataset.north!==String(direction.az===0)){
    radar.dataset.north=String(direction.az===0)
    north.setAttribute('aria-pressed',radar.dataset.north)
    quarter.setAttribute('aria-pressed',String(direction.az!==0))
    updateMap=0
  }
  if(showMini&&updateMap<=t){
    const map=el<HTMLCanvasElement>('mini')
    mapView(map.getContext('2d')!,h,h.yaw,56,true,s,nav,stage.closed.areas,direction)
    updateZoneLabel()
    updateMap=t+.14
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
    if(steps&&distance(h,dest)<6.15&&!game.active&&s.me.zone!=='tag'){
     // 학생과 화면 조작부에 겹치는 작은 깃발만 접는다. 바닥 경로와 방향·거리 안내는 유지한다.
     const target=stage.screen(dest.x,1.33,dest.z)
     const foot=stage.screen(h.x,0,h.z)
     const head=stage.screen(h.x,1.88,h.z)
     const overlap=Math.abs(foot.x-target.x)<92&&target.y>head.y-15&&target.y<foot.y+42
     if(!overlap&&target.inside){
       marker('spotmark',icon('flag')+dest.label,dest.x,1.33,dest.z);mark=true
       const flag=el('spotmark'),box=flag.getBoundingClientRect()
       const clipped=box.left<5||box.top<5||box.right>innerWidth-5||box.bottom>innerHeight-10
       flag.hidden=clipped||[el('top-left'),el('top-right'),radar,notices,el('helpbox'),el('interact').parentElement!].some(node=>{
         const r=node.getBoundingClientRect()
         return r.width>0&&r.height>0&&box.left<r.right+6&&box.right>r.left-6&&box.top<r.bottom+6&&box.bottom>r.top-10
       })
     }
    }
  }else if(showMini)el('distance').textContent='지도 보기'
  const arrival=game.welcome
  const welcome=el('location')
  welcome.hidden=!game.outdoors||!arrival.endsWith('정류장')||!!game.active||s.mode!=='free'
  if(!welcome.hidden)changed(welcome,icon('bus')+arrival+' 도착')
  el('schoolnote').hidden=true
  if(!stage.greetings.size&&arrival&&!game.outdoors&&game.zone==='class'&&distance(stage.currentSeat,h)<2&&!s.me.sit){
    const p=stage.currentSeat
    marker('schoolnote',icon('star')+'내 자리',p.x,1.18,p.z)
  }
  if(game.trial)note=game.trial.hint
  else if(s.me.sit)note='내 책상을 눌러 일어나거나 기념품을 놓아요.'
  else if(game.zone==='gallery'){
    if(!game.prompt&&!dest)note='전시대 가까이 걸어가요. 길 찾기에서 볼 작품을 고를 수도 있어요.'
    else if(game.prompt?.id?.startsWith('see:'))note='작품을 가까이에서 살펴보세요.'
  }
  else if(nav.clue&&game.outdoors&&!game.prompt){
    const p=nav.clue,dx=p.x-h.x,dz=p.z-h.z
    note=screenSide(dx,dz,direction)+'에서 '+(p.hint??observationNotes[p.id])+'을 찾아요.'
  }else if(game.prompt?.id==='bus'){
    note=nav.busTo?nav.busTo.name+' 정류장으로 가는 셔틀을 타세요.':stopNotes[game.prompt.place!.id]
  }else if(game.prompt?.item==='fish')note='체험 데크에서 물고기를 관찰하고 놓아줘요.'
  else if(game.prompt?.item==='battle'){
    const nearby=game.roaming.near(h,1.96)
    const title=trip(game.prompt.place?.id??'')?.title??'방해꾼 전투'
    note=nearby?'지금 공격하면 맞힐 수 있어요.':'가까이 다가가 공격해요. 그냥 지나가도 괜찮아요.'
    if(!mark&&game.prompt.place){
      const b=game.prompt.place
      if(distance(b,h)>3.4){marker('spotmark',icon('shield')+title,b.x,1.74,b.z);mark=true}
    }
  }else if(game.prompt?.item==='quest')note='별 발판에서 접이식 자를 펼쳐요.'
  else if(game.roadTip&&!game.active&&game.outdoors)note=game.roadTip
  else if(game.prompt?.place&&game.prompt?.item==='explore'){
    const p=game.prompt.place
    marker('spotmark',icon('camera')+p.name,p.x,1.9,p.z);mark=true
  }else if(game.zone==='class'&&arrival&&s.mode==='free'&&!game.active)note='내 책상을 살펴보거나 복도로 나가요. 길 찾기에서 목적지를 고를 수 있어요.'
  if(game.zone!=='puzzle'&&(game.active==='battle'||game.active==='quest')){
    const site=place(game.me.activity!.site)
    if(distance(site,h)>6.65&&!game.sending)note='조금 더 걸어가면 활동을 마치고 산책을 이어가요.'
  }
  note=game.field.note()??note
  if(game.zone==='town'&&nav.option.startsWith('Lake')&&dest?.key===nav.option&&s.enabled.explore&&!game.active&&!game.roadTip){
   note=place(nav.option).hint??note
  }
  if(game.zone==='town'&&nav.option==='garden'&&!game.active&&game.field.tool==='weapon'&&distance(h,place('life'))<4){
   note=s.me.journal?.tended?'오늘은 물을 줬어요. 내일 다시 와 보세요.':'정원사 봄이에게 말을 걸고 꽃밭에 물을 줘요.'
  }
  if(stage.outlook&&s.mode==='free'&&s.enabled.explore)note=stage.outlook.question
  if(game.progress)note=game.progress+'　'+stage.townProgress+'%'
  if(game.retrying)note='기록이 도착하지 않았어요. 연결 후 E나 행동 버튼으로 다시 보내세요.'
  if(!mark)el('spotmark').hidden=true
  const hint=el('hint')
  if(game.progress){
   hint.dataset.progress='on'
   hint.style.setProperty('--loaded',stage.townProgress+'%')
  }else if(hint.dataset.progress)delete hint.dataset.progress
  hint.hidden=!note||s.mode==='recall'
  if(note&&hint.textContent!==note)hint.textContent=note
  if(game.trial&&game.active==='battle'){
    const cd=game.trial.cooldown??0,b=$('#s-skill i')!
    if(cd>0)b.textContent=cd.toFixed(1)
    b.hidden=cd<=0
  }
 }
 function receive(s:Student,prev?:Student){
  const changedDistricts=(s.closedDistricts?.join(',')??'')!==(prev?.closedDistricts?.join(',')??'')
  if(changedDistricts)updateMap=0
  if(prev&&(s.epoch!==prev.epoch||prev.me.returnNo!==s.me.returnNo||prev.me.zone!==s.me.zone))el('world-text').querySelectorAll('.s-pop').forEach(n=>n.remove())
  if(screen==='field-card'&&prev&&(s.me.zone!==prev.me.zone||s.mode!==prev.mode||s.me.returnNo!==prev.me.returnNo))dismiss()
  game.sync(s,prev)
  if(screen==='school-plot'){
   if(s.mode!=='free'||!s.me.online||!s.enabled.life||s.me.activity||prev?.me.zone!==s.me.zone)dismiss()
   else plot?.sync()
  }
  if(screen==='flora'){
   if(s.mode!=='free'||!s.me.online||s.me.activity||prev&&prev.me.zone!==s.me.zone)dismiss()
   else nursery?.sync()
  }
  if(screen==='typing'&&(s.me.zone!=='class'||s.mode!=='free'||!s.me.online))dismiss()
  if(screen==='decorate'&&(s.mode!=='free'||s.seats[selected]?.id!==who||s.layout!==prev?.layout))dismiss()
  if(s.mode==='recall'||s.me.zone!=='class'||game.active){
   cancelWelcome()
   if(screen==='welcome'||screen==='notebook')dismiss()
  }
  if(screen==='campus'&&(s.mode==='recall'||game.active))dismiss()
  if(screen.startsWith('lake-')&&(s.mode==='recall'||!!s.me.activity||
     screen==='lake-select'&&s.me.zone!=='class'||
     screen==='lake-view'&&inField&&(s.mode!=='free'||s.me.zone!=='town'||!s.enabled.explore||closedGoal(s,site))))dismiss()
  if(changedDistricts&&(screen==='lake-album'||screen==='lake-view'&&!inField))menu(screen,true)
  if(screen==='lake-select'&&prev&&(s.campus?.day!==prev.campus?.day||s.me.journal?.notes[0]?.checked!==prev.me.journal?.notes[0]?.checked))menu('notebook',true)
  if(!game.playing&&!game.editor&&(prev?.me.field?.tag?.joined!==s.me.field?.tag?.joined||online&&prev&&prev.me.name!==s.me.name))front.innerHTML=introHTML(s)
  if(screen==='menu'&&prev&&(prev.me.zone==='tag'||s.me.zone==='tag')&&prev.me.zone!==s.me.zone)dismiss()
  if(screen==='occupied'&&prev?.me.online&&!s.me.online){
    dismiss();button('continue')?.focus({preventScroll:true});toast('이제 이 창에서 이어 할 수 있어요.')
  }
  if(prev&&s.epoch!==prev.epoch){
    hideReceipt();pendingJoin=undefined;drafts.clear()
    editing?.dispose();editing=undefined;game.editor=false
    draft=undefined
    dismiss();showTitle();toast(demo?demoNote:s.persistent?'저장된 학급에 다시 연결했어요.':'선생님이 시연을 처음부터 시작했어요.')
  }
  if(s.me.online&&game.playing)updateFace()
  if(prev&&s.broadcast&&s.broadcast.at!==prev.broadcast?.at)fx.play('notice')
  status()
  if(!prev||!game.playing)return
  if(screen==='campus'&&(s.me.zone!==prev.me.zone||changedDistricts||s.mode!==prev.mode||s.enabled.life!==prev.enabled.life||s.me.checked!==prev.me.checked||s.me.role!==prev.me.role||s.me.journal?.xp!==prev.me.journal?.xp||s.campus?.points!==prev.campus?.points||s.campus?.day!==prev.campus?.day))menu('campus',true)
  if(screen==='notebook'&&(s.campus?.day!==prev.campus?.day||s.campus?.question!==prev.campus?.question||s.me.journal?.notes[0]?.checked!==prev.me.journal?.notes[0]?.checked))menu('notebook',true)
  if(prev.me.journal&&s.me.journal&&s.me.journal.xp>prev.me.journal.xp&&prev.me.online&&s.mode!=='recall'){
   const j=s.me.journal
   const text=j.level>prev.me.journal.level?'레벨 상승!  Lv. '+j.level:j.complete&&!prev.me.journal.complete?'오늘의 임무 완료':'성장 기록'
   const special=j.plot?.specialReady&&!prev.me.journal.plot?.specialReady
   if(screen!=='school-plot')toast(text+'  +'+(j.xp-prev.me.journal.xp)+' XP'+(special?' · 텃밭 재료대에서 특수 재료 하나를 골라요!':''))
  }
  if(prev.me.zone==='puzzle'&&s.me.zone!=='puzzle'){
   const record=s.me.field?.puzzle?.record
   if(record&&record.run===prev.me.activity?.id&&s.me.completedRun===record.run){
    display('paths-result','별 종을 울렸어요!','star',pathsResult(record),'s-reward')
   }
  }
  if(screen==='paths-result'&&(s.mode!=='free'||!s.enabled.quest))dismiss()
  if(!game.active&&prev.me.activity&&screen==='cancel')dismiss()
  if(screen==='greet'&&(s.mode!=='free'||game.active))dismiss()
  if(screen==='menu'&&(s.mode!==prev.mode||game.active!==prev.me.activity?.item))menu('menu',true)
  if(screen==='library'&&s.mode!=='free')dismiss()
  if(screen==='souvenir'){
    if(s.mode!=='free'||s.me.activity||prev?.me.look&&JSON.stringify(prev.me.look)!==JSON.stringify(s.me.look))dismiss()
    else shooting?.update(s)
  }
  if(screen==='bug'&&s.mode!=='free')dismiss()
  if(screen==='specimen'){
    if(s.mode!=='free')dismiss()
    else if(changedDistricts||Object.keys(s.enabled).some(k=>prev.enabled[k as Item]!==s.enabled[k as Item]))inspect(pageId)
  }
  if(screen==='ride'&&(s.mode!=='free'||closedGoal(s,boarding)))dismiss()
   if(isAtlas(screen)||['profile','board','desk','shelf','view','library','ride','bag','seed-bag','treasures'].includes(screen))menu(screen,true)
 }
 showTitle();link.watch(receive);setInterval(updateClock,230)
 window.addEventListener('pagehide',e=>{cancelWelcome();if(!e.persisted){game.field.dispose()}})
 game.loop()
}
