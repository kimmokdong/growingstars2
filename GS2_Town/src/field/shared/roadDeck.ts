// 야당과선교의 차선과 상판은 같은 경사를 쓴다. 동쪽 선로를 지난 뒤에만 낮아진다.
export const eastRamp=6.37
export function roadHeight(x:number,west:number,east:number,top:number,ramp=eastRamp){
 return top*Math.max(0,Math.min(1,(x-west)/14,(east-x)/ramp))
}
