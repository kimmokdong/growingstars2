import {fullTown,starsRoom} from './town/map'
import {battleLoot,choicesForDesk,collectedHTML,fromDesk,ownsMemento,pieceInfo,workCaption} from './artworks'
import {icon} from './icons'
import {online,demo,demoNote,className,esc,items,names,activities,labels,zones,categories,clock,type Student,type Item} from './data'
import {itemArt,specimenArt,sticker,toolArt} from './student-art'
import {place,observationNotes,explorePlaces,closedGoal,type Travel} from './navigation'
import type {Prize} from './game'
import {action} from './student-action.ts'
import {lookHint} from './avatar/options'
import {souvenirs,type Book} from './field/shared/finder.ts'
import {deskSummary} from './deskEditor.ts'
import './deskEditor.css'
export function introHTML(s:Student){
 return `<div class="s-title-shade"></div>
 <section id="s-cover">
  <div class="s-lockup">
   <div class="s-logo">${sticker('charm')}${className} <span>·</span> 운정초</div>
   <h1><span>그로잉</span><br>스타즈 <em>2</em></h1>
   <div class="s-entry">
    ${online?`<button data-pick="${s.me.look?'continue':'first'}" class="s-major">${icon('student')} ${s.me.look?'이어하기':'처음 등교'} ${icon('arrow')}</button>`:`<button data-pick="first" class="s-major">${icon('student')} 처음 등교 ${icon('arrow')}</button>
    <button data-pick="continue">${icon('play')} ${s.me.field?.tag?.joined?'경기로 돌아가기':'이어하기'}</button>`}
   </div>
   ${online?`<div class="s-account"><small>${esc(s.me.name)}</small><button data-pick="logout">로그아웃</button></div>`:
    `<small>${demo?'체험용 학급 · ':s.persistent?'':'가상 학급 · '}${esc(s.me.name)}${demo?'<br>'+demoNote+' <a href="/?login=1">아이디 바꾸기</a>':''}</small>`}
  </div>
  <div class="s-caption">${icon('star')}<span>오늘의 나, 내일의 우리</span></div>
 </section>`
}
export const hotkey=(key:string)=>`<kbd>${key}</kbd>`
export {action}
export const hudHTML=(s:Student)=>`
 <div id="s-top-left">
  <button id="s-profile" data-action="profile" aria-label="학생증 열기 P" title="학생증 P"><span id="s-portrait"></span><span class="s-profile-charm">${sticker('charm')}</span><span class="s-id"><span><strong id="s-name"></strong><i id="s-level">Lv. ${s.me.journal?.level??1}</i></span><span class="s-life"><i id="s-health"></i><b id="s-hp">100 / 100</b></span></span></button>
  <div class="s-loc"><span id="s-zone"></span><span id="s-time"></span></div>
  <button id="s-receipt" type="button" aria-live="polite" title="방금 얻은 기록 보기 R" hidden></button>
 </div>
 <div id="s-top-right">
  <button id="s-home" data-action="home" aria-label="내 자리로" title="내 자리로">${sticker('desk')}<span>내 자리로</span></button>
  <button data-action="map" title="길 찾기 M" aria-label="길 찾기">${sticker('map')}<small>M</small></button>
  <button data-action="bag" title="가방 B" aria-label="가방">${sticker('bag')}<small>B</small></button>
  <button id="s-greet" data-action="greet" title="인사하기 G" aria-label="인사하기">${sticker('wave')}<small>G</small></button>
  <button data-action="menu" title="메뉴 Esc" aria-label="메뉴">${icon('menu')}</button>
 </div>
 <div id="s-radar">
  <button id="s-minimap" data-action="map" aria-label="동네 지도 열기" hidden><canvas id="s-mini" width="252" height="252"></canvas><span>북</span><div id="s-distance"></div></button>
  <div id="s-views" role="group" aria-label="동네 시점" hidden>
   <button id="s-north" aria-pressed="false" title="화면 위쪽을 북쪽으로 맞추기">북쪽 ↑</button>
   <button id="s-quarter" aria-pressed="false" title="기존 대각선 시점으로 보기">쿼터뷰</button>
  </div>
 </div>
 <div id="s-world-text"></div>
  <div id="s-closed" class="s-hello self" role="status" hidden></div>
 <div id="s-location" hidden></div>
 <div id="s-schoolnote" hidden></div>
 <div id="s-spotmark" hidden></div>
 <div id="s-hint" hidden></div>
 <div id="s-alert" hidden></div>
 <div id="s-helpbox">
  <div id="s-route" hidden>
   <button data-action="map" id="s-where"></button><button data-press="follow" id="s-follow">${icon('walk')}<span>길 따라 걷기</span>${hotkey('Space')}<small>꾹</small></button>
  </div>
  <div id="s-stick" aria-label="이동 스틱"><span id="s-knob"></span></div>
  <span id="s-keys">${hotkey('WASD')} 이동　${hotkey('Shift')} 천천히</span>
 </div>
 <div class="s-action-area">
  <div id="s-abilities" hidden>${[['attack','공격','J'],['dodge','회피','K'],['skill','비법','U'],['skill2','로켓','I']].map(([key,name,k])=>`<button data-press="${key}" aria-label="${name}" id="s-${key}">${key==='attack'?toolArt('weapon',s.me.look?.weapon):key==='dodge'?sticker('shoes'):specimenArt(key)}${hotkey(k)}<span>${name}</span><i hidden></i></button>`).join('')}</div>
  <button id="s-interact" data-press="interact" title="상호작용 E" hidden></button>
 </div>
 <button id="s-stop" data-action="cancel" hidden>${icon('close')} 활동 그만하기</button>
 <div id="s-credit" hidden>© OpenStreetMap contributors · 게임용 재구성</div>
 <div id="s-crowd" hidden>24명 그래픽 부하 확인</div>
 <div id="s-flash"></div>`
export function menuHTML(active:boolean,canGreet:boolean){
 const link=(id:string,name:string,art:string,key:string)=>
  action(id,name+hotkey(key),art,'',`data-hotkey="${key.length===1?'Key'+key:key}" aria-keyshortcuts="${key}"`)
 return `<div class="s-grid">
 ${link('bag','가방 열기','bag','B')+link('profile','내 학생증','student','P')+link('map','길 찾기','map','M')}
 ${link('home','내 자리로','home','Home')+action('help','조작 방법','keyboard')+(canGreet?link('greet','인사하기','wave','G'):'')}
 </div>${active?action('cancel','활동 그만하기','close','s-warn'):''}${action('close','계속하기','play','s-major')}`
}
export function controlsHTML(){
 return `<div class="s-guide">${[['WASD · 방향키','화면 방향으로 이동'],['Shift','천천히 걷기'],['Space','누르는 동안 길 따라 걷기'],['E','상호작용 · 채집 · 도구 사용'],['M','길 찾기 · 목적지 변경'],['1 · 2 · 3 · 4','학용품 · 잠자리채 · 보물 탐지기 · 돋보기'],['J','손에 든 도구 쓰기'],['K · U · I','회피 · 첫 번째 비법 · 두 번째 비법'],['Tab','다른 대상 고르기'],['R','기록이나 카드 자세히 보기'],['B · P','가방 · 학생증'],['G','친구에게 인사하기'],['Home','내 자리로'],['Esc','메뉴 · 뒤로']].map(([k,msg])=>`<div>${hotkey(k)}<span>${msg}</span></div>`).join('')}</div><p>태블릿은 왼쪽 스틱으로 움직이며 오른쪽 버튼을 눌러요. 같은 도구를 한 번 더 고르면 학용품으로 돌아와요. 잠자리채를 들고 살금살금 걸어 봐요. 활동 장소를 벗어나면 다시 산책할 수 있어요.</p>${action('close','확인','check','s-major')}`
}
export function roleHTML(s:Student){
 return `<div class="s-role"><div>오늘의 역할 ${s.persistent?'':'<em>예시</em>'} <i>${s.me.checked?'확인 완료':'확인 전'}</i></div><strong>${esc(s.me.role)}</strong></div>`
}
export function boardHTML(s:Student){
 return `<div class="s-board">${esc(s.board)}</div>${roleHTML(s)}${action('campus','오늘의 교실','book','s-major')}<div class="s-open">${categories.map(k=>`<div class="${s.enabled[k]?'':'locked'}">${itemArt(k)}${labels[k]}<small>${s.enabled[k]?'열림':'닫힘'}</small></div>`).join('')}</div>${action('map','길 찾기','map')}`
}
export function treasures(book?:Book,picked?:string){
 const counts=book?.items??{}
 const owned=souvenirs.filter(s=>counts[s.id]>0)
 const current=owned.find(s=>s.id===picked)??owned.find(s=>s.id===book?.found.at(-1)?.item)??owned[0]
 const slots=souvenirs.map(s=>{
  const count=counts[s.id]
  if(!count)return `<div class="empty" aria-label="아직 찾지 못했어요">${itemArt(s.id)}<b>?</b></div>`
  return `<button data-pick="treasure:${s.id}" aria-pressed="${current===s}" aria-label="${s.name} ${count}개">
   ${itemArt(s.id)}<b>${s.name}</b><small>×${count}</small></button>`
 }).join('')
 const recent=book?.found.slice(-5).reverse().map(f=>
  `<li>${itemArt(f.item)}<b>${souvenirs.find(s=>s.id===f.item)?.name}</b> · ${esc(f.place)} <small>${clock(f.at)}</small></li>`).join('')
 return `<h3>찾은 보물 ${owned.length} / ${souvenirs.length}</h3>
  <div class="s-treasures">${slots}</div>
  ${current?`<div class="s-treasure-note" aria-live="polite" data-grade="${current.grade}">
   ${itemArt(current.id)}<div><h3>${current.name} <small>${current.grade} · ${counts[current.id]}개</small></h3><p>${current.story}</p></div>
  </div>`:''}
  <h3>최근에 찾은 곳</h3>${recent?'<ul class="s-finds">'+recent+'</ul>':'<p>교문 밖에서 3을 눌러 탐지기를 들어요.</p>'}
  ${action('close','닫기','check','s-major')}`
}
export function profileHTML(s:Student,url:string,welcome=false){
 const me=s.me,number=s.seats.findIndex(p=>p.id===me.id)+1
 const card=`<div class="s-card-id">
  <div class="s-photo">${url?`<img alt="내 모습" src="${url}">`:''}</div>
  <div class="s-card-name"><p>${className}　${number}번</p><h3>${esc(me.name)} <small>Lv. ${me.journal?.level??1}</small></h3>
   <div class="s-card-location">${icon('pin')} ${zones[me.zone]}</div>
   ${roleHTML(s)}
  </div>
 </div>`
 if(welcome)return card+`<p class="s-welcome">오늘부터 우리 반이에요. 왼쪽 위 내 얼굴을 누르면 학생증을 다시 볼 수 있어요.</p>
  ${action('close','교실 둘러보기','check','s-major')}`
 const hint=s.mode!=='free'?lookHint:me.activity?'활동을 마치면 외모를 바꿀 수 있어요.':''
 return card+`<div class="s-card-buttons">
  ${action('campus','오늘의 교실','book')+action('journal','관찰 수첩','book')+action('treasures','보물 기록','star')+
   action('souvenir','기념사진','camera','',me.activity||s.mode!=='free'?'disabled':'')}
 </div>
 <div class="s-grid">${action('album','탐험 기록 '+Object.keys(me.photos).length+'/'+explorePlaces.length,'album')+action('face','외모 바꾸기','student','',hint?'disabled title="'+hint+'"':'')}</div>
 ${hint?'<p>'+hint+'</p>':''}
 ${action('close','닫기','check','s-major')}`
}
export function albumHTML(s:Student){
 return `<p>우리 동네 놀이터와 공원, 개울가의 풍경을 기록해요. 처음 찍은 엽서부터 책상에 올릴 수 있어요.</p><div class="s-album">${explorePlaces.map(l=>{
 const photo=s.me.photos[l.id]
 return photo?`<button data-pick="photo:${l.id}"><img src="${photo}" alt="">${icon('check')}<span>${l.name}</span></button>`:`<div>${icon('camera')}<span>아직 발견하지 못했어요</span></div>`
 }).join('')}</div>${action('map','지도 보기','map','s-major')}`
}
export const photoHTML=(s:Student,id:string,fromBag=false)=>`<figure class="s-photo-detail"><img alt="3D 풍경 기록" src="${s.me.photos[id]}"><figcaption>${icon('pin')} ${place(id).name}</figcaption></figure><p>놀이 시설과 이름은 게임에 맞게 재구성했어요.</p>${s.mode==='free'&&!s.me.activity?action('souvenir:'+id,'여기서 기념사진 찍기','camera','s-major'):''}${fromBag?action('backbook','소장 목록으로','back'):action('album','탐험 기록으로','back')}`

export function deskHTML(s:Student,index:number){
 const person=s.seats[index],own=person.id===s.me.id
 const k=person.display as Item|null
 const detail=k&&categories.includes(k)?pieceInfo(fromDesk(k,own?s.me.featured:person.detail,person.photo,own?s.me.exhibitPoint:null),true):null
 const name=detail?.name??(k?names[k]:'아직 기념품이 없어요')
 const summary=deskSummary(person.id,own?s.me.decor:person.decor)
 if(!own)return `<div class="s-current">${detail?.art??icon('desk')}<div><small>${esc(person.name)}의 책상</small><h3>${name}</h3></div></div>${summary}<p>친구가 소중히 모은 물건을 구경해요.</p>${action('close','그만 보기','back','s-major')}`
 const shared=!!k&&s.me.shared.includes(k)
 const options=s.me.bag.map(id=>choicesForDesk(s.me,id)).join('')
  return `<div class="s-current" ${k?'data-desk-focus tabindex="0" autofocus role="status"':''}>${detail?.art??icon('desk')}<div><small>${k&&detail?.name!==names[k]?names[k]:'내 책상에 올린 기념품'}</small><h3>${name}</h3></div></div>
 ${k?`<div class="s-desk-actions">${action('share',shared?'반에 공유했어요':'반에 공유',shared?'check':'star','s-major',shared?'disabled':'')+action('take','회수','bag')}</div><p class="s-privacy">${shared?'작품과 내 별명이 반 전시와 TV에 나와요. 책상을 바꿔도 전시에는 남아요.':'공유하면 작품과 내 별명이 반 전시와 TV에 나와요. 기록과 점수는 나만 봐요.'}</p>`:''}
  ${summary}
  <div class="s-grid ds-links">${action('decorate','책상 꾸미기','pencil','',s.mode==='recall'?'disabled title="'+lookHint+'"':s.me.activity?'disabled title="활동을 마친 뒤 꾸며 주세요."':'')+action('campus','오늘의 교실','book')}</div>
  ${options?`<h3>${k?'바꿔 놓기':'책상에 올리기'}</h3><div class="s-display">${options}</div>`:'<p>동네에서 발견한 기념품을 여기에 놓을 수 있어요. 반에 공유하면 뒤쪽 전시대에도 올라가요.</p>'}
 <div class="s-grid">${action('sit',s.me.sit?'일어나기':'앉기','desk')+action('close','그만 보기','back')}</div>`
}
export function exhibitHTML(s:Student){
 const n=s.shares.length
 return `${pathsButton(s)}${s.mode==='free'?action('visit','작은 전시관에 들어가기','album','s-major'):''}<p>함께 모은 작품 <b>${(n>4?n+'점':n+' / 4')+(n>=4?' · 목표 달성':'')}</b></p>${n?`<div class="s-exhibit">${s.shares.map(r=>`<figure>${pieceInfo(r,true).art}<figcaption>${workCaption(r)}</figcaption></figure>`).join('')}</div>`:'<p>책상에 기념품을 올리고 ‘반에 공유’를 누르면 여기에서 함께 볼 수 있어요.</p>'}${action('close','돌아가기','back')}`
}
const tips:Record<Item,string>={
 fish:(fullTown?'가까운 한빛 실개천이나 소리천':'소리천')+' 체험 데크에서 찌를 던져요. 입질이 오면 낚싯대를 들고, 물고기가 쉴 때 줄을 감아 보세요. 물고기는 관찰 후 놓아줘요.',
 life:'2 잠자리채로 곤충을 찾아 살금살금 다가가 J로 잡아요. 4 돋보기로 식물 앞에 멈춰 J를 누르면 도감에 기록해요.',
 explore:'교문 밖 산책길에서 지도에 없는 놀이터를 찾아요. 가까이 가면 풍경을 찍을 수 있어요.',
 quest:'잔디 마당의 별 발판을 밟고 E를 눌러요. 접이식 자를 펼치고 얼룩을 지운 뒤 신호에 맞춰 불을 켜요.',
 battle:(starsRoom?'새암 북쪽 숲':'숲 가장자리')+'에서 J로 두 번 베어요. 예고를 보고 K로 피해요. U는 별빛 소용돌이, I는 연필 로켓이에요.'
}
export function infoHTML(s:Student,k:Item,begin=false){
 const has=ownsMemento(s.me,k)
 if(k==='life')begin=false
 return `<div class="s-current">${itemArt(k)}<div><small>${has?'보관 중':'얻는 기념품'}</small><h3>${items[k]}</h3></div></div><p>${tips[k]}</p>${k==='battle'&&!begin?battleLoot(s.me):''}${!begin?collectedHTML(s.me,k):''}
 ${begin?k==='fish'?`<div class="s-guide"><div>${hotkey('E')} 던지기 · 낚아채기 · 줄 감기</div><div>물고기가 버틸 때 잠시 쉬어요.</div></div>`:k==='battle'?`<div class="s-guide"><div>${hotkey('J · J')} 기본 공격 두 번</div><div>${hotkey('K')} 방향 회피</div><div>${hotkey('U')} 비법 · 별빛 소용돌이</div></div>`:`<p>${hotkey('방향키')} 이동과 방향 선택　${hotkey('E')} 도구 사용</p>`:''}
 <div class="s-item-paths">${s.me.activity?'<p>먼저 지금 활동을 마쳐요.</p>':s.enabled[k]&&s.mode==='free'?action((begin?'begin:':'go:')+k,begin?'시작하기':'길 안내 받기',begin?'play':'compass','s-major'):'<p>지금은 쉬는 활동이에요.</p>'}
 ${k==='explore'&&has?action('album','탐험 기록','album'):has&&!begin?action('home','내 자리로','home'):''}</div>`
}
export function prizeHTML(r:Prize){
 const hasPhoto=r.item==='explore'||r.item==='life'&&r.photo
 const word=r.item==='life'?items.life:r.item==='explore'?place(r.point!).name:r.item==='quest'?'세 신호를 모두 켰어요!':'방해꾼을 물리쳤어요!'
 return `<div class="s-result">${hasPhoto?`<img alt="${word}" src="${r.photo}">`:itemArt(r.arena||r.item)}<h3>${word}</h3>
 <div>${itemArt(r.arena||r.item)}<span>${items[r.item]} · ${r.fresh?'가방에 넣었어요':r.item==='explore'?'엽서에 기록했어요':'이미 가지고 있어요'}</span></div></div>
 ${r.item==='life'||r.item==='battle'?action('journal','내 도감 보기','book'):''}
  ${r.point==='P9'?action('visit','반 전시관에 들어가기','album'):''}
  ${r.point&&r.item==='explore'?action('souvenir:'+r.point,'여기서 기념사진 찍기','camera'):''}
 ${action('home','내 자리로','home','s-major')+action('close',r.item==='explore'?'다음 풍경 찾기':'더 둘러보기','compass')}`
}

export function pathsResult(r:{last:boolean;seconds:number;retries:number;tools:number;route:string;paths:string[];fresh:boolean;previous?:number}){
 const time=r.seconds.toFixed(1)+'초'
 const best=r.previous===undefined?'첫 기록이에요.':r.seconds<r.previous?'새 최고 기록이에요!':r.seconds===r.previous?'최고 기록과 같아요.':'다음에 또 도전해 봐요.'
 const path=r.route==='left'?'왼쪽 지우개길':'오른쪽 연필길'
 return `<div class="s-current">${itemArt('quest')}<div><small>${r.last?'4구간':'처음부터'} · ${path}</small>
 <h3>${r.paths.length===2?'두 길을 모두 걸었어요!':'완주 배지'}</h3>
 <small>${r.fresh?'완주 배지를 가방에 넣었어요.':'완주 배지가 가방에 있어요.'}</small></div></div>
 <p><b>${time}</b> · 다시 시작 ${r.retries}번 · 쓴 도구 ${r.tools}개</p>
 <p>${r.previous===undefined?'':'이전 최고 '+r.previous.toFixed(1)+'초 · '}${best}</p>
 ${action('paths-last','다른 길로 4구간만 다시','revert','s-major')}
 <div class="s-grid">${action('paths','처음부터','play')+action('close','나가기','back')}</div>`
}
const pathsButton=(s:Student)=>action('paths','학급문고 모험 · 학용품으로 길 만들기','book','s-major',s.enabled.quest&&s.mode==='free'&&!s.me.activity?'':'disabled')
export function routesHTML(s:Student,target:Travel){
 const spot=(id:string,label:string,i:string,disabled=false)=>`<button data-pick="go:${id}" aria-pressed="${target===id}" ${disabled?'disabled':''}>${i}<span>${label}</span>${disabled?icon('lock'):target===id?icon('check'):icon('arrow')}</button>`
 const busy=s.mode!=='free'||!!s.me.activity
 const activity=(k:Item)=>spot(k,k==='fish'&&fullTown?closedGoal(s,'water')?'한빛 실개천 낚시':'가까운 낚시터':activities[k],itemArt(k),!s.enabled[k]||busy||k==='battle'&&!!closedGoal(s,k))
 const group=(title:string,buttons:string)=>`<section><h3>${title}</h3>${buttons}</section>`
 return `<div class="s-atlas">
 <div><canvas id="s-map" width="760" height="760" aria-label="게임용 운정초 동네 지도"></canvas>
 <p>북쪽 ↑　·　${s.closedDistricts?.length?'회색 빗금은 닫힌 구역이에요.':'발견한 풍경이 지도에 남아요.'}</p>
 <small>© OpenStreetMap contributors · ODbL<br>게임용 재구성 · 실제 길 안내에 쓰지 마세요.</small></div>
 <div class="s-dest"><div class="s-dest-list">
 ${group('학교',spot('lab','컴퓨터실',icon('keyboard'),busy)+spot('gym','실내체육관',sticker('medal'),busy)
  +spot('desk','내 책상',sticker('desk'),!!s.me.activity)+spot('shelf','전시대 · 전시관',sticker('album'),!!s.me.activity)+spot('board','오늘의 칠판',sticker('board'),!!s.me.activity))}
 ${group('우리 반 돌봄',spot('aquarium','우리 반 수족관',sticker('fish'),busy)+spot('terrarium','우리 반 테라리움',sticker('pot'),busy)
  +spot('garden','우리 반 정원',sticker('water'),!s.enabled.life||busy)
  +(s.persistent?(['farm','tap','toolshed'] as const).map((key,i)=>spot(key,['학교 텃밭','운동장 급수대','텃밭 재료대'][i],sticker((['sprout','water','stationery'] as const)[i]),!s.enabled.life||busy||!!closedGoal(s,key))).join(''):''))}
 ${group('마을 탐험',activity('life')+activity('explore')
  +(starsRoom?spot('sap','새암 수액 나무',sticker('sprout'),!s.enabled.life||!!closedGoal(s,'sap')||busy):'')
  +activity('fish')+(starsRoom?spot('water','소리천 어군 찾기',sticker('fish'),!s.enabled.fish||!!closedGoal(s,'water')||busy):''))}
 ${group('도전',pathsButton(s)+activity('quest')+activity('battle'))}
 </div><div class="s-dest-end"><span>↕ 목록을 위아래로 넘겨요</span>
 ${action('go:none','안내 끄기','close','',s.me.activity?'disabled':'')}</div></div></div>`
}
