import {byId,room,toast,who,type Identity,type Position,type State} from './data'
export class Link<T extends State>{
 private stream:EventSource
 private queue=Promise.resolve()
 private drift=0
 private query:string
 private dead=false
 state!:T
 ready:Promise<T>
 private resolve!:(s:T)=>void
 handlers=new Set<(state:T,old?:T)=>void>()
 onMove?:(p:Position&{id:string})=>void
 onReopen?:()=>void
 constructor(public as:Identity){
  this.query='?'+new URLSearchParams({as,who,room}).toString()
  this.ready=new Promise(res=>{this.resolve=res})
  this.stream=new EventSource('/api/stream'+this.query)
  this.stream.addEventListener('state',e=>{
   const reopen=this.dead
   this.dead=false;byId('connection').hidden=true
   this.receive(JSON.parse((e as MessageEvent).data))
   if(reopen)this.onReopen?.()
  })
  this.stream.addEventListener('move',e=>this.onMove?.(JSON.parse((e as MessageEvent).data)))
  this.stream.onerror=()=>{
   this.dead=true
   const el=byId('connection');el.textContent='학급에 다시 연결하고 있어요.';el.hidden=false
  }
  window.addEventListener('pagehide',e=>{if(!e.persisted)this.stream.close()})
 }
 now(){return Date.now()+this.drift}
 private receive(next:T){
  const old=this.state
  if(old&&old.epoch===next.epoch&&old.rev>=next.rev)return
  this.drift=next.serverTime-Date.now()
  this.state=next;this.resolve(next)
  for(const fn of this.handlers)try{fn(next,old)}catch(err){console.error(err)}
 }
 watch(fn:(state:T,old?:T)=>void){
  this.handlers.add(fn)
  if(this.state)fn(this.state)
  return ()=>this.handlers.delete(fn)
 }
 send(type:string,data:Record<string,unknown>={},quiet=false):Promise<boolean>{
  const epoch=this.state?.epoch,id=crypto.randomUUID()
  const task=async()=>{
    if(!this.state||epoch!==this.state.epoch)return false
    try{
     const res=await fetch('/api/event'+this.query,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({epoch,id,type,data})})
     const result=await res.json()
     if(!res.ok){if(!quiet)toast(result.error);return false}
     if(this.state.epoch===epoch&&result.state.epoch===epoch)this.receive(result.state)
     return true
    }catch{
      if(!quiet)toast('학급 연결을 확인해 주세요.')
      return false
    }
  }
  const result=this.queue.then(task,task)
  this.queue=result.then(()=>{})
  return result
 }
 position(p:Position){
   if(this.dead||!this.state)return
   fetch('/api/position'+this.query,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...p,epoch:this.state.epoch})}).catch(()=>{})
 }
}
