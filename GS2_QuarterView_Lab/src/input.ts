import { controls } from './motion'
import type { Command } from './simulation'
import type { Style } from './world'
export type Control = Command | Style | 'pause' | 'reset' | 'menu' | 'help' | 'close' | 'hide' | 'metrics' | 'crowd' | 'in' | 'out' | 'sound' | 'quality' | 'touch' | 'screen'
  | 'bench' | 'stopTest' | 'saveTest' | 'dismissTest'
const keys: Record<string,Control> = {
  KeyJ:'attack',KeyK:'dodge',KeyU:'whirl',KeyI:'star',KeyE:'use',
  Digit1:'A',Digit2:'B',Digit3:'C',Numpad1:'A',Numpad2:'B',Numpad3:'C',
  KeyP:'pause',KeyR:'reset',KeyH:'hide',KeyF:'metrics',KeyN:'crowd',KeyT:'touch',
  NumpadAdd:'in',Equal:'in',NumpadSubtract:'out',Minus:'out',
  Escape:'close',Slash:'help',KeyM:'sound'
}
const movement = ['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']
const actions:Control[] = ['attack','dodge','whirl','star','use']

export class Input {
  pressed = new Set<string>()
  stick = {right:0,down:0}
  finger = -1
  touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0
  pad = document.querySelector<HTMLElement>('#pad')!
  knob = document.querySelector<HTMLElement>('#knob')!
  send: (cmd: Control)=>void
  constructor(send: (cmd: Control)=>void, wake: ()=>void) {
    this.send = send
    this.setTouch(this.touch)
    addEventListener('keydown',e=>{
      if (e.metaKey || e.altKey || e.ctrlKey) return
      const cmd=keys[e.code]
      if(!cmd && !movement.includes(e.code)) return
      e.preventDefault()
      if (e.repeat || this.pressed.has(e.code)) return
      wake()
      this.pressed.add(e.code)
      if(cmd) send(cmd)
    })
    addEventListener('keyup',e=>this.pressed.delete(e.code))
    const buttons = document.querySelectorAll<HTMLButtonElement>('[data-cmd]')
    buttons.forEach(button=>{
      const cmd = button.dataset.cmd as Control
      button.addEventListener('pointerdown',e=>{
        if(e.button!==0) return
        e.preventDefault()
        wake()
        button.setPointerCapture(e.pointerId)
        button.classList.add('held')
        if(actions.includes(cmd)) send(cmd)
      })
      button.addEventListener('pointerup',e=>{
        if(!button.hasPointerCapture(e.pointerId)) return
        const rect=button.getBoundingClientRect()
        button.classList.remove('held')
        if(!actions.includes(cmd) && e.clientX>=rect.left && e.clientX<=rect.right && e.clientY>=rect.top && e.clientY<=rect.bottom) send(cmd)
      })
      for(const type of ['pointercancel','lostpointercapture']) button.addEventListener(type,()=>button.classList.remove('held'))
      button.addEventListener('click',e=>{ if (e.detail===0) { wake(); send(cmd) } })
    })
    this.pad.addEventListener('pointerdown',e=>{
      if(this.finger!==-1 || e.button!==0) return
      e.preventDefault()
      wake()
      this.finger=e.pointerId
      this.pad.setPointerCapture(e.pointerId)
      this.track(e)
    })
    this.pad.addEventListener('pointermove',e=>this.track(e))
    this.pad.addEventListener('lostpointercapture',e=>this.endTouch(e))
    this.pad.addEventListener('pointerup',e=>this.endTouch(e))
    this.pad.addEventListener('pointercancel',e=>this.endTouch(e))
    window.addEventListener('blur',()=>this.release())
    window.addEventListener('resize',()=>this.release())
    window.addEventListener('pagehide',()=>this.release())
    document.addEventListener('visibilitychange',()=>{ if(document.hidden) this.release() })
    document.addEventListener('contextmenu',e=>e.preventDefault())
  }
  setTouch(on:boolean) {
    this.touch=on
    document.body.classList.toggle('touch',on)
    this.release()
  }
  sample() {
    const held=(...codes:string[])=>Number(codes.some(code=>this.pressed.has(code)))
    const x=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
    const y=held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
    const dir=(x || y)?controls(x,y):controls(this.stick.right,this.stick.down)
    if(held('ShiftLeft','ShiftRight')) {dir.x*=.43;dir.z*=.43}
    return dir
  }
  track(e: PointerEvent) {
    if(e.pointerId!==this.finger) return
    const r=this.pad.getBoundingClientRect()
    const x=e.clientX-r.x-r.width/2, y=e.clientY-r.y-r.height/2
    const len=Math.hypot(x,y)
    const max=r.width*.338
    const gain=Math.max(0,Math.min(1,(len/max-.125)/.875))/Math.max(len,1)
    this.stick.right=x*gain
    this.stick.down=y*gain
    this.knob.style.transform='translate('+this.stick.right*max+'px,'+this.stick.down*max+'px)'
  }
  endTouch(e:PointerEvent) { if(e.pointerId===this.finger) this.clearStick() }
  clearStick() {
    if(this.finger!==-1 && this.pad.hasPointerCapture(this.finger)) this.pad.releasePointerCapture(this.finger)
    this.finger=-1
    this.stick.right=this.stick.down=0
    this.knob.style.transform=''
  }
  release() {
    this.pressed.clear()
    this.clearStick()
    document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))
  }
}
