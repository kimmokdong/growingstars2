// 합류부에서 차체가 겹칠 조합은 두 차의 출발 주기를 나눈다.
// 생성할 때만 여섯 주기의 배차를 계획하고 실행 중에는 차선별 6비트만 검사한다.
export async function dispatch(plan,valid){
 const {fleet,gap}=await import('../src/field/shared/traffic.ts')
 const conflicts=plan.lanes.map(()=>new Map())
 function pair(a,b){
  const set=conflicts[a.line]
  const offset=(b.model-a.model+6)%6
  set.set(b.line,(set.get(b.line)||0)|(1<<offset))
 }
 for(let time=0;time<=21000;time+=70){
  const cars=fleet(time).filter(c=>valid([c.x,c.z])).sort((a,b)=>a.x-b.x)
  for(let i=0;i<cars.length;i++){
   const a=cars[i]
   for(let j=i+1;j<cars.length&&cars[j].x<a.x+5.5;j++){
    const b=cars[j]
    if(Math.abs(a.z-b.z)>5.5||Math.abs(a.y-b.y)>1||a.line===b.line)continue
    const near=(a,b)=>{const {side,ahead}=gap(a,b);return side<1.96&&Math.abs(ahead)<4.8}
    if(near(a,b)&&near(b,a)){pair(a,b);pair(b,a)}
   }
  }
 }
 const order=conflicts.map((_,i)=>i).sort((a,b)=>conflicts[b].size-conflicts[a].size)
 const allowed=order.map(()=>0)
 for(let n=0;n<6;n++)for(const id of order){
  for(const step of [0,3,1,4,2,5]){
   const m=(step+id)%6
   if(allowed[id]&(1<<m))continue
   let block=false
   for(const [peer,offsets] of conflicts[id]){
    if(((allowed[peer]<<6|allowed[peer])>>m)&offsets){block=true;break}
   }
   if(!block){allowed[id]|=1<<m;break}
  }
 }
 console.log('시차 배차',allowed.filter(d=>d!==63).length,'미배차',allowed.flatMap((d,i)=>d?[]:[i]))
 return allowed
}
