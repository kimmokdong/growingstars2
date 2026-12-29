// 전체 본편 착장을 실제로 만든다. 같은 번호를 차례로 찍어도 늘 같은 표본을 재현한다.
import assert from 'node:assert/strict'
import {availableParallelism} from 'node:os'
import {isMainThread, Worker, workerData, parentPort} from 'node:worker_threads'
import {cards,defaultLook,idle} from '../src/avatar/options.ts'
import {createAvatar} from '../src/avatar/model.ts'
import {probe} from './avatar-fit.mjs'

const fields=['hair','top','bag','bottom','shoes','weapon']
const count=fields.reduce((n,key)=>n*cards[key].length,1)
const actions=['idle','walk','run','sit','attack','skill','dodge','happy','hurt','tool','gather','pierce','pick','dig']
if(isMainThread){
  const width=Math.min(4,Math.max(1,availableParallelism()-1))
  let looks=0,frames=0,errors=0
  const reports=Array.from({length:width},()=>0)
  await Promise.all(reports.map((_,index)=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{index,width}})
    worker.on('message',data=>{
      if(data.progress){
        const old=Math.min(...reports)
        reports[index]=data.progress
        if(Math.min(...reports)>old)console.log('착장 검사 진행',Math.min(...reports)*width,'/',count)
        return
      }
      looks+=data.looks;frames+=data.frames;errors+=data.errors
      if(data.errors)console.log(JSON.stringify(data.examples))
    })
    worker.on('error',reject)
    worker.on('exit',status=>status?reject(new Error('검사 중단 '+status)):resolve())
  })))
  console.log({looks,frames,errors})
  assert.equal(looks,count)
  assert.equal(frames,count*actions.length)
  assert.equal(errors,0)
}else{
  const {index,width}=workerData
  let looks=0,frames=0,errors=0
  const examples=[]
  for(let i=index;i<count;i+=width){
    const look=defaultLook(i%2)
    let code=i
    for(const key of fields){
      const length=cards[key].length
      look[key]=code%length
      code=Math.floor(code/length)
    }
    const avatar=createAvatar(look)
    try{
      const mesh=avatar.root.children[0]
      assert.ok(mesh.geometry.index.count<21500*3)
      const check=probe(mesh,look.hair===6,look.bag===4)
      for(const [j,action] of actions.entries()){
        const phase=((i*37+j*17)%101)/100
        const armed=look.weapon!==2&&!['sit','gather','dig','pick','happy','tool'].includes(action)
        avatar.pose({...idle,action,move:1,phase,armed,combo:(i+j)%2,time:phase*4.869,tool:action==='dig'?'finder':undefined})
        avatar.root.updateMatrixWorld(true)
        assert.ok(mesh.skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)))
        const hit=check(action==='happy')
        if(hit){
          errors++
          if(examples.length<5)examples.push({i,look,action,phase,hit})
        }
        frames++
      }
      looks++
      if(looks%1000===0)parentPort.postMessage({progress:looks})
    }finally{avatar.dispose()}
  }
  parentPort.postMessage({looks,frames,errors,examples})
}
