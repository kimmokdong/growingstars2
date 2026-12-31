import type {Spot} from './field/shared/ground'
import {species} from './field/shared/bugs.ts'
import type {Friend} from './field/shared/terrarium.ts'
import './field/terrarium/style.css'
import {esc,room,online,type Teacher} from './data'
import type {Link} from './sync'
import type {LitterDesk} from './field/shared/litter.ts'
import {zones} from './teacher-zones'
import './teacher-zones.css'
import {tagSection} from './teacher-tag'

export interface FieldSection{
 key:string
 title:string
 mount(el:HTMLElement,link:Link<Teacher>):void
 update?(s:Teacher):void
 unmount?():void
}

export const sections:FieldSection[]=room==='stars'?[zones,tagSection]:[tagSection,zones]
const tabs:Record<string,string>={tag:'얼음땡',zones:'구역',litter:'정리',finder:'탐지기',terrarium:'곤충'}
let shown=sections[0].key

let cleaning:HTMLElement|undefined
sections.push({
 key:'litter',title:'우리 반이 정리한 동네',
 mount(el){cleaning=el},
 update(s){
  const data:LitterDesk|undefined=s.desk.litter
  if(!cleaning||!data)return
  const progress=document.createElement('b')
  progress.textContent='분리배출 '+data.total+'개 · 목표 '+data.goal+'개'
  const list=document.createElement('ul')
  for(const area of data.areas){
   const row=document.createElement('li')
   row.textContent=area.name+'에 '+area.count+'개 남았어요.'
   list.append(row)
  }
  cleaning.replaceChildren(progress,list)
 },
 unmount(){cleaning=undefined}
})

let finder:HTMLElement|undefined
sections.push({
 key:'finder',title:'보물 탐지기',
 mount(el,link){
  finder=el
  el.onclick=event=>{
   const button=(event.target as Element).closest<HTMLButtonElement>('button[data-student]')
   if(button)void link.send('finder-next',{student:button.dataset.student})
  }
 },
 update(s){
  const desk=s.desk.finder
  if(!finder||!desk?.digs)return
  const digs:Spot[]=desk.digs
  const rows=desk.pupils.map((p:{id:string;target:string|null;today:number})=>{
   const student=s.pupils.find(v=>v.id===p.id)
   if(!student||student.empty||student.simulation)return ''
   return `<div class="t-row"><b>${esc(student.name)}</b><span>${esc(p.target??'찾는 중')} · 오늘 ${p.today}회</span>
    <button type="button" class="t-btn" data-student="${esc(p.id)}">다음 장소로</button></div>`
  }).join('')
  const places=digs.map(d=>`<li>${esc(d.id)} · ${esc(d.place)} (${d.x}, ${d.z})${d.off?' · 제외':''}</li>`).join('')
  const open=finder.querySelector('details')?.open
  finder.innerHTML=rows+`<details ${open?'open':''}><summary>발굴 장소 ${digs.length}곳</summary><ul>${places}</ul></details>`
 },
 unmount(){finder=undefined}
})

let gifts:HTMLElement|undefined
let previous=''
sections.push({
 key:'terrarium',title:'기증한 곤충',
 mount(el,link){
  gifts=el
  el.className='t-gifts'
  el.onclick=e=>{
   const button=(e.target as Element).closest<HTMLButtonElement>('button[data-edit]')
   const row=button?.closest<HTMLElement>('[data-id]')
   if(!button||!row)return
   const id=row.dataset.id
   const data=button.dataset.edit==='name'?{id,name:row.querySelector('input')!.value}:{id,hidden:button.dataset.edit==='hide'}
   void link.send('terrarium-name',data)
  }
  el.onkeydown=e=>{
   if(e.key!=='Enter'||e.isComposing||e.keyCode===229||!(e.target instanceof HTMLInputElement))return
   e.preventDefault()
   e.target.closest('.t-row')?.querySelector<HTMLButtonElement>('[data-edit=name]')?.click()
  }
 },
 update(s){
  if(!gifts)return
  const list:Friend[]=s.desk.terrarium?.list??[]
  const next=JSON.stringify(list)
  if(next===previous)return
  previous=next
  const drafts=new Map(Array.from(gifts.querySelectorAll('input'),input=>[input.closest<HTMLElement>('[data-id]')!.dataset.id,input.value]))
  gifts.innerHTML=list.map(b=>`<div class="t-row" data-id="${esc(b.id)}">
   <div><b>${esc(b.name)}</b><small>${species[b.species].name} · ${esc(b.giver)}${b.hidden?' · 숨김':''}</small></div>
   <input maxlength="8" autocomplete="off" aria-label="${esc(b.name)}의 새 별명" placeholder="새 별명">
   <button type="button" class="t-btn" data-edit="name">바꾸기</button>
   <button type="button" class="t-btn" data-edit="${b.hidden?'show':'hide'}">${b.hidden?'다시 보이기':'이름 숨기기'}</button>
  </div>`).join('')||'<p>첫 기증을 기다리고 있습니다.</p>'
  for(const input of gifts.querySelectorAll('input'))input.value=drafts.get(input.closest<HTMLElement>('[data-id]')!.dataset.id)??''
 },
 unmount(){gifts=undefined;previous=''}
})

export function mountField(el:HTMLElement,link:Link<Teacher>){
 if(!sections.length)el.textContent='지금은 추가된 동네 활동이 없어요.'
 const bar=document.createElement('div')
 bar.className='t-tabs t-field-tabs'
 bar.setAttribute('aria-label','동네 활동 종류')
 el.append(bar)
 const choose=(key:string)=>{
  shown=key
  for(const b of bar.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.tab===key))
  for(const area of el.querySelectorAll<HTMLElement>('section[data-field]'))area.hidden=area.dataset.field!==key
 }
 bar.onclick=e=>{
  const key=(e.target as Element).closest<HTMLButtonElement>('button')?.dataset.tab
  if(key)choose(key)
 }
 for(const section of sections){
  const tab=document.createElement('button')
  tab.type='button'
  tab.dataset.tab=section.key
  tab.textContent=tabs[section.key]??section.title
  bar.append(tab)
  const area=document.createElement('section')
  area.dataset.field=section.key
  const title=document.createElement('h3')
  title.textContent=section.title
  const body=document.createElement('div')
  area.append(title,body)
  el.append(area)
  section.mount(body,link)
  if(online)for(const editor of body.querySelectorAll('a[href^="/building-map.html"],[data-editor]'))editor.remove()
 }
 choose(shown)
 const stop=link.watch(s=>sections.forEach(section=>section.update?.(s)))
 return ()=>{
  stop()
  sections.forEach(section=>section.unmount?.())
 }
}
