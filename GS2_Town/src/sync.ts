import {PhotoStream} from './photo-stream'
import {byId,room,toast,who,type Identity,type Greeting,type Gesture,type Zone,type Position,type State} from './data'
export class Link<T extends State>{
 private stream?:EventSource
 private queue=Promise.resolve()
 private drift=0
 private query:string
 private dead=false
 state!:T
 ready:Promise<T>
 private resolve!:(s:T)=>void
 handlers=new Set<(state:T,old?:T)=>void>()
 onMove?:(p:Position&{id:string})=>void
 onGesture?:(gesture:Gesture)=>void
 onReopen?:()=>void
 onOccupied?:(joining:boolean)=>void
 constructor(public as:Identity){
  const params=new URLSearchParams({as,who,room})
  if(as==='student')params.set('pane',crypto.randomUUID())
  this.query='?'+params.toString()
  this.ready=new Promise(res=>{this.resolve=res})
  const accept=(next:T)=>{
    const reopen=this.dead
    this.dead=false;byId('connection').hidden=true
    this.receive(next)
    if(reopen)this.onReopen?.()
  }
  const disconnected=()=>{
    this.dead=true
    const el=byId('connection');el.textContent='학급에 다시 연결하고 있어요.';el.hidden=false
  }
  const listen=(deliver=accept,fail=disconnected)=>{
    const pictures=new PhotoStream<T>()
    const stream=this.stream=new EventSource('/api/stream'+this.query+'&pictures=1')
    stream.addEventListener('state',e=>{
      const packet=JSON.parse((e as MessageEvent).data)
      deliver(packet.pictures?pictures.read(packet):packet)
    })
    stream.addEventListener('occupied',()=>this.onOccupied?.(false))
    stream.addEventListener('greet',e=>this.onGesture?.(JSON.parse((e as MessageEvent).data)))
    stream.addEventListener('move',e=>this.onMove?.(JSON.parse((e as MessageEvent).data)))
    stream.onerror=fail
  }
  const open=()=>{
    // 같은 반 TV와 교사의 TV 미리보기는 공개 전용 연결 하나를 공유한다.
    // 학급별로 연결을 맡던 탭이 닫히면 남은 탭 중 하나가 자동으로 이어받는다.
    if(as!=='tv'||!navigator.locks||typeof BroadcastChannel==='undefined'){
      listen();return ()=>this.stream?.close()
    }
    const channel='gs2-public-screen-'+room
    const feed=new BroadcastChannel(channel),stop=new AbortController()
    let leader=false,release:()=>void=()=>{}
    const untilClosed=new Promise<void>(r=>release=r)
    const send=(next:T)=>{
      if(stop.signal.aborted||'me' in next||'pupils' in next)return
      feed.postMessage({kind:'state',value:{...next,serverTime:this.now()}})
    }
    feed.onmessage=e=>{
      const msg=e.data
      if(leader){
        if(msg?.kind==='hello'&&this.state&&!this.dead)send(this.state)
      }else if(msg?.kind==='state'&&msg.value&&Array.isArray(msg.value.seats)&&!('me' in msg.value)&&!('pupils' in msg.value)){
        accept(msg.value)
      }else if(msg?.kind==='retry')disconnected()
    }
    feed.postMessage({kind:'hello'})
    void navigator.locks.request(channel,{signal:stop.signal},async()=>{
      if(stop.signal.aborted)return
      leader=true
      listen(next=>{accept(next);send(next)},()=>{
        disconnected()
        if(!stop.signal.aborted)feed.postMessage({kind:'retry'})
      })
      await untilClosed
    }).catch(()=>{if(!stop.signal.aborted){leader=true;listen()}})
    return ()=>{this.stream?.close();stop.abort();release();feed.close()}
  }
  let close=open()
  window.addEventListener('pagehide',()=>close())
  window.addEventListener('pageshow',e=>{if(e.persisted)close=open()})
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
 // POST는 처리 번호만 받는다. 끊김으로 해당 상태를 못 받았을 때만 원본 한 건을 요청한다.
 private async applied(sent:string,epoch:string,rev:number){
   const visible=()=>this.state.epoch===epoch&&this.state.rev>=rev
   if(visible())return true
   if(!this.dead)await new Promise<void>(resolve=>{
     const done=()=>{
       this.handlers.delete(observe)
       clearTimeout(timer)
       resolve()
     }
     const observe=()=>{if(visible()||this.state.epoch!==sent)done()}
     const timer=setTimeout(done,425)
     this.handlers.add(observe)
   })
   if(!visible()&&(this.state.epoch===sent||this.state.epoch===epoch)){
     const res=await fetch('/api/state'+this.query,{cache:'no-store'})
     if(!res.ok)return false
     const next:T=await res.json()
     if(next.epoch===epoch&&(this.state.epoch===sent||this.state.epoch===epoch))this.receive(next)
   }
   return visible()
 }
 send(type:string,data:Record<string,unknown>={},quiet=false,id:string=crypto.randomUUID()):Promise<boolean>{
  const epoch=this.state?.epoch
  const task=async()=>{
    if(!this.state||epoch!==this.state.epoch)return false
    try{
     const res=await fetch('/api/event'+this.query+'&receipt=1',{method:'POST',headers:{'Content-Type':'application/json'},signal:type==='finish'?AbortSignal.timeout(3400):undefined,body:JSON.stringify({epoch,id,type,data})})
     const result=await res.json()
     if(result.occupied){this.onOccupied?.(type==='join');return false}
     if(result.offline){if(!quiet)toast('학급에 다시 연결한 뒤 시도해 주세요.');return false}
     if(!res.ok){if(!quiet)toast(result.error);return false}
     if(result.state){if(this.state.epoch===epoch)this.receive(result.state);return true}
     return await this.applied(epoch,result.epoch,result.rev)
    }catch{
      if(!quiet)toast('학급 연결을 확인해 주세요.')
      return false
    }
  }
  const result=this.queue.then(task,task)
  this.queue=result.then(()=>{})
  return result
 }
 async greet(zone:Zone,kind:Greeting):Promise<boolean>{
   if(this.dead||!this.state)return false
   try{
     const res=await fetch('/api/greet'+this.query,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({zone,kind,epoch:this.state.epoch})})
     return res.ok&&(await res.json()).ok===true
   }catch{return false}
 }
 position(p:Position){
   if(this.dead||!this.state)return
   fetch('/api/position'+this.query,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...p,epoch:this.state.epoch})}).catch(()=>{})
 }
}
