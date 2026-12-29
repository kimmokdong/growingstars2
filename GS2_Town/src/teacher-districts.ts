import type {Teacher} from './data.ts'
import type {Link} from './sync.ts'
import {districts} from './field/shared/districts.ts'
import {districtPanel} from './teacher-district-map.ts'

type Access=Pick<Teacher,'epoch'|'layoutRev'|'closedDistricts'>
export type Counts={revision:number;counts:Record<string,number>;districts?:Record<string,number>}
const choices=districts.slice(1)
const closed=(s:Access)=>choices.filter(d=>s.closedDistricts?.includes(d.id)).map(d=>d.id)

// 교사가 보면서 편집한 원본을 고정한다. 실시간 인원 갱신은 초안이나 저장 기준을 바꾸지 않는다.
export class DistrictDraft {
 private readonly base:Access & {closedDistricts:string[]}
 readonly selected:Set<string>
 private manual=false
 constructor(s:Access){
  this.base={epoch:s.epoch,layoutRev:s.layoutRev,closedDistricts:closed(s)}
  this.selected=new Set(this.base.closedDistricts)
 }
 get opening(){return choices.filter(d=>!this.selected.has(d.id)&&this.base.closedDistricts.includes(d.id))}
 get closing(){return choices.filter(d=>this.selected.has(d.id)&&!this.base.closedDistricts.includes(d.id))}
 get changed(){return !!(this.opening.length||this.closing.length)}
 get preset(){
  return this.manual?'custom':!this.selected.size?'all':this.selected.size===choices.length?'school':'custom'
 }
 choose(preset:string){
  if(preset!=='custom'&&preset!=='school'&&preset!=='all')return
  this.manual=preset==='custom'
  if(this.manual)return
  this.selected.clear()
  if(preset==='school')for(const {id} of choices)this.selected.add(id)
 }
 toggle(id:string){
  if(!choices.some(d=>d.id===id))return
  this.manual=true
  if(this.selected.has(id))this.selected.delete(id)
  else this.selected.add(id)
 }
 matches(s:Access){
  return this.base.epoch===s.epoch&&choices.every(d=>this.selected.has(d.id)===!!s.closedDistricts?.includes(d.id))
 }
 stale(s:Access){
  return this.base.epoch!==s.epoch||this.base.layoutRev!==s.layoutRev||
   choices.some(d=>this.base.closedDistricts.includes(d.id)!==!!s.closedDistricts?.includes(d.id))
 }
 payload(s:Access){
  if(!this.changed||this.stale(s)||s.layoutRev===undefined)return
  return {closed:choices.filter(d=>this.selected.has(d.id)).map(d=>d.id),revision:s.layoutRev}
 }
}

export function districtPreview(draft:DistrictDraft,areas?:Counts,revision?:number){
 // 직접 그린 활동 구역은 권역과 같은 ID일 수도 있다. 이전 배치에서 집계한 인원도 섞지 않는다.
 const people=areas&&areas.revision===revision?areas.districts:undefined
 const close=draft.closing,open=draft.opening
 const changes=[open.length?'열기 · '+open.map(d=>d.name).join(', '):'',
                close.length?'닫기 · '+close.map(d=>d.name).join(', '):''].filter(Boolean)
 const n=people&&close.reduce((sum,d)=>sum+(people[d.id]??0),0)
 return {
  people,
  changes:changes.join('  /  '),
  note:n?'지금 적용하면 학생 '+n+'명이 교실로 돌아가요.':
   open.length&&!close.length?'세부 활동 구역의 열림·닫힘 설정은 유지돼요.':
   '권역을 닫으면 그 안에 있는 학생은 교실로 돌아가요.'
 }
}

export function mountDistricts(root:HTMLElement,link:Link<Teacher>,lockLocal:(busy:boolean)=>void){
 root.innerHTML=districtPanel()
 const get=<T extends Element=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!
 const items=districts.map(({id},i)=>{
  const map=get<SVGGElement>(`[data-district-map] [data-district="${id}"]`)
  const row=get<HTMLButtonElement>(`[data-district-list] [data-district="${id}"]`)
  const count=get('#tz-people-'+i)
  return {id,map,row,count}
 })
 const summary=get('[data-district-summary]'),preview=get('[data-district-preview]')
 const heading=preview.querySelector('strong')!,note=preview.querySelector('span')!
 const apply=get<HTMLButtonElement>('[data-district-apply]'),cancel=get<HTMLButtonElement>('[data-district-cancel]')
 const presets=[...root.querySelectorAll<HTMLButtonElement>('[data-preset]')]
 let draft=new DistrictDraft(link.state),counts:Counts|undefined=link.fieldLive?.areas
 let saving=false,localBusy=false,disposed=false,message='',error=false
 const blocked=()=>saving||draft.stale(link.state)
 const write=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}
 const updateCounts=()=>{
  const {people,changes,note:advice}=districtPreview(draft,counts,link.state.layoutRev)
  for(const {id,count} of items)write(count,people?(people[id]??0)+'명':'')
  if(!saving&&draft.stale(link.state)){
   write(heading,'구역 설정이 다른 곳에서 바뀌었어요.')
   write(note,'최신 설정을 확인한 뒤 다시 선택해 주세요.')
   return
  }
  write(heading,saving?'권역 설정을 적용하고 있어요.':message||changes)
  write(note,advice)
 }
 const render=()=>{
  const stale=!saving&&draft.stale(link.state),locked=saving||stale
  root.classList.toggle('tz-dirty',draft.changed)
  root.classList.toggle('tz-warning',stale||error)
  root.classList.toggle('tz-blocked',locked)
  root.setAttribute('aria-busy',String(saving))
  write(summary,(draft.changed?'미리보기 · ':'')+(districts.length-draft.selected.size)+'곳 열림')
  for(const b of presets){
   b.disabled=locked
   b.setAttribute('aria-pressed',String(b.dataset.preset===draft.preset))
  }
  const changed=[...draft.opening,...draft.closing]
  for(const [i,{id,row,map}] of items.entries()){
   if(!i)continue
   const active=!draft.selected.has(id)
   for(const el of [row,map]){
    el.setAttribute('aria-checked',String(active))
    el.classList.toggle('tz-edit',changed.some(d=>d.id===id))
   }
   write(row.querySelector('.tz-switch span')!,active?'열림':'닫힘')
   map.setAttribute('aria-disabled',String(locked))
   map.setAttribute('tabindex',locked?'-1':'0')
   row.disabled=locked
  }
  cancel.disabled=saving||(!stale&&!draft.changed)
  write(cancel,stale?'최신 설정 보기':'취소')
  apply.disabled=locked||localBusy||!draft.payload(link.state)
  write(apply.querySelector('span')!,saving?'적용 중':'변경 적용')
  updateCounts()
 }
 const choose=(id?:string,preset?:string)=>{
  if(blocked()||id===districts[0].id)return
  if(id)draft.toggle(id)
  else if(preset)draft.choose(preset)
  else return
  error=false
  message=preset==='custom'&&!draft.changed?'열거나 닫을 곳을 지도에서 눌러 보세요.':''
  render()
 }
 root.onclick=event=>{
  const el=(event.target as Element).closest<HTMLElement>('[data-district],[data-preset]')
  if(el)choose(el.dataset.district,el.dataset.preset)
 }
 root.onkeydown=event=>{
  if(event.key!==' '&&event.key!=='Enter')return
  const target=(event.target as Element).closest<SVGGElement>('g[data-district]')
  if(!target)return
  event.preventDefault()
  if(!event.repeat)choose(target.dataset.district)
 }
 const highlight=(target:EventTarget|null)=>{
  const id=target instanceof Element?target.closest<HTMLElement>('[data-district]')?.dataset.district:undefined
  for(const item of items)for(const el of [item.map,item.row])el.classList.toggle('tz-hot',item.id===id)
 }
 root.onpointerover=e=>highlight(e.target)
 root.onpointerleave=()=>highlight(null)
 root.addEventListener('focusin',e=>highlight(e.target))
 root.addEventListener('focusout',e=>highlight(e.relatedTarget))
 cancel.onclick=()=>{
  if(saving)return
  message=draft.stale(link.state)?'최신 설정을 불러왔어요.':'변경을 취소했어요.'
  error=false
  draft=new DistrictDraft(link.state)
  render()
  presets.find(b=>b.dataset.preset===draft.preset)?.focus({preventScroll:true})
 }
 apply.onclick=async()=>{
  const payload=draft.payload(link.state)
  if(saving||localBusy||!payload)return
  saving=true;error=false
  lockLocal(true)
  render()
  const ok=await link.send('district-access',payload).catch(()=>false)
  if(disposed)return
  saving=false
  lockLocal(false)
  if(draft.matches(link.state)){
   draft=new DistrictDraft(link.state)
   message=ok?'개방 범위를 적용했어요.':'현재 설정에 선택한 범위가 반영되어 있어요.'
  }else{
   error=true
   message='적용을 확인하지 못했어요. 학급 연결을 확인하고 다시 시도해 주세요.'
  }
  render()
  if(document.activeElement===document.body&&root.getClientRects().length){
   const next=apply.disabled?cancel.disabled?presets.find(b=>b.dataset.preset===draft.preset):cancel:apply
   next?.focus({preventScroll:true})
  }
 }
 render()
 return {
  update(s:Teacher){
   if(saving||!draft.stale(s))return
   if(!draft.changed||draft.matches(s)){
    draft=new DistrictDraft(s)
    message='최신 설정을 불러왔어요.'
    error=false
   }
   render()
  },
  counts(next:Counts|undefined){counts=next;updateCounts()},
  localSaving(busy:boolean){localBusy=busy;render()},
  dispose(){disposed=true}
 }
}
