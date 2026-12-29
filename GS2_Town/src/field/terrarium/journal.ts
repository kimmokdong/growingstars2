import type {BioCard,Zone} from './ecology.ts'
import type {Family} from '../shared/discovery.ts'
import {icon} from '../../icons.ts'
import {credits} from './meadowSources.ts'
import {fishCredits} from './fishSources.ts'
import {crops} from '../shared/crops.ts'

export type Chapter={family:Family;zones:Zone[]}
export const metric=(mm:number)=>mm>=1000?+(mm/1000).toFixed(3)+' m':mm>=10?+(mm/10).toFixed(2)+' cm':mm+' mm'

// 화면상의 렌더 배율과 무관하게, 같은 눈금 위에서 표본과 비교 대상을 표시한다.
export function scaleFor(mm:number){
 const [item,length]=mm<60?['클립',30] as const:mm<500?['연필',180] as const:['어린이 키',1400] as const
 const max=Math.max(length,mm)
 return {item,length,subject:mm/max*100,reference:length/max*100}
}
export function journal(panel:HTMLElement,chapters:Chapter[],jump:(zone:Zone,index:number)=>void,plants?:()=>void){
 const find=<E extends HTMLElement=HTMLElement>(s:string)=>panel.querySelector<E>(s)!
 const sheet=find('.bio-pages'),body=find('.bio-spreads'),detail=find('.bio-detail')
 const menu=find('[data-pick="book"] span'),tabs=find('.bio-tabs')
 const chosen=new Set<string>(),shared=new Set<string>()
 let chapter=chapters[0],current:BioCard
 const total=chapters.flatMap(c=>c.zones.flatMap(z=>z.cards))
 const fish=chapter.family==='물고기'
 const rows=Math.ceil(chapter.zones.flatMap(zone=>zone.cards).length/10)
 // 붕어와 금붕어는 각각 탐사할 수 있지만 서로 같은 종으로 집계한다.
 const distinct=(cards:BioCard[])=>fish?new Set(cards.map(c=>c.latin)).size:cards.length
 const search=document.createElement('input')
 {
  search.type='search'
  search.placeholder='이름 · 서식지 검색'
  search.setAttribute('aria-label',fish?'물고기 이름이나 서식지 검색':'곤충이나 식물의 이름과 서식지 검색')
  search.autocomplete='off'
  search.oninput=()=>{render();body.scrollTop=0}
  search.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing)body.querySelector('button')?.click()
  }
  const source=document.getElementById(fish?'portraits':'insect-portraits')?.textContent
  const url=source?'data:image/webp;base64,'+source:import.meta.env.BASE_URL+(fish?'fish/':'insects/')+'portraits.webp'
  sheet.style.setProperty('--portrait-height',rows*100+'%')
  sheet.style.setProperty('--portraits','url("'+url+'")')
 }
 function render(){
  const query=search.value.toLowerCase().replace(/\s/g,'')
  const matches=(c:BioCard,zone:Zone)=>!query||[c.name,c.latin,c.habitat,zone.name,c.id==='ray'?'노랑가오리':c.id==='piranha'?'검정피라냐':''].some(s=>s.toLowerCase().replace(/\s/g,'').includes(query))
  body.replaceChildren()
  const illustrated=chapter.family!=='식물'
  body.classList.toggle('portraits',illustrated)
  if(!tabs.children.length){
   for(const c of chapters){
   const a=document.createElement('button')
   a.textContent=plants&&c.family==='식물'?'반응 실험 18종':c.family+' '+distinct(c.zones.flatMap(z=>z.cards))+'종'
   a.setAttribute('aria-pressed',String(chapter===c))
   a.onclick=()=>{search.value='';chapter=c;render();body.scrollTop=0}
   tabs.append(a)
   }
   if(plants){
    const guide=document.createElement('button')
    guide.textContent='식물 '+crops.length+'종 · 씨앗'
    guide.dataset.guide='plants'
    guide.onclick=plants
    tabs.append(guide)
    search.placeholder='곤충 · 반응 실험 검색'
   }
   tabs.append(search)
  }
  chapters.forEach((c,i)=>tabs.children[i].setAttribute('aria-pressed',String(chapter===c)))
  for(const zone of chapter.zones){
   const line=document.createElement('div')
   const label=document.createElement('strong')
   label.textContent=zone.name
   line.append(label)
   zone.cards.forEach((card,i)=>{
    if(!matches(card,zone))return
    const b=document.createElement('button')
    b.dataset.species=card.id
    b.setAttribute('aria-pressed',String(current===card))
    b.textContent=card.name
    if(illustrated){
     const ordinal=total.indexOf(card)
     const portrait=document.createElement('i')
     portrait.style.backgroundPosition=(ordinal%10*100/9)+'% '+Math.floor(ordinal/10)*100/Math.max(1,rows-1)+'%'
     b.prepend(portrait)
    }
    if(chosen.has(card.name))b.insertAdjacentHTML('afterbegin',icon('star'))
    else if(shared.has(card.name))b.insertAdjacentHTML('afterbegin',icon('users'))
    b.onclick=()=>{close();jump(zone,i)}
    line.append(b)
   })
   if(line.childElementCount>1)body.append(line)
  }
  if(!body.childElementCount)body.textContent='검색 결과가 없어요. 다른 이름이나 서식지를 입력해 보세요.'
 }
 const main=plants?chapters.filter(c=>c.family==='곤충').flatMap(c=>c.zones.flatMap(z=>z.cards)):total
 function count(names:Set<string>){return distinct(main.filter(card=>names.has(card.name)))}
 function sync(own:string[],group:string[],grown:string[]=[],classPlants:string[]=[]){
  chosen.clear();shared.clear()
  own.forEach(k=>chosen.add(k));group.forEach(k=>shared.add(k))
  menu.textContent='생물도감 '+(count(chosen)+(plants?grown.length:0))+'/'+(distinct(main)+(plants?crops.length:0))
  find('.bio-class-count').textContent='우리 반 '+(count(shared)+(plants?classPlants.length:0))+'종 발견'
  if(!sheet.hidden)render()
 }
 function select(zone:Zone,card:BioCard,mm=card.sizeMm){
  current=card
  chapter=chapters.find(c=>c.zones.includes(zone))!
  find('.bio-habitat').textContent=zone.name
  const scale=scaleFor(mm)
  detail.innerHTML='<h3></h3><i></i><p></p><p></p><div class="bio-ruler"></div><small>표본 크기와 비교 예시예요. 관찰 화면은 종마다 배율이 달라요.</small><a target="_blank" rel="noopener noreferrer">참고 자료 ↗</a>'
  detail.querySelector('h3')!.textContent=card.name
  const example='example' in card&&card.example
  detail.querySelector('i')!.textContent=(example?'대표종　':'')+card.latin
  const p=detail.querySelectorAll('p')
  p[0].textContent=card.habitat;p[1].textContent=card.fact
  function bar(label:string,value:number,ratio:number){
   const el=document.createElement('div'),band=document.createElement('b')
   el.textContent=label+'  '+metric(value)
   band.style.width=ratio+'%'
   el.append(band)
   detail.querySelector('.bio-ruler')!.append(el)
  }
  const compare=document.createElement('details')
  compare.innerHTML='<summary>다른 생물과 비교</summary><div></div>'
  const label=document.createElement('span')
  const ruler=detail.querySelector('.bio-ruler')!
  ruler.after(label,compare)
  function measure(name:string,length:number){
   const max=Math.max(mm,length)
   ruler.replaceChildren()
   bar(card.measure,mm,100*mm/max)
   bar(name,length,100*length/max)
   const ratio=Math.max(length,mm)/Math.min(length,mm)
   label.textContent=ratio===1?'두 길이가 같아요.':(mm>length?'위':'아래')+'쪽이 약 '+(+ratio.toFixed(2)).toLocaleString('ko-KR')+'배 길어요.'
   compare.open=false
  }
  measure(scale.item,scale.length)
  for(const c of total){
   if(c===card)continue
   const choice=document.createElement('button')
   choice.textContent=c.name
   choice.onclick=()=>measure(c.name+' '+c.measure,c.sizeMm)
   compare.querySelector('div')!.append(choice)
  }
  const a=detail.querySelector('a')!
  if(/^https:\/\//.test(card.source))a.href=card.source
  else a.hidden=true
  const credit=(fish?fishCredits:credits).get(card.id)
  if(credit){
   const note=document.createElement('small')
   note.className='bio-source'
   note.textContent=(example?'비슷한 모형으로 대표종을 관찰해요. ':'')+'모형의 크기와 움직임을 관찰용으로 조정했어요.'
   const model=a.cloneNode(false) as HTMLAnchorElement,licence=a.cloneNode(false) as HTMLAnchorElement
   model.href=credit.url;model.textContent='3D 원본 · '+credit.artist+' ↗'
   licence.href='https://creativecommons.org/'+(credit.cc0?'publicdomain/zero/1.0/':'licenses/by/4.0/')
   licence.textContent=credit.cc0?'CC0':'CC BY 4.0'
   note.append(document.createElement('br'),model,' · ',licence)
   detail.append(note)
  }else if(fish){
   const note=document.createElement('small')
   note.className='bio-source'
   const pair=card.id==='sunny'||card.id==='goldfish'
   note.textContent=(pair?'붕어와 금붕어는 두 모습을 따로 관찰하고 한 종으로 세요. ':'')+'관찰용 3D 모형 · dogfooter (kArchive)'
   detail.append(note)
  }
 }
 function close(){
  const visible=!sheet.hidden||!detail.hidden
  sheet.hidden=detail.hidden=true
  if(visible)find('canvas').focus({preventScroll:true})
  return visible
 }
 function toggle(book:boolean){
  const opened=book?!sheet.hidden:!detail.hidden
  close()
  if(opened)return
  if(book){
   search.value=''
   render();sheet.hidden=false
   const active=find('button[data-species][aria-pressed=true]')
   if(!active){search.focus();return}
   active.focus({preventScroll:true})
   active.scrollIntoView({block:'nearest'})
  }else detail.hidden=false
 }
 return {sync,select,close,toggle,has:(name:string)=>chosen.has(name),get open(){return !sheet.hidden}}
}
