import {type Item,type Student,activities,items} from './data'
import {type GallerySpot,exhibits,labels} from './gallery/layout'
import {picture,icon} from './icons'
import {action} from './student-view'
import {pieceInfo,finderCaption} from './artworks'

const questions:Record<Item,string>={
 life:'가까이에서 곤충의 등과 다리, 더듬이를 살펴봐요.',
 fish:'몸이 긴 물고기와 둥근 물고기는 꼬리를 어떻게 움직이나요?',
 explore:'사진 속에 담긴 장소를 무엇으로 알아볼 수 있나요? 친구에게 단서를 하나 내 보세요.',
 quest:'공책 위 발판을 지나 세 곳에 불을 켰어요. 가장 어려웠던 구간을 떠올려 보세요.',
 battle:'자주 쓰는 학용품이 어떻게 변신했을까요? 방해꾼의 몸에서 단서를 찾아봐요.'
}
export function directory(s:Student,selected:string){
 return `<p>가까이 가서 작품을 살펴보세요. 마음에 드는 곳을 고르면 가는 길이 보여요.</p>
  <div class="g-directory">${exhibits.map(id=>{
    const count=s.shares.filter(e=>e.item===id).length
    return `<button data-pick="go:${id}" aria-pressed="${selected===id}">${picture(id)}<strong>${labels[id]}</strong><small>${count?count+'점':'기다리는 중'}</small>${icon(selected===id?'check':'arrow')}</button>`
  }).join('')}</div>
  <div class="s-grid">${action('go:exit','나가는 곳','door')+action('close','둘러보기','compass','s-major')}</div>`
}
export function labelCard(s:Student,p:GallerySpot){
 const k=p.id
 if(k==='exit')return ''
 const shared=s.shares.filter(r=>r.item===k)
 const works=shared.map(r=>`<h3>${pieceInfo(r).name}</h3><small>${finderCaption(r.by)}</small>`).join('')
 const title=shared.length?`<div class="g-caption"><small>우리 반이 공유한 작품 · ${shared.length}점</small>${works}</div>
 <p>${questions[k]}</p>`:
 `<div class="g-caption"><small>첫 작품을 기다려요</small><h3>${items[k]}</h3></div>
 <p>동네에서 ‘${activities[k]}’을 마친 뒤 내 책상에 기념품을 올리고 ‘반에 공유’를 눌러 보세요.</p>`
 const next=exhibits[(exhibits.indexOf(k)+1)%exhibits.length]
 return title+action('close','계속 둘러보기','compass','s-major')+
   action('go:'+next,'다음 전시 · '+labels[next],'arrow')
}
export function library(s:Student){
 return `<div class="g-caption"><small>발견한 풍경 · 덕이도서관</small><h3>우리 반의 작은 전시관</h3></div>
 <p>책 모양 조형물에서 게임 속 전시관으로 들어갈 수 있어요. 교실 전시대에서도 만날 수 있어요.</p>
 ${action('visit','반 전시관에 들어가기','album','s-major')}
 ${s.enabled.explore?action('begin:explore:P9','다시 촬영','camera'):''}
 ${action('close','산책 계속하기','compass')}`
}
