// 전투 연습 전용 페이지. 학급에 접속하거나 기록을 전송하지 않고 본편의 월드·입력·전투를 사용한다.
import '../common.css'
import '../student.css'
import '../activities/play.css'
import { byId, query, type Student } from '../data'
import { Controls, Effects } from '../controls'
import { defaultLook, portrait } from '../avatar'
import { fields, Game, type Prize } from '../game'
import { Stage } from '../stage'
import { place } from '../navigation'
import { hudHTML } from '../student-view'
import type { Link } from '../sync'
import { encounter } from './index'
import { lineups } from './patterns'

const sites = Object.keys(lineups)
let selected = Math.max(0,sites.indexOf(query.get('arena')||'arena1'))
const face = {...defaultLook(0),weapon:query.get('weapon')==='1'?1:0}
function sample():Student {
  const me:Student['me'] = {
    id:'s01',name:'한별',online:true,joined:true,simulation:false,zone:'town',role:'',checked:false,sit:false,
    look:{...face},activity:null,at:0,latest:'',returnNo:0,display:null,exhibitPoint:'',bag:[],photos:{},shared:[],
    battleLog:{},catchBook:{},position:null,samples:{},featured:null,galleryFrom:null,
  }
  return {
    season:'spring',epoch:'preview',rev:1,mode:'free',serverTime:0,returnAt:0,until:0,board:'',program:'auto',layout:'pairs',broadcast:null,
    enabled:{life:true,quest:true,battle:true,fish:true,explore:true},doing:{life:0,quest:0,battle:1,fish:0,explore:0},
    timetable:[],menu:'',weather:'',count:1,shares:[],me,
    seats:Array.from({length:24},(_,i)=>({id:'s'+String(i+1).padStart(2,'0'),name:i?String(i+1):'한별',online:!i,display:null})),
  }
}
async function mount() {
  const hud=byId('s-hud'), canvas=byId<HTMLCanvasElement>('s-world'), panel=byId('s-panel'), overlay=byId('s-overlay')
  hud.innerHTML=hudHTML(sample())
  hud.dataset.phase='battle'
  hud.dataset.mode='free'
  byId('s-top-right').innerHTML=sites.map((id,i)=>'<button class="trial-select" data-site="'+i+'" title="'+place(id).name+'">'+(i+1)+'</button>').join('')
  byId('s-name').textContent='한별'
  byId('s-time').textContent='도전 연습'
  byId('s-stop').hidden=false
  byId('s-stop').textContent='잠깐 쉬기'
  byId('s-stop').dataset.action='menu'
  byId('s-abilities').hidden=false
  byId('s-credit').hidden=false
  byId('s-profile').title='연필과 자 바꾸기'
  byId('s-profile').setAttribute('aria-label','연필과 자 바꾸기')
  const state=sample()
  const stage=new Stage(canvas,state)
  const fx=new Effects()
  const portraitUrl=await portrait(face)
  byId('s-portrait').innerHTML='<img src="'+portraitUrl+'" alt="">'
  await stage.readyTown()
  const link={
    state,
    position:()=>{},
    send:async(type:string,data:{run?:string})=>{
      if (type!=='finish'||link.state.me.activity?.id!==data.run) return false
      const old=link.state
      link.state={...old,me:{...old.me,activity:null,completedRun:data.run,bag:['battle']}}
      game.sync(link.state,old)
      return true
    },
  }
  function modal(award?:Prize) {
    game.paused=true; game.controls.clear()
    overlay.hidden=false
    panel.innerHTML='<header><h2 id="preview-title">'+(award?'도전 성공!':'잠깐 쉬기')+'</h2></header><div class="s-body"><p>'+
      (award?(award.seconds+'초 · 회피 '+award.dodges+'회 · '+(award.flawless?'한 번도 맞지 않았어요!':'잘했어요!')):
        '1~5로 장소를 고르고, 학생증을 누르면 연필과 자를 바꿀 수 있어요.')+
      '</p><p>이 연습은 학급 기록에 남지 않아요.</p><div class="s-grid"><button class="s-choice" id="again">다시 도전</button>'+
      '<button class="s-choice s-major" id="resume">'+(award?'다음 도전':'계속하기')+'</button></div></div>'
    byId('again').onclick=()=>start(selected)
    byId('resume').onclick=()=>award?start((selected+1)%sites.length):resume()
    byId('resume').focus()
  }
  const game:Game=new Game(link as unknown as Link<Student>,stage,fx,{
    prompt:()=>{},room:()=>{},shuttle:()=>{},clear:()=>{},result:modal,
    sound:(msg,x,y,z,color)=>{
      const text=document.createElement('div'),q=stage.screen(x,y,z)
      text.className='s-pop'; text.textContent=msg
      text.style.left=q.x+'px'; text.style.top=q.y+'px'; text.style.color=color||'#ffe15b'
      byId('s-world-text').append(text)
      setTimeout(()=>text.remove(),940)
    },
    frame:()=>{
      const s=game.trial,hp=game.hero.hp
      const fill=byId('s-health'),hint=byId('s-hint'),cd=byId('s-skill').querySelector('i')!
      if (fill.style.width!==hp+'%') {fill.style.width=hp+'%';byId('s-hp').textContent=hp+' / 100'}
      hint.hidden=!s?.hint
      if (s?.hint&&hint.textContent!==s.hint) hint.textContent=s.hint
      cd.hidden=!s?.cooldown
      if (s?.cooldown) cd.textContent=s.cooldown.toFixed(1)
    },
  })
  game.controls=new Controls(hud,()=>game.unlocked,key=>{
    if (key==='menu') modal()
    else if (key==='profile') {face.weapon=1-face.weapon;start(selected)}
    else game.intent(key)
  })
  const resume=()=>{ overlay.hidden=true;game.paused=false;canvas.focus() }
  fields.battle = g=>{
    const id=sites[selected]
    return encounter(g,id,place(id))
  }
  let counter=0
  function start(i:number) {
    if (game.trial?.victory!==undefined) return
    if (!overlay.hidden||game.trial || !counter) {
      selected=i
      const site=sites[i]
      // 키로 실험 장소를 바꾸는 독립 검수 장면에서만 출발점을 설정한다.
      const center=place(site)
      stage.hero.place({x:center.x+1.16,z:center.z+1.16},Math.PI*1.25)
      const prev=link.state
      const activity={item:'battle' as const,id:'practice'+(++counter),started:Date.now(),site}
      link.state={...prev,rev:prev.rev+1,me:{...prev.me,look:{...face},activity}}
      game.sync(link.state,prev)
      game.playing=true
      stage.refocus()
      byId('s-world-text').replaceChildren()
      byId('s-zone').textContent=place(site).name
      for (const b of hud.querySelectorAll<HTMLButtonElement>('[data-site]')) b.setAttribute('aria-pressed',String(Number(b.dataset.site)===i))
      resume()
    }
  }
  hud.querySelectorAll<HTMLButtonElement>('[data-site]').forEach(b=>b.onclick=()=>start(+b.dataset.site!))
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
    if (/^Digit[1-5]$/.test(e.code)) start(+e.code.slice(-1)-1)
    else if (e.code==='Escape'&&!e.defaultPrevented&&!overlay.hidden&&game.trial) resume()
    else if (e.code==='KeyR') start(selected)
  })
  stage.begin('town',null)
  game.playing=true
  hud.hidden=false
  byId('loading').hidden=true
  if (query.get('qa')==='1' && query.has('cover')) {
    const { coverTest }=await import('./cover')
    coverTest(game)
    return
  }
  start(selected)
  game.loop()
}
mount().catch(error=>{
  byId('loading').textContent='전투 연습을 열지 못했어요.'
  console.error(error)
})
