import {demo,demoNote,type Student,esc} from './data'
import type {Link} from './sync'
import {icon} from './icons'
import {request} from './field/request.ts'
import {emptyStudy,type Study} from './field/shared/study.ts'
import {count,crops,groups,stepOf,type Crop} from './field/shared/crops.ts'
import {shot as pictureOf,plotCrops as seedList,type PlotLook as Specimen} from './field/shared/plotPlan.ts'
const specimen=(c:Crop,stage:number,path:number):Specimen=>({crop:c.id,stage,path:stage<=c.common.length?0:path})
import './nursery.css'

type Page='catalog'|'preview'
const picture=(p:Specimen)=>`<img loading="lazy" alt="" src="${pictureOf(p)}">`
const btn=(key:string,text:string,cls='',attr='')=>`<button type="button" data-n="${key}" class="${cls}" ${attr}>${text}</button>`
const pressed=(on:boolean)=>`aria-pressed="${on}"`
const card=(key:string,p:Specimen,label:string,note:string)=>btn(key,`${picture(p)}<b>${label}</b><small>${note}</small>`,'np-card')
type Viewer=Awaited<ReturnType<typeof import('./plantViewer').plantViewer>>

export function openNursery(root:HTMLElement,link:Link<Student>,reward:()=>void,sample?:Specimen,returnToPlot?:()=>void){
 const student=()=>link.state
 const study=():Study=>student().me.field?.terrarium?.study??emptyStudy()
 const held=(c:Crop)=>study().seeds.includes(c.id)
 let observing='',message='',shelf=false
 let page:Page=sample?'preview':'catalog'
 let current=sample??specimen(crops[0],1,0)
 let path=current.path,filter=-1,query='',savedScroll=0,pending=false,turn=0
 let viewer:Viewer|undefined,loading:Promise<Viewer>|undefined
 const controller=new AbortController()
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-label','식물 3D 관찰 · 끌어서 회전하고 휠이나 두 손가락으로 확대해요')
 root.innerHTML=`<nav class="np-nav"></nav><div class="np-content"></div>
  <footer>${demo?demoNote:student().persistent?'이 학급에 저장돼요':'시연 학급 · 서버 종료 시 초기화'}<a href="/plants/CREDITS.txt" target="_blank" rel="noopener">3D 식물 원작자와 출처 ↗</a></footer>`
 const region=root.querySelector<HTMLElement>('.np-content')!
 const nav=root.querySelector('nav')!
 function tabs(){
  if(sample){nav.innerHTML=btn('return','← 학교 텃밭으로');return}
   nav.innerHTML=btn('catalog',icon('book')+' 식물도감 '+study().plants.length+'/'+crops.length,'',pressed(!shelf))+
    btn('seeds',icon('leaf')+' 모은 씨앗 '+study().seeds.length,'',pressed(shelf))+
    '<span>우리 반 '+(student().me.field?.terrarium?.sharedPlants?.length??0)+'종 발견</span>'
 }
 function results(){
  const visible=crops.filter(c=>(!shelf||held(c))&&(filter===-1||groups[filter]===c.group)&&c.name.replaceAll(' ','').includes(query.replaceAll(' ','')))
  region.querySelector('.np-count')!.textContent=visible.length+'종'
  const grid=region.querySelector<HTMLElement>('.np-grid')!
  grid.innerHTML=visible.map(c=>card('preview:'+c.id,specimen(c,count(c),0),c.name,
   (held(c)?'씨앗 보유':study().plants.includes(c.id)?'✓ 관찰':'관찰하기')+' · '+count(c)+'단계')).join('')||
   '<p class="np-empty">'+(shelf&&!study().seeds.length?'식물도감에서 첫 단계와 마지막 모습을 살펴보세요.':'이름이나 분류를 바꿔 찾아보세요.')+'</p>'
  grid.scrollTop=0
 }
 function catalog(){
  region.innerHTML=`<div class="np-title"><h3>${shelf?'심을 수 있는 씨앗':'성장 관찰'} <span class="np-count"></span></h3>
    <input type="search" autocomplete="off" placeholder="식물 이름 찾기" aria-label="식물 이름 찾기" value="${esc(query)}"></div>
    <div class="np-filters">${['전체',...groups].map((g,i)=>btn('filter:'+(i-1),g,' ',pressed(i-1===filter))).join('')}</div>
    <div class="np-grid"></div>`
  const input=region.querySelector('input')!
  input.oninput=()=>{query=input.value;results()}
  input.onkeydown=e=>{
   if(e.isComposing)return
   if(e.key==='Escape'){e.preventDefault();input.blur()}
   if(e.key==='Enter')region.querySelector<HTMLButtonElement>('.np-grid button')?.click()
  }
  results()
  region.querySelector('.np-grid')!.scrollTop=savedScroll
 }
 function actions(c:Crop){
  if(sample)return '<small>지금까지 자란 모습을 단계별로 비교할 수 있어요.</small>'
  if(!student().enabled.life)return '<p>생활 활동이 열리면 관찰할 수 있어요.</p>'
  if(held(c))return '<strong>✓ '+c.name+' 씨앗 보유</strong><small>운동장 텃밭의 내 자리에 심어요. 심은 뒤 다시 관찰하면 또 받을 수 있어요.</small>'+btn('catalog','다른 식물 관찰하기')
    const active=observing===c.id
    return (active&&current.stage<count(c)?btn('step:'+(current.stage+1),'다음 단계 살펴보기','np-primary'):
     btn('study',active?'기록하고 씨앗 받기':'첫 단계부터 관찰 시작','np-primary'))+
     '<small role="status">'+(message||'첫 단계와 마지막 모습에서 달라진 점을 찾아보세요.')+'</small>'
 }
 function branches(c:Crop,title:string){
  return `<div class="np-branch"><small>${title}</small><div class="np-row">${c.paths.map((v,i)=>btn('path:'+i,v.name,'',pressed(path===i))).join('')}</div></div>`
 }
 function detail(){
  const c=seedList.get(current.crop)!,last=sample?.stage??count(c)
  const [name,hint]=stepOf(c,current.stage,current.path)
  const caption=sample?'학교 텃밭 · '+last+'단계':'성장 관찰'
  const selected=c.paths[current.path].name
  region.innerHTML=`<div class="np-detail">
   <div class="np-stage">
    <span class="np-tag">${caption}</span>
    <img class="np-still" alt="${c.name} ${name}" src="${pictureOf(current)}">
    <div class="np-tools">${btn('far','−','','aria-label="축소"')+btn('near','+','','aria-label="확대"')+btn('spin','돌려보기','',pressed(false))+btn('reset',icon('revert'),'','aria-label="처음 각도"')+btn('snap','덫 건드리기','','hidden')}</div>
    <small class="np-help">3D 모형을 준비하고 있어요…</small>
   </div>
   <div class="np-side">
    <small>${c.group}　·　${count(c)}단계</small><h3>${c.name}</h3>
    <div class="np-note"><b>${current.stage}단계　${name}${selected&&current.stage>c.common.length?' · '+selected:''}</b><p>${hint}</p></div>
    ${!sample&&c.paths.length>1?branches(c,'키우는 방법 미리보기'):''}
    <div class="np-steps">${Array.from({length:count(c)},(_,i)=>{
     const k=i+1
     return btn('step:'+k,(k>last?icon('lock'):picture(specimen(c,k,path)))+'<span>'+k+'단계</span>','',pressed(current.stage===k)+(k>last?' disabled':''))
    }).join('')}</div>
    <div class="np-care">${actions(c)}</div>
   </div>
  </div>`
  const frame=region.querySelector<HTMLElement>('.np-stage')!
  frame.prepend(canvas)
  canvas.style.visibility='hidden'
  const ticket=++turn
  const help=frame.querySelector('.np-help')!
  loading??=import('./plantViewer').then(({plantViewer})=>plantViewer(canvas,controller.signal))
  const requested=current
  void loading.then(async v=>{
   if(controller.signal.aborted){if(!viewer)v.dispose();return}
   viewer=v
   if(ticket!==turn)return
   await v.show(requested)
   if(turn!==ticket)return
   frame.querySelector<HTMLButtonElement>('[data-n="snap"]')!.hidden=!v.traps()
   canvas.style.visibility='visible'
   frame.querySelector('.np-still')!.remove()
   help.textContent=v.traps()?'덫을 톡 눌러 보세요.':'끌어서 돌리고 휠이나 두 손가락으로 확대해요.'
  }).catch(()=>{
   if(ticket!==turn)return
   help.textContent='지금은 사진으로 보여 줘요. 단계를 다시 선택해 보세요.'
   frame.querySelector<HTMLElement>('.np-tools')!.hidden=true
   if(!viewer)loading=undefined
  })
 }
 function render(){
  ++turn
  viewer?.pause()
  tabs()
  if(page==='catalog')catalog()
  else detail()
 }
 function open(next:Page){
  observing='';message=''
  if(page==='catalog')savedScroll=region.querySelector('.np-grid')?.scrollTop??0
  page=next
  path=current.path
  render()
 }
 function back(){
  if(sample){returnToPlot?.();return true}
  if(page==='preview'){open('catalog');return true}
  return false
 }
 async function observeCrop(){
  const crop=current.crop,begin=observing!==crop
  pending=true
  try{
   const result=await request(link,'discover',{crop,begin,stage:begin?1:current.stage})
   if(!root.isConnected||page!=='preview'||current.crop!==crop)return
   if(!result.ok){
    message=result.reason??'탐사 장소에서 다시 시작해 주세요.'
    if(!message.includes('조금 더'))observing=''
   }else if(begin){
    current=specimen(seedList.get(crop)!,1,path)
    observing=crop;message='단계를 눌러 마지막 모습까지 비교해 보세요.'
   }else{observing='';message='';reward()}
   render()
  }finally{pending=false}
 }
 root.onclick=e=>{
  const b=(e.target as Element).closest<HTMLButtonElement>('[data-n]')
  if(!b||pending||b.disabled)return
  const [key,arg]=b.dataset.n!.split(':')
  if(key==='return'){returnToPlot?.();return}
  if(key==='study'&&!sample){void observeCrop();return}
  if(key==='seeds'||key==='catalog'){
   shelf=key==='seeds';filter=-1;query='';savedScroll=0;open('catalog');return
  }
  if(key==='filter'){
   filter=+arg
   region.querySelectorAll<HTMLButtonElement>('.np-filters button').forEach(el=>el.setAttribute('aria-pressed',String(el===b)))
   results();return
  }
  if(key==='preview'){
   const c=seedList.get(arg)!
   current=specimen(c,1,0);open(key);return
  }
  if(key==='step'||key==='path'){
   const c=seedList.get(current.crop)!
   if(key==='path')path=+arg
   current=specimen(c,key==='step'?+arg:count(c),path)
   render();return
  }
  const spin=viewer?.adjust(key)
  const spinButton=region.querySelector<HTMLButtonElement>('[data-n="spin"]')
  if(spinButton)spinButton.setAttribute('aria-pressed',String(!!spin))
 }
 const stateKey=()=>JSON.stringify([student().enabled.life,study().seeds,student().me.field?.terrarium?.sharedPlants])
 let last=stateKey()
 render()
 return {back,sync(){
  const next=stateKey()
  if(next===last)return
  last=next
  if(pending)return
  if(page==='preview')render()
  else if(page==='catalog'){tabs();results()}
 },dispose(){
  ++turn
  controller.abort()
  root.onclick=null
  viewer?.dispose()
 }}
}
