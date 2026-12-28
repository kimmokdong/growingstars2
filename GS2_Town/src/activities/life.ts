export interface Place{x:number;z:number}
export const distance=(a:Place,b:Place)=>Math.hypot(b.x-a.x,b.z-a.z)
export const heading=(a:Place,b:Place)=>Math.atan2(b.x-a.x,b.z-a.z)
export const difference=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
