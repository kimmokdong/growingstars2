import type { Game } from '../game'
import { byId } from '../data'
import { names, clamp } from './patterns'
import type { Kind } from '../creatures'

const text = (element: HTMLElement, value: string) => {
  if (element.textContent !== value) element.textContent = value
}

export class Readout {
  private root = document.createElement('section')
  private bars: { root: HTMLElement; life: HTMLElement }[] = []
  private title: HTMLElement
  private status: HTMLElement
  private cue: HTMLElement
  private gauge: HTMLElement
  private dash = byId('s-dodge').querySelector('i')!
  private flash = byId('s-flash')
  private hud = byId('s-hud')
  private numbers = document.createElement('div')
  constructor(kinds: Kind[]) {
    for (const kind of kinds) {
      const bar = document.createElement('div')
      bar.className = 'paper-bar book-bar'
      bar.dataset.kind = kind
      bar.setAttribute('aria-label', names[kind])
      bar.setAttribute('role', 'meter')
      bar.setAttribute('aria-valuemin','0')
      bar.setAttribute('aria-valuemax','100')
      bar.innerHTML = '<span><i></i></span>'
      this.hud.append(bar)
      this.bars.push({ root: bar, life: bar.querySelector('i')! })
    }
    this.root.className = 'trial-widget battle-cue book-battle'
    this.root.innerHTML = '<div class="encounter"><strong></strong><span></span></div>' +
      '<div class="battle-cue-text" aria-live="polite" aria-atomic="true"></div><i aria-hidden="true"></i>'
    this.title = this.root.querySelector('strong')!
    this.cue = this.root.querySelector('.battle-cue-text')!
    this.status = this.root.querySelector('span')!
    this.gauge = this.root.querySelector('i')!
    this.hud.append(this.numbers,this.root)
  }
  damage(game:Game,x:number,y:number,z:number,value:number,color:string) {
    const s = game.stage
    const p = s.screen(x,y,z), h=s.screen(game.hero.x,1.5,game.hero.z)
    const label=document.createElement('span')
    const dx=value<0?-49:p.x>h.x?(y>2?82:65):(y>2?-68:-54)
    label.className='book-points'
    label.textContent=value<0?'−'+(-value):String(value)
    label.style.left=clamp(p.x+dx,24,s.canvas.clientWidth-24)+'px'
    label.style.top=clamp(p.y+5,123,s.canvas.clientHeight-66)+'px'
    label.style.color=color
    this.numbers.append(label)
    setTimeout(()=>label.remove(),463)
  }
  clearDamage() {
    // 마지막 무리를 한 번에 맞혔어도 승리 글자와 숫자가 겹치지 않게 한다.
    this.numbers.replaceChildren()
  }
  update(title: string, status: string, cue: string, alert: number, blink: number, cd: number, boost: boolean) {
    text(this.title,title)
    text(this.status,status)
    text(this.cue,cue)
    if (this.root.dataset.alert !== String(alert>=0)) this.root.dataset.alert = String(alert>=0)
    if (this.root.dataset.bonus !== String(boost)) this.root.dataset.bonus = String(boost)
    this.gauge.hidden = alert < 0
    if (alert>=0) this.gauge.style.transform = 'scaleX(' + clamp(alert).toFixed(3) + ')'
    this.dash.hidden = cd <= 0
    if (cd>0) text(this.dash,cd.toFixed(1))
    this.flash.style.opacity = String(blink)
  }
  place(game: Game, i: number, x: number, y: number, z: number, ratio: number, danger: boolean) {
    const p = game.stage.screen(x,y,z)
    const {root,life} = this.bars[i]
    root.hidden = ratio <= 0 || !p.inside
    if (root.hidden) return
    const pct = Math.ceil(ratio*100)
    if (root.getAttribute('aria-valuenow') !== String(pct)) {
      root.setAttribute('aria-valuenow',String(pct))
      life.style.width = pct + '%'
    }
    if (root.dataset.danger !== String(danger)) root.dataset.danger = String(danger)
    // 서로 스쳐 가는 순간에도 체력 막대가 학생의 얼굴을 덮지 않게 한다.
    // 화면 양옆으로 빠질 때는 원래 높이로, 앞뒤가 바뀔 때는 짧은 페이드로 잇는다.
    const h=game.hero, stage=game.stage
    const feet=stage.screen(h.x,h.y,h.z), top=stage.screen(h.x,h.y+1.89,h.z)
    const margin=(feet.y-top.y)*.26+(root.dataset.kind==='owl'?49:36)
    const near=clamp((margin+25-Math.abs(p.x-feet.x+(danger?9:0)))/20)
    const crossing=p.y-feet.y-19
    const lifted=crossing<0?p.y-near*Math.max(0,p.y-top.y+5):p.y
    const alpha=1-near*clamp(1-Math.abs(crossing)/19)
    root.style.opacity = alpha===1?'':alpha.toFixed(2)
    root.style.transform = 'translate(-50%,-100%) translate(' + Math.round(p.x) + 'px,' + Math.round(lifted) + 'px)'
  }
  dispose() {
    this.root.remove()
    this.numbers.remove()
    for (const bar of this.bars) bar.root.remove()
    this.dash.hidden = true
    const skill = byId('s-skill').querySelector('i')
    if (skill) skill.hidden = true
    this.flash.style.opacity = '0'
  }
}
