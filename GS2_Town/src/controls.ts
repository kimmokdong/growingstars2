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

// 사용자 동작 뒤에만 오디오를 연다. 조작음과 주변 소리는 같은 효과음 스위치를 따른다.
export class Effects{
 private audio?:AudioContext
 public enabled=true
 get context(){return this.enabled&&this.audio?.state==='running'?this.audio:undefined}
 constructor(){
  const unlock=()=>{
   if(!this.enabled||!window.AudioContext)return
   this.audio??=new AudioContext()
   if(this.audio.state==='suspended')void this.audio.resume().catch(()=>{})
  }
  window.addEventListener('pointerdown',unlock,true)
  window.addEventListener('keydown',unlock,true)
 }
 play(name:'tap'|'catch'|'swing'|'impact'|'hit'|'shutter'|'step'|'signal'|'dodge'|'open'|'alert'|'magic'|'arrive'|'splash'|'reel'|'bite',level?:number){
   const ctx=this.audio
   if(!ctx||!this.enabled||ctx.state!=='running')return
   const blip=(a:number,b:number,ms:number,gain:number,shape:OscillatorType='sine',wait=0)=>{
    const t=ctx.currentTime+wait,l=ms/1000
    const osc=ctx.createOscillator(),vol=ctx.createGain()
    osc.type=shape;osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+l)
    vol.gain.setValueAtTime(.001,t);vol.gain.exponentialRampToValueAtTime(gain,t+.007);vol.gain.exponentialRampToValueAtTime(.0001,t+l)
    osc.connect(vol).connect(ctx.destination);osc.start(t);osc.stop(t+l+.01)
   }
   const rustle=(center:number,l:number,amount:number)=>{
    const b=ctx.createBuffer(1,Math.ceil(l*ctx.sampleRate),ctx.sampleRate),r=b.getChannelData(0)
    for(let i=0;i<r.length;i++)r[i]=(Math.random()-.5)*Math.sin(Math.PI*i/r.length)**1.6
    const filter=ctx.createBiquadFilter(),v=ctx.createGain(),src=ctx.createBufferSource()
    filter.type='bandpass';filter.frequency.setValueAtTime(center,ctx.currentTime);filter.frequency.exponentialRampToValueAtTime(center*.3,ctx.currentTime+l)
    v.gain.value=amount;src.buffer=b;src.connect(filter).connect(v).connect(ctx.destination);src.start()
   }
   switch(name){
    case 'tap':blip(705,830,83,.055);break
    case 'catch':blip(480,1250,290,.108);blip(960,1580,360,.05,'sine',.09);break
    case 'open':blip(245,630,155,.088,'triangle');break
    case 'swing':rustle(3800,.14,.29);blip(420,70,132,.048,'triangle');break
    case 'impact':rustle(4300,.093,.43);blip(215,48,180,.195,'triangle');break
    case 'hit':rustle(1250,.21,.25);blip(130,34,290,.136,'sawtooth');break
    case 'dodge':rustle(1540,.22,.27);blip(250,520,192,.033);break
    case 'step':rustle(830,.085,.13);blip(120,66,85,.032);break
    case 'signal':{
     const pitch=level===undefined?605:370+level*900
     blip(pitch,pitch*.83,level===undefined?180:105,level===undefined?.062:.035)
     break
    }
    case 'arrive':rustle(1450,.56,.105);blip(840,770,310,.067);blip(1180,1120,355,.052,'sine',.125);break
    case 'splash':rustle(4100,.36,.28);rustle(1030,.24,.25);blip(195,89,120,.035);break
    case 'reel':rustle(3100,.071,.18);blip(430,225,86,.042,'triangle');break
    case 'bite':rustle(2370,.24,.24);blip(580,1250,161,.109);blip(580,1260,215,.071,'sine',.14);break
    case 'magic':blip(320,1610,488,.08);rustle(3100,.52,.23);break
    case 'shutter':rustle(5800,.048,.34);blip(555,235,100,.05,'square',.065);break
    case 'alert':blip(730,770,272,.091);blip(1280,1330,410,.04);break
   }
 }
}
