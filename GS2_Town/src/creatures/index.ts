import { SkinnedMesh, Sphere, Vector3 } from 'three'
import { type Build, type Creature, type Frame, type Kind, type State, Toy, bell, ease, sat } from './rig.ts'
import { stationery } from './finish.ts'
import { eraser } from './eraser.ts'
import { ink } from './ink.ts'
import { ruler } from './ruler.ts'
import { clip } from './clip.ts'
import { owl } from './owl.ts'

export type { Kind, Creature, State, Phase } from './rig.ts'
export const creatureNames={eraser:'통통 지우개',ink:'잉크 달팽이',ruler:'줄자 도마뱀',clip:'클립 집게',owl:'책장 올빼미'}
const books:Record<Kind,Build>={eraser,ink,ruler,clip,owl}
const still:State={phase:'watch',progress:0,hit:0,speed:0,time:0}

export function makeCreature(kind:Kind,seed=0):Creature{
  const t=new Toy(seed)
  const base=t.joint('발밑')
  const play=books[kind](t,base)
  const rig=t.finish(),root=rig.root
  root.name=creatureNames[kind]
  const mesh=root.children[0] as SkinnedMesh
  const coat=stationery()
  mesh.name=root.name+' · 리그'
  mesh.material=coat.mat
  mesh.boundingSphere=new Sphere(new Vector3(0,kind==='owl'?.871:.582,0),2.15)
  const delay=seed*.7162
  const frame:Frame={t:0,p:0,phase:'watch',hit:0,walk:0,step:0,breath:0,look:0,blink:0,wind:0,rush:0,rest:0,end:0,fire:0}
  let disposed=false
  function pose({time,phase,progress,hit,speed}:State){
    if(disposed)return
    const f=frame,p=sat(progress),clock=time+delay
    f.t=clock;f.p=p;f.phase=phase;f.hit=sat(hit)
    f.walk=phase==='approach'?sat(speed/1.34):0
    f.step=f.walk*Math.sin(clock*10.34)
    f.breath=Math.sin(clock*3.47)
    f.look=phase==='watch'?Math.sin(clock*1.779):0
    f.blink=1-ease(.028,.107,Math.abs((clock%3.86)-2.598))
    f.wind=phase==='signal'?ease(0,.837,p):phase==='rush'?1-ease(0,.166,p):0
    f.rush=phase==='rush'?ease(0,.113,p)*(1-ease(.908,1,p)):0
    f.rest=phase==='rest'?Math.sin(Math.PI*p):0
    f.end=phase==='defeat'?ease(.049,1,p):0
    // 발사 반동이 예고와 회복에 넘어가지 않게 양 끝의 속도까지 0으로 줄인다.
    const fire=phase==='rush'?bell(p,.1,.072)+bell(p,.5,.072)+bell(p,.9,.072):0
    f.fire=fire*ease(0,.056,p)*(1-ease(.944,1,p))
    const size=1-.999*f.end
    base.scale.set(size*(1+.117*f.hit),size*(1-.153*f.hit-.106*f.rest),size*(1+.096*f.hit))
    base.rotation.y=.049*f.hit+f.end*3.25
    coat.hit.value=f.hit
    coat.warning.value=f.wind*(.636+.322*Math.sin(clock*23))
    play(f)
    for(const update of t.features)update(f)
  }
  function dispose(){
    if(disposed)return
    disposed=true
    rig.dispose();coat.mat.dispose()
  }
  pose(still)
  root.updateMatrixWorld(true)
  return {root,pose,dispose}
}
