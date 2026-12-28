import './ui.css'
import { Stage } from './stage'
import { Simulation, STEP, type Command } from './simulation'
import { Effects } from './effects'
import { Hud, mountHud } from './hud'
import { Input, type Control } from './input'
import { Feedback } from './feedback'
import { controls, type Actor } from './motion'
import { groundY, type Style } from './world'
import { DeviceTest, routeInput } from './performance'

const params = new URLSearchParams(location.search)
function run() {
  const stage = new Stage(document.querySelector<HTMLCanvasElement>('#park')!)
  const physics = stage.design.obstacles
  let sim = new Simulation(physics)
  const fx = new Effects(stage)
  const sound = new Feedback()
  mountHud()
  const hud = new Hud()
  const lab = params.has('lab')
  let paused = params.has('paused')
  let manual = lab && params.has('manual')
  let last = 0, bank = 0, dirty = true
  let visible = !document.hidden
  let actors: Actor[]=[]
  let measurement: DeviceTest | undefined, results: DeviceTest | undefined
  let original: { sim:Simulation; zoom:number; style:Style; paused:boolean; focus:number[]; audio:boolean; bank:number } | undefined
  let frameMs = 0, frames=0, since=0
  const input=new Input(control,()=>sound.wake())
  const updateHud=()=>hud.sync(stage,sim,paused,sound.enabled,input.touch)
  const frozen=()=>paused || !hud.guide.hidden || !visible || !!results
  const repaint=()=> { dirty=true; updateHud() }
  function nextStage(warmup=true) {
    const condition=measurement!.condition
    sim=new Simulation(physics)
    sim.crowd=condition.mode===24
    if (warmup) stage.change(condition.style)
    stage.follow(sim.hero,0,true)
    bank=0
    sound.last=0
    hud.reset()
    input.release()
  }
  function startTest() {
    original={sim,style:stage.style,zoom:stage.zoom,paused,focus:stage.focus.toArray(),audio:sound.enabled,bank}
    sim.command=null
    paused=false
    sound.enabled=false
    hud.panel.hidden=hud.guide.hidden=true
    document.body.classList.add('testing')
    stage.zoom=1
    stage.resize()
    const c=stage.renderer.domElement
    measurement=new DeviceTest(c.width,c.height,stage.low)
    nextStage()
  }
  function finishTest(reason:'done'|'cancelled'|'invalid') {
    if(!measurement || !original)return
    const saved=original
    measurement.progress.hidden=true
    if(reason==='done'){
      results=measurement
      results.show()
    } else document.body.classList.remove('testing')
    measurement=original=undefined
    sim=saved.sim
    if(reason==='invalid')sim.tell('측정 중에는 창 크기와 화면을 유지해 주세요.',3)
    sound.last=sim.id
    sound.enabled=saved.audio
    paused=saved.paused
    stage.change(saved.style)
    stage.zoom=saved.zoom
    stage.focus.fromArray(saved.focus)
    stage.resize()
    input.release()
    hud.reset()
    bank=saved.bank
    last=0
    repaint()
  }
  function reset() {
    sim = new Simulation(physics)
    input.release()
    sound.last=0
    stage.zoom=1
    stage.resize()
    stage.follow(sim.hero,0,true)
    hud.reset()
    hud.guide.hidden=hud.panel.hidden=true
    bank=0
    last=0
  }
  function control(cmd: Control) {
    if(measurement){
      if(cmd==='stopTest'||cmd==='close')finishTest('cancelled')
      return
    }
    if(results){
      if(cmd==='saveTest')results.download()
      if(cmd==='dismissTest'||cmd==='close'){
        results.result.hidden=true
        results=undefined
        document.body.classList.remove('testing')
        input.release()
        repaint()
      }
      return
    }
    switch (cmd) {
      case 'bench':startTest();break
      case 'stopTest':case 'saveTest':case 'dismissTest':return
      case 'A': case 'B': case 'C':
        if(stage.style!==cmd)stage.change(cmd)
        break
      case 'in': case 'out': stage.magnify(cmd==='in'?.1:-.1);break
      case 'pause':
        if(!hud.guide.hidden)hud.guide.hidden=true
        paused=!paused
        input.release()
        sim.command=null
        break
      case 'reset':reset();break
      case 'menu':hud.guide.hidden=true;hud.panel.hidden=!hud.panel.hidden;break
      case 'help':
        hud.guide.hidden=!hud.guide.hidden
        hud.panel.hidden=true
        input.release()
        sim.command=null
        break
      case 'close':
        if(!hud.guide.hidden || !hud.panel.hidden)hud.guide.hidden=hud.panel.hidden=true
        else if(hud.clean)hud.setClean(false)
        else if(paused)paused=false
        else hud.panel.hidden=false
        break
      case 'hide': hud.setClean(!hud.clean);break
      case 'metrics': hud.metrics.hidden=!hud.metrics.hidden;break
      case 'crowd': sim.crowd=!sim.crowd;break
      case 'touch':input.setTouch(!input.touch);break
      case 'quality':stage.low=!stage.low;stage.resize();break
      case 'sound':sound.enabled=!sound.enabled;sound.wake();break
      case 'screen':
        if(document.fullscreenElement) void document.exitFullscreen()
        else if(document.fullscreenEnabled) void document.documentElement.requestFullscreen().catch(()=>sim.tell('전체 화면을 사용할 수 없어요.'))
        else sim.tell('이 기기에서는 전체 화면을 사용할 수 없어요.')
        hud.panel.hidden=true
        break
      default:
        if(!frozen())sim.submit(cmd as Command)
        return
    }
    repaint()
  }

  let tapAt=-1000
  addEventListener('pointerdown', e=>{
    if(measurement || results)return
    if((e.target as Element).closest('button,aside,#guide,#pad'))return
    hud.panel.hidden=true
    const now=performance.now()
    if(hud.clean && e.clientY<innerHeight*.18 && now-tapAt<400)hud.setClean(false)
    tapAt=now
    repaint()
  })
  addEventListener('resize',()=>{finishTest('invalid');stage.resize();sim.command=null;repaint()})
  document.addEventListener('visibilitychange',()=>{
    last=0
    visible=!document.hidden
    if(!visible)finishTest('invalid')
    sim.command=null
    repaint()
  })
  addEventListener('blur',()=>{sim.command=null})
  stage.renderer.domElement.addEventListener('webglcontextrestored',()=>{
    stage.renderer.shadowMap.needsUpdate=true
    repaint()
  })
  const stats=()=>{
    const {domElement,info}=stage.renderer
    return {
      style:stage.style, visible:stage.visibleCount, calls:info.render.calls, triangles:info.render.triangles,
      width:domElement.width,height:domElement.height,ms:frameMs,geometries:info.memory.geometries,
      textures:info.memory.textures
    }
  }
  function render() {
    actors=sim.actors()
    stage.place(sim,actors)
    fx.draw(stage,sim)
    stage.render()
    hud.draw(sim,stage,fx,actors)
    sound.sync(sim)
    if(!hud.metrics.hidden){
      const m=stats()
      hud.metrics.textContent=[
        m.style+'   '+m.visible+'명   '+m.width+' × '+m.height,
        (frameMs ? (1000/frameMs).toFixed(1):'—')+' FPS    '+m.ms.toFixed(2)+' ms',
        m.calls+' draw calls',
        m.triangles.toLocaleString('ko-KR')+' triangles'
      ].join('\n')
    }
    dirty=false
  }

  function advance(dt:number) {
    if(frozen())return
    const inputDir=input.sample()
    bank+=dt
    while(bank+1e-9>=STEP) {
      sim.tick(measurement ? routeInput(sim.ticks) : inputDir)
      stage.follow(sim.hero,STEP)
      bank-=STEP
    }
  }
  function animate(now:number) {
    const delta=last?Math.max(0,(now-last)/1000):0
    last=now
    if(visible && (dirty || !manual && !frozen())){
      if (now-since>=520) {
        frameMs=frames ? (now-since)/frames : 0
        frames=0
        since=now
      }
      frames++
      if(!manual)advance(Math.min(.1,delta))
      render()
      if(measurement && !manual){
        const result=measurement.add(now,stats(),sim.ticks,Math.hypot(sim.hero.x,sim.hero.z))
        if(result==='restart'||result==='next')nextStage(result==='next')
        if(result==='done'||result==='invalid')finishTest(result)
      }
    }
    requestAnimationFrame(animate)
  }

  if(params.has('clean'))hud.setClean(true)
  if(params.has('crowd'))sim.crowd=true
  if(params.has('touch'))input.setTouch(true)
  if(params.has('low')){stage.low=true;stage.resize()}
  const initial=params.get('style')
  if(initial==='A'||initial==='C')stage.change(initial)
  updateHud()
  render()

  // 명시적인 로컬 검사 모드에서만 시계를 수동 조작한다. 모든 판정과 렌더링은 평소와 같은 함수를 거친다.
  if(lab){
    Object.assign(window,{gs:{
      get game(){return sim},
      input,stage,hud,fx,control,stats,render,
      step(seconds:number) {
        if(!manual)throw new Error('수동 시계가 꺼져 있습니다.')
        advance(seconds)
        render()
      },
      state() {
        const p=sim.hero
        return {
          time:sim.time,ticks:sim.ticks,style:stage.style,paused,player:{...p},hp:sim.hp,focus:sim.focus,level:sim.level,xp:sim.xp,
          camera:stage.focus.toArray(),zoom:stage.zoom,faded:stage.faded.slice(),feet:stage.project(p.x,groundY(p.x,p.z),p.z),
          actors, enemies:sim.enemies, shots:sim.shots, event:sim.events, fishing:sim.fishing, bob:sim.bob,
          fish:sim.fish,berries:sim.berries,flowers:sim.flowers,found:sim.discovered,near:sim.hint(),notice:sim.notice,
          hits:sim.hitCount,defeated:sim.defeated,dodged:sim.dodged,mode:sim.crowd?24:5,stats:stats(),manual
        }
      },
      manual(value:boolean){manual=value;last=0;dirty=true},
      get test(){return measurement ?? results},
      controls,groundY
    }})
  }
  document.documentElement.dataset.ready='true'
  requestAnimationFrame(animate)
  // 첫 화면을 그린 뒤 다른 두 화풍을 프레임당 약 2ms씩 미리 준비한다.
  // 움직이거나 공격할 때와 탭을 벗어난 동안에는 입력과 현재 장면을 우선한다.
  const remaining:Style[]=['A','C']
  function preload(){
    if(!visible || measurement || results || !paused && (sim.command || sim.hero.action!=='idle' || input.pressed.size || input.finger!==-1)){
      setTimeout(preload,175)
      return
    }
    if(stage.prepare(remaining[0],2))remaining.shift()
    if(remaining.length)requestAnimationFrame(preload)
  }
  if(!manual)requestAnimationFrame(()=>requestAnimationFrame(preload))
}

try {
  run()
} catch (error) {
  console.error(error)
  document.querySelector<HTMLElement>('#game')!.hidden=true
  const panel=document.querySelector<HTMLElement>('#error')!
  panel.hidden=false
  panel.textContent='3D 공원을 열 수 없어요. WebGL 2가 켜져 있는지 확인하고 다시 열어 주세요. '+String(error)
}
