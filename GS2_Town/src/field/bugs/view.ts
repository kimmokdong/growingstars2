import {specimenArt} from '../../student-art.ts'
import {action} from '../../student-action.ts'
import {capacity,habits,species,variant,type Bug,type Collection} from '../shared/bugs.ts'

import {portrait} from '../portrait.ts'

export function bugArt(b:Pick<Bug,'species'|'pattern'>){
 const info=species[b.species]
 if(!info.model)return specimenArt(variant(b))
 return portrait('insects',info.portrait,info.name,b.pattern)
}

export function bugChoices(b:Bug,donate:boolean){
 return '<div class="s-bug-actions">'+action('keepbug','가방에 두기','bag')+
  (donate?action('donatebug:'+b.id,'우리 반에 기증','star'):'')+action('releasebug:'+b.id,'놓아주기','leaf')+'</div>'
}

export function boxHTML(data?:Collection){
 const box=data?.box??[]
 return '<h3>곤충통 <small>'+box.length+' / '+capacity+'</small></h3>'+
  (box.length?'<div class="s-bug-box">'+box.map(b=>'<button data-pick="bug:'+b.id+'">'+bugArt(b)+'<span>'+species[b.species].name+'<small>'+species[b.species].patterns[b.pattern]+' · '+b.mm+'mm</small></span></button>').join('')+'</div>':
  '<p>잠자리채를 들고 곤충이 쉬는 곳에서 기다려요.</p>')
}

export function bugHTML(b:Bug,best:number,donate:boolean,desk:boolean,free:boolean){
 const info=species[b.species]
 return `<div class="fb-sheet"><div class="fb-object">
   <div class="fb-scene"><canvas tabindex="0" autofocus data-specimen="bug-${variant(b)}-${b.mm}" aria-label="${info.name} 모형"></canvas></div>
   <div class="fb-controls">${action('turn:-1','왼쪽','revert')+action('motion','움직임 보기','play')+action('turn:1','오른쪽','revert')}</div>
  </div><div class="fb-notes"><small>게임 속 모습 · ${b.place}</small><h3>${info.name}</h3>
   <div class="fb-log">${bugArt(b)} ${info.patterns[b.pattern]} · ${b.mm}mm　내 최고 ${best}mm</div>
   <p>${habits[b.habit]}<br>${info.note}</p>
   ${free?bugChoices(b,donate):''}
   ${desk?action('put:life:'+variant(b),'책상에 전시','desk','s-major'):action('home','내 책상으로 가기','home')}
   ${action('bag','곤충통으로','bag')}
  </div></div>`
}
