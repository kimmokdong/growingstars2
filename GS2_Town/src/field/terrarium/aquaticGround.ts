// 모래 높이. 바닥 그물, 물고기의 바닥 거리, 돌과 산호의 자리가 모두 이 값을 쓴다.
const {sin,cos}=Math
export const yAt=(x:number,z:number)=>.14+.045*sin(x*2.7+z)*cos(z*2-.7*x)+.045*sin(z*1.53+.85*x)+
 .13*Math.min(2,Math.max(0,Math.abs(x)-3))+
 (.052+.21*Math.min(1,Math.max(0,Math.abs(x)-1.7)))*Math.min(2,Math.max(0,-z-2.4))
