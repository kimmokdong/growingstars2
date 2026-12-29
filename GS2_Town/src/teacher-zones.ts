import {esc,room,type FieldLayout,type FieldLive} from './data.ts'
import {icon} from './icons.ts'
import type {FieldSection} from './teacher-field.ts'
import {mountDistricts,type Counts} from './teacher-districts.ts'

type Placement={layout:FieldLayout;base:FieldLayout;revision:number}
const groups=['areas','battle','arenas','habitats','bins','digs','litter'] as const

export function layoutFile({layout,base}:Placement){
 const {schema,mapVersion}=layout
 const changed=groups.filter(k=>JSON.stringify(layout[k])!==JSON.stringify(base[k]))
 return {schema,mapVersion,...Object.fromEntries(changed.map(k=>[k,layout[k]]))}
}

export function readLayoutFile(text:string,base:FieldLayout){
 const file=JSON.parse(text.replace(/^\uFEFF/,''))
 const field=file?.field??file
 const bad='활동 구역이 담긴 배치 파일을 골라 주세요.'
 if(!field||typeof field!=='object'||Array.isArray(field))throw Error(bad)
 if(field.schema!==base.schema&&!(file.field&&field.schema===undefined))throw Error(bad)
 const mapVersion=field.mapVersion??(file.field?base.mapVersion:undefined)
 if(mapVersion!==base.mapVersion)throw Error('다른 지도에서 만든 배치예요.')
 const edits=field.edits??field
 if(typeof edits!=='object'||Array.isArray(edits))throw Error(bad)
 const keys=Object.keys(edits).filter(k=>k!=='schema'&&k!=='mapVersion')
 if((keys.length||field.schema===undefined)&&!groups.some(k=>Object.hasOwn(edits,k)))throw Error(bad)
 return {...edits,schema:base.schema,mapVersion}
}

// 지도 편집기의 불러오기는 빈 건물 수정 목록과 활동 배치를 함께 받는다.
export function editorFile(data:Placement){
 return {schema:'gs2.unjeong.buildings.v2',exported:new Date().toISOString(),edits:{},field:layoutFile(data)}
}

function download(file:object,name:string){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)+'\n'],{type:'application/json'}))
 a.download='그로잉스타즈2_'+name+'_'+room+'.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

export const zones:FieldSection={
 key:'zones',title:room==='stars'?'권역별 개방 설정':'구역과 활동',
 mount(el,link){
  el.innerHTML=`
   ${room==='stars'?'<div data-districts></div>':''}
   <div class="t-local-zones">
   ${room==='stars'?'<h3>세부 활동 구역</h3><p>권역을 열어도 따로 닫은 활동 구역은 그대로예요.</p>':''}
   <p>${room==='stars'?'세부 ':''}구역을 닫으면 안에 있는 학생은 가장 가까운 열린 곳으로 옮겨져요.</p>
   <div class="t-zone-list"></div>
   <div class="t-row">
    <a class="t-btn primary" target="_blank" rel="noopener" href="/building-map.html?layer=field&amp;room=${encodeURIComponent(room)}">${icon('map')}지도에서 고치기</a>
    <button type="button" class="t-btn" data-export>배치 내보내기</button>
    <button type="button" class="t-btn" data-editor>지도용 내보내기</button>
    <button type="button" class="t-btn" data-import>배치 가져오기</button>
    <input type="file" accept=".json,application/json" hidden>
    <button type="button" class="t-btn" data-reset>${icon('revert')}기본값으로 되돌리기</button>
   </div>
   <small>진행 중인 경기의 지형은 다음 판부터 바뀌어요.</small>
   <p role="status"></p>
   </div>`
  const local=el.querySelector<HTMLElement>('.t-local-zones')!
  const list=el.querySelector<HTMLElement>('.t-zone-list')!
  const status=local.querySelector<HTMLElement>('[role=status]')!
  const input=el.querySelector<HTMLInputElement>('input')!
  const button=(key:string)=>el.querySelector<HTMLButtonElement>('[data-'+key+']')!
  let data:Placement|undefined,request:AbortController|undefined,saving=false,applying=false
  let revision:number|undefined,focus:string|undefined
  let counts:Counts|undefined=link.fieldLive?.areas,epoch=link.state.epoch
  const enable=()=>{
   for(const b of local.querySelectorAll<HTMLButtonElement>('button:not([data-retry])'))b.disabled=applying||saving||!data
  }
  const root=el.querySelector<HTMLElement>('[data-districts]')
  const access=root?mountDistricts(root,link,busy=>{applying=busy;enable()}):undefined
  const showCounts=()=>{
   if(!data||counts?.revision!==data.revision)return
   for(const label of list.querySelectorAll<HTMLElement>('[data-count]')){
    label.textContent=(counts.counts[label.dataset.count!]??0)+'명'
   }
  }
  const previous=link.onField
  const receive=(live:FieldLive)=>{
   previous?.(live)
   if(live.areas){counts=live.areas;showCounts();access?.counts(counts)}
  }
  link.onField=receive
  const load=async()=>{
   request?.abort()
   const controller=request=new AbortController()
   revision=link.state.layoutRev
   focus=list.querySelector<HTMLButtonElement>(':focus')?.dataset.id??focus
   data=undefined
   enable()
   status.textContent='활동 구역을 불러오고 있어요.'
   try{
    const res=await fetch('/api/field/layout?as=teacher&room='+encodeURIComponent(room),{cache:'no-store',signal:controller.signal})
    if(!res.ok)throw Error()
    const result:Placement=await res.json()
    if(controller.signal.aborted)return
    revision=result.revision
    list.innerHTML=result.layout.areas.map(({id,name,open})=>`
     <div class="t-row">
      <b>${esc(name)}</b><span data-count="${esc(id)}">확인 중</span>
      <button type="button" class="t-switch" role="switch" data-id="${esc(id)}" aria-label="${esc(name)} 열기" aria-checked="${open}"><i></i>${open?'열림':'닫힘'}</button>
     </div>`).join('')||'<p>등록된 구역이 없어요.</p>'
    data=result
    status.textContent=''
    showCounts()
    enable()
    if(focus)list.querySelector<HTMLButtonElement>('[data-id="'+focus+'"]')?.focus({preventScroll:true})
    focus=undefined
   }catch{
    if(controller.signal.aborted)return
    status.textContent='활동 구역을 불러오지 못했어요. '
    const retry=document.createElement('button')
    retry.type='button';retry.dataset.retry='';retry.className='t-btn';retry.textContent='다시 불러오기';retry.onclick=load
    status.append(retry)
   }
  }
  const save=async(patch:object)=>{
   if(!data||saving||applying)return
   focus=list.querySelector<HTMLButtonElement>(':focus')?.dataset.id
   saving=true;enable();access?.localSaving(true)
   status.textContent='배치를 저장하고 있어요.'
   const ok=await link.send('field-layout',{patch})
   saving=false;enable();access?.localSaving(false)
   if(!ok){
    status.textContent=document.getElementById('toast')?.textContent||'학급 연결을 확인해 주세요.'
    if(focus)list.querySelector<HTMLButtonElement>('[data-id="'+focus+'"]')?.focus({preventScroll:true})
    focus=undefined
   }
  }
  list.onclick=e=>{
   const id=(e.target as Element).closest('button')?.dataset.id
   const area=data?.layout.areas.find(a=>a.id===id)
   if(area)void save({areas:[{id:area.id,open:!area.open}]})
  }
  button('export').onclick=()=>{if(data)download(layoutFile(data),'활동배치')}
  button('editor').onclick=()=>{if(data)download(editorFile(data),'지도용_활동배치')}
  button('import').onclick=()=>input.click()
  input.onchange=async()=>{
   const file=input.files?.[0],current=data
   input.value=''
   if(!file||!current)return
   try{
    const patch=readLayoutFile(await file.text(),current.base)
    if(data===current)await save(patch)
   }catch(err){
    status.textContent=err instanceof SyntaxError?'배치 파일의 내용을 확인해 주세요.':(err as Error).message
   }
  }
  button('reset').onclick=()=>{
   if(data&&confirm('모든 활동 구역과 배치를 기본값으로 되돌릴까요?')){
    const {schema,mapVersion}=data.base
    void save({schema,mapVersion})
   }
  }
  this.update=s=>{
   const restarted=s.epoch!==epoch
   if(restarted){
    epoch=s.epoch
    counts=undefined
    access?.counts(undefined)
   }
   access?.update(s)
   if(restarted||s.layoutRev!==revision)void load()
  }
  this.unmount=()=>{
   access?.dispose()
   request?.abort()
   data=undefined
   if(link.onField===receive)link.onField=previous
   this.update=undefined
   this.unmount=undefined
  }
  void load()
 }
}
