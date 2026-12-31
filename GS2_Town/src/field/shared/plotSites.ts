// 서쪽 10칸과 남쪽 14칸. 학생 번호를 고정해 교실 자리 교환과 분리한다.
export function farmBeds(){
 const x=-56.44,z=48.69
 return Array.from({length:24},(_,i)=>{
  const west=i<10
  const yaw=west?Math.PI/2-Math.atan2(3.007,102.433):-Math.atan2(1.321,64.565)
  const u=west?1.064+(9-i)*1.34:(i-10)*1.34
  return {x:x+u*Math.cos(yaw),z:z-u*Math.sin(yaw),yaw,kind:west?(9-i)%3:(i-10)%3}
 })
}
export const plots=farmBeds()
export const plotOwner=(index:number)=>'s'+String(index+1).padStart(2,'0')
export const plotNumber=(id:string)=>Number(id.slice(1))
export const hasPlot=(id:string)=>!!plots[plotNumber(id)-1]
export const noPlot='학교 텃밭은 1~24번 학생만 돌볼 수 있어요.'
export function plotApproach(id:string){
 const i=plotNumber(id)-1,b=plots[i]
 if(!b)return
 if(i===10)return {x:b.x+1.25,z:b.z-1.25}
 return {x:b.x+(i<10?1.7:0),z:b.z-(i<10?0:1.55)}
}
export const plotSites=[
 {id:'farm',name:'학교 텃밭',x:-49.74,z:47.1,radius:2.5},
 {id:'tap',name:'운동장 급수대',x:9.7,z:28.22,radius:1.65},
 {id:'toolshed',name:'텃밭 재료대',x:-36.45,z:47.38,radius:1.8}
] as const
export type PlotSite=typeof plotSites[number]['id']
type Point={x:number;z:number}
export function nearestPlot(p:Point){
 let closest=-1,best=2.65
 for(const [i,b] of plots.entries()){
  const d=Math.hypot(p.x-b.x,p.z-b.z)
  if(d<best){best=d;closest=i}
 }
 return closest
}
export function atPlotSite(p:Point){
 if(p.z<24||p.z>51||p.x>12||p.x< -59)return
 for(const site of plotSites)if(site.id!=='farm'&&Math.hypot(p.x-site.x,p.z-site.z)<=site.radius)return site
 if(p.x< -36&&nearestPlot(p)>=0)return plotSites[0]
}
