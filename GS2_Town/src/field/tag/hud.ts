import {action} from '../../student-action.ts'
import {icon} from '../../icons.ts'
import {ability,clock,counts,seconds,type Mine,type Round,type Player} from './state.ts'

export function menu(sound:boolean,watching:boolean){
 return action('sound',sound?'효과음 켜짐':'효과음 꺼짐',sound?'audio':'mute')+
  action('tag-leave',watching?'관전 그만하기':'경기에서 나가기','close','s-warn')+
  action('close','계속하기','play','s-major')
}
export function hud(){
 const scope=document.querySelector<HTMLElement>('#s-hud')!
 const root=document.createElement('div')
 root.id='s-tag'
 root.hidden=true
 root.innerHTML=`
  <div class="tag-invite" hidden>
   <strong></strong>
   <label><input type="checkbox"> 술래 해 볼래요</label>
   <div>${action('tag-join','참가','play','s-major')}${action('tag-pass','이번엔 쉬기','close')}${action('tag-watch','관전하기','play')}</div>
  </div>
  <div class="tag-score" hidden>
   <div><time></time><b></b></div>
   <strong></strong>
   <label hidden><input type="checkbox"> 술래 해 볼래요</label>
  </div>
  <strong class="tag-count" hidden></strong>
  <div class="tag-danger" hidden></div>
  <div class="tag-call" hidden></div>
  <div class="tag-labels"></div>
  <button type="button" class="tag-ability" hidden></button>
  <div class="tag-watch" hidden>${action('tag-leave','관전 그만하기','close')}</div>`
 scope.append(root)
 const notice=document.createElement('div')
 notice.className='tag-notice'
 notice.hidden=true
 document.querySelector('#s-messages')?.append(notice)
 const get=<T extends HTMLElement=HTMLElement>(key:string)=>root.querySelector<T>(key)!
 const box=get('.tag-invite'),score=get('.tag-score'),count=get('.tag-count')
 const clockEl=get('time'),role=get('.tag-score strong'),numbers=get('.tag-score b')
 const check=get<HTMLInputElement>('.tag-invite input'),volunteer=get<HTMLInputElement>('.tag-score input')
 const button=get<HTMLButtonElement>('.tag-ability'),watch=get('.tag-watch')
 const danger=get('.tag-danger'),call=get('.tag-call'),labels=get('.tag-labels')
 const text=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value}
 const visible=(el:HTMLElement,on:boolean)=>{if(el.hidden===on)el.hidden=!on}
 const hide=()=>{
  root.hidden=notice.hidden=true
  delete scope.dataset.tag
 }
 function invite(r:Round,busy:boolean){
  const recruiting=r.phase==='invite'
  const msg=recruiting?(r.arena?.name??'놀이터')+'에서 얼음땡 · '+(r.minutes??3)+'분':'다음 판을 기다려요.'
  text(notice,msg+' · 정리하고 참가해요.')
  visible(notice,busy&&recruiting)
  visible(root,!busy)
  if(busy)return
  visible(box,true)
  visible(score,false)
  visible(watch,false)
  visible(count,false)
  visible(button,false)
  visible(danger,false)
  visible(call,false)
  text(box.querySelector('strong')!,msg)
  visible(check.parentElement!,recruiting)
  visible(get('[data-pick=tag-join]'),recruiting)
  visible(get('[data-pick=tag-pass]'),recruiting)
  visible(get('[data-pick=tag-watch]'),!recruiting)
 }
 function show(r:Round,m:Mine,players:Player[],now:number,left:number,near:boolean,bubble:string,wait:number){
  notice.hidden=box.hidden=true
  root.hidden=false
  scope.dataset.tag=m.watching?'watch':r.phase
  visible(watch,!!m.watching)
  const joined=!m.watching&&r.phase!=='result'
  const ready=r.phase==='ready',paused=r.phase==='paused',play=r.phase==='play'
  visible(score,joined)
  visible(count,joined&&(ready||paused))
  visible(danger,joined&&play&&near)
  visible(call,joined&&!!bubble)
  visible(button,joined&&play)
  if(!joined)return
  const n=counts(r,players)
  text(clockEl,clock(left))
  clockEl.classList.toggle('urgent',play&&left<=30000)
  text(numbers,'자유 '+n.free+'명 · 얼음 '+n.ice+'명')
  const name=r.phase==='invite'?'몸을 풀어요 · 참가 '+(r.joined??0)+'명':m.role==='seeker'?'나는 술래예요!':m.state==='ice'?'나는 얼음이에요!':'나는 도망자예요!'
  text(role,name)
  visible(volunteer.parentElement!,r.phase==='invite')
  text(count,paused?'잠시 쉬어요.':ready?String(Math.max(1,seconds((r.startsAt??now)-now))):'')
  text(call,bubble)
  if(!play)return
  const a=ability(m)
  if(button.dataset.symbol!==a.icon){
   button.dataset.symbol=a.icon
   button.dataset.press=a.key==='J'?'attack':'interact'
   button.innerHTML=icon(a.icon)+'<b>'+a.text+'</b><kbd>'+a.key+'</kbd><small></small>'
  }
  text(button.querySelector('small')!,wait>0?(wait/1000).toFixed(1)+'초':m.role==='runner'&&m.state!=='ice'?'1초 꾹':'')
  button.classList.toggle('waiting',wait>0)
 }
 return {invite,show,hide,check,volunteer,labels,dispose(){root.remove();notice.remove()}}
}
