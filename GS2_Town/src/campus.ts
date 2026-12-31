import {esc,type Student,type Teacher} from './data'
import {sticker} from './student-art.ts'
import {icon} from './icons'
import {action} from './student-action'
import {missions,gardenNames,stamps,type Campus,type Journal} from './field/shared/garden'
import {lakeSpots} from './town/lakePlan'
import {closedPlace} from './districtGuide'
import {attachment,notePicture} from './lakeBook'
import './campus.css'

function landscape(stage:number){
 const buds=[[48,84],[105,93],[160,74],[228,89],[251,65],[284,81],[328,66],[379,72],[415,59]]
 // 잎과 꽃은 공동 정원의 실제 단계에 맞춰 한 송이씩 피어난다.
 return `<svg class="cp-art" viewBox="0 0 448 113" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
  <circle cx="367" cy="35" r="20" fill="#ffe581"/>
  <path fill="#fffef2" d="M277 36a11 11 0 0 1 11-12 15 15 0 0 1 29 1 11 11 0 0 1 12 11zM378 43a10 10 0 0 1 11-10 13 13 0 0 1 25-2 11 11 0 0 1 11 12z"/>
  <path fill="#84ca97" d="M0 103Q105 34 213 74T448 34V113H0"/>
  <path fill="#569f73" d="M0 96Q111 52 221 92Q324 43 448 69V113H0"/>
  <path fill="#367e60" d="M0 103Q125 79 218 98T448 85V113H0"/>
  ${buds.map(([x,y],i)=>`<g transform="translate(${x} ${y+(!stage?14:0)})">
    <path fill="#cded83" d="M0 18Q-15 16-14 7Q-4 7 0 16Q4 5 14 6Q14 16 0 18"/>
    ${stage&&stage*3>i?`<path stroke="#e3f1a9" stroke-width="2" d="M0 17V0"/>
    <g fill="${['#ffb886','#fffef2','#ffd36d'][i%3]}">${Array.from({length:5},(_,j)=>`<ellipse rx="4.4" ry="5.8" cy="-5" transform="rotate(${72*j})"/>`).join('')}</g><circle r="3.7" fill="#ef9751"/>`:''}
   </g>`).join('')}
  ${stage===3?'<path fill="#ffe798" stroke="#814e42" stroke-width="1.2" d="M342 34q-20-17-12 3-6 10 12 2 20 7 12-4 6-17-12-1z"/>':''}
 </svg>`
}
export function gardenCard(c:Campus){
 const label=c.stage===3?'나비가 찾아왔어요':gardenNames[c.stage+1]+'까지 '+(c.goal-c.points)+'점'
 return `<div class="cp-garden">${landscape(c.stage)}<div><small>우리 반 정원　·　${c.points}점</small><strong>${gardenNames[c.stage]}</strong>
 <progress max="${c.goal}" value="${Math.min(c.points,c.goal)}"></progress><span>${label}</span></div></div>`
}
function level(j:Journal){
 const left=j.next-j.xp
 return `<section class="cp-level"><b>Lv. ${j.level}</b><progress max="10" value="${j.next?j.xp%10:10}"></progress><span>${j.next?'다음 레벨까지 '+left+' XP':'최고 레벨'} · 누적 ${j.xp} XP</span></section>`
}
export function schoolBook(s:Student){
 const c=s.campus!,j=s.me.journal!,task=missions.find(m=>m.id===j.mission)
 const today=j.notes.find(n=>n.day===c.day)
 const outside=s.me.zone!=='class',lock=outside?'disabled title="교실에서 할 수 있어요."':''
 return `${gardenCard(c)}
 ${s.persistent&&s.mode==='free'&&s.enabled.life?action('school-plot','학교 텃밭 · 물과 재료 챙기기','leaf','s-major'):''}
 ${level(j)}
 <div class="cp-heading"><strong>오늘의 선택 임무</strong><small>${j.complete?'완료 · 3 XP 획득':'한 가지 활동만 해도 +3 XP'}</small></div>
 <div class="cp-choices">${missions.map(m=>{
   const active=m===task,done=m.tasks.some(k=>j.stamps.includes(k))
   return `<button type="button" data-pick="mission:${m.id}" aria-pressed="${active}" ${j.complete?'disabled':''}>
    <i>${sticker(m.id==='care'?'water':m.id==='explore'?'compass':'medal')}</i><strong>${m.name}</strong>
    <span>${m.tasks.filter(k=>k==='plot'?s.persistent:k!=='lake'||s.persistent&&lakeSpots.some(p=>!closedPlace(s,p))).map(k=>stamps[k]).join(' · ')}</span>
    <b>${active?(j.complete?'임무 완료':'선택 중'):j.complete?'내일 또 만나요':done?'지금 완료 가능':'선택하기'}</b></button>`
 }).join('')}</div>
 <div class="cp-role">${sticker('id')}<span>내 역할　${esc(s.me.role)}</span><b>${s.me.checked?'확인 완료':'선생님 확인 전'}</b></div>
 ${outside?'<p>교실에서 할 수 있어요.</p>':''}
 <div class="s-grid">${action('notebook',today?.checked&&today.reply?'선생님 답장 보기':today?'하루 기록 보기':'하루 기록 쓰기','pencil','s-major',lock)}${s.mode==='free'&&s.enabled.life?action('go:garden','정원 길 찾기','pin'):action('close','돌아가기','back')}</div>
 ${outside||s.mode==='free'?action('typing','별빛 타자 · 마을에서 온 편지','keyboard','',lock):''}
 ${s.persistent?action('lake-album','호수공원 엽서첩　'+(j.cards?.length??0)+' / 18','album'):''}
 <div class="cp-stamps">${j.stamps.map(k=>`<span>${icon('check')}${stamps[k]}</span>`).join('')}</div>
 <p class="cp-caption">종류마다 하루 첫 성공은 2 XP, 역할은 3 XP예요. 물 주기, 분리배출, 기증, 새 관찰, 하루 기록, 선택 임무는 각각 반 정원에 1점씩 더해요.</p>`
}
export function notebook(s:Student,draft?:string,attached?:string){
 const c=s.campus!,j=s.me.journal!,current=j.notes.find(n=>n.day===c.day)
 const value=draft??current?.text??''
 const walks=lakeSpots.filter(spot=>j.walks?.includes(spot.id))
 return `<div class="cp-heading"><strong>${c.day.replaceAll('-','. ')}　${esc(s.me.name)}</strong><small>${icon('lock')} 나와 선생님만 봐요</small></div>
 ${walks.length?`<details class="cp-past"><summary>호수공원 산책 수첩　${walks.length} / ${lakeSpots.length}</summary>
 ${walks.map(spot=>`<strong>${spot.name}</strong><p>${spot.question}</p>`).join('')}</details>`:''}
 ${attachment(s,draft===undefined||current?.checked?current?.card:attached,!!current?.checked)}
 <section class="cp-note"><label for="cp-text">${esc(current?.question??c.question)}</label>
 ${current?.checked?`<p>${esc(current.text)}</p><div class="cp-reply">${icon('check')} 선생님이 확인했어요 · +1 XP${current.reply?'<p>'+esc(current.reply)+'</p>':''}</div>`:
 `<textarea id="cp-text" maxlength="180" rows="5" placeholder="이름이나 연락처는 쓰지 않아요." data-id="${current?.id??''}" data-day="${c.day}" data-question="${esc(current?.question??c.question)}">${esc(value)}</textarea>
 <small><span>${current?'선생님이 확인하기 전까지 고칠 수 있어요.':'두 글자 이상 적어 주세요.'}</span><output id="cp-count">${value.length} / 180</output></small>`}
 </section><div class="s-grid">${action('campus','오늘의 교실','back')}${current?.checked?action('close','닫기','check','s-major'):action('submit-note',current?'수정해서 보내기':'선생님께 보내기','pencil','s-major')}</div>
 ${j.notes.filter(n=>n!==current).map(note=>{
  const card=note.card&&j.cards?.find(x=>x.id===note.card)
  return `<details class="cp-past"><summary>${note.day}　${note.checked?'확인 완료':'확인 전'}</summary><strong>${esc(note.question)}</strong>${card?notePicture(card):''}<p>${esc(note.text)}</p>${note.reply?'<p class="cp-reply">'+esc(note.reply)+'</p>':''}</details>`
 }).join('')}`
}
export function reviewList(s:Teacher){
 const notes=s.reviews??[],pending=notes.filter(n=>!n.checked)
 const total=notes.filter(n=>n.day===s.campus!.day).length
 return `<div class="cp-heading"><strong>오늘 제출 ${total}명　·　미확인 ${pending.length}건</strong><button class="t-btn" type="button" data-do="refresh-notes">새로고침</button></div>
 ${notes.length?'<div class="cp-list">'+notes.map(n=>`<label>${n.checked?icon('check'):`<input type="checkbox" name="review" value="${n.id}">`}<span><strong>${esc(s.pupils.find(p=>p.id===n.student)?.name)}　${n.day}</strong>
 <small>${esc(n.question)}</small>${n.art?notePicture(n.art):''}<span>${esc(n.text)}</span>${n.checked?'<small>확인 완료　'+esc(n.reply)+'</small>':''}</span></label>`).join('')+'</div>':'<p>아직 제출한 기록이 없습니다. 학생은 내 책상이나 칠판에서 오늘의 교실을 열고 하루 기록을 남길 수 있습니다.</p>'}
 ${pending.length?`<div class="cp-heading"><label><input type="checkbox" id="cp-all"> 미확인 최대 24건 선택</label><small>학생에게 확인 표시와 1 XP가 전달됩니다.</small></div><label>선택한 학생에게 답장 · 선택 사항<input maxlength="80" name="reply" placeholder="기억에 남는 점을 짧게 적어 주세요."></label>`:''}`
}
