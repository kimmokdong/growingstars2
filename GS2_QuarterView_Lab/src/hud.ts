import { portrait, icons, symbol } from './icons'
import { MiniMap } from './minimap'
import { FOE_HP, RULES, type Command, type Simulation } from './simulation'
import { clamp, type Actor } from './motion'
import { groundY, WATER, type Style } from './world'
import type { Stage } from './stage'
import type { Effects } from './effects'
import type { Control } from './input'

const commands: [Command,string,string][] = [
  ['attack','J','연필 공격'],['dodge','K','회피'],['whirl','U','회오리'],
  ['star','I','별 던지기'],['use','E','상호작용']
]
const styles:Record<Style,string> = { A:'생활형', B:'캐주얼 액션형', C:'애니메이션형' }
function button(cmd:Control,label:string,inside:string,cls='') {
  return `<button type="button" data-cmd="${cmd}" title="${label}" aria-label="${label}" class="${cls}">${inside}</button>`
}
function el<T extends HTMLElement=HTMLElement>(selector:string) { return document.querySelector<T>(selector)! }
function out(node:HTMLElement,t:string) { if(node.textContent!==t) node.textContent=t }
function at(node:HTMLElement,pt:{x:number; y:number},x=-50,y=-50) {
  node.style.transform='translate3d('+Math.round(pt.x)+'px,'+Math.round(pt.y)+'px,0) translate('+x+'%,'+y+'%)'
}
function match(cmd:Control) { return el<HTMLButtonElement>('[data-cmd="'+cmd+'"]') }
export function mountHud() {
  el('#hud').innerHTML = `
  <section id="profile" aria-label="학생 상태">
    <div class="nameplate"><b id="level">Lv.12</b></div>
    <div id="bars">
      <div class="bar hp" title="체력"><i></i><b></b></div>
      <div class="bar focus" title="비법 기운"><i></i><b></b></div>
    </div>
    <div id="portrait">${portrait}</div>
  </section>
  <div id="minimap" title="별빛초 앞 공원 · 내 위치와 방향"><canvas id="map" width="320" height="320" aria-label="공원 미니맵"></canvas></div>
  <div id="actions" aria-label="행동">
    ${commands.map(([cmd,key,title])=>button(cmd,key+' · '+title,`
      <span class="art">${icons[cmd==='use'?'rod':cmd]}</span>
      <span class="cool"></span><span class="count"></span>
      <kbd>${key}</kbd><small>${title}</small>`,'action '+cmd)).join('')}
  </div>
  <div id="experience" title="경험치"><div></div></div>
  <div id="pad" aria-label="이동 스틱"><div id="knob"></div></div>
  <div id="hint" role="status"></div><div id="notice" aria-live="polite"></div>
  <div id="fight">
    <div class="health"><i></i></div><div class="health"><i></i></div>
    <div id="bite">!</div>
    <div id="numbers"></div>
  </div>
  <nav id="compare" aria-label="화풍과 화면 조작">
    <div class="modes">${(['A','B','C'] as Style[]).map((k,i)=>button(k,(i+1)+' · '+styles[k],k)).join('')}</div>
    ${button('pause','일시정지 (P)',symbol('pause'))}
    ${button('menu','비교 설정',symbol('more'))}
    ${button('help','조작법 (/)',symbol('help'))}
  </nav>
  ${button('close','화면으로 돌아가기',symbol('more'),'restore')}
  <aside id="panel" hidden>
    <header><h2>비교 설정</h2>${button('close','닫기',symbol('close'))}</header>
    <div class="zoom">${button('out','축소 (−)',symbol('minus'))}<b id="zoom"></b>${button('in','확대 (+)',symbol('plus'))}</div>
    <div class="options">
      ${button('reset','처음 위치로 (R)','처음부터 <kbd>R</kbd>')}
      ${button('crowd','인원 변경 (N)','<span>학생 5명</span><kbd>N</kbd>')}
      ${button('metrics','성능 측정 (F)','성능 표시 <kbd>F</kbd>')}
      ${button('touch','터치 전환 (T)','터치 조작 <kbd>T</kbd>')}
      ${button('quality','절전 전환','절전 모드')}
      ${button('sound','효과음 (M)','효과음 <kbd>M</kbd>')}
      ${button('screen','전체 화면',symbol('screen')+'전체 화면')}
      ${button('hide','조작판 숨기기 (H)','조작판 숨김 <kbd>H</kbd>')}
    </div>
    ${button('bench','세 화풍에서 5명과 24명을 비교합니다.','기기 성능 비교 · 약 3분','wide')}
    <p>숫자 1 · 2 · 3으로 화풍을 바꿔요. 조작판을 다시 보려면 화면 위쪽을 두 번 누르거나 H를 누르세요.</p>
  </aside>
  <section id="guide" hidden>
    <header><h2>별빛초 앞 공원</h2>${button('close','도움말 닫기',symbol('close'))}</header>
    <p>산책로를 따라 다리를 건너 보세요. 건너편에 별빛 쉼터가 숨어 있어요.</p>
    <div class="row"><b>W A S D · 방향키</b><span>화면 방향으로 달리기 · Shift와 함께 걷기</span></div>
    <div class="row"><b>J · K</b><span>연필로 공격 · 붉은 길에서 회피</span></div>
    <div class="row"><b>U · I</b><span>회오리 14 · 별 던지기 9</span></div>
    <div class="row"><b>E</b><span>열매와 들꽃 채집 · 물가에서 낚시</span></div>
    <p>찌가 움직이고 느낌표가 뜨면 한 번 더 누르세요. 파란 막대는 비법 기운이에요. 연필로 적을 맞히면 더 빨리 차요.</p>
    <footer>터치에서는 왼쪽 스틱으로 움직이고 오른쪽 아이콘으로 행동해요.</footer>
  </section>
  <div id="freeze" hidden>일시정지</div>
  <pre id="metrics" hidden></pre>
  <div id="flash"></div>
  <div id="measure" hidden><span></span>${button('stopTest','측정 중단','중단')}<i></i></div>
  <section id="comparison" hidden>
    <header><h2>이 기기의 성능</h2>${button('dismissTest','측정 결과 닫기',symbol('close'))}</header>
    <p></p>
    <table>
      <thead><tr><th>조건</th><th>평균 FPS</th><th>P95</th><th>그리기</th><th>삼각형</th></tr></thead>
      <tbody></tbody>
    </table>
    <footer>프레임의 95%가 P95 시간 안에 그려졌어요. 그리기 횟수와 삼각형 수는 프레임당 평균이에요. 같은 기기의 가상 학생만 비교해요.</footer>
    ${button('saveTest','측정 결과를 이 기기에 저장','결과 저장 · JSON','wide')}
  </section>
  `
}
export class Hud {
  map = new MiniMap()
  buttons = commands.map(([cmd])=>({cmd,button:match(cmd),count:el('.'+cmd+' .count'),cool:el('.'+cmd+' .cool')}))
  hp=el('.hp i')
  hpLabel=el('.hp b')
  focus=el('.focus i')
  focusLabel=el('.focus b')
  level=el('#level')
  xp=el('#experience div')
  notice=el('#notice')
  hint=el('#hint')
  flash=el('#flash')
  bite=el('#bite')
  blocked: DOMRect[]=[]
  halfBar=30
  metrics=el('#metrics')
  panel=el('#panel')
  guide=el('#guide')
  freeze=el('#freeze')
  enemyBars=[...document.querySelectorAll<HTMLElement>('.health')]
  numbers=el('#numbers')
  floaters = new Map<number,HTMLElement>()
  clean = false
  useIcon = 'rod'

  setClean(value:boolean) {
    this.clean=value
    document.body.classList.toggle('clean',value)
    this.panel.hidden=true
    this.guide.hidden=true
  }
  sync(stage:Stage,s:Simulation,paused:boolean,audio:boolean,touch:boolean) {
    for(const k of ['A','B','C'] as const) match(k).setAttribute('aria-pressed',String(stage.style===k))
    for (const [cmd,on] of Object.entries({crowd:s.crowd,quality:stage.low,touch,metrics:!this.metrics.hidden,sound:audio,menu:!this.panel.hidden,help:!this.guide.hidden})) {
      match(cmd as Control).setAttribute('aria-pressed',String(on))
    }
    match('pause').innerHTML=symbol(paused?'play':'pause')
    const label=paused?'계속하기 (P)':'일시정지 (P)'
    match('pause').title=label
    match('pause').setAttribute('aria-label',label)
    out(el('#panel [data-cmd=crowd] span'),'학생 '+(s.crowd?'24':'5')+'명')
    out(el('#zoom'),Math.round(stage.zoom*100)+'%')
    this.freeze.hidden=!paused
    this.map.last=-1
    this.blocked=['#profile','#minimap','#compare',...commands.map(([c])=>'.action.'+c)]
      .map(selector=>el(selector).getBoundingClientRect()).filter(b=>b.width>0)
    this.halfBar=30*Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  }
  draw(s:Simulation,stage:Stage,fx:Effects,actors:Actor[]) {
    const p = s.hero
    this.hp.style.width=s.hp+'%'
    this.focus.style.width=s.focus*2+'%'
    out(this.hpLabel,s.hp+'/100')
    out(this.focusLabel,Math.floor(s.focus)+'/50')
    out(this.level,'Lv.'+s.level)
    this.xp.style.width=s.xp+'%'
    this.map.update(s,actors,stage.style)
    this.flash.style.opacity=String(clamp(1-(s.time-s.lastHit)*2.46))
    this.notice.hidden=s.noticeTime<=0
    if(!this.notice.hidden) out(this.notice,s.notice)
    const near=s.hint()
    const waiting=s.fishing==='waiting', bite=s.fishing==='bite'
    let hint=''
    if(bite)hint='지금 낚기!'
    else if(s.fishing==='casting')hint='찌를 던지는 중'
    else if(waiting)hint='입질을 기다려요'
    else if(s.fishing==='none' && p.action!=='gather') {
      if (near==='river') hint='낚싯대 던지기'
      if (near==='berries') hint='산딸기 따기'
      if (near==='flowers') hint='들꽃 모으기'
    }
    const icon = bite ? 'catch' : near==='berries'?'berry':near==='flowers'?'flower':'rod'
    if(this.useIcon!==icon) {
      this.useIcon=icon
      el('.use .art').innerHTML=icons[icon]
    }
    match('use').classList.toggle('near',!!hint && !waiting)
    this.hint.classList.toggle('now',bite)
    this.hint.hidden=!hint || s.noticeTime>0 && !bite
    if(!this.hint.hidden) {
      const prefix=(waiting || s.fishing==='casting' || document.body.classList.contains('touch'))?'':'E   '
      out(this.hint,prefix+hint)
    }
    this.bite.hidden=!bite
    if(bite)at(this.bite,stage.project(s.bob.x,WATER+.65,s.bob.z))
    for(const {button,cmd,count,cool} of this.buttons) {
      const left=s.cd[cmd]
      button.classList.toggle('dry',s.focus<RULES[cmd].cost)
      button.classList.toggle('active',p.action===cmd)
      cool.hidden=left<=0
      if(left>0)cool.style.setProperty('--cool',clamp(left/RULES[cmd].cd)*360+'deg')
      out(count,left>.08 && cmd!=='attack' ? left.toFixed(1):'')
    }
    s.enemies.forEach((m,i)=>{
      const bar=this.enemyBars[i]
      const pos=stage.project(m.x,fx.active[i].altitude+.74,m.z)
      const pad=this.halfBar
      bar.hidden=!m.hp || pos.x<pad || pos.y<7 || pos.x>stage.width-pad || pos.y>stage.height-7 ||
        this.blocked.some(b=>pos.x+pad>b.left && pos.x-pad<b.right && pos.y>b.top-7 && pos.y<b.bottom+7)
      if(!bar.hidden) {
        at(bar,pos)
        ;(bar.firstElementChild as HTMLElement).style.width=m.hp*100/FOE_HP+'%'
        bar.classList.toggle('warn',m.state==='warn')
      }
    })
    for(const [id,node] of this.floaters) if(!s.events.some(e=>e.id===id)) {
      node.remove()
      this.floaters.delete(id)
    }
    for(const e of s.events) if(e.text) {
      let node=this.floaters.get(e.id)
      if(!node) {
        node=document.createElement('b')
        node.className='number '+e.kind
        node.textContent=e.text
        this.numbers.append(node)
        this.floaters.set(e.id,node)
      }
      const a=clamp((s.time-e.at)/e.life)
      const pos=stage.project(e.x,groundY(e.x,e.z)+(e.kind==='picked'?1.52:1.87)+.91*(1-(1-a)**2),e.z)
      pos.x+=Math.cos(e.id*6.76)*18*a
      at(node,pos)
      node.style.opacity=String(clamp((1-a)*4))
    }
  }
  reset() {
    this.map.last=-1
    this.numbers.replaceChildren()
    this.floaters.clear()
  }
}
