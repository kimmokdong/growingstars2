import {PhotoStream} from './photo-stream'
import {online,demo,byId,room,toast,who,type Identity,type Greeting,type Gesture,type Zone,type Position,type State,type FieldLive,type FieldResult,type FieldLayout} from './data'
export class Link<T extends State>{
 private stream?:EventSource
 private queue=Promise.resolve()
 private drift=0
 traffic?:import('./field/shared/traffic').Clock
 private query:string
 private dead=false
 state!:T
 ready:Promise<T>
 private resolve!:(s:T)=>void
 handlers=new Set<(state:T,old?:T)=>void>()
 onMove?:(p:Position&{id:string})=>void
 onField?:(data:FieldLive)=>void
 fieldLive?:FieldLive
 private layoutRequest?:{revision:number;result:Promise<FieldLayout>}
 onGesture?:(gesture:Gesture)=>void
 onReopen?:()=>void
 onOccupied?:(joining:boolean)=>void
 constructor(public as:Identity){
  const params=new URLSearchParams(online?{as}:{as,who,room})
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
  const field=(data:FieldLive)=>{
    this.fieldLive={...this.fieldLive,...data}
    this.onField?.(data)
  }
  let timer=0
  const listen=(deliver=accept,fail=disconnected,sendField=field,local=demo)=>{
    const pictures=new PhotoStream<T>()
    const path='/api/stream'+this.query+'&pictures=1'
    const base=online||local?'':location.protocol+'//'+as+'-'+who+'.localhost'+(location.port?':'+location.port:'')
    const stream=this.stream=new EventSource(base+path)
    let opened=online||local
    const fallback=()=>{
      if(opened||this.stream!==stream)return
      clearTimeout(timer)
      stream.close()
      listen(deliver,fail,sendField,true)
    }
    if(!online&&!local)timer=window.setTimeout(fallback,3000)
    stream.onopen=()=>{
      clearTimeout(timer)
      opened=true
      this.fieldLive=undefined
    }
    stream.addEventListener('state',e=>{
      const packet=JSON.parse((e as MessageEvent).data)
      deliver(packet.pictures?pictures.read(packet):packet)
    })
    stream.addEventListener('occupied',()=>this.onOccupied?.(false))
    stream.addEventListener('greet',e=>this.onGesture?.(JSON.parse((e as MessageEvent).data)))
    if(room==='traffic'||room==='test'||room==='stars')stream.addEventListener('traffic',e=>{
      const {now,...clock}=JSON.parse((e as MessageEvent).data)
      this.drift=now-Date.now()
      this.traffic=clock
    })
    stream.addEventListener('move',e=>this.onMove?.(JSON.parse((e as MessageEvent).data)))
    stream.addEventListener('field',e=>sendField(JSON.parse((e as MessageEvent).data)))
    const revoked=()=>{
      closeStream()
      void import('./sign-in').then(m=>m.expired())
    }
    if(online)stream.addEventListener('revoked',revoked)
    stream.onerror=()=>{
      if(opened)fail();else fallback()
      if(!online||this.stream!==stream)return
      // 프록시가 재시작 중이면 상태 확인만 재시도한다.
      stream.close()
      const check=async()=>{
        if(this.stream!==stream)return
        try{
          const r=await fetch('/api/status',{cache:'no-store'})
          if(r.ok){
            const {slot,full}=await r.json()
            if(this.stream!==stream)return
            if(!slot||slot!==document.documentElement.dataset.slot)return revoked()
            if(full){
              byId('connection').textContent='열린 창이 많아요. 다른 창을 닫고 새로 고쳐 주세요.'
              return
            }
            listen();return
          }
        }catch{}
        if(this.stream===stream)timer=window.setTimeout(check,2000)
      }
      timer=window.setTimeout(check,1500)
    }
  }
  const closeStream=()=>{
    clearTimeout(timer)
    this.stream?.close()
    if(online)this.stream=undefined
  }
  const open=()=>{
    // 같은 반 TV와 교사의 TV 미리보기는 공개 전용 연결 하나를 공유한다.
    // 학급별로 연결을 맡던 탭이 닫히면 남은 탭 중 하나가 자동으로 이어받는다.
    if(online||demo||as!=='tv'||!navigator.locks||typeof BroadcastChannel==='undefined'){
      listen();return closeStream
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
        if(msg?.kind==='hello'&&this.state&&!this.dead){
          send(this.state)
          if(this.fieldLive)feed.postMessage({kind:'field',value:this.fieldLive})
        }
      }else if(msg?.kind==='state'&&msg.value&&Array.isArray(msg.value.seats)&&!('me' in msg.value)&&!('pupils' in msg.value)){
        accept(msg.value)
      }else if(msg?.kind==='field'&&Number.isFinite(msg.value?.t))field(msg.value)
      else if(msg?.kind==='retry')disconnected()
    }
    feed.postMessage({kind:'hello'})
    void navigator.locks.request(channel,{signal:stop.signal},async()=>{
      if(stop.signal.aborted)return
      leader=true
      listen(next=>{accept(next);send(next)},()=>{
        disconnected()
        if(!stop.signal.aborted)feed.postMessage({kind:'retry'})
      },data=>{
        field(data)
        if(!stop.signal.aborted)feed.postMessage({kind:'field',value:data})
      })
      await untilClosed
    }).catch(()=>{if(!stop.signal.aborted){leader=true;listen()}})
    return ()=>{closeStream();stop.abort();release();feed.close()}
  }
  let close=open()
  window.addEventListener('pagehide',()=>close())
  window.addEventListener('pageshow',e=>{
    if(!e.persisted)return
    if(online)location.reload()
    else close=open()
  })
 }
 now(){return Date.now()+this.drift}
 get connected(){return !this.dead&&this.stream?.readyState===EventSource.OPEN}
 private receive(next:T){
  const old=this.state
  if(old&&old.epoch===next.epoch&&old.rev>=next.rev)return
  if(old?.epoch!==next.epoch){
   this.fieldLive=undefined
   this.layoutRequest=undefined
  }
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
 send(type:string,data:Record<string,unknown>={},quiet=false,id:string=crypto.randomUUID(),receive?:(result:any)=>void):Promise<boolean>{
  const epoch=this.state?.epoch
  const task=async()=>{
    if(!this.state||epoch!==this.state.epoch)return false
    try{
     const res=await fetch('/api/event'+this.query+'&receipt=1',{method:'POST',headers:{'Content-Type':'application/json'},signal:type==='finish'?AbortSignal.timeout(3400):undefined,body:JSON.stringify({epoch,id,type,data})})
     const result=await res.json()
     if(result.occupied){this.onOccupied?.(type==='join');return false}
     if(result.offline){if(!quiet)toast('학급에 다시 연결한 뒤 시도해 주세요.');return false}
     if(!res.ok){if(!quiet)toast(result.error);return false}
     if(result.result!==undefined)receive?.(result.result)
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
 fieldLayout(){
   const revision=this.state.layoutRev??0
   if(this.layoutRequest?.revision===revision)return this.layoutRequest.result
   const result=fetch('/api/field/layout'+this.query,{cache:'no-store'}).then(res=>{
     if(!res.ok)throw Error('동네 활동을 불러오지 못했어요.')
     return res.json() as Promise<FieldLayout>
   }).catch(e=>{
     if(this.layoutRequest?.result===result)this.layoutRequest=undefined
     throw e
   })
   this.layoutRequest={revision,result}
   return result
 }
 async act(type:string,data:Record<string,unknown>={},id=crypto.randomUUID()):Promise<FieldResult>{
   const epoch=this.state?.epoch
   if(!epoch)return {ok:false,reason:'학급에 다시 연결해 주세요.'}
   const body=JSON.stringify({id,epoch,type,data})
   for(let attempt=0;attempt<3&&epoch===this.state?.epoch;attempt++){
     try{
       const res=await fetch('/api/field'+this.query,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(2300)})
       const result=await res.json()
       if(typeof result.ok==='boolean')return result
       if(result.error)return {ok:false,reason:result.error}
     }catch{}
   }
   return {ok:false,reason:'학급 연결을 확인해 주세요.'}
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
   const me='me' in this.state?this.state.me:undefined
   return fetch('/api/position'+this.query,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({warp:me?.warp,tool:me?.field?.tool,...p,epoch:this.state.epoch})}).catch(()=>{})
 }
}
