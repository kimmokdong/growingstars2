import { cards, defaultLook, fixedLook, type Look } from './options.ts'

type Key=Exclude<keyof Look,'skin'>
const facial:Key[]=['face','eyes','brows','nose','mouth','hair']
export const sameLook=(a:Look,b:Look)=>(Object.keys(a) as Key[]).every(k=>a[k]===b[k])
interface Snapshot { look:Look; picked:Set<Key> }

// 보유 외형과 편집 중인 외형을 분리한다. 취소하기 위해 저장소를 되감는 과정은 필요가 없다.
export class Draft {
  private states:Snapshot[]=[]
  private selected:Set<Key>
  look:Look
  constructor(look:Look,first:boolean){
    this.look=fixedLook(look)
    const suggested=defaultLook(look.type)
    this.selected=new Set(facial.filter(k=>!first||suggested[k]!==look[k]))
  }
  get canUndo(){return this.states.length>0}
  private replace(look:Look,selected:Set<Key>){
    const samePicked=facial.every(k=>this.selected.has(k)===selected.has(k))
    if(samePicked&&sameLook(look,this.look))return false
    this.states.push({look:this.look,picked:this.selected})
    if(this.states.length>32)this.states.shift()
    this.look=look
    this.selected=selected
    return true
  }
  candidate(type:number){
    const next={...this.look,type},suggested=defaultLook(type)
    for(const field of facial)if(!this.selected.has(field))next[field]=suggested[field]
    return next
  }
  change(key:Key,value:number){
    const next={...this.look,[key]:value}
    const chosen=new Set(this.selected)
    if(key==='type'){
      return this.replace(this.candidate(value),chosen)
    }else if(facial.includes(key))chosen.add(key)
    return this.replace(next,chosen)
  }
  shuffle(random=Math.random){
    const next={...this.look}
    const fields=['face','eyes','brows','nose','mouth'] as const
    for(const k of fields)next[k]=Math.floor(random()*cards[k].length)
    if(fields.every(k=>next[k]===this.look[k]))next.eyes=(next.eyes+1)%cards.eyes.length
    next.eyeColor=Math.floor(random()*6)
    return this.replace(next,new Set([...this.selected,...fields]))
  }
  preset(i:number){return this.replace(defaultLook(i),new Set(facial))}
  reset(key:Key){
    const standard=facial.includes(key)?defaultLook(this.look.type):defaultLook()
    return this.change(key,standard[key])
  }
  undo(){
    const last=this.states.pop()
    if(!last)return false
    this.look=last.look
    this.selected=last.picked
    return true
  }
}
