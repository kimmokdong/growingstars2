import {type Student} from './data'
import {portrait} from './field/portrait.ts'
import {allFish,fishBy,fishName,waters,waterways} from './river/species'
import {creatureNames,type Kind} from './creatures'
import {openTrips} from './expeditions'
import {fullTown} from './town/map'
import {closedGoal,place} from './navigation'
import {action} from './student-view'
import {icon} from './icons'
import {bugArt} from './field/bugs/view.ts'
import {classic,guestKinds,species,type Collection,type Species} from './field/shared/bugs.ts'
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
 const book:Page[]=allFish.map(f=>{
   const log=me.catchBook[f.id]
   return {id:'fish-'+f.id,title:f.name,family:'fish',location:water+' · '+(f.waterway?waterways[f.waterway]:'동네 낚시 · '+fishName(f.id)),route:'fish',note:f.note,record:log?`관찰 ${log.count}회 · 가장 큰 친구 ${log.best} cm`:''}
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
 function entry(kind:Species){
  const info=species[kind],page=data?.book[kind]
  const count=data?.box.filter(b=>b.species===kind).length??0
  const marks=info.patterns.map((name,pattern)=>{
   const found=page?.patterns.includes(pattern)
   const key='bug-'+kind+'-'+pattern+'-'+(page?.best??info.mm)
   return found?'<button class="fb-seen" data-pick="specimen:'+key+'">'+bugArt({species:kind,pattern})+name+'</button>':
    '<span>□ '+name+'</span>'
  }).join('')
  const seen=(key:'rest'|'feed')=>page?.seen.includes(key)?'✓ ':'□ '
  return '<article><h3>'+(info.model?portrait('insects',info.portrait,info.name):'')+info.name+' <small>게임 속 모습 · '+info.place+'</small></h3>'+
   '<p>곤충통 '+count+'마리 · 최고 '+(page?.best?page.best+'mm':'아직 없어요')+' · 무늬 '+(page?.patterns.length??0)+'/4</p>'+
   '<div>'+marks+'</div>'+(info.model?'':'<p>'+seen('rest')+'쉬는 모습　'+seen('feed')+'먹이 먹는 모습</p>')+'<small>'+info.note+'</small></article>'
 }
 const groups=(['flowers','grass','oak','water'] as const).map(home=>{
  const keys=guestKinds(home)
  const where={flowers:'꽃밭',grass:'풀밭',oak:'참나무 · 새암에서는 수액 젤',water:'낚시 데크 물가'}[home]
  const tip={flowers:'교문 밖 산책길과 새암 시비길',grass:'산책길 꽃밭 남쪽과 새암 숲터',oak:s.persistent?'새암 숲터에서 E로 수액 젤을 놓아요.':'산책길의 참나무 줄기를 살펴봐요.',water:'낚시를 시작하기 전에 데크 끝에서 물가를 향해 서요.'}[home]
  return '<details class="fb-wild"><summary>'+where+'　'+keys.filter(k=>data?.book[k]?.count).length+' / '+keys.length+'</summary><p>'+tip+'</p>'+keys.map(entry).join('')+'</details>'
 })
 const n=Object.keys(species).filter(k=>data?.book[k as Species]?.count).length
 return '<div class="s-bug-book"><b>잠자리채로 잡은 곤충　'+n+' / '+Object.keys(species).length+'종</b><small>2 잠자리채 · Shift로 살금살금 다가가 J로 잡아요. 24초마다 두 종류씩 바뀌어요.</small>'+groups.join('')+classic.map(entry).join('')+'</div>'
}
function catchPages(list:Page[],s:Student){
 const render=(p:Page)=>{
  const f=fishBy(p.id.slice(5))
  const image=f.portrait===undefined?'<img src="/catalog/'+p.id+'.webp" alt="">':portrait('fish',f.portrait,f.name)
  return '<button data-pick="'+(p.record?'specimen:'+p.id:'go:fish')+'" '+(p.record||allowed(s,'fish','fish')?'':'disabled')+' class="'+(p.record?'fb-seen':'a-hidden')+'">'+image+
   '<span><strong>'+fishName(f.id)+'</strong><small>'+(p.record||'낚시터 길 찾기')+'</small></span>'+(p.record?'<i>3D '+icon('expand')+'</i>':icon('pin'))+'</button>'
 }
 return '<p>데크에서 낚시를 시작한 뒤 도감 물길을 골라요. 포인트와 미끼를 바꾸면 다른 물고기가 나타나요.</p>'+
  waters.map((group,i)=>{
   const rows=list.filter(p=>group.fish.some(f=>'fish-'+f.id===p.id))
   return '<details class="fb-wild" '+(i===0?'open':'')+'><summary>'+group.title+'　'+rows.filter(p=>p.record).length+' / '+rows.length+'</summary><div class="a-records">'+rows.map(render).join('')+'</div></details>'
  }).join('')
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
 const bugs=Object.keys(species) as Species[]
 const caught=bugs.filter(k=>s.me.field?.bugs?.book[k]?.count).length+allFish.filter(f=>s.me.catchBook[f.id]?.count).length
 return fieldStudy(s)+`<div class="fb-caption"><strong>${icon('book')} 내 관찰 수첩　${caught} / ${bugs.length+allFish.length}</strong><small>직접 잡은 곤충과 물고기를 한 번씩 세요.</small></div>`+
 groups.map(f=>{
  const list=all.filter(p=>p.family===f)
  if(f==='fish')return '<div class="a-heading"><h3>'+icon('fish')+' 물고기 낚시　'+list.filter(p=>p.record).length+' / '+list.length+'</h3></div>'+catchPages(list,s)
  return `${f==='life'?insectBook(s):''}<div class="a-heading"><h3>${icon(symbols[f])} ${f==='life'?'나비 장식':group[f]}　${list.filter(p=>p.record).length} / ${list.length}</h3></div>
  <div class="a-records">${list.map(p=>`<button data-pick="${p.record?'specimen:'+p.id:'go:'+p.route}" ${p.record||allowed(s,f,p.route)?'':'disabled'} class="${p.record?'fb-seen':'a-hidden'}">
   <img src="/catalog/${p.id}.webp" alt=""><span><strong>${p.record||f==='battle'?p.title:'아직 만나지 못했어요'}</strong><small>${p.record||p.location}</small></span>
   ${p.record?`<i>3D ${icon('expand')}</i>`:icon('pin')}</button>`).join('')}</div>`
 }).join('')+action('scenes','풍경 엽서도 보기','album')
}
export function detail(s:Student,id:string){
 const match=/^bug-([a-z0-9-]+)-([0-3])-(\d+)$/.exec(id)
 if(match&&Object.hasOwn(species,match[1])){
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
