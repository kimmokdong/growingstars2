import {avatarAssets} from './avatar/catalog'
import {schoolAssets} from './school/catalog'
import {townAssets} from './town/catalog'
import {galleryAssets} from './gallery/catalog'
import {riverAssets} from './river/catalog'
import {creatureAssets} from './creatures/catalog'
import {activityAssets} from './activities/catalog'
import {Inspector,isDetail,release,type Sample,type Record3D,type Details} from './inspection'
import {icon} from './icons'
import './catalog.css'

const shelves:{name:string;key:string;list:Sample[]}[]=[
 {name:'학생',key:'student',list:avatarAssets},
 {name:'교실과 복도',key:'desk',list:schoolAssets},
 {name:'우리 동네',key:'map',list:townAssets},
 {name:'활동',key:'star',list:[...activityAssets,...creatureAssets,...riverAssets]},
 {name:'반 전시관',key:'album',list:galleryAssets}
]
const samples=shelves.flatMap(s=>s.list)
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById('c-'+id) as T
const esc=(x:string)=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const short=(s:string)=>s.replace('학생 · ','')
const f=(n:number)=>n.toLocaleString('ko-KR')
const tool=(id:string,title:string,i:string)=>`<button id="c-${id}" title="${title}" aria-label="${title}">${icon(i)}</button>`

function overview(info:Details,seen?:Record3D){
 const stats=[['삼각형',f(info.triangles)],['재질',info.materials],['텍스처',info.textures],['그리기',seen?seen.calls+'회':'재검사']]
 const source=info.source.includes('dogfooter')?'<a href="/licenses/nature.txt" target="_blank">'+esc(info.source)+'</a>':esc(info.source)
 const rows=[
  ['크기',info.size.map(n=>Number(n.toFixed(3))).join(' × ')+' m'],['원점',info.pivot+' · 위 +Y, 앞 +Z'],
  ['충돌',info.collision],['부착',info.attachment],['단순화',info.lod],
  ['재질',info.materialTypes.join(', ')],['용도',info.usage],['생성',info.module],
  ['제작',source],['사용 조건',esc(info.license)],['검사',seen?.status??'검수 기록 없음']
 ]
 return `<div class="c-cost">${stats.map(([label,num])=>`<div><small>${label}</small><strong>${num}</strong></div>`).join('')}</div>
 <div class="c-table">${rows.map(([label,val])=>`<span>${label}</span><div>${val}</div>`).join('')}</div>`
}

export async function start(){
 const app=document.querySelector<HTMLElement>('#app')!
 const url=new URL(location.href)
 await document.fonts.load('20px Jua','그로잉스타즈 에셋')
 if(url.searchParams.has('audit')){
   const target=document.createElement('canvas');app.append(target)
   const view=new Inspector(target,true)
   view.resize(252,218)
   Object.assign(window,{__catalog:{
     ids:samples.map(a=>a.id),
     inspect:async (id:string)=>{
      const a=samples.find(s=>s.id===id)!
      view.set(a,await a.create())
      return view.inspect()
     }
   }})
   return
 }
 app.innerHTML=`<div class="c-shell">
 <header><a href="/" class="c-mark" title="실행 도구로"><img width="40" height="40" src="/mark.svg" alt="그로잉스타즈 2"></a><div><small>그로잉스타즈 2</small><h1>3D 에셋 도감</h1></div>
 <nav id="c-nav">${[{name:'전체',key:'album',list:samples},...shelves].map(({name,key,list},n)=>`<button data-tab="${n-1}">${icon(key)}${name} <span>${list.length}</span></button>`).join('')}</nav>
 <a class="c-exit" href="/">${icon('back')}<span>실행 도구</span></a></header>
 <main><section class="c-drawer" aria-label="견본 목록">
  <div class="c-filter"><label>${icon('compass')}<input type="search" placeholder="이름이나 ID 검색" id="c-search" aria-label="이름이나 ID 검색"></label>
  <select id="c-type" aria-label="세부 종류"></select></div>
  <div id="c-total"></div><div id="c-list"></div></section>
 <section class="c-view" aria-label="모델 미리보기">
  <div class="c-title"><div><small id="c-group"></small><h2 id="c-name"></h2></div><div id="c-state"></div></div>
  <div class="c-stage" id="c-stage">
   <canvas tabindex="0" aria-label="모델 회전. 방향키 또는 드래그. 더하기 빼기로 확대와 축소" id="c-canvas"></canvas>
   <div id="c-loading" role="status">불러오는 중</div>
   <div class="c-switch">${tool('prev','이전 모델','back')}${tool('next','다음 모델','arrow')}</div>
   <div class="c-edge" id="c-legend" hidden><i></i> 원점 <i></i> 부착점</div>
  </div>
  <div class="c-controls">
    ${tool('rotate','자동 회전','play')}${tool('reset','기본 구도','revert')}<button id="c-whole">전신</button><button id="c-dim">규격</button>
    <div class="c-spacer"></div><span>드래그로 회전</span>
    <button id="c-less" aria-label="축소">−</button>${tool('more','확대','plus')}${tool('full','넓게 보기','expand')}
  </div>
  <div id="c-info"><p id="c-notes"></p><div id="c-description"></div></div>
 </section></main></div>`
 const shell=app.querySelector('.c-shell')!
 const canvas=$<HTMLCanvasElement>('canvas'),view=new Inspector(canvas)
 const search=$<HTMLInputElement>('search'),category=$<HTMLSelectElement>('type')
 const key=(v:string)=>v.toLocaleLowerCase('ko-KR').replace(/\s+/g,'')
 let section=-1,shown:Sample[]=samples,current=samples[0],request=0,turn=false,outline=false
 const catalog=await fetch('/catalog/index.json').then(r=>r.ok?r.json():[]).catch(()=>[]) as Record3D[]
 const records=new Map(catalog.map(x=>[x.id,x]))
 const updateSize=()=>view.resize($('stage').clientWidth,$('stage').clientHeight)
 const resize=new ResizeObserver(updateSize);resize.observe($('stage'))
 const mark=(scroll=false)=>{
   for(const el of $('list').querySelectorAll<HTMLElement>('[data-asset]')){
    const selected=el.dataset.asset===current.id
    el.setAttribute('aria-pressed',String(selected))
    if(selected&&scroll)el.scrollIntoView({block:'nearest'})
   }
 }
 async function display(item:Sample,scroll=false){
  const seq=++request;current=item
  mark(scroll)
  history.replaceState(null,'','#'+item.id)
  $('loading').hidden=false;$('loading').textContent='모델을 꺼내는 중'
  $('group').textContent=item.group+'   ·   '+item.id;$('name').textContent=item.name
  $('notes').textContent=item.notes.split(' · 4등신 공통 리그')[0]
  $('state').textContent='';$('description').replaceChildren()
  canvas.style.opacity='0'
  try{
    const model=await item.create()
    if(seq!==request){release(model);return}
    const info=view.set(item,model)
    const seen=records.get(item.id)
    const verified=!!seen&&seen.triangles===info.triangles&&seen.name===info.name&&seen.views?.length===4&&seen.views.every(n=>n>0)
    $('state').innerHTML=verified?icon('check')+'4방향 검수':'검수 전'
    $('state').classList.toggle('verified',verified)
    $('whole').hidden=!isDetail(item)
    $('description').innerHTML=overview(info,verified?seen:undefined)
    $('info').scrollTop=0
    $('loading').hidden=true;canvas.style.opacity='1'
    updateSize()
  }catch(e){
    console.error(e);$('loading').textContent='이 모델을 여는 중 문제가 생겼습니다.'
  }
 }
 function step(d:number){
  if(!shown.length)return
  const k=shown.indexOf(current);void display(shown[(k+d+shown.length)%shown.length],true)
 }
 const available=()=>section<0?samples:shelves[section].list
 function filter(auto=true){
  const q=key(search.value)
  shown=available().filter(a=>(!category.value||a.group===category.value)&&key(a.id+' '+a.group+' '+a.name+' '+a.notes).includes(q))
  $('total').textContent=shown.length+'개 견본   ·   '+shown.filter(a=>records.has(a.id)).length+'개 검수 기록'
  $('list').innerHTML=shown.map(a=>`<button data-asset="${a.id}"><figure>${records.has(a.id)?`<img decoding="async" loading="lazy" alt="" src="/catalog/${a.id}.webp">`:icon('album')}</figure><small>${short(a.group)}</small><b>${esc(a.name)}</b></button>`).join('')||'<p class="c-empty">일치하는 견본이 없습니다.</p>'
  $('list').scrollTop=0
  $('prev').toggleAttribute('disabled',shown.length<2);$('next').toggleAttribute('disabled',shown.length<2)
  if(auto&&shown.length&&!shown.includes(current))void display(shown[0])
  mark()
 }
 function tab(i:number,auto=true){
   section=i;search.value=''
   for(const b of $('nav').querySelectorAll<HTMLElement>('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.tab)===i))
   category.innerHTML='<option value="">모든 종류</option>'+[...new Set(available().map(a=>a.group))].map(g=>`<option value="${esc(g)}">${esc(short(g))}</option>`).join('')
   filter(auto)
 }
 $('nav').onclick=e=>{
  const t=(e.target as HTMLElement).closest<HTMLElement>('[data-tab]')
  if(t)tab(Number(t.dataset.tab))
 }
 $('list').onclick=e=>{
   const item=(e.target as HTMLElement).closest<HTMLElement>('[data-asset]')
   if(item)void display(samples.find(a=>a.id===item.dataset.asset)!)
 }
 category.onchange=search.oninput=()=>filter()
 $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1)
 $('more').onclick=()=>view.change(0,0,1.22);$('less').onclick=()=>view.change(0,0,1/1.22)
 $('reset').onclick=()=>view.reset();$('whole').onclick=()=>view.full()
 $('rotate').onclick=()=>{
   turn=!turn;view.rotate(turn);$('rotate').setAttribute('aria-pressed',String(turn))
   $('rotate').innerHTML=icon(turn?'pause':'play')
 }
 $('dim').onclick=()=>{
   outline=!outline;view.bounds(outline);$('dim').setAttribute('aria-pressed',String(outline));$('legend').hidden=!outline
 }
 $('full').onclick=()=>{
   const wide=shell.classList.toggle('c-wide')
   $('full').innerHTML=icon(wide?'minimize':'expand')
   $('full').title=wide?'목록 보기':'넓게 보기'
   $('full').setAttribute('aria-label',$('full').title)
 }
 let drag:{id:number;x:number;y:number}|undefined
 canvas.onpointerdown=e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=undefined}
 canvas.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return
   view.change((drag.x-e.clientX)*.012,(e.clientY-drag.y)*.012)
   drag.x=e.clientX;drag.y=e.clientY
 }
 canvas.onwheel=e=>{e.preventDefault();view.change(0,0,e.deltaY>0?.9:1.111)}
 window.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&shell.classList.contains('c-wide'))$('full').click()
   if(e.target!==canvas)return
   const responses:Record<string,()=>void>={
      ArrowLeft:()=>view.change(-.18,0),ArrowRight:()=>view.change(.18,0),
      ArrowUp:()=>view.change(0,.14),ArrowDown:()=>view.change(0,-.14),
      '+':()=>view.change(0,0,1.15),'-':()=>view.change(0,0,1/1.15),Home:()=>view.reset()
   }
   if(responses[e.key]){e.preventDefault();responses[e.key]()}
 })
 window.addEventListener('hashchange',()=>{
    const a=samples.find(v=>v.id===location.hash.slice(1))
    if(a){tab(-1,false);void display(a,true)}
 })
 tab(-1,false)
 await display(samples.find(a=>a.id===url.hash.slice(1))??samples[0],true)
}
