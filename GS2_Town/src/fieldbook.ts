import {type Student} from './data'
import {fishBook} from './river/species'
import {creatureNames,type Kind} from './creatures'
import {openTrips} from './expeditions'
import {fullTown} from './town/map'
import {closedGoal,place} from './navigation'
import {action} from './student-view'
import {icon} from './icons'
import {bugArt} from './field/bugs/view.ts'
import {species,type Collection,type Species} from './field/shared/bugs.ts'
import './fieldbook.css'
import {discoveryNames,speciesCount} from './field/shared/discovery.ts'
import {emptyStudy,plantsById,type Study} from './field/shared/study.ts'

type Family='life'|'battle'|'fish'
type Page={id:string;family:Family;title:string;location:string;route:string;note:string;record:string}
const group={life:'곤충',battle:'방해꾼',fish:'물고기'}
const symbols={life:'flower',battle:'shield',fish:'fish'}
const allowed=(s:Student,k:Family,route:string)=>s.mode==='free'&&!s.me.activity&&s.enabled[k]&&!closedGoal(s,route)
const hints:Record<Kind,string>={
 eraser:'통통 뛰기 전에 귀를 쫑긋 세워요. 동그란 표시 밖에서 착지하는 순간을 기다려요.',
 ink:'등에 멘 잉크병을 기울여 잉크를 뿜어요. 두 줄 사이에 안전한 길이 열려요.',
 ruler:'긴 꼬리에 난 눈금을 찾아보세요. 부채꼴이 보이면 꼬리가 닿기 전에 뒤로 빠져요.',
 clip:'집게를 마주칠 때는 옆으로 비켜요. 달려간 뒤에 잠시 멈춰요.',
 owl:'날개가 책장이에요. 커다란 고리가 다가오면 안쪽으로 들어가요.'
}
// 기록은 내 화면에서만 조회한다. 서버가 전달한 아이디는 정해진 모형과 연결할 때만 쓴다.
function pages(s:Student){
 const {me}=s
 const water=fullTown?closedGoal(s,'water')?'한빛 실개천':'한빛 실개천 · 소리천':'소리천 체험 데크'
 const book:Page[]=fishBook.map(f=>{
   const log=me.catchBook[f.id]
   return {id:'fish-'+f.id,title:f.name,family:'fish',location:water,route:'fish',note:f.note,record:log?`관찰 ${log.count}회 · 가장 큰 친구 ${log.best} cm`:''}
 })
 const insects=[
  ['햇살무늬 나비','꽃 위에 살짝 내려앉아 노란 날개를 천천히 펴고 접어요. 날개 끝에 어떤 무늬가 있나요?'],
  ['하늘빛 날개나비','짧게 날고 자주 쉬어요. 푸른 날개 가장자리에 있는 작은 점들을 세어 보세요.']
 ]
 // 현재는 꽃밭에서 별도 나비 활동을 시작하지 않는다. 기존 두 장식은 나비 채집 기록과 연결한다.
 const butterfly=s.persistent&&me.field?.bugs?.book?.butterfly?.count
 insects.forEach(([title,note],i)=>book.push({id:'action-butterfly-'+i,title,family:'life',location:place('life').name,route:'life',note,
  record:me.samples.life?.includes(String(i))?'꽃밭에서 관찰했어요':butterfly?'배추흰나비 채집 · 장식 모형':''}))
 book.push({id:'action-crumple',title:'구깃이',family:'battle',location:place('battle').name,route:'battle',note:'구겨진 종이 사이에 눈이 숨어 있어요. 종이가 불쑥 솟아오르기 전에 바닥의 표시를 살펴보세요.',record:me.samples.battle?.includes('battle')?'기본 도전 성공':''})
 const trips=openTrips()
 for(const k of Object.keys(creatureNames) as Kind[]){
   const fights=trips.filter(e=>e.foes.includes(k))
   if(!fights.length)continue
   const match=fights.find(e=>me.battleLog[e.id])??fights[0]
   const log=me.battleLog[match.id]
   // 기록은 보존하고, 같은 친구가 있는 다른 열린 도전으로 길을 안내한다.
   const site=closedGoal(s,match.id)?fights.find(e=>!closedGoal(s,e.id))??match:match
   book.push({id:'creature-'+k,title:creatureNames[k],family:'battle',location:place(site.id).name+(closedGoal(s,site.id)?' · 구역 닫힘':''),route:site.id,note:hints[k],record:log?`도전 성공 ${log.wins}회 · ${log.clean?'피해 없이 성공':'최고 '+log.fastest.toFixed(1)+'초'}`:''})
 }
 return book
}
function insectBook(s:Student){
 const data:Collection|undefined=s.me.field?.bugs
 return '<div class="s-bug-book">'+(Object.keys(species) as Species[]).map(kind=>{
  const info=species[kind],page=data?.book[kind]
  const count=data?.box.filter(b=>b.species===kind).length??0
  const marks=info.patterns.map((name,pattern)=>{
   const found=page?.patterns.includes(pattern)
   const key='bug-'+kind+'-'+pattern+'-'+(page?.best??info.mm)
   return found?'<button class="fb-seen" data-pick="specimen:'+key+'">'+bugArt({species:kind,pattern})+name+'</button>':
    '<span>□ '+name+'</span>'
  }).join('')
  const seen=(key:'rest'|'feed')=>page?.seen.includes(key)?'✓ ':'□ '
  return '<article><h3>'+info.name+' <small>게임 속 모습 · '+info.place+'</small></h3>'+
   '<p>곤충통 '+count+'마리 · 최고 '+(page?.best?page.best+'mm':'아직 없어요')+' · 무늬 '+(page?.patterns.length??0)+'/4</p>'+
   '<div>'+marks+'</div><p>'+seen('rest')+'쉬는 모습　'+seen('feed')+'먹이 먹는 모습</p><small>'+info.note+'</small></article>'
 }).join('')+'</div>'
}
function fieldStudy(s:Student){
 if(!s.persistent)return ''
 const data=s.me.field?.terrarium,study:Study=data?.study??emptyStudy()
 const insects=speciesCount(data?.found??[],'곤충'),fish=speciesCount(data?.found??[],'물고기')
 const maxInsects=speciesCount(discoveryNames.곤충,'곤충'),maxFish=speciesCount(discoveryNames.물고기,'물고기')
 const seeds=study.seeds.map(id=>plantsById.get(id)?.name).join(' · ')
 const can=s.mode==='free'&&!s.me.activity
 return `<section class="fb-study"><h3>${icon('leaf')} 생물도감　${insects+fish+study.plants.length} / ${maxInsects+maxFish+plantsById.size}종</h3>
 <div><b>곤충 ${insects}/${maxInsects}</b><b>물고기 ${fish}/${maxFish}</b><b>식물 ${study.plants.length}/${plantsById.size}</b></div>
 <p>야외 탐사 기록　곤충 ${speciesCount(study.field,'곤충')}종 · 물고기 ${speciesCount(study.field,'물고기')}종</p>
 <p>교실 테라리움이나 야외에서 E → 생물도감 → 식물 89종을 열어 보세요. 여러 활동이 겹치면 Tab으로 바꿔요.</p>
 <details><summary>내 씨앗 ${study.seeds.length}개 · 야외에서 찾은 생물</summary><p>보유 씨앗　${seeds||'성장 모습을 비교하고 씨앗을 받아요.'}</p><p>현장 기록　${study.field.join(' · ')||'아직 없어요.'}</p></details>
 <div>${action('go:garden','정원 탐사','pin','',can&&s.enabled.life?'':'disabled')+action('go:fish','물속 탐사','fish','',can&&s.enabled.fish?'':'disabled')+action('school-plot','학교 텃밭','leaf','',can&&s.enabled.life?'':'disabled')}</div></section>`
}
export function journal(s:Student){
 const all=pages(s)
 const groups:Family[]=['fish','life','battle']
 return fieldStudy(s)+`<div class="fb-caption"><strong>${icon('book')} 내 관찰 수첩　${all.filter(p=>p.record).length} / ${all.length}</strong><small>만난 친구는 돌려 보고, 빈칸을 누르면 길을 찾아요.</small></div>`+
 groups.map(f=>{
  const list=all.filter(p=>p.family===f)
  return `<div class="a-heading"><h3>${icon(symbols[f])} ${group[f]}　${list.filter(p=>p.record).length} / ${list.length}</h3></div>${f==='life'?insectBook(s):''}
  <div class="a-records">${list.map(p=>`<button data-pick="${p.record?'specimen:'+p.id:'go:'+p.route}" ${p.record||allowed(s,f,p.route)?'':'disabled'} class="${p.record?'fb-seen':'a-hidden'}">
   <img src="/catalog/${p.id}.webp" alt=""><span><strong>${p.record||f==='battle'?p.title:'아직 만나지 못했어요'}</strong><small>${p.record||p.location}</small></span>
   ${p.record?`<i>3D ${icon('expand')}</i>`:icon('pin')}</button>`).join('')}</div>`
 }).join('')+action('scenes','풍경 엽서도 보기','album')
}
export function detail(s:Student,id:string){
 const match=/^bug-(butterfly|hopper|stag)-([0-3])-(\d+)$/.exec(id)
 if(match){
  const kind=match[1] as Species,pattern=Number(match[2]),info=species[kind]
  const page=s.me.field?.bugs?.book[kind]
  if(!page?.patterns.includes(pattern))return
  return `<div class="fb-sheet"><div class="fb-object">
   <div class="fb-scene"><canvas tabindex="0" autofocus data-specimen="${id}" aria-label="${info.name} 모형"></canvas></div>
   <div class="fb-controls">${action('turn:-1','왼쪽','revert')+action('motion','움직임 보기','play')+action('turn:1','오른쪽','revert')}</div>
   </div><div class="fb-notes"><small>게임 속 모습 · ${info.place}</small><h3>${info.name}</h3>
   <p>${info.note}</p><div class="fb-log">${bugArt({species:kind,pattern})} ${info.patterns[pattern]} · 내 최고 ${page.best}mm</div>
   ${action('backbook','목록','book')}</div></div>`
 }
 const entries=pages(s).filter(p=>p.record)
 const n=entries.length,i=entries.findIndex(p=>p.id===id)
 if(i<0)return
 const p=entries[i]
 const step=(d:number)=>n<2?'':`<button data-pick="specimen:${entries[(i+d+n)%n].id}" aria-label="${d<0?'이전':'다음'} 친구">${icon(d<0?'back':'arrow')}</button>`
 return `<div class="fb-sheet">
  <div class="fb-object">
   <div class="fb-scene"><canvas tabindex="0" autofocus data-specimen="${p.id}" aria-label="${p.title} 모형. 좌우 방향키로 회전, 스페이스로 움직임, 홈으로 처음 각도"></canvas></div>
   <div class="fb-controls">
    <button data-pick="turn:-1" aria-label="왼쪽으로 돌리기">${icon('revert')}</button>
    <button data-pick="motion">${icon('play')} 움직임 보기</button>
    <button data-pick="turn:1" aria-label="오른쪽으로 돌리기">${icon('revert')}</button>
   </div>
  </div>
  <div class="fb-notes">
   <div class="fb-index">${step(-1)}<span>${group[p.family]}　·　${i+1} / ${n}</span>${step(1)}</div>
   <h3>${p.title}</h3>
   <div class="fb-place">${icon('pin')} ${p.location}</div>
   <p>${p.note}</p>
   <div class="fb-log">${icon('check')} ${p.record}</div>
   <div class="fb-links">${action('backbook','목록','book')+action('go:'+p.route,'다시 찾기','compass','s-major',allowed(s,p.family,p.route)?'':'disabled')}</div>
  </div>
 </div>
 <small class="fb-help">${icon('swap')} 드래그 또는 ← → 로 회전　·　Space 움직임　·　Esc 목록</small>`
}
