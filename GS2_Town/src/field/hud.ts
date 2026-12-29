import {icon,picture} from '../icons.ts'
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
const art={weapon:'attack',net:'net',finder:'finder',lens:'lens'}
const labels={net:'휘두르기',finder:'신호 재기',lens:'관찰하기'}

export function bagTools(tool:Tool,disabled:boolean,action:typeof import('../student-view').action){
 return '<h3>도구</h3><div class="s-tool-bag">'+tools.map((name,i)=>{
  const attr='aria-pressed="'+(tool===name)+'" '+(disabled?'disabled':'')
  return action('tool:'+name,(i+1)+' '+names[name],undefined,'',attr)
 }).join('')+'</div>'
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
   <div id="s-tools" hidden>${tools.map((tool,i)=>`<button data-action="tool${i+1}" title="${names[tool]} ${i+1}" aria-label="${names[tool]} ${i+1}">${picture(art[tool])}<kbd>${i+1}</kbd>${icon('check')}</button>`).join('')}</div>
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
