const retry=30000

export function initialQuality(userAgent:string,cores:number){
 const slow=userAgent.includes('CrOS')||cores<=4
 return {value:slow ? .68 : 1,changed:0,previous:0,wait:retry,until:0}
}

export function nextQuality(q:ReturnType<typeof initialQuality>,t:number,recent:number[]){
 if(q.previous&&t-q.changed>=10000)q={...q,previous:0,wait:retry}
 if(t-q.changed<=4100||recent.length!==3)return q
 if(recent.every(f=>f<33)){
  // 이번 실패에는 현재 대기 시간을 쓰고 다음 실패부터 두 배로 늘린다.
  if(q.previous)return {value:q.previous,changed:t,previous:0,wait:Math.min(240000,q.wait*2),until:t+q.wait}
  if(q.value>.66)return {...q,value:Math.max(.66,+(q.value-.16).toFixed(2)),changed:t}
 }
 if(t>=q.until&&q.value<1&&recent.every(f=>f>=45)){
  return {...q,value:Math.min(1,+(q.value+.1).toFixed(2)),changed:t,previous:q.value}
 }
 return q
}
