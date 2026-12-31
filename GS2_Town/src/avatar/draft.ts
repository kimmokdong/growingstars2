import { defaultLook, ensembles, fixedLook, startingLook, type Look } from './options.ts'

type Key=Exclude<keyof Look,'skin'>
const facial:Key[]=['eyes','brows','mouth','hair']
export const sameLook=(a:Look,b:Look)=>(Object.keys(a) as Key[]).every(k=>a[k]===b[k])
// 추천 범위만 나눈다. 직접 고를 때는 양쪽 모두 전체 카드를 사용한다.
const pools=[
  {eyes:[0,1,3,5],brows:[0,1,2,4],mouth:[0,1,2,4],eyeColor:[0,1,2,3,4,5]},
  {eyes:[0,2,4,5],brows:[0,1,3],mouth:[0,2,3,4],eyeColor:[0,1,2,3,4,5]},
]
const fields=Object.keys(pools[0]) as (keyof typeof pools[0])[]
interface Snapshot { look:Look; picked:Set<Key>; manual:Set<Key> }

// 보유 외형과 편집 중인 외형을 분리한다. 취소하기 위해 저장소를 되감는 과정은 필요가 없다.
export class Draft {
  private states:Snapshot[]=[]
  private selected:Set<Key>
  private manual=new Set<Key>()
  look:Look
  constructor(look:Look,first:boolean){
    this.look=fixedLook(look)
    const suggested=startingLook(look.type)
    this.selected=new Set(facial.filter(k=>!first||k!=='hair'&&suggested[k]!==look[k]))
  }
  get canUndo(){return this.states.length>0}
  get canShuffle(){return fields.some(k=>!this.manual.has(k))}
  isFixed(key:Key){return this.manual.has(key)}
  private replace(look:Look,selected:Set<Key>,manual=this.manual){
    look=fixedLook(look)
    const samePicked=facial.every(k=>this.selected.has(k)===selected.has(k))
    if(samePicked&&fields.every(k=>this.manual.has(k)===manual.has(k))&&sameLook(look,this.look))return false
    this.states.push({look:this.look,picked:this.selected,manual:this.manual})
    if(this.states.length>32)this.states.shift()
    this.look=look
    this.selected=selected
    this.manual=manual
    return true
  }
  candidate(type:number){
    if(type===this.look.type)return this.look
    const next={...this.look,type},suggested=startingLook(type)
    for(const field of facial)if(!this.selected.has(field))next[field]=suggested[field]
    return next
  }
  change(key:Key,value:number){
    const next={...this.look,[key]:value}
    const chosen=new Set(this.selected)
    if(key==='type'){
      return this.replace(this.candidate(value),chosen)
    }else if(facial.includes(key))chosen.add(key)
    const manual=new Set(this.manual)
    if(key in pools[0])manual.add(key)
    return this.replace(next,chosen,manual)
  }
  shuffle(random=Math.random){
    const next={...this.look}
    const pool=pools[next.type],free=fields.filter(k=>!this.manual.has(k))
    if(!free.length)return false
    for(const k of free)next[k]=pool[k][Math.floor(random()*pool[k].length)]
    if(free.every(k=>next[k]===this.look[k])){
      const k=free[0],values=pool[k]
      next[k]=values[(values.indexOf(next[k])+1)%values.length]
    }
    return this.replace(next,this.selected)
  }
  preset(i:number){return this.replace(defaultLook(i),new Set(facial),new Set())}
  coordinate(){
    const outfit=ensembles[this.look.top]
    return !!outfit&&this.replace({...this.look,...outfit},this.selected)
  }
  reset(key:Key){
    if(key==='type')return this.change(key,0)
    const standard=facial.includes(key)||key==='eyeColor'?startingLook(this.look.type):defaultLook()
    const chosen=new Set(this.selected),manual=new Set(this.manual)
    chosen.delete(key);manual.delete(key)
    return this.replace({...this.look,[key]:standard[key]},chosen,manual)
  }
  undo(){
    const last=this.states.pop()
    if(!last)return false
    this.look=last.look
    this.selected=last.picked
    this.manual=last.manual
    return true
  }
}

// 첫 등교 창을 닫아도 되돌리기와 직접 고른 부위까지 함께 보관한다.
export class EditorDrafts {
  private first?:Draft
  open(look:Look,first:boolean){
    return first?(this.first??=new Draft(look,true)):new Draft(look,false)
  }
  clear(){this.first=undefined}
}
