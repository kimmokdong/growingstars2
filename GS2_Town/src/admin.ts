import './teacher.css'
import {byId,esc,online,type Teacher,type Person,type Item} from './data'
import {Link} from './sync'
import {accounts} from './accounts'
import {tagSection} from './teacher-tag'
import {tabs,template,dialog,button,pupils,diaries,roles,update,updateTime,personSheet,type Tab} from './admin-panels'
import {settings} from './admin-settings'
import './admin.css'

function announce(link:Link<Teacher>){
 const {broadcast,board}=link.state
 const {d}=dialog('방송 보내기','broadcast',`
  <label>내용<textarea required name="text" rows="3" maxlength="84" autofocus></textarea></label>
  <label class="t-check"><input type="radio" name="kind" value="broadcast" checked>잠깐 보여 주기</label>
  <label class="t-check"><input type="radio" name="kind" value="board">칠판에 남기기</label>
  <p>지금 칠판 · ${esc(board)}</p>
  ${broadcast?'<div class="t-row"><p>방송 중 · '+esc(broadcast.text)+'</p>'+button('clear','내리기')+'</div>':''}`,
  '보내기',fd=>link.send(String(fd.get('kind')),{text:fd.get('text')}))
 const text=d.querySelector('textarea')!
 d.querySelector('form')!.onchange=()=>{
  text.maxLength=d.querySelector<HTMLInputElement>('[value=board]')!.checked?110:84
 }
 const clear=d.querySelector<HTMLButtonElement>('[data-do=clear]')
 if(clear)clear.onclick=async()=>{if(await link.send('clear')){clear.parentElement!.remove();if(!text.value)d.close()}}
}

function assign(link:Link<Teacher>){
 const list=pupils(link.state),day=link.state.campus!.day
 const {d}=dialog('역할 정하기','badge',button('shift','한 칸씩 돌리기','revert')+
  '<div class="ad-assign">'+list.map(p=>`<label>${p.id.slice(1)}　${esc(p.name)}<input name="${p.id}" maxlength="24" value="${esc(p.role)}" required></label>`).join('')+'</div>',
  '저장',fd=>link.send('roles',{day,confirm:false,rows:list.map(p=>({student:p.id,previous:p.role,role:fd.get(p.id)}))}),true)
 d.querySelector<HTMLButtonElement>('[data-do=shift]')!.onclick=()=>{
  const fields=[...d.querySelectorAll('input')],values=fields.map(el=>el.value)
  fields.forEach((el,i)=>el.value=values[(i+values.length-1)%values.length])
  fields[0].dispatchEvent(new Event('input',{bubbles:true}))
 }
}

export async function start(){
 const link=new Link<Teacher>('teacher')
 await link.ready
 const app=byId('app')
 app.className='teacher admin'
 app.innerHTML=template()
 const nav=[...app.querySelectorAll<HTMLButtonElement>('[data-go]')]
 const tag=byId('ad-tag'),main=app.querySelector('.ad-content')!
 const sheet=byId<HTMLDialogElement>('t-dialog')
 let current:Tab|undefined,table:Awaited<ReturnType<typeof accounts>>,edited:(()=>boolean)|undefined
 const target=():Tab=>{
  const key=location.hash.slice(1)
  return Object.hasOwn(tabs,key)?key as Tab:'today'
 }
 const dirty=()=>table?.changed()||edited?.()||[...app.querySelectorAll<HTMLInputElement>('#ad-notes input')].some(input=>!!input.value)
 window.addEventListener('beforeunload',e=>{if(dirty()||sheet.open&&sheet.querySelector('form')?.dataset.dirty){e.preventDefault();e.returnValue=true}})
 function view(id:string){
  const p=pupils(link.state).find(p=>p.id===id)
  if(p)personSheet(link,p,table?.run)
 }
 async function mountTable(){
  table?.dispose()
  table=undefined
  const root=document.createElement('div')
  byId('ad-pupils').replaceChildren(root)
  if(!online){
   root.className='ad-card'
   root.innerHTML='<h2>학생</h2><p>학생 계정은 온라인 학급에서 만들 수 있습니다.</p><div class="ad-local">'+
    pupils(link.state).map(p=>`<button class="t-btn" data-view="${p.id}">${p.id.slice(1)}　${esc(p.name)} 보기</button>`).join('')+'</div>'
   return
  }
  const loaded=await accounts({root,view,saved:mountTable,leave:()=>go('today')})
  if(root.isConnected){
   table=loaded
   if(!loaded)root.textContent='계정 표를 불러오지 못했습니다. 학생 탭을 다시 열어 주세요.'
  }else loaded?.dispose()
 }
 async function go(next:Tab,pop=false){
  if(next===current)return true
  if(sheet.open||table&&!table.canLeave()||edited?.()&&!confirm('저장하지 않은 내용을 닫을까요?')){
   if(pop)history.pushState(null,'','#'+current)
   return false
  }
  table?.dispose();table=undefined;edited=undefined
  byId('ad-pupils').replaceChildren()
  byId('ad-set').replaceChildren()
  if(!pop)history.pushState(null,'','#'+next)
  current=next
  for(const b of nav){
   const active=b.dataset.go===next
   b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1
   byId('ad-'+b.dataset.go).hidden=!active
  }
  main.scrollTop=0
  if(next==='pupils')await mountTable()
  if(next==='set'){
   const root=document.createElement('div')
   byId('ad-set').append(root)
   try{
    const check=await settings(root)
    if(root.isConnected)edited=check
   }catch{root.textContent='설정을 불러오지 못했어요. 다시 열어 주세요.'}
  }
  return current===next
 }
 for(const [i,b] of nav.entries()){
  b.onclick=()=>go(b.dataset.go as Tab)
  b.onkeydown=e=>{
   const index={ArrowDown:(i+1)%nav.length,ArrowUp:(i+nav.length-1)%nav.length,Home:0,End:nav.length-1}[e.key]
   if(index===undefined)return
   e.preventDefault()
   nav[index].focus();nav[index].click()
  }
 }
 window.addEventListener('popstate',()=>go(target(),true))
 const tagButton=app.querySelector<HTMLButtonElement>('[data-do=tag]')!
 function tagLabel(){
  const game=link.state.field?.tag
  const busy=game&&game.phase!=='none'
  const label=tag.hidden?busy?'얼음땡 보기 · '+(game.joined??0)+'명':'얼음땡 열기':'얼음땡 접기'
  if(tagButton.lastChild!.textContent!==label)tagButton.lastChild!.textContent=label
 }
 function showTag(open:boolean){
  tag.hidden=!open
  tagLabel()
  tagButton.setAttribute('aria-expanded',String(open))
  if(open&&!tag.children.length){
   tagSection.mount(tag,link)
   tag.querySelector('a')?.remove()
   tagSection.update?.(link.state)
  }
 }
 link.watch((s,old)=>{
  update(s);updateTime(link)
  if(s.field?.tag?.phase&&s.field.tag.phase!=='none'&&!old)showTag(true)
  tagSection.update?.(s)
  tagLabel()
  for(const b of tag.querySelectorAll<HTMLButtonElement>('button[value=start],button[value=end]')){
   const label=b.value==='start'?'시작':'끝내기'
   if(b.textContent!==label)b.textContent=label
  }
 })
 window.setInterval(()=>updateTime(link),500)
 window.addEventListener('pagehide',e=>{if(!e.persisted)tagSection.unmount?.()})
 async function review(id?:string){
  const notes=diaries(link.state).filter(n=>!id||id===n.id)
  if(!notes.length||!id&&!confirm('하루 기록 '+notes.length+'개를 모두 확인할까요?'))return
  const rows=notes.map(n=>byId('ad-notes').querySelector<HTMLElement>('[data-note="'+CSS.escape(n.id)+'"]')!)
  for(let i=0;i<rows.length;i+=24){
   const batch=rows.slice(i,i+24)
   const replies=Object.fromEntries(batch.map(el=>[el.dataset.note!,el.querySelector('input')!.value]))
   if(!await link.send('review',{ids:Object.keys(replies),replies}))return
   for(const el of batch)if(el.querySelector('input')!.value===replies[el.dataset.note!])el.remove()
  }
 }
 function done(list:Person[],all=false){
  if(!list.length||all&&!confirm('오늘의 역할 '+list.length+'명을 모두 확인할까요?'))return
  return link.send('roles',{day:link.state.campus!.day,confirm:true,rows:list.map(p=>({student:p.id,previous:p.role}))})
 }
 app.addEventListener('click',async e=>{
  const b=(e.target as Element).closest('button')
  if(!b||b.closest('#t-dialog,#accounts,#ad-set,#ad-tag'))return
  const {item,view:id,review:note,done:task}=b.dataset
  if(id){if(await go('pupils')&&(!online||table))view(id);return}
  if(item)return link.send('toggle',{item,enabled:!link.state.enabled[item as Item]})
  if(note!==undefined)return review(b.closest('article')!.dataset.note)
  if(task!==undefined)return done(roles(link.state).filter(p=>p.id===b.closest('article')!.dataset.role))
  switch(b.dataset.do){
   case 'broadcast':return announce(link)
   case 'recall':case 'keep':return link.send(b.dataset.do)
   case 'lesson':if(confirm('모두 교실로 돌아가서 수업을 시작할까요?'))await link.send('lesson');return
   case 'free':return dialog('자유 활동 열기','clock','<label>활동 시간 (분)<input autofocus name="minutes" type="number" min="0" max="120" required value="0"></label><p>0분은 시간 제한이 없습니다. 최대 120분까지 정할 수 있습니다.</p>','열기',fd=>link.send('free',{minutes:Number(fd.get('minutes'))}))
   case 'tag':return showTag(tag.hidden)
   case 'roles':return assign(link)
   case 'all-roles':return done(roles(link.state),true)
   case 'all-notes':return review()
  }
 })
 await go(target(),true)
}
