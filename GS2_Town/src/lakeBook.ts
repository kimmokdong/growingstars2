import {lakeArtwork} from './lakeArtwork'
import {lakeSpots} from './town/lakePlan'
import {closedPlace} from './districtGuide'
import {cardIds,cardSite,cardLight,siteName,finishedSites,type LakeCard,type LakeSite} from './field/shared/lakeCards'
import {souvenirs} from './field/shared/deskStyle'
import {art} from './deskEditor'
import {seasons,type Student} from './data'
import {action} from './student-action'
import {icon} from './icons'
import './lakeBook.css'

type Finding=[number,number,string,string,string]
// 각 단서는 실제 그림의 피사체 중심을 가리킨다. 세 가지 중 어느 것부터 살펴봐도 좋다.
const details:Record<LakeSite,Finding[]>={
 LakeMill:[
  [150,84,'풍차 날개','언덕에 커다란 바람이 한 바퀴 돌아요.','날개 끝에 물감을 묻히고 한 바퀴 돌리면 어떤 선이 남을까요?'],
  [341,58,'방패연','하늘로 보낸 편지에 긴 꼬리가 달렸어요.','이 연이 구름까지 날아간다면 우리 마을은 어떻게 보일까요?'],
  [384,181,'오색 바람개비','발치에서 조그만 바람이 빙글빙글 돌아요.','바람개비가 아주 빨리 돌면 어떤 색으로 보일까요?']
 ],
 LakeButterfly:[
  [66,143,'곤충 호텔','작은 손님을 위해 크기가 다른 방을 준비했어요.','내가 작은 곤충이라면 어느 틈에 숨을까요?'],
  [244,97,'나비 날개','가운데를 접으면 두 쪽이 포개지는 그림이에요.','양쪽 날개에서 서로 닮은 무늬를 한 쌍 찾아볼까요?'],
  [404,183,'들꽃','나비가 쉬어 갈 작은 꽃밭이 길가에 있어요.','꽃 한 송이를 골라 나비에게 색과 모양으로 길을 알려 줄까요?']
 ],
 LakeRose:[
  [109,83,'장미 아치','꽃잎 사이에 둥근 문이 열렸어요.','꽃문을 통과하기 전과 뒤에는 풍경이 어떻게 달라지나요?'],
  [240,132,'꽃잎 분수','가운데서 피어난 꽃이 물방울로 흩어져요.','물방울이 가장 높은 곳에서 연못까지 어떤 길로 갈까요?'],
  [360,156,'꽃시계','정원에 둥글게 심은 꽃이 시간을 알려 줘요.','학교의 하루를 꽃시계로 만든다면 쉬는 시간은 무슨 색일까요?']
 ],
 LakeHeron:[
  [72,128,'은빛 억새','바람이 스치면 부드러운 붓 끝이 흔들려요.','이삭이 한쪽으로 기울 때 어떤 소리가 날까요?'],
  [238,111,'두루미 한 쌍','긴 목 두 개가 억새 위로 쏙 올라왔어요.','두루미를 그림자로만 봐도 알아볼 수 있는 까닭은 뭘까요?'],
  [390,173,'나무 데크','판자들이 한 줄로 이어져 풀밭 사이를 지나가요.','길을 조금 높여 놓으면 발아래 어떤 생명이 지켜질까요?']
 ],
 LakeSplash:[
  [172,128,'고래의 인사','커다란 얼굴이 광장 너머로 불쑥 나타났어요.','고래가 여기까지 헤엄쳐 온 이야기를 한 문장으로 시작해 볼까요?'],
  [337,65,'하늘로 솟은 꼬리','물 위에서 양쪽으로 갈라진 커다란 부채를 찾아요.','그림 밖에 숨은 고래의 몸은 어디로 이어질까요?'],
  [283,188,'두 갈래 미끄럼틀','물방울들이 서로 다른 두 길을 따라 내려와요.','두 물길에 각각 어울리는 소리를 붙여 볼까요?']
 ],
 LakeFair:[
  [82,134,'꽃다발 가게','색색의 향기를 한 아름 묶어 놓았어요.','친구에게 건넬 꽃 세 송이를 고른다면 어떤 색을 섞을까요?'],
  [240,124,'장터의 작은 무대','동그란 북이 사람들의 발걸음을 붙잡아요.','장터의 소리 세 가지로 어떤 리듬을 만들 수 있을까요?'],
  [394,135,'갓 구운 빵','고소한 냄새를 따라가니 노릇노릇한 간식이 보여요.','운정호수를 닮은 빵을 만든다면 어떤 모양일까요?']
 ]
}
const lights={day:'한낮',sunset:'금빛 햇살',night:'밤',rain:'비',snow:'눈'}
const destinations=Object.values(souvenirs)
const finish=cardIds.length
const badge=(c:LakeCard)=>seasons[c.season]+' · '+lights[c.light]
const record=(c:LakeCard)=>details[cardSite(c.id) as LakeSite][Number(c.id.slice(-1))]
const artFor=(card:LakeCard)=>lakeArtwork(cardSite(card.id),card.season,card.light)
const label=(card:LakeCard)=>siteName(card.id)+' · '+record(card)[2]

function closeup(card:LakeCard){
 const [x,y]=record(card)
 return `<span class="lk-cut" aria-hidden="true"><span style="left:${50-x/1.32}%;top:${50-y/1.32}%">${artFor(card)}</span></span>`
}
export function notePicture(card:LakeCard){
 return `<span class="lk-note">${closeup(card)}<span><strong>${label(card)}</strong><small>${card.day}　${badge(card)}</small></span></span>`
}
export function attachment(s:Student,id:string|undefined,locked:boolean){
 const cards=s.me.journal?.cards??[],chosen=cards.find(c=>c.id===id)
 if(!s.persistent||!cards.length)return ''
 if(locked)return chosen?notePicture(chosen):''
 return `<div class="lk-clip">
   ${chosen?notePicture(chosen):''}
   ${action('lake-select',chosen?'바꾸기':'그림엽서 붙이기','album')}
   ${chosen?action('lake-remove','떼기','close'):''}
   ${chosen?`<details class="lk-thought"><summary>엽서 속 질문 다시 보기</summary><p>${record(chosen)[4]}</p></details>`:''}
 </div>`
}
export function cardPicker(s:Student){
 const cards=s.me.journal?.cards??[]
 return `<p>선택한 한 장만 하루 기록과 함께 선생님께 보여요.</p>
 <div class="lk-pick">${cards.map(c=>`<button data-pick="lake-attach:${c.id}">${notePicture(c)}</button>`).join('')}</div>
 ${action('notebook','기록으로 돌아가기','back')}`
}

export function lakeAlbum(s:Student){
 const j=s.me.journal!,cards=j.cards??[],done=finishedSites(cards)
 const next=destinations.find(r=>r.sites>done)
 const guide=next?`한 장소에서 세 장을 모으면 한 곳 완성! ${next.sites-done}곳 더 완성하면 ${next.name} 선물을 받아요.`:'여섯 곳 모두 완성했어요! 내 책상에서 산책 기념품을 골라 보세요.'
 const grid=lakeSpots.map(site=>{
  const set=cards.filter(c=>cardSite(c.id)===site.id)
  const known=j.walks?.includes(site.id)
  const first=set[0]
  const preview=first?artFor(first):lakeArtwork(site.id,s.season,'day')
  return `<button data-pick="lake-open:${site.id}" class="lk-print ${first?'':'lk-empty'}">
   <span class="lk-thumb">${preview}<i>${icon(set.length===3?'check':known?'book':'pin')}</i></span>
   <span>${site.name}<b>${closedPlace(s,site)?'닫힘 · ':''}${set.length} / 3</b></span>
  </button>`
 }).join('')
 const prizes=Object.entries(souvenirs).map(([id,spec])=>`<span class="${spec.sites>done?'lk-locked':''}">${art(id as keyof typeof souvenirs)}<span>${spec.name}<small>${spec.sites>done?spec.sites+'곳 완성':'책상 꾸미기'}</small></span></span>`).join('')
 return `<div class="lk-stats"><strong>완성한 곳　${done} / 6</strong><span>모은 엽서　${cards.length} / ${finish}</span></div>
 <div class="lk-grid">${grid}</div>
 <div class="lk-extras"><div>${prizes}</div><p>${guide}</p></div>
 ${s.me.zone==='class'?action('campus','오늘의 교실','book'):action('close','산책 계속하기','walk')}`
}

export function cardScene(s:Student,now:number,site:string,selected:string,field:boolean,saved=false){
 const j=s.me.journal!,cards=j.cards??[]
 const closed=closedPlace(s,lakeSpots.find(p=>p.id===site))
 if(closed)field=false
 const entries=details[site as LakeSite]
 const own=cards.filter(c=>cardSite(c.id)===site)
 const current=own.find(c=>c.id===selected)
 const scene=current??(!field&&own[0]?own[0]:{id:site+'-0',day:s.campus!.day,season:s.season,light:cardLight(now,s.weather, s.season)})
 const pick=selected&&cardIds.includes(selected)?Number(selected.slice(-1)):-1
 const next=entries.findIndex((_,i)=>!own.some(c=>c.id===site+'-'+i))
 const available=field||!!own.length
 const match=pick>=0?entries[pick]:undefined
 const markers=entries.map(([x,y,name],i)=>{
  const id=site+'-'+i,has=own.some(c=>c.id===id)
  if(!field&&!has)return ''
  return `<button class="lk-pin" data-pick="lake-find:${id}" style="left:${x/4.8}%;top:${y/2.4}%" aria-label="${i+1}번 · ${name}${has?' (간직함)':''}" aria-pressed="${pick===i}" data-owned="${has}"><span>${has?icon('check'):i+1}</span></button>`
 }).join('')
 const got=own.length===3&&saved&&Object.entries(souvenirs).find(([,p])=>p.sites===finishedSites(cards))
 const complete=field&&!match&&next<0
 const heading=match?match[2]:closed?'지금은 닫힌 산책길이에요':complete?'세 장을 모두 모았어요':field?'솔이 남긴 세 가지 단서':'산책을 떠나요'
 const text=match?match[4]:closed?'선생님이 구역을 열면 다시 떠날 수 있어요.':complete?'표시를 누르면 그날의 계절과 빛으로 돌아가요.':field?entries[next][3]:'이곳에 도착하면 풍경을 관찰하고 그림 속 세 가지 단서를 찾아보세요.'
 const clue=saved&&next>=0?`<p class="lk-hint"><b>다음 단서</b> ${entries[next][3]}</p>`:''
 const status=got?`<b class="lk-unlocked">${art(got[0] as keyof typeof souvenirs)} ${got[1].name} 열림 · 내 책상 꾸미기</b>`:
  current?`<small>${saved?'새 엽서를 간직했어요':'내 엽서'}　${current.day}</small>`:
  field&&!complete?`<small>${pick<0?'숫자를 눌러 그림을 살펴봐요':'나의 발견'}</small>`:''
 const canGo=!closed&&s.enabled.explore&&s.mode==='free'&&!s.me.activity&&['class','hall','yard','town'].includes(s.me.zone)
 const attach=current&&s.me.zone==='class'&&!j.notes.some(n=>n.day===s.campus?.day&&n.checked)
 const primary=field&&match&&!current?action('lake-save:'+selected,'엽서 간직하기','album','s-major'):
  field&&next>=0?action('lake-next:'+site+'-'+next,match||own.length?'다음 단서 보기':'첫 단서 보기','star','s-major'):
  field?action('lake-album','엽서첩 열기','book','s-major'):
  attach?action('lake-write:'+current.id,'하루 기록에 붙이기','pencil','s-major'):
  canGo?action('go:'+site,'여기로 길 찾기','pin','s-major'):action('close','닫기','check','s-major')
 const travel=!field&&attach&&canGo
 return `<div class="lk-stats lk-meta"><strong>${siteName(site)}${closed?' · 닫힘':''}</strong><span>${badge(scene)}　·　${own.length} / 3장</span>
  ${available?action('lake-zoom','그림만 보기','album','lk-expand','aria-pressed="false"'):''}</div>
 <div class="lk-picture ${available?'':'lk-empty'}">
   ${artFor(scene)}${markers}
 </div>
 <div class="lk-caption ${saved?'lk-saved':''}" aria-live="polite">
  ${match?closeup({...scene,id:selected}):'<i>'+icon('compass')+'</i>'}
  <div>${status}<strong>${heading}</strong><p>${text}</p></div>
 </div>
 ${clue}
 <div class="s-grid">${field?action('lake-replay','풍경 다시 보기','camera'):action('lake-album','엽서첩','back')}${primary}</div>
 ${travel?action('go:'+site,'여기로 길 찾기','pin'):''}`
}
