import {quarterView} from './town/compass.ts'

export type Intent='interact'|'next'|'attack'|'dodge'|'skill'|'skill2'|'tool1'|'tool2'|'tool3'|'tool4'|'slow'|'bag'|'profile'|'menu'|'map'|'home'|'cancel'|'face'|'outfit'|'greet'
const actions:Record<string,Intent>={KeyG:'greet',KeyE:'interact',KeyJ:'attack',KeyK:'dodge',KeyU:'skill',KeyB:'bag',KeyI:'skill2',KeyP:'profile',Digit1:'tool1',Digit2:'tool2',Digit3:'tool3',Digit4:'tool4',Escape:'menu',KeyM:'map',Home:'home'}
const motion=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowUp','ArrowRight','ArrowDown','ShiftLeft','ShiftRight','Space']
export class Controls{
 keys=new Set<string>()
 x=0;y=0
 slow=false
 private composing=false
 private finger=-1
 private held=new Map<number,string>()
 private knob:HTMLElement
 private stick:HTMLElement
 private allow:()=>boolean
 private input:(intent:Intent)=>void
 constructor(scope:HTMLElement,allow:()=>boolean,input:(intent:Intent)=>void){
  this.allow=allow
  this.input=input
  this.knob=scope.querySelector('#s-knob')!;this.stick=scope.querySelector('#s-stick')!
  window.addEventListener('compositionstart',()=>{this.composing=true;this.clear()})
  window.addEventListener('compositionend',()=>{this.composing=false;this.clear()})
  window.addEventListener('keydown',e=>{
   if(!this.allow()||e.altKey||e.metaKey||e.ctrlKey||this.typing(e))return
   if(!motion.includes(e.code)&&!actions[e.code])return
   if(e.code==='Space'&&document.activeElement?.matches('button:focus-visible'))return
   e.preventDefault()
   if(e.repeat||this.keys.has(e.code))return
   this.keys.add(e.code)
   if(actions[e.code])this.input(actions[e.code])
  })
  window.addEventListener('keyup',e=>this.keys.delete(e.code))
  for(const ev of ['blur','pagehide','resize','orientationchange'])window.addEventListener(ev,()=>{
   this.composing=false;this.clear()
  })
  document.addEventListener('visibilitychange',()=>this.clear())
  const update=(e:PointerEvent)=>{
    if(e.pointerId!==this.finger||!this.allow())return
    const r=this.stick.getBoundingClientRect(),half=r.width*.5
    let x=(e.clientX-r.left-half)/(.66*half),y=(e.clientY-r.top-half)/(.66*half)
    const scale=Math.max(1,Math.hypot(x,y))
    x/=scale;y/=scale
    this.x=x;this.y=y;this.knob.style.transform=`translate(${x*half*.58}px,${y*half*.58}px)`
  }
  this.stick.addEventListener('pointerdown',e=>{
    if(this.finger!==-1||!this.allow())return
    e.preventDefault();this.stick.setPointerCapture(e.pointerId);this.finger=e.pointerId;update(e)
  })
  this.stick.addEventListener('pointermove',update)
  const release=(e:PointerEvent)=>{
   if(e.pointerId===this.finger){this.finger=-1;this.knob.style.transform='';this.x=this.y=0}
   this.held.delete(e.pointerId)
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])scope.addEventListener(event,e=>release(e as PointerEvent),true)
  scope.addEventListener('pointerdown',e=>{
    const control=(e.target as Element).closest<HTMLButtonElement>('[data-press]')
    if(!control||control.disabled||!this.allow())return
    e.preventDefault()
    control.setPointerCapture(e.pointerId);const press=control.dataset.press!
    this.held.set(e.pointerId,press)
    if(press!=='follow')this.input(press as Intent)
  })
  scope.addEventListener('click',e=>{
   const btn=(e.target as Element).closest<HTMLButtonElement>('button')
   if(!btn||!this.allow())return
   if(btn.dataset.action)this.input(btn.dataset.action as Intent)
   if(e.detail===0&&btn.dataset.press&&btn.dataset.press!=='follow')this.input(btn.dataset.press as Intent)
   if(e.detail>0)btn.blur()
  })
  const follow=scope.querySelector<HTMLButtonElement>('[data-press=follow]')!
  follow.onkeydown=e=>{
   if(e.code!=='Space'&&e.code!=='Enter')return
   e.preventDefault();e.stopPropagation()
   if(this.allow()&&!e.repeat&&!this.typing(e))this.keys.add('Space')
  }
  follow.onkeyup=e=>{if(e.code==='Space'||e.code==='Enter')this.keys.delete('Space')}
  follow.onblur=()=>this.keys.delete('Space')
  scope.oncontextmenu=e=>e.preventDefault()
 }
 typing(e:KeyboardEvent){
   return this.composing||e.isComposing||e.keyCode===229||e.target instanceof Element&&e.target.matches('input,textarea,[contenteditable=true]')
 }
 clear(){this.keys.clear();this.held.clear();this.finger=-1;this.x=this.y=0;this.knob.style.transform=''}
 holding(){
   if(this.keys.has('KeyE'))return true
   for(const held of this.held.values())if(held==='interact')return true
   return false
 }
 read(view=quarterView){
   const any=(...codes:string[])=>codes.some(k=>this.keys.has(k))?1:0
   const x=this.x+any('KeyD','ArrowRight')-any('KeyA','ArrowLeft')
   const y=this.y+any('KeyS','ArrowDown')-any('KeyW','ArrowUp')
   const length=Math.hypot(x,y),k=1/Math.max(length,.01)
   const speed=length<.12?0:Math.min(length,1)
   return {x:(x*view.z+y*view.x)*k,z:(y*view.z-x*view.x)*k,speed,slow:this.slow||!!any('ShiftLeft','ShiftRight'),follow:!speed&&(!!any('Space')||[...this.held.values()].includes('follow'))}
 }
}

export {Effects} from './sound.ts'
