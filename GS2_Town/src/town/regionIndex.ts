type RegionBounds={
  bounds:{min:{x:number;z:number};max:{x:number;z:number}}
  reach:number
}

// 1배 시점에서 보일 가능성이 있는 범위를 먼저 칸마다 기록한다.
// 실제 가림과 높이 검사는 기존 카메라가 담당한다. 셔틀·전망·편집기 전환도 지원한다.
const cell=(v:number)=>Math.floor(v/48)
const key=(x:number,z:number)=>x+z*8192

export class RegionIndex<T extends RegionBounds>{
  private bins=new Map<number,T[]>()
  private empty:T[]=[]
  private previous?:T[]
  private reach=0
  private wide?:{left:number;right:number;top:number;bottom:number;items:T[]}
  private indexed=0;

  *prepare(rows:T[]){
    this.wide=undefined
    for(;this.indexed<rows.length;this.indexed++){
      const row=rows[this.indexed],{bounds:{min,max},reach}=row
      this.reach=Math.max(this.reach,reach)
      const left=cell(min.x-reach),right=cell(max.x+reach)
      const top=cell(min.z-reach),bottom=cell(max.z+reach)
      for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++){
        const id=key(x,z)
        const bin=this.bins.get(id)
        if(bin)bin.push(row)
        else this.bins.set(id,[row])
      }
      if(this.indexed%256===255)yield (this.indexed+1)/rows.length
    }
  }

  private around(rows:T[],x:number,z:number,scale:number){
    if(scale<=1)return this.bins.get(key(cell(x),cell(z)))??this.empty
    // 각 칸에는 이미 1배 여백이 있다. 전망·엽서에서 넓어진 만큼의 인접 칸만 합친다.
    const pad=(scale-1)*this.reach
    const left=cell(x-pad),right=cell(x+pad),top=cell(z-pad),bottom=cell(z+pad)
    const old=this.wide
    if(old&&old.left===left&&old.right===right&&old.top===top&&old.bottom===bottom)return old.items
    if((right-left+1)*(bottom-top+1)>=this.bins.size)return rows
    const found=new Set<T>()
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const list=this.bins.get(key(i,j))
      if(list)for(const row of list)found.add(row)
    }
    const items=[...found]
    this.wide={left,right,top,bottom,items}
    return items
  }

  select(rows:T[],x:number,z:number,inspection:boolean,scale=1):T[]{
    // 시연용 작은 장면이나 준비 중 추가된 구조물에는 전체 검사를 유지한다.
    const list=inspection||this.indexed!==rows.length?rows:this.around(rows,x,z,scale)
    const old=this.previous
    this.previous=list
    if(!old||old===list||list===rows)return list
    if(old===rows)return rows
    // 아래 선별에서 이전 칸의 물체도 한 번은 검사해야 남은 메시와 GPU 버퍼를 해제할 수 있다.
    return [...new Set([...list,...old])]
  }

  clear(){
    this.bins.clear()
    this.reach=0
    this.wide=undefined
    this.indexed=0
    this.previous=undefined
  }
}
