import {icon} from '../icons.ts'
import {toolArt} from '../student-art.ts'
import type {Bug} from './shared/bugs.ts'
import type {Tool} from '../avatar/options.ts'
import {tools} from './motion.ts'

export interface FieldCard{
 bug?:Bug
 plant?:boolean
 actions?:string
 title:string
 body:string
 art?:string
 key:string
}

const names={weapon:'학용품 무기',net:'잠자리채',finder:'보물 탐지기',lens:'돋보기'}
const hints={
 weapon:'방해꾼 앞에서 공격하고 K로 피해요.',
 net:'곤충이 쉴 때 살금살금 다가가 휘둘러요.',
 finder:'신호가 빨라지는 쪽으로 걸어가요.',
 lens:'식물 곁에서 멈춰 들여다봐요.'
}
const labels={net:'휘두르기',finder:'신호 재기',lens:'관찰하기'}

export function bagTools(tool:Tool,disabled:boolean,weapon:number,town:boolean){
 const label=(key:Tool)=>key==='weapon'?['혜성 연필','파도 자','학용품 무기'][weapon]:names[key]
 const tip=disabled?'지금은 도구를 바꿀 수 없어요.':hints[tool]
 const slots=tools.map((key,i)=>{
  const active=tool===key
  return `<button data-pick="tool:${key}" aria-pressed="${active}" ${disabled?'disabled':''}>
   <span><kbd>${i+1}</kbd>${toolArt(key,weapon)}${active?icon('check'):''}</span>${label(key)}</button>`
 }).join('')
 return `<div class="s-tool-bag">${slots}</div>
 <div class="s-held"><div><strong>${label(tool)}</strong><small>${!town?'동네에서 사용':tool==='weapon'?'방해꾼 전투':'동네 탐험'}</small>
 <p>${disabled?'':'<kbd>J</kbd> '}${tip}</p></div>
 <button class="s-major" data-pick="close">${disabled?'돌아가기':town?'들고 나가기':'준비 완료'} <kbd>E</kbd></button></div>`
}

export class FieldHUD{
 private tray:HTMLElement
 private buttons:HTMLButtonElement[]
 private actions:HTMLElement
 private slow:HTMLButtonElement
 private use:HTMLButtonElement
 private cycle:HTMLButtonElement
 private hold:HTMLElement
 private result:HTMLButtonElement
 private current?:FieldCard
 private timer=0
 private tool?:Tool

 constructor(){
  const area=document.querySelector('.s-action-area')!
  area.insertAdjacentHTML('afterbegin',`
   <div id="s-tools" hidden>${tools.map((tool,i)=>`<button data-action="tool${i+1}" title="${names[tool]} ${i+1}" aria-label="${names[tool]} ${i+1}">${toolArt(tool)}<kbd>${i+1}</kbd>${icon('check')}</button>`).join('')}</div>
   <div id="s-hold" hidden role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i><span></span></div>
   <div id="s-field-actions" hidden>
    <button data-action="slow" title="살금살금 걷기">${icon('walk')}살금살금</button>
    <button data-press="attack"><kbd>J</kbd><span></span></button>
   </div>
   <button id="s-next" data-action="next" title="다른 대상 고르기 Tab" hidden>${icon('arrow')} 다음</button>`)
  this.tray=area.querySelector('#s-tools')!
  this.buttons=Array.from(this.tray.querySelectorAll('button'))
  this.actions=area.querySelector('#s-field-actions')!
  this.slow=this.actions.querySelector('[data-action]')!
  this.use=this.actions.querySelector('[data-press]')!
  this.cycle=area.querySelector('#s-next')!
  this.hold=area.querySelector('#s-hold')!
  this.result=document.createElement('button')
  this.result.id='s-field-card'
  this.result.hidden=true
  this.result.setAttribute('aria-live','polite')
  this.result.title='자세히 보기 R'
  this.result.innerHTML='<span></span><div><b></b><small></small></div><kbd>R</kbd>'
  document.querySelector('#s-top-left')!.append(this.result)
 }
 update(town:boolean,tool:Tool,slow:boolean){
  this.tray.hidden=!town
  this.actions.hidden=!town||tool==='weapon'
  this.slow.hidden=tool!=='net'
  this.slow.setAttribute('aria-pressed',String(slow))
  if(tool===this.tool)return
  this.tool=tool
  this.buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(tools[i]===tool)))
  for(const btn of document.querySelectorAll<HTMLElement>('.s-tool-bag button')){
   btn.setAttribute('aria-pressed',String(btn.dataset.pick==='tool:'+tool))
  }
  if(tool!=='weapon'){
   this.use.querySelector('span')!.textContent=labels[tool]
   this.use.title=labels[tool]+' J'
  }
 }
 next(show:boolean){this.cycle.hidden=!show}
 ring(value:number,label:string){
  const percent=Math.round(Math.max(0,Math.min(value,1))*100)
  this.hold.hidden=false
  this.hold.style.setProperty('--progress',percent+'%')
  this.hold.setAttribute('aria-valuenow',String(percent))
  this.hold.setAttribute('aria-label',label)
  this.hold.querySelector('span')!.textContent=label+' '+percent+'%'
 }
 frame(holding:boolean){
  if(!holding)this.hold.hidden=true
 }
 card(value:FieldCard){
  if(this.current?.key===value.key)return
  this.current=value
  this.result.dataset.plant=String(!!value.plant)
  this.result.hidden=false
  this.result.classList.remove('folded')
  this.result.querySelector('span')!.innerHTML=value.art??icon('star')
  this.result.querySelector('b')!.textContent=value.title
  this.result.querySelector('small')!.textContent=value.body
  if(this.result.nextElementSibling?.matches('.s-bug-actions'))this.result.nextElementSibling.remove()
  if(value.actions)this.result.insertAdjacentHTML('afterend',value.actions)
  clearTimeout(this.timer)
  this.timer=window.setTimeout(()=>{
   if(this.result.nextElementSibling?.contains(document.activeElement))this.result.focus()
   this.result.classList.add('folded')
  },6000)
 }
 details(show:(card:FieldCard)=>void){
  if(!this.current)return false
  show(this.current)
  return true
 }
 clear(){
  this.next(false)
  this.hold.hidden=this.result.hidden=true
  this.current=undefined
  if(this.result.nextElementSibling?.matches('.s-bug-actions'))this.result.nextElementSibling.remove()
  clearTimeout(this.timer)
 }
 dispose(){
  this.clear()
  for(const el of [this.tray,this.hold,this.actions,this.cycle,this.result])el.remove()
 }
}
