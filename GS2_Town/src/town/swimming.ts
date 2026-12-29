import type {MapData} from './map.ts'

// 수변 산책로에서 보이는 얕은 곳. 긴 축은 해당 지점의 물가와 나란하다.
export const shallows=[
 [321.3,-1161.5,.301],[394.6,-1128.9,.289],[697.4,-1229.8,-.95],
 [766.9,-1460.2,-.931],[733.9,-1309.4,-1.321],[188.7,-1632,-.502],
 [-228.5,-1210,-.86],[250.1,-1147,-.281],[446.3,-1400.4,-1.093],
 [503.1,-1481,2.272],[367.5,-1323.2,2.781],[540.8,-1387.7,2.098],
 [249.7,-1496.9,-2.211],[401.6,-1509.2,2.204],[470.7,-1158.8,-3.077],[771.1,-1561.8,-1.413]
] as const
export function swimming(site:number,a:number,i:number){
 const [x,z,r]=shallows[site],c=Math.cos(r),s=Math.sin(r)
 const long=2.94+.22*(site%4),short=1.41+(i?i%2?.19:-.17:0)
 const q=a-i*.46,dx=long*Math.sin(q),dz=short*Math.cos(q)
 return {x:x+dx*c-dz*s,z:z+dx*s+dz*c,yaw:Math.atan2(long*Math.cos(q),-short*Math.sin(q))-r}
}

// 두 체험 데크는 찌가 뜨는 앞쪽을 비워 둔다. 물고기 떼는 경관용이며 낚시 결과와 무관하다.
type SwimSite={x:number;z:number;yaw:number;along:number;across:number;lake:boolean;scale:number}
export function swimSites(data:MapData){
 const sites:SwimSite[]=shallows.map(([x,z,yaw],i)=>({x,z,yaw,along:2.12+.13*(i%4),across:.94,lake:true,scale:1}))
 function stream(x:number,z:number,yaw:number,along:number,across:number,scale:number){
  sites.push({x,z,yaw,along,across,lake:false,scale})
 }
 stream(587.84,-132.61,1.59,3.48,.97,1.06)
 stream(591.76,-138.9,1.59,3.29,1.03,.91)
 stream(114.29,-187.97,-.11,1.55,.78,.82)
 for(const f of data.features){
  if(f.layer!=='water')continue
  let lastX=Infinity,lastZ=Infinity
  for(let j=1;j<f.xy.length;j++){
   const [x,z]=f.xy[j-1],[a,b]=f.xy[j],len=Math.hypot(a-x,b-z)
   if(len<4.4)continue
   const width=f.bankWidths?Math.min(f.bankWidths[j-1],f.bankWidths[j]):f.width
   const count=Math.ceil(len/54)
   for(let i=0;i<count;i++){
    const t=(i+.5)/count,u=x+t*(a-x),v=z+t*(b-z)
    if(Math.hypot(u-589,v+133)<17||Math.hypot(u-114,v+188)<15||Math.hypot(u-lastX,v-lastZ)<26)continue
    stream(u,v,Math.atan2(b-z,a-x),Math.min(len*.31,width>3?3.6:2.31),Math.min(1.36,width*.24),width>3?.97:.63)
    lastX=u;lastZ=v
   }
  }
 }
 return sites
}
export function minnow(site:SwimSite,phase:number,i:number){
 // 대열 안에서 조금씩 다른 타원을 돈다. 위치의 미분으로 머리 방향을 정해 회전 때도 옆으로 미끄러지지 않는다.
 const {along,across,yaw}=site,c=Math.cos(yaw),s=Math.sin(yaw)
 const a=phase-i*.308+.061*Math.sin(i*4.5+phase)
 const w=along*(.903-.064*Math.sin(i*1.68))
 const r=across*(.84+.15*Math.cos(i*2.56))
 const u=w*Math.sin(a),v=r*Math.cos(a)+across*.147*Math.sin(i*3.76)
 const du=w*Math.cos(a),dv=-r*Math.sin(a)
 return {x:site.x+c*u-s*v,z:site.z+s*u+c*v,yaw:Math.atan2(du,dv)-yaw}
}
