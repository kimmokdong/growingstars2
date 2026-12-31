import {categories,items,esc,type Student} from './data'
import {cards,lookHint,type Look,type Tool} from './avatar/options'
import {studentCutout} from './avatar/portrait'
import {action} from './student-action'
import {battleLoot,ownsMemento,samplesFor} from './artworks'
import {itemArt,sticker,type Badge} from './student-art'
import {bagTools} from './field/hud'
import {boxHTML} from './field/bugs/view'
import {capacity as boxSize} from './field/shared/bugs'
import {cardIds} from './field/shared/lakeCards'
import {souvenirs} from './field/shared/finder'
import {capacity,litter,type Piece} from './field/shared/litter'

function outfit(s:Student,look:Look,tool:Tool){
 const hint=s.mode!=='free'?lookHint:s.me.activity?'활동을 마치면 옷을 갈아입을 수 있어요.':''
 const clothes=[cards.top[look.top],cards.bottom[look.bottom],cards.shoes[look.shoes],
  look.bag===3?'가방 없음':cards.bag[look.bag],look.weapon===2?'학용품 보관':cards.weapon[look.weapon]]
 return `<div class="s-fitting" data-tool="${tool}">
  <div class="s-runway"><img alt="내 모습" draggable="false" src="${studentCutout(look,tool)}"></div>
  <div class="s-fitting-actions">
   ${action('profile',esc(s.me.name),'student')+action('outfit','갈아입기','outfit','',hint?'disabled title="'+hint+'"':'')}
  </div>
  <div class="s-loadout"><p>${clothes.join(' · ')}</p>${hint?'<p>'+hint+'</p>':''}</div>
 </div>`
}
function mementos(s:Student){
 return `<div class="s-bag">${categories.map(k=>{
  const has=ownsMemento(s.me,k)
  const count=k==='explore'?Object.keys(s.me.photos).length:samplesFor(s.me,k).length
  return `<button class="${has?'owned':''}" data-pick="item:${k}">${itemArt(k)}
   <span>${items[k]}</span><small>${s.me.display===k?'전시 중':!has?'찾으러 가기':k==='life'?count+'종 보관':count>1?count+'개 보관':'보관 중'}</small></button>`
 }).join('')}</div>`
}
function cleanup(pieces:Piece[],town:boolean){
 return `<div class="s-clean-bag">${pieces.map(p=>{
  const name=litter.find(l=>l.id===p.kind)?.name??'쓰레기'
  return `<span>${itemArt('litter-'+p.kind)}${name}</span>`
 }).join('')}</div>${town?action('litter-route','분리함으로 가요','walk'):''}`
}
function patch(key:string,label:string,badge:Badge,count:string){
 return `<button data-pick="${key}">${sticker(badge)}<span>${label}<small>${count}</small></span></button>`
}
// 수집품이 많을 때는 지퍼 안의 도구 칸까지 펼쳐서 한 번에 비교한다.
export function openPocket(panel:HTMLElement,page:string){
 const pack=panel.querySelector<HTMLElement>('.s-pack')
 if(!pack)return
 const target=pack.querySelector<HTMLElement>('[data-pocket="'+page+'"]')
 const listing=pack.querySelector<HTMLElement>('.s-pouches')!
 const back=pack.querySelector<HTMLButtonElement>('.s-to-gear')!
 const show=!!target
 pack.dataset.show=show?page:''
 pack.querySelector<HTMLElement>('.s-gear')!.hidden=show
 back.hidden=!show
 for(const node of pack.querySelectorAll<HTMLElement>('[data-pocket]'))node.hidden=show&&node!==target
 for(const button of pack.querySelectorAll<HTMLButtonElement>('button[data-pick^="pocket:"]:not(.s-to-gear)')){
  button.setAttribute('aria-pressed',String(show&&button.dataset.pick==='pocket:'+page))
 }
 listing.scrollTop=0
 listing.parentElement!.scrollTop=0
}
// 안쪽 목록과 작은 화면에서 가방 전체를 내린 위치를 모두 기억한다.
export function pocketPosition(panel:HTMLElement){
 const pack=panel.querySelector<HTMLElement>('.s-pack')!
 return {
  page:pack.dataset.show??'',pick:panel.querySelector<HTMLElement>(':focus')?.dataset.pick,
  list:pack.querySelector('.s-pouches')!.scrollTop,lining:pack.querySelector('.s-pack-lining')!.scrollTop
 }
}
export function restorePocket(panel:HTMLElement,position?:ReturnType<typeof pocketPosition>,bugId?:string){
 const page=bugId?'bugs':position?.page
 if(page)openPocket(panel,page)
 if(position&&position.page===page){
  panel.querySelector('.s-pouches')!.scrollTop=position.list
  panel.querySelector('.s-pack-lining')!.scrollTop=position.lining
 }
 const key=bugId?'bug:'+bugId:position?.pick
 if(!key)return
 const choice=panel.querySelector<HTMLButtonElement>('button[data-pick="'+CSS.escape(key)+'"]:enabled')
 if(choice?.getClientRects().length){
  if(bugId)choice.scrollIntoView({block:'nearest'})
  return choice
 }
 // 놓아준 곤충은 원래 칸이 없어지므로 곤충통 단추에 초점을 둔다.
 if(bugId)return panel.querySelector<HTMLButtonElement>('[data-pick="pocket:bugs"]')
}
export function backpack(s:Student,look:Look,tool:Tool,town:boolean,active:boolean){
 const me=s.me,field=me.field,pieces=field?.litter?.bag??[]
 const owns=souvenirs.filter(v=>field?.finder?.items[v.id]).length
 const lake=s.persistent&&me.journal&&s.mode!=='recall'&&!active
 return `${outfit(s,look,tool)}
 <section class="s-pack">
  <div class="s-pack-lining">
   <div class="s-gear"><h3>내 도구 <small>${active||s.mode!=='free'?'지금은 확인만 가능':'하나 골라 봐!'}</small></h3>${bagTools(tool,active||s.mode!=='free',look.weapon,town)}</div>
   <button class="s-to-gear" data-pick="pocket:tools" hidden>${sticker('bag')} 도구로 돌아가기</button>
   <nav class="s-pockets" aria-label="가방 주머니">
    ${patch('pocket:gifts','기념품','gift',me.bag.filter(id=>ownsMemento(me,id)).length+' / '+categories.length)}
    ${patch('pocket:bugs','곤충통','jar',(field?.bugs?.box.length??0)+' / '+boxSize)}
    ${lake?patch('lake-album','엽서첩','album',(me.journal?.cards?.length??0)+' / '+cardIds.length):patch('album','탐험 기록','camera',Object.keys(me.photos).length+'장')}
    ${patch('treasures','보물 기록','chest',owns+' / '+souvenirs.length)}
   </nav>
   <div class="s-pouches">
    <div class="s-pouch" data-pocket="gifts">${mementos(s)}${battleLoot(me)}</div>
    ${pieces.length?`<div class="s-pouch" data-pocket="clean"><h3>주운 쓰레기 <small>${pieces.length} / ${capacity}</small></h3>${cleanup(pieces,town)}</div>`:''}
    <div class="s-pouch" data-pocket="bugs">${boxHTML(field?.bugs)}</div>
   </div>
  </div>
  <div class="s-pack-footer">
   ${s.persistent&&me.journal&&s.campus?action('seed-bag','텃밭 주머니','leaf'):''}
   ${pieces.length?patch('pocket:clean','쓰레기','sprout',pieces.length+' / '+capacity):''}
   ${action('home','내 자리로','home')}
  </div>
 </section>`
}
