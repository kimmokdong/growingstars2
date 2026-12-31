import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'

export function start(dir,args=[],env={},sample){
 const script=['--input-type=module','-e',`
  process.on('message',signal=>process.emit(signal))
  if(process.env.GS2_SAMPLE)setInterval(()=>process.send(process.memoryUsage()),1000).unref()
  await import('./server/main.mjs')
 `,'--']
 const child=spawn(process.execPath,[...script,'--demo',...args],{
  env:{...process.env,GS2_PORT:'0',TMP:dir,TEMP:dir,TMPDIR:dir,GS2_DEMO_TEACHER_FILE:join(dir,'teacher.txt'),GS2_SAMPLE:sample?'1':'',GS2_STARS_FILE:join(dir,'real','class.json'),
   GS2_LOAD:'',GS2_PUBLIC_HOST:'',...env},windowsHide:true,stdio:['ignore','pipe','pipe','ipc']
 })
 if(sample)child.on('message',sample)
 let log=''
 child.stdout.on('data',b=>log+=b)
 child.stderr.on('data',b=>log+=b)
 const done=once(child,'close')
 return {
  async ready(){
   for(let i=0;i<300&&child.exitCode===null;i++){
    const base=log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    if(base)return base
    await pause(40)
   }
   throw Error('데모 서버를 시작하지 못했어요.')
  },
  async failed(pattern){
   const [status]=await done
   assert.notEqual(status,0)
   assert.match(log,pattern)
  },
  async stop(signal='SIGTERM'){
   if(child.exitCode===null&&child.connected)child.send(signal)
   await done
   const teacher=readFileSync(join(dir,'teacher.txt'),'utf8').trim()
   assert.ok(!log.includes(teacher),'로그에 접속 정보가 있어요.')
  }
 }
}

export async function login(base,id,password='1234'){
 const res=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,password})})
 assert.equal(res.status,200)
 return res.headers.get('set-cookie').split(';')[0]
}
