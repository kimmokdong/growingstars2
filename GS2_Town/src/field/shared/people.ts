export const people=['s01','s06','s07','s08','s09','s10','s11','s12']
export const tools=['weapon','net','finder','lens'] as const
export type Tool=typeof tools[number]
export const motions=['attack','dodge','skill','pierce','gather','dig','pick','hurt','happy'] as const
export type Motion={name:typeof motions[number];at:number;combo?:number}
const town=(zone:string)=>zone==='town'||zone==='yard'
export const sameZone=(a:string,b:string)=>a==='puzzle'?false:a===b||town(a)&&town(b)
