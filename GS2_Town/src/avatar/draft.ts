import { defaultLook, fixedLook, type Look } from './options.ts'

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
  change(key:Key,value:number){
    const next={...this.look,[key]:value}
    const chosen=new Set(this.selected)
    if(key==='type'){
      const suggested=defaultLook(value)
      for(const field of facial)if(!chosen.has(field))next[field]=suggested[field]
    }else if(facial.includes(key))chosen.add(key)
    return this.replace(next,chosen)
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
