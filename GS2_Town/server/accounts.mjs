import {createHash,randomBytes,randomInt,scrypt,timingSafeEqual} from 'node:crypto'
import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {promisify} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'

const life=180*86400
const token=()=>randomBytes(32).toString('base64url')
const digest=value=>createHash('sha256').update(value).digest('hex')
const equal=(a,b)=>timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)))
const alphabet='ACDEFHJKMNPQRTUVWXY3479'
const code=()=>Array.from({length:8},()=>alphabet[randomInt(alphabet.length)]).join('')
const derive=promisify(scrypt)
const cookieName='__Host-gs2',deviceName='__Host-gs2-device'
const cookie=(name,value)=>name+'='+value+'; Path=/; Max-Age='+(value?life:0)+'; Secure; HttpOnly; SameSite=Strict'
const value=x=>typeof x==='string'?x:''
const validId=id=>/^[a-zA-Z0-9가-힣_-]{2,16}$/.test(id)
const validName=name=>/^[a-zA-Z0-9가-힣 ]{1,8}$/.test(name)&&!!name.trim()
const validSlot=slot=>/^s(0[1-9]|1\d|2[0-4])$/.test(slot)
const validPassword=p=>typeof p==='string'&&[...p].length>=4&&p.length<=256
const failure='로그인 정보를 다시 확인해 주세요.'
const defaults={enabled:false,start:'08:00',end:'17:00',weekends:false}
const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
// 한국 시각의 자정부터 계산한다. 종료 시각에는 이미 닫혀 있다.
export function access(hours,now=Date.now()){
 if(!hours?.enabled)return {}
 const local=new Date(now+9*3600000)
 const day=local.getUTCDay(),minute=local.getUTCHours()*60+local.getUTCMinutes()
 const start=minutes(hours.start),end=minutes(hours.end)
 const openDay=d=>hours.weekends||d%7!==0&&d%7!==6
 if(openDay(day)&&minute>=start&&minute<end){
  const closing=now-(now%60000)+(end-minute)*60000
  return {closing,warning:closing-now<=300000}
 }
 let next=day+(minute>=start?1:0)
 while(!openDay(next))next++
 const hour=Math.floor(start/60)
 const label='일월화수목금토'[next%7]+'요일 '+(hour<12?'오전':'오후')+' '+(hour%12||12)+hours.start.slice(2)
 return {rest:'지금은 쉬는 시간이에요. '+label+'에 다시 만나요.',opens:now-now%60000+((next-day)*1440+start-minute)*60000}
}
const deny=(status=401,error=failure,rows)=>{throw new AccountError(status,error,rows)}
export class AccountError extends Error{
 constructor(status,message,rows){super(message);this.status=status;this.rows=rows}
}
function strong(p){
 const t=p.toLowerCase().replace(/\s/g,'')
 return [...t].length>=10&&p.length<=256&&!/^(.{1,5})\1+$/u.test(t)&&
  !/^(password|admin|teacher|qwerty|비밀번호|선생님|abc|1234)[\d!@#$%._-]*$/i.test(t)&&
  !'01234567890123456789 98765432109876543210 abcdefghijklmnopqrstuvwxyz qwertyuiopasdfghjklzxcvbnm'.includes(t)
}

// 해시 작업 두 개만 동시에 처리한다.
let running=0
const waiting=[]
async function hash(password,salt=token()){
 if(running>=2){
  if(waiting.length>=80)deny(429)
  await new Promise(resolve=>waiting.push(resolve))
 }else running++
 try{
  const key=await derive(password,salt,32,{N:32768,r:8,p:1,maxmem:48*1024*1024})
  return {salt,hash:key.toString('hex')}
 }finally{
  if(waiting.length)waiting.shift()()
  else running--
 }
}

export function fileStore(file){
 function atomic(path,raw){
  const temp=path+'.'+token()+'.tmp'
  writeFileSync(temp,raw,{mode:0o600,flag:'wx',flush:true})
  renameSync(temp,path)
 }
 return {
  read(){
   for(const path of [file,file+'.bak']){
    if(!existsSync(path))continue
    try{
     const raw=readFileSync(path,'utf8'),{data,checksum}=JSON.parse(raw)
     if(data?.version!==1||checksum!==digest(JSON.stringify(data)))continue
     if(path!==file)atomic(file,raw)
     return data
    }catch{}
   }
   if(existsSync(file)||existsSync(file+'.bak'))throw Error('계정 원본과 예비본을 확인해 주세요.')
  },
  write(data){
   const raw=JSON.stringify({data,checksum:digest(JSON.stringify(data))})
   atomic(file,raw)
   try{atomic(file+'.bak',raw)}catch{console.warn('계정 예비본을 저장하지 못했습니다.')}
  }
 }
}

function parse(req,name){
 const parts=(req.headers.cookie??'').split(/;\s*/).filter(k=>k.startsWith(name+'='))
 const v=parts.length===1?parts[0].slice(name.length+1):''
 return /^[\w-]{43}$/.test(v)?digest(v):''
}
export class Accounts{
 constructor(store,onRevoke=()=>{}){
  this.store=store
  this.onRevoke=onRevoke
  this.limits=new Map()
  this.teacherQueue=new Set()
  this.teacherTail=Promise.resolve()
  this.dummy={salt:token(),hash:digest(token())}
  this.data=store.read()??{version:1,revision:0,teacher:null,code:code(),rows:[],sessions:[],devices:[]}
  this.data.teacherDevices??=this.data.sessions.filter(s=>s.slot==='teacher').map(s=>({key:s.device,until:s.until}))
  this.data.hours??={...defaults}
  if(!this.data.teacher)this.setup=token()
 }
 reset(){
  this.commit({...this.data,teacher:null,teacherDevices:[],sessions:this.data.sessions.filter(s=>s.slot!=='teacher')})
  this.setup=token()
 }
 commit(next){
  const now=Date.now()
  next.sessions=next.sessions.filter(s=>s.until>now)
  next.devices=next.devices.filter(s=>s.until>now)
  next.teacherDevices=next.teacherDevices.filter(s=>s.until>now)
  this.store.write(next)
  const old=this.data
  this.data=next
  const kept=new Set(next.sessions.map(s=>s.key))
  for(const session of old.sessions)if(!kept.has(session.key))this.onRevoke(session)
 }
 session(req){
  const key=parse(req,cookieName),device=parse(req,deviceName)
  return key&&device?this.data.sessions.find(s=>s.key===key&&s.device===device&&s.until>Date.now()):undefined
 }
 trusted(device){
  return this.data.devices.some(d=>d.key===device&&d.until>Date.now())
 }
 status(req,res){
  const device=parse(req,deviceName)
  if(!device)res.setHeader('Set-Cookie',cookie(deviceName,token()))
  const slot=this.session(req)?.slot
  const {rest,opens}=access(this.data.hours)
  return {setup:!!this.setup,trusted:this.trusted(device),slot:rest&&slot!=='teacher'?undefined:slot,rest,opens,now:Date.now()}
 }
 checkOpen(){
  const {rest}=access(this.data.hours)
  if(rest)deny(403,rest)
 }
 limit(key,max){
  const now=Date.now()
  let record=this.limits.get(key)
  if(!record||record.until<=now){
   if(this.limits.size>=8192)this.limits.delete(this.limits.keys().next().value)
   record={count:0,until:now+60000}
   this.limits.set(key,record)
  }
  if(++record.count>max)deny(429)
 }
 // 새 교사 기기는 주소별 한 건씩만 줄을 선다. 학생과 기존 교사에게 해시 한 자리를 남긴다.
 async newTeacherHash(address,password,salt){
  if(this.teacherQueue.has(address)||this.teacherQueue.size>=24)deny(429)
  this.teacherQueue.add(address)
  const previous=this.teacherTail
  let done
  this.teacherTail=new Promise(resolve=>{done=resolve})
  try{
   await previous
   if(this.nextCheck>Date.now())await delay(this.nextCheck-Date.now())
   this.nextCheck=Date.now()+500
   return await hash(password,salt)
  }finally{
   this.teacherQueue.delete(address)
   done()
  }
 }
 async login(req,res,body,address){
  const teacher=body?.role==='teacher'
  if(!teacher)this.checkOpen()
  const password=value(body?.password),id=value(body?.id)
  const device=parse(req,deviceName)
  const old=this.data,setup=this.setup
  const trusted=this.trusted(device)
  const known=old.teacherDevices.find(d=>d.key===device&&d.until>Date.now())
  if(teacher&&setup&&equal(value(body?.setup),setup)){
   if(!strong(password))deny(400,'비밀번호는 뻔한 말이나 반복을 피해 10자 이상으로 정해 주세요.')
  }else if(teacher){
   if(!device)res.setHeader('Set-Cookie',cookie(deviceName,token()))
   if(device)this.limit('teacher-device:'+device,known?10:5)
   if(!known)this.limit('teacher-ip:'+address,6)
   if(setup)deny()
  }else if(!trusted){
   const fresh=token()
   if(!device)res.setHeader('Set-Cookie',cookie(deviceName,fresh))
   this.limit('device:'+(device||digest(fresh)),12)
   // 반 코드를 아는 반 전체와 틀린 코드 요청의 한도를 나눈다.
   const valid=equal(value(body?.code).trim().toUpperCase(),old.code)
   this.limit((valid?'class:':'guest:')+address,180)
   if(!valid)deny(401,body?.code?failure:'반 코드를 입력해 주세요.')
  }
  const account=teacher?old.teacher:old.rows.find(r=>r.id===id.toLowerCase())
  const bucket=teacher?'teacher-device:'+device:'login:'+digest(id.toLowerCase())
  if(!teacher)this.limit(bucket,10)
  const target=account??this.dummy
  const result=teacher&&!known&&!setup?await this.newTeacherHash(address,password.slice(0,256),target.salt):
   await hash(password.slice(0,256),teacher&&setup?undefined:target.salt)
  if(!(teacher&&setup)&&(!equal(target.hash,result.hash)||!account||!validPassword(password)||!teacher&&!validId(id)))deny()
  if(this.setup!==setup||this.data.revision!==old.revision||trusted&&!this.trusted(device))deny()
  if(!teacher)this.checkOpen()
  const slot=teacher?'teacher':account.slot
  const session=token(),nextDevice=token(),key=digest(nextDevice),until=Date.now()+life*1000
  const next={...this.data}
  if(teacher&&setup)next.teacher=result
  next.teacherDevices=next.teacherDevices.filter(d=>d.key!==device)
  if(teacher||known)next.teacherDevices.push({key,until:teacher?until:known.until})
  next.devices=next.devices.filter(d=>d.key!==device)
  if(!teacher||trusted)next.devices.push({key,until:trusted?this.data.devices.find(d=>d.key===device).until:until})
  next.sessions=next.sessions.filter(s=>s.device!==device)
  next.sessions.push({key:digest(session),device:key,slot,until})
  this.commit(next)
  if(teacher)this.setup=undefined
  this.limits.delete(bucket)
  res.setHeader('Set-Cookie',[cookie(cookieName,session),cookie(deviceName,nextDevice)])
  return {slot}
 }
 logout(session,res){
  this.commit({...this.data,sessions:this.data.sessions.filter(s=>s!==session)})
  res.setHeader('Set-Cookie',cookie(cookieName,''))
 }
 list(connected){
  const {rows,revision,code,sessions}=this.data
  return {revision,code,hours:this.data.hours,rows:rows.map(({slot,id,nickname})=>({slot,id,nickname,online:connected(slot),
   devices:sessions.filter(s=>s.slot===slot&&s.until>Date.now()).length}))}
 }
 async manage(session,body){
  const {revision,rows}=this.data
  if(body?.revision!==revision)deny(409,'다른 창에서 바꿨어요. 창을 다시 열어 주세요.')
  const revoked=new Set()
  let nextRows=rows,settings={}
  if(body.action==='password'){
   this.limit('change:'+session.key,6)
   const teacher=this.data.teacher
   const current=await hash(value(body.current).slice(0,256),teacher.salt)
   if(!equal(current.hash,teacher.hash)||!validPassword(body.current))deny(400,'현재 비밀번호를 확인해 주세요.')
   if(!strong(value(body.password))||body.current===body.password)deny(400,'이전과 다른 비밀번호를 뻔한 말이나 반복 없이 10자 이상으로 정해 주세요.')
   settings.teacher=await hash(body.password)
  }else if(body.action==='hours'){
   const {enabled,start,end,weekends}=body.hours??{}
   if(typeof enabled!=='boolean'||typeof weekends!=='boolean'||!validTime(start)||!validTime(end)||start>=end)
    deny(400,'시작과 끝을 같은 날로 정하고 끝을 더 늦게 설정해 주세요.')
   settings.hours={enabled,start,end,weekends}
  }else if(body.action==='save'){
   const errors=new Set(),seen=new Map(),slots=new Set()
   if(!Array.isArray(body.rows)||body.rows.length>24)deny(400,'번호와 계정을 확인해 주세요.')
   const clean=body.rows.map(row=>{
    const {slot,id,nickname,password=''}=row??{}
    if(typeof slot!=='string'||!validSlot(slot)||slots.has(slot))deny(400,'학생 번호가 겹치거나 올바르지 않아요.')
    slots.add(slot)
    const old=rows.find(r=>r.slot===slot)
    if(typeof id!=='string'||!validId(id)||typeof nickname!=='string'||!validName(nickname)||
       ((!old||password!=='')&&!validPassword(password)))errors.add(slot)
    const key=value(id).toLowerCase()
    if(seen.has(key)){errors.add(slot);errors.add(seen.get(key))}
    seen.set(key,slot)
    if(password||old?.id!==key)revoked.add(slot)
    return {slot,id:key,nickname:value(nickname).trim(),password,old}
   })
   if(errors.size)deny(400,'표시한 줄의 별명, 아이디와 비밀번호를 확인해 주세요.',[...errors])
   for(const r of rows)if(!slots.has(r.slot))revoked.add(r.slot)
   nextRows=await Promise.all(clean.map(async({slot,id,nickname,password,old})=>{
    const secret=password?await hash(password):old
    return {slot,id,nickname,salt:secret.salt,hash:secret.hash}
   }))
  }else if(body.action==='rotate'){
   if(body.forget)for(const row of rows)revoked.add(row.slot)
  }else if(body.action==='revoke'&&rows.some(r=>r.slot===body.slot))revoked.add(body.slot)
  else deny(400,'계정 작업을 확인해 주세요.')
  if(!this.data.sessions.includes(session)||session.until<=Date.now())deny()
  if(this.data.revision!==revision)deny(409,'다른 창에서 바꿨어요. 창을 다시 열어 주세요.')
  const next={...this.data,...settings,revision:revision+1,rows:nextRows,sessions:this.data.sessions.filter(s=>!revoked.has(s.slot))}
  if(settings.teacher){
   next.sessions=next.sessions.filter(s=>s.slot!=='teacher'||s===session)
   next.teacherDevices=next.teacherDevices.filter(d=>d.key===session.device)
  }
  if(body.action==='rotate'){
   next.code=code()
   if(body.forget)next.devices=[]
  }
  this.commit(next)
 }
}
