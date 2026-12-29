import {lakeTrail,lakeViews} from './lakePlan'
import type {Point} from './map'

// 검수판에서만 한 탭의 산책 기록을 보관한다. 학생의 사진 도감과 학급 저장 데이터에는 쓰지 않는다.
export function closestLake(p:Point){
 if(p.z> -1060||p.z< -1750)return -1
 return lakeTrail.findIndex(([id],i)=>{
  const [,x,z]=lakeViews[id]
  return Math.hypot(p.x-x,p.z-z)<[40,32,29,22,34,28][i]
 })
}
export function lakePoint(i:number){
 const [,x,z]=lakeViews[lakeTrail[i][0]]
 return {x,z}
}
export function lakeWalk(strip:HTMLElement,jump:(p:Point)=>boolean){
 const query=new URLSearchParams(location.search),key='gs2.lake.walk.'+[query.get('room'),query.get('who')].join('.')
 const seen=new Set<string>()
 try{
  for(const [id] of lakeTrail)if(sessionStorage.getItem(key)?.split(',').includes(id))seen.add(id)
 }catch{}
 const book=document.createElement('section')
 book.className='lake-pass'
 book.hidden=true
 book.innerHTML='<div><b></b><span></span></div><p></p><button type="button"></button>'
 const info=book.querySelector('b')!,count=book.querySelector('span')!,hint=book.querySelector('p')!,btn=book.querySelector('button')!
 count.setAttribute('aria-live','polite')
 strip.append(book)
 let site=-1
 const show=()=>{
  if(site<0){book.hidden=true;return}
  const [id,name,note]=lakeTrail[site],done=seen.has(id)
  book.hidden=false
  info.textContent=name
  count.textContent=seen.size===lakeTrail.length?'여섯 곳 완주!':'산책 도장  '+seen.size+' / '+lakeTrail.length
  hint.textContent=note
  const next=lakeTrail.map((_,i)=>(site+i+1)%lakeTrail.length).find(i=>!seen.has(lakeTrail[i][0]))
  btn.disabled=next===undefined
  btn.textContent=next===undefined?'호수공원 산책 완료 ✓':done?'다음 장소 · '+lakeTrail[next][1]+' →':'도장 찍기'
  btn.onclick=()=>{
   btn.blur()
   if(next===undefined||site<0)return
   if(!done){
    seen.add(id)
    try{sessionStorage.setItem(key,[...seen].join(','))}catch{}
   }else if(jump(lakePoint(next)))site=next
   show()
  }
 }
 return (p:Point)=>{
  const current=closestLake(p)
  if(site!==current){site=current;show()}
 }
}
