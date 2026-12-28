import type {FieldSection} from './teacher-field'
import {room,type Teacher,type FieldLayout} from './data'
import type {TagDesk,TagOpen,TagPreview} from './field/shared/tag.ts'
import {TAG} from './field/shared/tag.ts'

function draw(canvas:HTMLCanvasElement,preview:TagPreview){
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 const {width,height}=canvas
 ctx.clearRect(0,0,width,height)
 const xy=preview.arena?.xy
 if(!xy?.length)return
 const xs=xy.map(p=>p[0]),zs=xy.map(p=>p[1])
 const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...zs)-Math.min(...zs)
 const scale=Math.min((width-24)/w,(height-24)/h)
 const px=(x:number)=> (width-w*scale)/2+(x-Math.min(...xs))*scale
 const py=(z:number)=> (height-h*scale)/2+(z-Math.min(...zs))*scale
 ctx.beginPath()
 for(const [x,z] of xy)ctx.lineTo(px(x),py(z))
 ctx.closePath()
 ctx.fillStyle='#d7edcc'
 ctx.fill()
 ctx.strokeStyle='#246b57'
 ctx.lineWidth=2
 ctx.stroke()
 ctx.save()
 ctx.clip()
 ctx.fillStyle='#765e54'
 for(const [x,z] of preview.blocked)ctx.fillRect(px(x)-scale/2,py(z)-scale/2,scale,scale)
 ctx.restore()
 for(const [x,z] of preview.starts){
  ctx.beginPath()
  ctx.arc(px(x),py(z),4,0,Math.PI*2)
  ctx.fillStyle='#15578d'
  ctx.fill()
  ctx.strokeStyle='#fff'
  ctx.stroke()
 }
}

const phases={none:'경기 준비',invite:'친구를 모으고 있어요',ready:'곧 시작해요',play:'경기 중',paused:'잠깐 쉬고 있어요',result:'경기 종료'}
const winners={seekers:'술래 팀 승리',runners:'도망자 팀 승리',void:'경기 무효'}
const buttons={
 none:['open'],invite:['start','cancel'],ready:['end'],play:['pause','end'],paused:['resume','end'],result:[]
}
const labels={open:'초대 보내기',start:'경기 시작',cancel:'초대 취소',end:'경기 종료',pause:'일시 정지',resume:'다시 시작',lesson:'긴급 소집'}

export const tagSection:FieldSection={
 key:'tag',title:'얼음땡',
 mount(el,link){
  el.innerHTML=`
   <div class="t-row" style="flex-wrap:wrap">
    <label>놀이터 <select aria-label="놀이터"></select></label>
    <label>경기 시간 <select aria-label="경기 시간">${[1,2,3,4,5].map(n=>'<option '+(n===3?'selected':'')+' value="'+n+'">'+n+'분</option>').join('')}</select></label>
    <a href="/building-map.html?layer=field&amp;room=${encodeURIComponent(room)}" target="_blank" rel="noopener">지도에서 그리기</a>
   </div>
   <div class="t-row" style="flex-wrap:wrap;margin:12px 0">
    <canvas width="320" height="160" style="background:#f2f6f4;border-radius:12px;max-width:100%" aria-label="놀이터 경계와 시작 자리, 막힌 곳"></canvas>
    <div style="flex:1;min-width:190px">
     <small>● 시작 자리　■ 막힌 곳</small>
     <p role="status"></p>
    </div>
   </div>
   <div class="t-row" style="flex-wrap:wrap"><b></b><time></time></div>
   <p></p>
   <div class="t-row" style="flex-wrap:wrap;margin:10px 0"></div>
   <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px"></div>`
  const [arena,minutes]=el.querySelectorAll('select')
  const canvas=el.querySelector('canvas')!
  const [info,counts]=el.querySelectorAll('p')
  const title=el.querySelector('b')!,time=el.querySelector('time')!
  const actions=counts.nextElementSibling as HTMLElement
  const roster=actions.nextElementSibling as HTMLElement
  let active=true,revision=-1,request=0,allowed=false,waiting=false,played=false
  let game:TagOpen={phase:'none'}
  const clock=()=>{
   const now=link.now()
   const ms=game.phase==='ready'?(game.startsAt??0)-now:game.phase==='paused'?game.left??0:(game.endsAt??0)-now
   const seconds=Math.max(0,Math.ceil(ms/1000))
   time.textContent=game.phase==='ready'?seconds+'초 뒤 출발':game.phase==='play'||game.phase==='paused'?
    '남은 시간 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):''
  }
  const timer=window.setInterval(clock,200)
  function controls(){
   const phase=game.phase
   const key=[phase,played].join()
   if(actions.dataset.phase!==key){
    actions.dataset.phase=key
    actions.replaceChildren()
    for(const type of [...buttons[phase],'lesson']){
     const button=document.createElement('button')
     button.type='button'
     button.className='t-btn'+(['open','start','resume'].includes(type)?' primary':'')
     button.value=type
     button.textContent=type==='open'&&played?'한 판 더':labels[type as keyof typeof labels]
     button.onclick=async()=>{
      if(type==='lesson'&&!confirm('모두 교실로 돌아가서 바로 수업을 시작할까요?'))return
      waiting=true
      controls()
      await link.send(type==='lesson'?'lesson':'tag-'+type,type==='open'?{arena:arena.value,minutes:Number(minutes.value)}:{},false,undefined,result=>{
       if(!result.ok)info.textContent=result.reason
      })
      waiting=false
      controls()
     }
     actions.append(button)
    }
   }
   for(const b of actions.querySelectorAll('button')){
    b.disabled=waiting||link.state.mode!=='free'||b.value==='open'&&!allowed||b.value==='start'&&(game.joined??0)<TAG.min
   }
  }
  async function check(){
   const id=++request
   allowed=false
   controls()
   info.textContent='놀이터를 살펴보고 있어요.'
   const ok=await link.send('tag-check',{arena:arena.value},false,undefined,(r:TagPreview)=>{
    if(!active||id!==request)return
    allowed=r.ok
    draw(canvas,r)
    info.textContent=[Math.round(r.area)+'㎡ · 권장 '+r.capacity+'명 · 좁은 통로 '+r.narrow+'곳',
     ...r.errors.map(e=>e.text)].join('　')
    controls()
   })
   if(!ok&&active&&id===request)info.textContent='놀이터를 다시 골라 주세요.'
  }
  arena.onchange=check
  async function load(){
   const rev=revision
   const selected=game.arena?.id??arena.value
   allowed=false
   controls()
   try{
    const {layout}=await link.fieldLayout() as unknown as {layout:FieldLayout}
    if(!active||rev!==revision)return
    arena.replaceChildren(...layout.arenas.map(a=>new Option(a.name,a.id)))
    if(layout.arenas.some(a=>a.id===selected))arena.value=selected
    if(arena.value)void check()
    else info.textContent='지도에서 놀이터를 먼저 그려 주세요.'
   }catch{
    if(active)info.textContent='놀이터 목록을 불러오지 못했어요.'
   }
  }
  this.update=(s:Teacher)=>{
   game=s.field?.tag??{phase:'none'}
   const desk=s.desk.tag as TagDesk
   const {phase,joined,counts:c,arena:place}=game
   if(phase==='result')played=true
   const locked=phase!=='none'
   arena.disabled=minutes.disabled=locked
   if(locked&&place){
    minutes.value=String(game.minutes)
    if(arena.value!==place.id&&[...arena.options].some(o=>o.value===place.id)){
     arena.value=place.id
     void check()
    }
   }
   if(revision!==(s.layoutRev??0)){
    revision=s.layoutRev??0
    void load()
   }
   title.textContent=game.winner?winners[game.winner]:phases[phase]
   counts.textContent=locked&&c?'참가 '+joined+'명 · 자유 '+c.free+'명 · 얼음 '+c.ice+'명 · 술래 '+c.seekers+'명 · 구출 '+game.rescues+'회 '+(game.reason??''):
    s.mode!=='free'?'자유 활동 시간에 열 수 있어요.':''
   roster.replaceChildren(...desk.players.map(p=>{
    const row=document.createElement('span')
    row.textContent=p.name+' · '+(!p.online?'재접속 대기':phase==='invite'?'참가':p.role==='seeker'?'술래':p.state==='ice'?'얼음':'자유')
    return row
   }))
   clock()
   controls()
  }
  this.unmount=()=>{active=false;clearInterval(timer)}
 }
}
