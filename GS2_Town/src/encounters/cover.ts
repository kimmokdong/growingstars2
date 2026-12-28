import * as T from 'three'
import {groundShade,mesh,disposeAll} from '../activities/art'
import {makeCreature,type Kind} from '../creatures'
import {byId} from '../data'
import type {Game} from '../game'
import {place} from '../navigation'
import {decorate} from './arena'
import {Warning} from './marks'
import {guides,heading,names,prepare,type Pattern} from './patterns'
import {Readout} from './readout'
import {seePupil,StudentView} from './sight'

// 로컬 미리보기에서만 본편 카메라·모델·바닥 예고를 똑같은 위치로 고정한다.
// 학생이 있어 달라진 픽셀 중 적과 겹쳐도 원래 색이 유지되는 비율을 두 장면에서 비교한다.
type Setup = {kind:Kind; pattern:Pattern; front:number; side:number; hit?:number; action?:'attack'|'dodge'}
const scenes:Record<string,Setup>={
  eye: {kind:'owl',pattern:'eye',front:.24,side:-.227,hit:.92,action:'attack'},
  center: {kind:'owl',pattern:'eye',front:.30,side:0},
  edges: {kind:'owl',pattern:'whorl',front:1.09,side:.45},
  clear: {kind:'owl',pattern:'wing',front:-2.4,side:.95},
  leap: {kind:'eraser',pattern:'leap',front:.54,side:.08},
  ink: {kind:'ink',pattern:'ink',front:.59,side:-.03},
  tail: {kind:'ruler',pattern:'tail',front:.22,side:.08},
  charge: {kind:'clip',pattern:'charge',front:.43,side:-.05,action:'dodge'},
}
const height={owl:2.17,eraser:1.5,ink:1.54,ruler:1.36,clip:1.42}
const delta=(a:Uint8Array,b:Uint8Array,i:number)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
export function coverTest(game:Game){
  const stage=game.stage, renderer=stage.renderer, hero=game.hero
  const loc=place('arena4'), center={x:loc.x,z:loc.z}
  const level=new T.Group(),foot=new StudentView()
  stage.scene.add(level)
  stage.frameAnchor={...center,width:12.32}
  stage.time=2.621
  decorate(level,center,4)
  const warning=new Warning(level,center,false)
  const shadow=mesh(level,new T.PlaneGeometry(1.42,1.15).rotateX(-Math.PI/2),groundShade(),center.x,.09,center.z)
  shadow.renderOrder=5
  byId('s-zone').textContent=loc.name
  byId('s-time').textContent='화면 검토'
  byId('s-hp').textContent='100 / 100'
  let cleanup=()=>{}
  const render=()=>renderer.render(stage.scene,stage.camera)
  function check(id:string,mode:'before'|'after'){
    cleanup()
    const {kind,pattern,front,side,hit=0,action}=scenes[id]
    const foe={x:center.x+(front+side)*Math.SQRT1_2,z:center.z+(front-side)*Math.SQRT1_2}
    const readout=new Readout([kind])
    const raw=makeCreature(kind,0),edited=makeCreature(kind,0)
    seePupil(edited.root,foot)
    cleanup=()=>{
      readout.dispose()
      for(const actor of [raw,edited]){actor.root.removeFromParent();actor.dispose()}
    }
    hero.place(center,heading(center,foe))
    hero.armed=true
    hero.stop()
    if(action){hero.play(action,.43,1);hero.elapsed=.16}
    const plan=prepare(pattern,foe,hero,center,3)
    warning.show(plan)
    warning.update(plan,.4,false)
    shadow.scale.setScalar(kind==='owl'?1.46:1)
    shadow.position.set(foe.x,.090,foe.z)
    for(const actor of [raw,edited]){
      actor.root.position.set(foe.x,0,foe.z)
      actor.root.rotation.y=heading(foe,hero)
      actor.pose({time:stage.time,phase:'signal',hit,progress:.4,speed:0})
      actor.root.visible=false
      level.add(actor.root)
    }
    stage.refocus()
    stage.draw(.016,game.nav,10.1)
    foot.update(hero,stage.camera,stage.avatar.tip)
    const feet=stage.screen(hero.x,hero.y,hero.z)
    const head=stage.screen(hero.x,hero.y+1.77,hero.z)
    const ratio=renderer.domElement.width/renderer.domElement.clientWidth
    const ctx=renderer.getContext()
    const sidePx=Math.round((feet.y-head.y)*.625*ratio)
    const x=Math.round(feet.x*ratio)-sidePx
    const y=renderer.domElement.height-Math.round(feet.y*ratio)-Math.round(sidePx*.45)
    const w=2*sidePx,h=Math.round(2.65*sidePx)
    function sample(){
      render()
      const image=new Uint8Array(w*h*4)
      ctx.readPixels(x,y,w,h,ctx.RGBA,ctx.UNSIGNED_BYTE,image)
      return {image,calls:renderer.info.render.calls,tris:renderer.info.render.triangles}
    }
    stage.avatar.root.visible=false
    const ground=sample()
    stage.avatar.root.visible=true
    const alone=sample()
    raw.root.visible=true
    const before=sample()
    raw.root.visible=false;edited.root.visible=true
    const after=sample()
    let pixels=0,retained=0,old=0
    for(let i=0;i<alone.image.length;i+=4){
      if(delta(ground.image,alone.image,i)<76)continue
      pixels++
      if(delta(alone.image,before.image,i)<=65)old++
      if(delta(alone.image,after.image,i)<=65)retained++
    }
    raw.root.visible=mode==='before';edited.root.visible=!raw.root.visible
    readout.update(names[kind],kind==='owl'?'3장 / 3장':'0 / 2',guides[pattern],.4,0,0,false)
    readout.place(game,0,foe.x,height[kind],foe.z,.34,true)
    const bar=document.querySelector<HTMLElement>('.book-bar')!
    if(mode==='before'){
      const p=stage.screen(foe.x,height[kind],foe.z)
      bar.style.transform='translate(-50%,-100%) translate('+p.x+'px,'+p.y+'px)'
      bar.style.opacity='1'
    }
    const b=bar.getBoundingClientRect()
    render()
    return {id,kind,pattern,action,front,side,pixels,heroRetained:{before:old/pixels,after:retained/pixels},
      before:{calls:before.calls,tris:before.tris},after:{calls:after.calls,tris:after.tris},
      barOverlap: b.right>head.x-17 && b.left<head.x+17 && b.bottom>head.y && b.top<feet.y}
  }
  Object.assign(window,{__cover:{scenes:Object.keys(scenes),check,dispose:()=>{cleanup();level.removeFromParent();disposeAll(level)}}})
}
