// 편집기와 배치 검사에서는 같은 순서로 한 번에 끝까지 진행한다.
export function synchronous<A extends unknown[],T>(parts:(...args:A)=>Generator<number|void,T>){
 return (...args:A):T=>{
  const it=parts(...args)
  let step=it.next()
  while(!step.done)step=it.next()
  return step.value
 }
}

// 배치 순서를 유지하며 빈 칸만 당긴다. 대규모 식생 배열을 필터마다 복제하지 않는다.
export function* retainPlants<T>(list:T[],keep:(item:T)=>boolean){
 let n=0
 for(let i=0;i<list.length;i++){
  if((i&255)===0)yield
  const item=list[i]
  if(!keep(item))continue
  if(i!==n)list[n]=item
  n++
 }
 list.length=n
}
