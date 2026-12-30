import type {Zone} from './ecology.ts'

// 한 풍경 안에서는 관찰 지점만 바꾼다. 도감의 표본 순서와 저장 키는 독립적이다.
type Place={id:string;name:string;hint:string;stops:string[]}
export const insectPlaces:Place[]=[
 {id:'meadow',name:'햇살 꽃밭',hint:'꽃잎과 풀잎 사이',stops:['4119ac29','242c1dd3','215c74ff','9b46e546','3630fcff','8b3a11d9','e6cf4080','ed5b0587']},
 {id:'oak',name:'참나무 숲',hint:'수액에서 낙엽 아래까지',stops:['b4edbf44','27c5c17d','07215be5','a2b49d21','b13a625c','b6bdf2f7','grove']},
 {id:'marsh',name:'갈대 연못',hint:'물 위와 물속의 작은 사냥꾼',stops:['64e742a4','fadf83bb']}
].map(place=>({...place,stops:place.stops.map(id=>id==='grove'?id:'meadow-ff-'+id)}))
export const fishPlaces:Place[]=[
 {id:'river',name:'맑은 시냇물',hint:'돌 사이로 흐르는 여울',stops:['stream','marine1','lagoon1']},
 {id:'lake',name:'고요한 연못',hint:'물풀과 연잎 그늘',stops:['wetland','ornamental','lagoon2']},
 {id:'jungle',name:'열대의 강',hint:'물에 잠긴 나무뿌리',stops:['amazon','lagoon4','lagoon5','lagoon6','lagoon7']},
 {id:'reef',name:'산호초',hint:'산호와 말미잘 사이',stops:['reef','lagoon8','lagoon9','marine10','lagoon11']},
 {id:'coast',name:'바위 해안',hint:'해조 숲에서 모래밭까지',stops:['marine9','lagoon10','marine7']},
 {id:'blue',name:'먼바다',hint:'큰 물결을 타는 무리',stops:['offshore','marine5','marine3']}
]
export function habitatMenu(panel:HTMLElement,water:boolean,zones:Zone[],go:(zone:Zone)=>void,has:(name:string)=>boolean,showClass:()=>void){
 const places=water?fishPlaces:insectPlaces
 const byId=new Map(zones.map(z=>[z.id,z]))
 const sheet=panel.querySelector<HTMLElement>('.bio-destinations')!
 const trigger=panel.querySelector<HTMLButtonElement>('[data-pick=places]')!
 const stop=panel.querySelector<HTMLSelectElement>('.bio-stop')!
 const title=panel.querySelector<HTMLElement>('.bio-habitat')!
 const selected=new Map<string,string>()
 const tried=places.map(p=>p.stops.flatMap(id=>byId.get(id)!.cards))
 const counts=tried.map(cards=>new Set(cards.map(c=>c.name)).size)
 sheet.innerHTML=`<header><strong>어디를 관찰할까요?</strong><button type="button" class="bio-skip">현재 풍경 보기</button></header>
  <div class="bio-trips">${places.map(p=>`<button type="button" data-place="${p.id}">
   <img alt="" src="${document.getElementById('place-'+p.id)?.textContent?'data:image/webp;base64,'+document.getElementById('place-'+p.id)!.textContent:import.meta.env.BASE_URL+'habitats/'+p.id+'.webp'}">
   <span><b>${p.name}</b><small>${p.hint}</small></span><em></em>
  </button>`).join('')}</div>
  <footer><button type="button" class="bio-class"></button><small>${water?'붕어와 금붕어는 각각 발견할 수 있어요.':'왼쪽 위에서 관찰 지점을 바꿀 수 있어요.'}</small></footer>`
 const shortcut=sheet.querySelector<HTMLButtonElement>('.bio-class')!
 const buttons=[...sheet.querySelectorAll<HTMLButtonElement>('[data-place]')]
 const canvas=panel.querySelector('canvas')!
 function close(){
  if(sheet.hidden)return false
  sheet.hidden=true;trigger.setAttribute('aria-expanded','false')
  canvas.focus({preventScroll:true})
  return true
 }
 function enter(zone:Zone){close();go(zone)}
 buttons.forEach((b,i)=>b.onclick=()=>{
  const p=places[i]
  enter(byId.get(selected.get(p.id)??p.stops[0])!)
 })
 shortcut.onclick=()=>{close();showClass()}
 sheet.querySelector<HTMLButtonElement>('.bio-skip')!.onclick=close
 stop.onchange=()=>enter(byId.get(stop.value)!)
 function select(zone:Zone){
  const place=places.find(p=>p.stops.includes(zone.id))
  stop.hidden=!place;title.hidden=!!place
  panel.dataset.place=place?.id??'garden'
  buttons.forEach(b=>b.setAttribute('aria-current',String(b.dataset.place===place?.id)))
  if(!place)return
  if(zone.id!=='grove')selected.set(place.id,zone.id)
  stop.replaceChildren(...place.stops.map((id,i)=>{
   const z=byId.get(id)!
   const option=new Option((i+1)+' · '+z.name,id)
   option.title=z.cards.map(c=>c.name).join(' / ')
   return option
  }))
  stop.value=zone.id
  stop.title=place.name+' · '+zone.name
 }
 function sync(shared:number){
  shortcut.textContent=water?'우리 반 수족관 · 공유 '+shared+'마리':'우리 반 유리장 · 기증 '+shared+'마리'
  sheet.querySelector('footer small')!.textContent=shared?water?'여러 물길의 물고기를 함께 보는 전시예요.':'별명을 골라 한 마리씩 따라가 보세요.':'아직 친구가 없어서 관찰용 생물을 보여 줘요.'
  buttons.forEach((b,i)=>{
   const n=new Set(tried[i].filter(c=>has(c.name)).map(c=>c.name)).size
   b.querySelector('em')!.textContent='발견 '+n+' / '+counts[i]+'종'
  })
 }
 function open(){
  sheet.hidden=false;trigger.setAttribute('aria-expanded','true')
  const current=buttons.find(b=>b.getAttribute('aria-current')==='true')??buttons[0]
  current.focus({preventScroll:true})
 }
 return {open,close,select,sync,get visible(){return !sheet.hidden}}
}
