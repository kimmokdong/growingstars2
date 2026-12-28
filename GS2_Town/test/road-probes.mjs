// 같은 검사기를 도시 전체 소품을 놓기 전(Node)과 놓은 뒤(Chrome)에 호출한다.
export function probes(walkable,route,lines,walks){
 const errors=[],samples=[],denied=[]
 let probes=0,pairs=0,edges=0
 const point=([x,z])=>({x,z})
 const sample=(tag,a,b,r=.22)=>{
   const length=Math.hypot(a.x-b.x,a.z-b.z)
   const n=Math.max(1,Math.ceil(length/.08))
   for(let i=0;i<=n;i++){
     const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
     probes++
     if(!walkable(x,z,r)){errors.push({tag,x,z,r});break}
   }
   return length
 }
 const check=(p,q,id,limit)=>{
   const path=route(p,q)
   let last=p,distance=0
   for(const end of path){
     distance+=sample(id+' 길 찾기',last,end)
     last=end
   }
   if(!path.length||Math.hypot(last.x-q.x,last.z-q.z)>.01||distance>limit)
     errors.push({id,reason:'보행자 길 찾기 실패 또는 우회',p,q,distance,path})
   pairs++
   return +distance.toFixed(2)
 }
 for(const line of lines){
   const {id,a,b,width,span,name}=line,p=point(a),q=point(b)
   const len=Math.hypot(p.x-q.x,p.z-q.z),vx=(p.z-q.z)/len,vz=(q.x-p.x)/len
   for(const side of [0,-1,1]){
     const s=(width/2-.36)*side
     sample(id+' 보행 '+side,{x:p.x+s*vx,z:p.z+s*vz},{x:q.x+s*vx,z:q.z+s*vz})
     if(!side)continue
     const x=(p.x+q.x)/2+vx*(width/2+.1)*side,z=(p.z+q.z)/2+vz*(width/2+.1)*side
     if(walkable(x,z))errors.push({id,reason:'흰 띠 바깥의 차도 진입',x,z})
     edges++
   }
   for(const s of [p,q]){
     if(!walkable(s.x,s.z,.7))errors.push({id,reason:'대기 공간 부족',s})
   }
   samples.push({id,name,a,b,width,span,forward:check(p,q,id,len+1.6),reverse:check(q,p,id,len+1.6)})
 }
 for(const path of walks){
   for(let i=1;i<path.length;i++)sample('교문 둘레',point(path[i-1]),point(path[i]),.47)
 }
 for(const [x,z] of [[66.726,3.685],[67,-47],[0,96],[591,-133],[640,-566],[75,33],[-880,210],[901,0],[0,-13]]){
   if(walkable(x,z))errors.push({x,z,reason:'금지 구간 진입'})
   else denied.push([x,z])
 }
 check({x:50,z:4},point(lines[0].b),'교문에서 건너편',41)
 check(point(lines[0].b),{x:60.7,z:27},'건너편에서 꽃밭',63)
 check({x:60.7,z:27},point(lines[0].a),'꽃밭에서 대기 공간',45)
 return {count:lines.length,pairs,probes,edges,errors,samples,denied}
}
