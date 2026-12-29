import type { WebGLRenderer } from 'three'

/** 교실에 머무는 동안 준비한다. 현관에 도착하면 같은 작업을 전경 속도로 이어 간다. */
export type TownPreparation={
  renderer?:WebGLRenderer
  foreground?:()=>boolean
  progress?:(fraction:number,label:string)=>void
}

type Scheduling={yield?:()=>Promise<void>}
const giveControl=()=>{
  const queue=(globalThis as {scheduler?:Scheduling}).scheduler
  if(queue?.yield)return queue.yield()
  return new Promise<void>(done=>setTimeout(done,0))
}

/** 반복문의 경계에서만 양보한다. 비동기 도중에도 지도·장식의 순서와 난수 소비량은 같다. */
export class Preparation {
  private value=0
  private started=performance.now()
  private budget=8
  private title=''
  private last=0
  private slices=0
  private longest=0
  private stamp=performance.now()
  private readonly stages:Record<string,{cpuMs:number;maxMs:number;yields:number}>={}
  constructor(private options:TownPreparation){}
  get stats(){
    return {ms:performance.now()-this.started,maxMs:this.longest,yields:this.slices,stages:this.stages}
  }
  private active(){return this.options.foreground?.()??true}
  private note(value:number,label:string){
    this.value=Math.max(value,this.value)
    if(this.title===label&&this.last>=this.value-.0025)return
    this.last=this.value;this.title=label
    this.options.progress?.(this.value,label)
  }
  private async handoff(){
    const active=this.active()
    if(!active&&typeof requestIdleCallback==='function'&&!document.hidden){
      const slack=await new Promise<number>(done=>requestIdleCallback(deadline=>done(deadline.timeRemaining()),{timeout:45}))
      this.budget=Math.max(3,Math.min(8,slack-1))
    }else{
      await giveControl()
      // 입장 대기 중에는 한 덩어리를 최대 한 프레임(30fps 기준) 내에서 처리한다.
      this.budget=active?28:5
    }
    this.stamp=performance.now()
    this.slices++
  }
  /** I/O 대기시간과 계산시간을 구분한다. */
  async ready(value:number,label:string){
    this.note(value,label)
    await this.handoff()
  }
  done(label:string){this.note(1,label)}
  async run(value:number,label:string,parts:Iterable<number|void>){
    // 모듈 다운로드나 직전 단계의 대기 시간은 이번 구간의 점유 시간에 포함하지 않는다.
    if(performance.now()-this.stamp>=this.budget)await this.handoff()
    const start=this.value
    this.note(start,label)
    const cost=this.stages[label]??={cpuMs:0,maxMs:0,yields:0}
    let beginning=performance.now()
    let fraction=0
    const finish=(t:number)=>{
      const elapsed=t-this.stamp
      cost.cpuMs+=t-beginning
      cost.maxMs=Math.max(cost.maxMs,elapsed)
      this.longest=Math.max(this.longest,elapsed)
    }
    for(const progress of parts){
      if(typeof progress==='number')fraction=progress
      const t=performance.now()
      if(t-this.stamp<this.budget)continue
      finish(t)
      this.note(start+(value-start)*fraction,label)
      await this.handoff()
      cost.yields++
      beginning=this.stamp
    }
    const end=performance.now()
    finish(end)
    this.note(value,label)
    if(end-this.stamp>=this.budget){
      await this.handoff()
      cost.yields++
    }
  }
  async do(value:number,label:string,task:()=>void){
    if(performance.now()-this.stamp>this.budget*.5)await this.handoff()
    await this.run(value,label,(function*(){task()})())
  }
}
