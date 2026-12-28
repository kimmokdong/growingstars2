import { controls } from './motion.ts'
import type { Style } from './world.ts'

// 평소의 입력과 같은 정규화 함수와 120Hz 물리 시계를 이용한다.
// 한 바퀴 660틱(5.5초)으로 끝점이 정확히 갈림길 원점에 돌아온다.
const route=[[-.43,0],[.43,0],[0,-.43],[0,.43],[-1,0],[1,0],[0,0]].map(([x,y])=>controls(x,y))
export function routeInput(tick:number) {
  const k=tick%660
  const slot=k<66?0:k<132?1:k<182?6:k<223?2:k<264?3:k<360?6:k<386?4:k<412?5:6
  return route[slot]
}
export const trials = [5,24].flatMap(mode=> (['A','B','C'] as Style[]).map(style=>({mode,style})))
type Frame = {
  width:number; height:number; visible:number; calls:number; triangles:number; style:Style
}
function counts(a:number[]) {
  return {mean:+(a.reduce((s,n)=>s+n,0)/a.length).toFixed(2),min:Math.min(...a),max:Math.max(...a)}
}
export class WindowSample {
  start=-1
  prev=-1
  warmupMs=0
  maxDistance=0
  intervals:number[]=[]
  calls:number[]=[]
  triangles:number[]=[]
  get warm(){return !this.warmupMs}
  progress(now:number) {
    return this.warm?Math.min(1,(now-this.start)/5500):Math.min(1,(now-this.start)/22000)
  }
  observe(now:number,frame:Frame,ticks:number,distance:number) {
    if(this.start<0){this.start=this.prev=now;return}
    const elapsed=now-this.start
    if(this.warm) {
      if(elapsed>=5500) {
        this.warmupMs=Math.round(elapsed)
        this.start=this.prev=now
        return 'restart' as const
      }
      return
    }
    this.intervals.push(now-this.prev)
    this.calls.push(frame.calls)
    this.triangles.push(frame.triangles)
    this.maxDistance=Math.max(this.maxDistance,distance)
    this.prev=now
    if(elapsed<22000 || ticks<2640)return
    const dt=this.intervals, n=dt.length
    const sorted=dt.slice().sort((a,b)=>a-b)
    const percentile=(p:number)=>+sorted[Math.ceil(n*p)-1].toFixed(3)
    const histogram:Record<string,number>={}
    for (const interval of dt) {
      const bucket=interval.toFixed(1)
      histogram[bucket]=(histogram[bucket]??0)+1
    }
    return {
      style:frame.style,mode:frame.visible,warmupMs:this.warmupMs,durationMs:Math.round(elapsed),frameCount:n,
      fps:+(n*1000/elapsed).toFixed(2),meanMs:+(elapsed/n).toFixed(3),p95Ms:percentile(.95),p99Ms:percentile(.99),
      maxMs:percentile(1),over33ms:dt.filter(v=>v>1000/30).length,drawCalls:counts(this.calls),triangles:counts(this.triangles),
      people:[frame.visible],resolution:[frame.width+'×'+frame.height],ticks,
      maxDistance:+this.maxDistance.toFixed(3),frameTimeHistogram:histogram
    }
  }
}

type Row=Exclude<ReturnType<WindowSample['observe']>,undefined|'restart'>
export class DeviceTest {
  rows:Row[]=[]
  sample=new WindowSample()
  resolution: string
  quality:string
  progress=document.querySelector<HTMLElement>('#measure')!
  caption=document.querySelector<HTMLElement>('#measure span')!
  fill=document.querySelector<HTMLElement>('#measure i')!
  result=document.querySelector<HTMLElement>('#comparison')!
  get condition(){return trials[this.rows.length]}
  constructor(width:number,height:number,low:boolean) {
    this.quality=low?'절전':'기본'
    this.resolution=width+'×'+height
    this.progress.hidden=false
    this.result.hidden=true
    this.update(0)
  }
  update(k:number) {
    const {mode,style}=this.condition
    const content=(this.rows.length+1)+'/6　'+style+' · '+mode+'명　'+(this.sample.warm?'준비 중':'측정 중')+'　'+Math.round(k*100)+'%'
    if(this.caption.textContent!==content) {
      this.caption.textContent=content
      this.fill.style.width=(this.rows.length+(this.sample.warm?.2*k:.2+.8*k))/6*100+'%'
    }
  }
  add(now:number,frame:Frame,ticks:number,distance:number) {
    const {mode,style}=this.condition
    if(frame.visible!==mode || frame.style!==style || frame.width+'×'+frame.height!==this.resolution)return 'invalid'
    const value=this.sample.observe(now,frame,ticks,distance)
    if(value==='restart')return 'restart'
    if(!value){this.update(this.sample.progress(now));return}
    this.rows.push(value)
    if(this.rows.length===trials.length)return 'done'
    this.sample=new WindowSample()
    this.update(0)
    return 'next'
  }
  show() {
    this.progress.hidden=true
    this.result.hidden=false
    this.result.querySelector('p')!.textContent=this.resolution+' · '+this.quality+' 화질 · 각 22초 이상'
    this.result.querySelector('tbody')!.innerHTML=this.rows.map(r=>`
      <tr><td>${r.style} · ${r.mode}명</td>
      <td class="${r.fps>=30?'good':'slow'}">${r.fps.toFixed(1)}</td>
      <td>${r.p95Ms.toFixed(1)} ms</td><td>${Math.round(r.drawCalls.mean)}</td>
      <td>${Math.round(r.triangles.mean).toLocaleString('ko-KR')}</td></tr>`).join('')
  }
  download() {
    const local={resolution:this.resolution,quality:this.quality,trials:this.rows}
    const uri=URL.createObjectURL(new Blob([JSON.stringify(local,null,2)],{type:'application/json'}))
    const a=document.createElement('a')
    a.href=uri
    a.download='GS2-'+this.resolution+'-'+this.quality+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(uri),1000)
  }
}
