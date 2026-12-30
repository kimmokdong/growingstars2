import {Scene,type Group} from 'three'
import type {Feed} from '../shared/terrarium.ts'
import {swimmer,swimTogether} from './classSwim.ts'
import {buffet,crawler,forageTogether,ripples} from './classInsects.ts'
import {basin,classGarden,plantBed} from './forestProps.ts'
import type {Resident} from './residents.ts'

// 교실의 합동 관찰 장면. 표본은 서식지 메뉴에서만 보여 주며 각 기증 기록을 한 번씩 놓는다.
export function classLife(layer:Scene,water:boolean){
 let fish:ReturnType<typeof swimmer>[]=[],bugs:ReturnType<typeof crawler>[]=[]
 const snack=water?undefined:buffet(layer)
 const waves=water?undefined:ripples(layer)
 if(!water)classGarden(layer)
 let pool:Scene|undefined
 let last:number|undefined
 const members=()=>water?fish:bugs
 function sync(rows:Resident[]){
  const previous=new Map(members().map(a=>[a.root.userData.resident,a]))
  function keep<T extends ReturnType<typeof swimmer>|ReturnType<typeof crawler>>(row:Resident,make:(r:Resident)=>T):T{
   const a=previous.get(row.id) as T|undefined
   if(a){
    previous.delete(row.id)
    return a
   }
   const next=make(row)
   layer.add(next.root)
   return next
  }
  if(water)fish=rows.map(row=>keep(row,swimmer))
  else{
   bugs=rows.map(row=>keep(row,crawler))
   const pond=bugs.some(b=>b.wet||b.dragon)
   if(pond&&!pool){
    pool=new Scene()
    layer.parent?.add(pool)
    plantBed(pool,'pool',basin.x,basin.y,basin.z,true)
   }else if(!pond&&pool){pool.removeFromParent();pool=undefined}
  }
  const gone:Group[]=[]
  for(const a of previous.values()){
   a.root.removeFromParent()
   gone.push(a.root)
  }
  return gone
 }
 function tick(time:number,feed:Feed|null){
  // 느린 기기에서도 방향 전환과 몸 사이 간격을 한 번에 크게 바꾸지 않는다.
  // 학급 시각에 맞춰 약 1/60초씩 나누고, 오래 닫아 둔 화면의 뒷부분만 다시 계산한다.
  const span=last===undefined?0:Math.min(125,Math.max(0,time-last))
  const steps=Math.max(1,Math.round(span*.06)),slice=span/steps
  last=time
  for(let n=steps-1;n>=0;n--){
   const at=time-slice*n
   if(water)swimTogether(fish,at/1000,slice/1000)
   else{
    const count=forageTogether(bugs,at,slice/1000,feed)
    if(!n)snack?.(at,feed,count)
    waves?.(bugs,at/1000)
   }
  }
 }
 layer.addEventListener('removed',()=>pool?.removeFromParent())
 return {sync,tick,get actors(){return members()},state:(i:number)=>members()[i]?.status??''}
}
