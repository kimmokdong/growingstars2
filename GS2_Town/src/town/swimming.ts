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
