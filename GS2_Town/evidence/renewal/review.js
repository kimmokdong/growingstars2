// 서버를 띄우지 않아도 캡처와 비교 손잡이를 쓸 수 있다.
const $=selector=>document.querySelector(selector)
const tabs=[...document.querySelectorAll('.tab')],strips=[...document.querySelectorAll('.strip')]
const stage=$('#stage'),picture=$('#chosen'),original=$('#before'),slide=$('#slide')
const film=$('#film'),tour=$('#tour'),watch=$('#watch')
const dialog=$('#zoom'),big=$('#big'),jump=$('.jump'),stored=[]
const links={
  face:['얼굴 12장면 더 보기','../face-refine/compare.html'],
  editor:['지도에서 건물 선택하기','../../../그로잉스타즈2_건물지도.html'],
  field:['학생으로 플레이하기','http://127.0.0.1:5302/student'],
  class:['교실 TV 열기','http://127.0.0.1:5302/tv'],
  street:['간판 편집 지도 열기','../../../그로잉스타즈2_건물지도.html'],
}
let topic=0,index=0
const format=n=>String(n).padStart(2,'0')
function reveal(){
  stage.style.setProperty('--reveal',slide.value+'%')
  slide.setAttribute('aria-valuetext','변경 전 '+slide.value+'%, 현재 '+(100-slide.value)+'%')
}
function ensure(view,button){
  const left=button.offsetLeft-view.offsetLeft,dx=left+(button.clientWidth-view.clientWidth)/2
  view.scrollTo({left:dx,behavior:'instant'})
}
function fullImage(){
  $('#bigTitle').textContent=picture.alt
  big.src=picture.src;big.alt=picture.alt
  $('#original').href=picture.src
}
function pairing(duo){
  stage.classList.toggle('duo',duo)
  $('#pair').setAttribute('aria-pressed',String(duo))
  $('#split').setAttribute('aria-pressed',String(!duo))
  $('.hint').hidden=slide.disabled=duo||stage.classList.contains('single')
}
$('#pair').onclick=()=>pairing(true)
$('#split').onclick=()=>pairing(false)
function show(next){
  const strip=strips[topic],shots=[...strip.children]
  index=(next+shots.length)%shots.length
  stored[topic]=index
  shots.forEach((q,i)=>q.setAttribute('aria-pressed',String(i===index)))
  const item=shots[index],d=item.dataset,title=item.querySelector('span').textContent
  $('#heading').textContent=title
  $('#type').textContent=d.kind
  $('#seq').textContent=format(index+1)+' / '+format(shots.length)
  $('#note').textContent=d.note
  picture.src=item.querySelector('img').dataset.full
  picture.alt=title
  if(d.src){original.src=d.src;original.alt=title+' 변경 전'}
  else{original.removeAttribute('src');original.alt=''}
  stage.classList.toggle('single',!d.src)
  stage.classList.toggle('portrait',strip.id==='face'&&index<4)
  const pair=!!d.src&&strip.id==='face'
  $('.switch').hidden=!pair
  pairing(pair&&window.innerWidth>570)
  slide.value=strip.id==='face'?(window.innerWidth<=570?24:38):38
  reveal()
  const link=links[strip.id]
  jump.hidden=!link
  if(link){jump.textContent=link[0]+' ↗';jump.href=link[1]}
  if(dialog.open)fullImage()
  ensure(strip,item)
  const hash='#'+strip.id+'-'+(index+1)
  if(location.hash!==hash)history.replaceState(null,'',hash)
}
function select(id,pos=stored[id]||0){
  tabs.forEach((t,i)=>{
    t.setAttribute('aria-pressed',String(i===id))
    strips[i].hidden=i!==id
  })
  topic=id
  ensure($('nav'),tabs[id])
  show(pos)
}
function fromUrl(){
  const [id,n]=location.hash.slice(1).split('-')
  const selected=strips.findIndex(s=>s.id===id)
  select(Math.max(selected,0),Math.max(0,Number.parseInt(n,10)-1||0))
}
strips.forEach((strip,i)=>{
  tabs[i].onclick=()=>select(i)
  ;[...strip.children].forEach((b,j)=>b.onclick=()=>show(j))
})
slide.addEventListener('input',reveal)
document.querySelectorAll('[data-move]').forEach(button=>button.onclick=()=>show(index+Number(button.dataset.move)))
$('.enlarge').onclick=()=>{fullImage();dialog.showModal()}
$('#close').onclick=()=>dialog.close()
dialog.addEventListener('close',()=>big.removeAttribute('src'))
dialog.addEventListener('click',e=>{if(e.target.classList.contains('light'))dialog.close()})
document.addEventListener('keydown',e=>{
  if(film.open||e.altKey||e.ctrlKey||e.metaKey||e.target===slide||!['ArrowRight','ArrowLeft'].includes(e.key))return
  e.preventDefault()
  const d=e.key==='ArrowRight'?1:-1
  if(e.target.classList.contains('tab')){
    select((topic+d+tabs.length)%tabs.length)
    tabs[topic].focus({preventScroll:true})
  }else{
    const ir=e.target.classList.contains('shot')
    show(index+d)
    if(ir)strips[topic].children[index].focus({preventScroll:true})
  }
})
for(const el of [stage,big]){
  let previous
  el.addEventListener('touchstart',e=>{
    previous=e.touches.length===1&&e.target!==slide?e.touches[0]:null
  },{passive:true})
  el.addEventListener('touchend',e=>{
    if(!previous||!e.changedTouches[0])return
    const dx=e.changedTouches[0].clientX-previous.clientX
    const dy=e.changedTouches[0].clientY-previous.clientY
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)show(index+(dx<0?1:-1))
    previous=null
  },{passive:true})
}
// 파일을 직접 여는 경우에도 다른 서버 없이 첫 재생 때만 영상을 읽는다.
const chapters=[...document.querySelectorAll('.chapters button')]
watch.addEventListener('click',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
 e.preventDefault()
 if(!tour.hasAttribute('src'))tour.src=watch.href
 film.showModal()
 tour.play().catch(()=>{})
})
$('#endFilm').onclick=()=>film.close()
film.addEventListener('click',e=>{if(e.target.classList.contains('light'))film.close()})
film.addEventListener('close',()=>tour.pause())
const cue=()=>{
 const active=chapters.findLast(button=>Number(button.dataset.time)<=tour.currentTime+.01)
 for(const b of chapters)b.setAttribute('aria-current',String(active===b))
}
tour.addEventListener('timeupdate',cue)
tour.addEventListener('seeked',cue)
for(const button of chapters)button.onclick=()=>{
 tour.currentTime=Number(button.dataset.time)
 cue()
 tour.play().catch(()=>{})
}
cue()
window.addEventListener('hashchange',fromUrl)
fromUrl()
