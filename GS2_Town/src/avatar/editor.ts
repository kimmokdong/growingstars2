import { cards, colors, ensembles, labels, pigment, rgbBase, swatchNames, type EditorOptions, type Expression,
  type Part, type Swatch } from './options.ts'
import { icon, type Icon } from './icons.ts'
import { Draft } from './draft.ts'
import { cardImage } from './portrait.ts'
import { openStage, type Motion } from './stage.ts'
import { css } from './style.ts'

type Step=EditorOptions['step']
const sections:Record<Step,Part[]>={
  face:['type','hair','face','eyes','brows','nose','mouth'],
  outfit:['top','bottom','shoes','bag','weapon'],
}
const paints:Partial<Record<Part,Swatch>>={eyes:'eyeColor',hair:'hairColor',bottom:'bottomColor',top:'topColor',shoes:'shoesColor',bag:'bagColor'}
const moods:Record<Expression,string>={neutral:'기본',smile:'미소',focus:'집중',joy:'기쁨'}
const moves:Record<Motion,string>={idle:'대기',walk:'걷기',run:'달리기',sit:'앉기',attack:'휘두르기'}
const check='<span class="gsav-check">'+icon('check')+'</span>'

function tabs(step:Step){
  return sections[step].map(k=>`<button data-tab="${k}" data-act="part">${icon(k)}<span>${labels[k]}</span></button>`).join('')
}

function trials(step:Step){
  const entries=step==='face'?moods:moves
  return Object.entries(entries).map(([id,text])=>
    `<button data-act="try" data-try="${id}">${icon(id as Icon)}<span>${text}</span></button>`).join('')
}

function swatches(k:Swatch){
  const samples=colors[k].map((c,i)=>
    `<button data-act="sample" data-paint="${k}" data-id="${i}" aria-label="${labels[k]} ${swatchNames[k][i]}" title="${swatchNames[k][i]}" style="--swatch:${c}">
      <span>${icon('check')}</span></button>`).join('')
  return `<div class="gsav-swatches gsav-${k}" data-row role="group" aria-label="${labels[k]}">
    <strong>${labels[k]}</strong>${samples}</div>`+(k==='eyeColor'?'':`
    <div class="gsav-dye"><label>내 색 만들기 <input type="color" data-dye="${k}" aria-label="${labels[k]} 직접 고르기"></label><output></output></div>`)
}

function options(part:Part){
  return cards[part].map((label,i)=>`
    <button data-act="item" data-id="${i}" class="gsav-pick">
      <img alt=""/><span class="gsav-label">${label}</span>${check}
    </button>`).join('')
}
const buttonSelector='button:not(:disabled)'
const rowSelector='[data-row]'
function select(button:HTMLButtonElement,on:boolean){button.setAttribute('aria-pressed',String(on))}
function rove(row:HTMLElement,current?:HTMLElement) {
  const list=Array.from(row.querySelectorAll<HTMLButtonElement>(buttonSelector))
  const active=current||list.find(b=>b.getAttribute('aria-pressed')==='true')||list[0]
  for(const b of list)b.tabIndex=b===active?0:-1
}

export function openEditor(host:HTMLElement,settings:EditorOptions){
  const initialFocus=document.activeElement
  const {first}=settings
  const draft=new Draft(settings.look,first)
  let step=settings.step
  const parts:Record<Step,Part>={face:'type',outfit:'top'}
  let key:Part|Swatch=parts[step]
  let chosen:Expression|Motion=step==='face'?'neutral':'idle'
  let closed=false,jobs=0
  const abort=new AbortController(),signal=abort.signal
  const root=document.createElement('section')
  root.className='gsav'
  root.tabIndex=-1
  root.setAttribute('role','dialog')
  root.setAttribute('aria-modal','true')
  root.setAttribute('aria-label','내 캐릭터 만들기')
  root.innerHTML=`
    <style>${css}</style>
    <div class="gsav-scene"></div>
    <div class="gsav-view">
      <h2 class="gsav-title"><img src="/mark.svg" alt="">${first?'내 캐릭터 만들기':'내 모습 바꾸기'}</h2>
      <div class="gsav-area" aria-label="학생 미리보기. 좌우로 밀어서 돌려 보세요."></div>
      <div class="gsav-preview">
        <div class="gsav-rotation">
          <button data-act="left" aria-label="왼쪽으로 돌리기" aria-keyshortcuts="Q">${icon('left')}<kbd>Q</kbd></button>
          <button data-act="front">정면</button>
          <button data-act="rear">뒷모습</button>
          <button data-act="right" aria-label="오른쪽으로 돌리기" aria-keyshortcuts="R"><kbd>R</kbd>${icon('right')}</button>
        </div>
        <div class="gsav-trials" data-row role="group" aria-label="미리보기 동작"></div>
      </div>
    </div>
    <section class="gsav-panel" aria-label="꾸미기">
      <header>
        <nav class="gsav-steps" aria-label="꾸미기 단계" data-row>
          <button data-act="step" data-step="face"><b>1</b> 얼굴</button>
          <button data-act="step" data-step="outfit"><b>2</b> 차림</button>
        </nav>
        <div class="gsav-tools">
          <button data-act="undo" aria-label="한 단계 되돌리기" title="한 단계 되돌리기">${icon('undo')} 되돌리기</button>
          <button data-act="reset" aria-label="이 항목 기본값">${icon('reset')} 기본값</button>
        </div>
      </header>
      <nav class="gsav-tabs" aria-label="부위" data-row></nav>
      <div class="gsav-scroll">
        <div class="gsav-options"></div>
        <div class="gsav-colors"></div>
      </div>
      <footer>
        <button class="gsav-cancel" data-act="back"></button>
        <button class="gsav-next" data-act="next"></button>
      </footer>
    </section>
    <span class="gsav-status" role="status" aria-live="polite"></span>
  `
  host.append(root)
  const get=<T extends HTMLElement=HTMLElement>(query:string)=>root.querySelector<T>(query)!
  const all=<T extends HTMLElement=HTMLElement>(query:string)=>Array.from(root.querySelectorAll<T>(query))
  const control=(act:string)=>get<HTMLButtonElement>('[data-act="'+act+'"]')
  const stage=openStage(get('.gsav-scene'),get('.gsav-area'),draft.look,step)
  const status=get('.gsav-status')
  const scroll=get('.gsav-scroll')
  let touchStart:{id:number;x:number;y:number;button:HTMLButtonElement}|undefined
  let touchEnd=0,tap=0
  // Chrome 태블릿은 회전 드래그 직후 첫 탭의 click을 생략할 수 있다.
  // 같은 버튼 위에서 손을 뗀 짧은 탭에만 한 번 보정한다.
  root.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!e.isPrimary)return
    const button=e.target instanceof Element?e.target.closest<HTMLButtonElement>('button'):null
    if(button)touchStart={id:e.pointerId,x:e.clientX,y:e.clientY,button}
  },{signal})
  root.addEventListener('pointerup',e=>{
    if(e.pointerType!=='touch'||!e.isPrimary)return
    if(e.target instanceof Element&&e.target.closest('.gsav-area'))touchEnd=performance.now()
    const point=touchStart
    touchStart=undefined
    if(!point||!touchEnd||performance.now()-touchEnd>900||e.pointerId!==point.id)return
    if(Math.hypot(e.clientX-point.x,e.clientY-point.y)>10||!point.button.contains(e.target as Node))return
    window.clearTimeout(tap)
    tap=window.setTimeout(()=>{if(!closed&&root.contains(point.button))point.button.click()},85)
  },{signal})
  root.addEventListener('pointercancel',()=>{touchStart=undefined},{signal})

  function redrawImages(){
    cancelAnimationFrame(jobs)
    const part=parts[step]
    const pending=all<HTMLImageElement>('.gsav-pick img').map(img=>{
      const i=Number(img.parentElement!.dataset.id)
      const candidate=part==='type'?draft.candidate(i):{...draft.look,[part]:i}
      const code=JSON.stringify(candidate)
      return ()=>{
        if(img.dataset.image!==code){
          img.src=cardImage(candidate,part)
          img.dataset.image=code
        }
      }
    })
    root.dataset.ready='no'
    function paint(){
      // 실제 착용 모델부터 보여 주고, 무거운 견본은 여러 프레임에 나눈다.
      const start=performance.now()
      do{pending.shift()?.()}while(pending.length&&performance.now()-start<10)
      if(pending.length)jobs=requestAnimationFrame(paint)
      else root.dataset.ready='yes'
    }
    jobs=requestAnimationFrame(paint)
  }

  function mark(){
    const look=draft.look,part=parts[step]
    for(const b of all<HTMLButtonElement>('[data-act="step"]'))select(b,b.dataset.step===step)
    for(const b of all<HTMLButtonElement>('[data-tab]')){
      const tab=b.dataset.tab as Part
      select(b,tab===part)
      b.classList.toggle('gsav-fixed',draft.isFixed(tab))
      b.title=labels[tab]+(draft.isFixed(tab)?' 고정됨 · 기본값을 누르면 해제':'')
    }
    if(step==='face'){
      const shuffle=control('shuffle')
      shuffle.disabled=!draft.canShuffle
      const fixed=sections.face.some(k=>draft.isFixed(k))||draft.isFixed('eyeColor')
      shuffle.querySelector('span')!.textContent=!draft.canShuffle?'모두 고정됨 · 기본값으로 해제':fixed?'고른 부위 빼고 섞기':'얼굴 섞기'
    }
    if(part==='top'){
      const button=control('coordinate')
      button.hidden=!ensembles[look.top]
      button.textContent=cards.top[look.top]+' 세트로 입기'
    }
    for(const b of all<HTMLButtonElement>('[data-act="item"]'))select(b,Number(b.dataset.id)===look[part])
    const dye=get<HTMLInputElement>('[data-dye]')
    if(dye){
      const k=dye.dataset.dye as Swatch, color=pigment(k,look[k])
      dye.value=color
      get<HTMLOutputElement>('.gsav-dye output').value=color.toUpperCase()
    }
    for(const b of all<HTMLButtonElement>('[data-paint]'))select(b,Number(b.dataset.id)===look[b.dataset.paint as Swatch])
    for(const b of all<HTMLButtonElement>('[data-try]'))select(b,b.dataset.try===chosen)
    for(const row of all(rowSelector))rove(row)
    control('undo').disabled=!draft.canUndo
    control('reset').title=labels[key]+' 기본값으로'
    root.dataset.part=part
    root.dataset.step=step
  }

  function renderChoices(){
    const part=parts[step],total=cards[part].length
    control('rear').hidden=step==='face'&&part!=='hair'
    const perRow=total>=8||total===4?4:Math.min(total,3)
    const paint=paints[part]
    get('.gsav-colors').innerHTML=(part==='top'?'<button data-act="coordinate" class="gsav-random"></button>':'')+(paint?swatches(paint):'')
    get('.gsav-colors').hidden=!paint
    get('.gsav-options').innerHTML=`
      <div class="gsav-grid" data-row data-columns="${perRow}" role="group" aria-label="${labels[part]}" style="--cols:${perRow}">
        ${options(part)}
      </div>${step==='face'?'<button data-act="shuffle" class="gsav-random">'+icon('star')+'<span></span></button>':''}`
    mark()
    scroll.scrollTop=0
    redrawImages()
  }
  function renderStep(){
    get('.gsav-tabs').innerHTML=tabs(step)

    get('.gsav-trials').innerHTML=trials(step)
    control('back').innerHTML=first?icon('back')+'뒤로':icon('close')+'취소'
    control('next').innerHTML=first?(step==='face'?'다음 '+icon('next'):'이 모습으로 등교 '+icon('check')):'적용하기 '+icon('check')
    renderChoices()
  }
  function changeStep(next:Step){
    if(next===step)return
    step=next
    key=parts[step]
    chosen=step==='face'?'neutral':'idle'
    stage.step(next)
    if(key==='bag')stage.face(true)
    renderStep()
  }
  function update(changed:boolean,message:string){
    if(changed) {
      stage.wear(draft.look)
      redrawImages()
    }
    mark()
    status.textContent=message
  }
  function finish(apply:boolean){
    if(closed)return
    const result={...draft.look}
    dispose()
    if(apply)settings.onApply(result)
    else settings.onCancel()
  }
  function dispose(){
    if(closed)return
    closed=true
    window.clearTimeout(tap)
    abort.abort()
    cancelAnimationFrame(jobs)
    stage.dispose()
    root.remove()
    if(initialFocus instanceof HTMLElement&&initialFocus.isConnected)initialFocus.focus({preventScroll:true})
  }

  root.addEventListener('change',e=>{
    const input=e.target
    if(!(input instanceof HTMLInputElement)||!input.dataset.dye)return
    key=input.dataset.dye as Swatch
    update(draft.change(key,rgbBase+parseInt(input.value.slice(1),16)),labels[key]+' 변경')
  },{signal})
  root.addEventListener('click',e=>{
    window.clearTimeout(tap)
    if(!(e.target instanceof Element))return
    const b=e.target.closest<HTMLButtonElement>('button')
    if(!b||b.disabled)return
    const {act,id,tab,paint}=b.dataset
    const i=Number(id)
    switch(act){
      case 'step':changeStep(b.dataset.step as Step);break
      case 'part':{
        const previous=parts[step]
        key=parts[step]=tab as Part
        if(key==='bag')stage.face(true)
        else if(previous==='bag'||(previous==='hair'&&key!=='hair'))stage.face()
        renderChoices()
        break
      }
      case 'item':
        key=parts[step]
        update(draft.change(key,i),cards[key][i]+' 선택')
        break
      case 'sample':
        key=paint as Swatch
        update(draft.change(key,i),labels[key]+' '+swatchNames[key][i])
        break
      case 'shuffle':
        key=parts[step]
        update(draft.shuffle(),'얼굴을 새로 섞었어요')
        break
      case 'coordinate':
        key='top'
        update(draft.coordinate(),'테마에 맞춰 옷과 신발, 가방을 바꿨어요')
        break
      case 'undo':
        update(draft.undo(),'한 단계 되돌렸어요')
        if(b.disabled)get<HTMLButtonElement>('.gsav-tabs [aria-pressed="true"]').focus()
        break
      case 'reset':update(draft.reset(key),labels[key]+' 기본값');break
      case 'try':
        if(step==='face')stage.expression(chosen=b.dataset.try as Expression)
        else stage.motion(chosen=b.dataset.try as Motion)
        mark()
        break
      case 'left':stage.rotate(-1);break
      case 'right':stage.rotate(1);break
      case 'front':stage.face();break
      case 'rear':stage.face(true);break
      case 'back':
        if(first&&step==='outfit')changeStep('face')
        else finish(false)
        break
      case 'next':
        if(first&&step==='face')changeStep('outfit')
        else finish(true)
        break
    }
  },{signal})

  function focus(b:HTMLButtonElement){
    b.focus({preventScroll:true})
    b.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function keydown(e:KeyboardEvent){
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.keyCode===229||e.repeat)return
    e.stopPropagation()
    const active=document.activeElement instanceof HTMLElement&&root.contains(document.activeElement)?document.activeElement:null
    if(e.key==='Tab'){
      e.preventDefault()
      const list=all<HTMLButtonElement>(buttonSelector+',input[type=color]').filter(b=>b.tabIndex===0&&b.offsetWidth)
      const old=active?list.indexOf(active as HTMLButtonElement):-1
      focus(list[(old+(e.shiftKey?-1:1)+list.length)%list.length])
    }else if(active instanceof HTMLInputElement)return
    else if(e.key.startsWith('Arrow')||e.key==='Home'||e.key==='End'){
      e.preventDefault()
      const row=active?.closest<HTMLElement>(rowSelector)
      const group=row||root
      const list=Array.from(group.querySelectorAll<HTMLButtonElement>(buttonSelector)).filter(b=>b.offsetWidth&&(row||b.tabIndex===0))
      const n=row?.dataset.columns?getComputedStyle(row).gridTemplateColumns.split(' ').length:1
      const dir=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:e.key==='ArrowUp'?-n:n
      const old=active?list.indexOf(active as HTMLButtonElement):-1
      const dest=e.key==='Home'?0:e.key==='End'?list.length-1:(old+dir+list.length)%list.length
      const b=list[dest]
      if(row)rove(row,b)
      focus(b)
      if(b.dataset.act==='part')b.click()
    }else if(e.code==='KeyQ'||e.code==='KeyR'){
      e.preventDefault()
      if(!e.repeat)stage.rotate(e.code==='KeyQ'?-1:1)
    }else if(e.key==='Escape'){
      e.preventDefault()
      if(!e.repeat)finish(false)
    }else if(e.key==='Enter'||e.key===' '){
      e.preventDefault()
      if(!e.repeat)(active||control('next')).click()
    }
  }
  window.addEventListener('keydown',keydown,{capture:true,signal})
  window.addEventListener('keyup',e=>e.stopPropagation(),{capture:true,signal})
  renderStep()
  get<HTMLButtonElement>('.gsav-tabs [aria-pressed="true"]').focus({preventScroll:true})
  return {dispose}
}
