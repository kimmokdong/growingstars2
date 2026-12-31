import {createHash,createHmac,randomBytes,randomInt,randomUUID,timingSafeEqual} from 'node:crypto'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {districts} from '../src/field/shared/districts.ts'
import {StarsRoom} from './stars.mjs'

const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const names=Array.from({length:26},(_,i)=>String(3301+i))
const hash=v=>createHash('sha256').update(v).digest()
const blocked=['/building-map.html','/assets-lab','/release.json']

function teacherPassword(){
 const file=resolve(process.env.GS2_DEMO_TEACHER_FILE||'data/demo-teacher.txt')
 console.log('교사 비밀번호 파일  '+file)
 if(!existsSync(file)){
  mkdirSync(dirname(file),{recursive:true})
  const password=Array.from({length:10},()=>alphabet[randomInt(alphabet.length)]).join('')
  writeFileSync(file,password+'\n',{flag:'wx',mode:0o600})
 }
 const password=readFileSync(file,'utf8').trim()
 if(password.length<8)throw Error('교사 비밀번호는 8자 이상으로 정해 주세요.')
 return hash(password)
}

export function demoMode(json,payload){
 if(process.argv.includes('--dev')||process.argv.includes('--pilot8')||process.env.GS2_LOAD)
  throw Error('데모는 --dev, --pilot8, GS2_LOAD와 함께 실행할 수 없어요.')
 const host=process.env.GS2_PUBLIC_HOST
 if(host&&!/^[a-z0-9-]+(\.[a-z0-9-]+)*$/i.test(host))throw Error('GS2_PUBLIC_HOST에는 도메인 이름만 입력해 주세요.')
 const failures=new Map(),secret=randomBytes(32)
 const sign=value=>createHmac('sha256',secret).update(value).digest()
 let file,teacher
 function init(){
  teacher=teacherPassword()
  const dir=mkdtempSync(join(tmpdir(),'gs2-demo-'))
  file=join(dir,'class.json')
  process.once('exit',()=>rmSync(dir,{recursive:true,force:true}))
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>process.exit(0))
 }
 function room(){
  const r=new StarsRoom(file,Date.now(),{roster:names})
  const closed=districts.filter(d=>!['school','saeam'].includes(d.id)).map(d=>d.id)
  r.command('teacher','s01',{type:'district-access',id:randomUUID(),epoch:r.s.epoch,data:{closed,revision:0}})
  return r
 }
 function session(req){
  const value=req.headers.cookie?.match(/(?:^|;\s*)gs2=([^;]+)/)?.[1]
  const match=/^(teacher|student\.s\d\d)\.([0-9a-f]{64})$/.exec(value)
  if(match&&timingSafeEqual(sign(match[1]),Buffer.from(match[2],'hex')))return match[1]
 }
 function cookie(res,value,secure){
  res.setHeader('Set-Cookie','gs2='+value+'; HttpOnly; SameSite=Strict; Path=/'+(secure?'; Secure':'')+(value?'':'; Max-Age=0'))
 }
 async function login(req,res,publicHost){
  if(req.method!=='POST')return json(res,405,{error:'로그인 정보를 보내 주세요.'})
  const ip=publicHost&&req.headers['x-forwarded-for']?.split(',').at(-1).trim()||req.socket.remoteAddress
  let body
  try{body=await payload(req,4096)}catch{}
  const now=Date.now()
  for(const [key,times] of failures)if(now-times.at(-1)>=600000)failures.delete(key)
  const times=(failures.get(ip)??[]).filter(t=>now-t<600000)
  if(times.length>=100)return json(res,429,{error:'입장 시도가 너무 많아요. 잠시 후 다시 시도해 주세요.'})
  const id=String(body?.id??'').trim(),index=names.indexOf(id)
  const value=id==='teacher'?'teacher':index<0?'':'student.s'+String(index+1).padStart(2,'0')
  const password=typeof body?.password==='string'?body.password:''
  if(!value||!timingSafeEqual(hash(password),id==='teacher'?teacher:hash('1234'))){
   times.push(now)
   failures.set(ip,times)
   return json(res,401,{error:'아이디와 비밀번호를 다시 확인해 주세요.'})
  }
  cookie(res,value+'.'+sign(value).toString('hex'),publicHost)
  const [role,who]=value.split('.')
  json(res,200,{role,who})
 }
 async function authorize(req,res,url,clients){
  const {pathname,searchParams:q}=url
  if(pathname==='/api/health')return true
  if(pathname==='/api/status'||pathname==='/api/accounts')return json(res,404,{error:'없는 주소입니다.'})
  if(pathname==='/api/login')return login(req,res,req.headers.host===host)
  const value=session(req)
  if(!value)return json(res,401,{error:'먼저 입장해 주세요.'})
  if(pathname==='/api/logout'){
   if(req.method!=='POST')return json(res,405,{error:'로그아웃 요청을 확인해 주세요.'})
   cookie(res,'',req.headers.host===host)
   return json(res,200,{ok:true})
  }
  const [role,who]=value.split('.')
  if(role==='student'&&(['teacher','tv'].includes(q.get('as'))||q.get('as')==='student'&&q.get('who')!==who))
   return json(res,403,{error:'내 학생 화면에서만 활동할 수 있어요.'})
  if(q.getAll('room').length!==1||q.get('room')!=='stars')return json(res,400,{error:'데모 학급 주소를 확인해 주세요.'})
  if(pathname==='/api/stream'&&req.method==='GET'&&clients.size>=80)return json(res,503,{error:'접속이 많아요. 잠시 후 다시 시도해 주세요.'})
  return true
 }
 function page(req,res,f,dist,q){
  const name=f.toLowerCase()
  if(blocked.includes(name))return json(res,404,{error:'파일을 찾지 못했습니다.'})
  if(!['/','/index.html','/student','/teacher','/tv'].includes(name))return false
  const [role,who]=(session(req)||'guest').split('.')
  const home=name==='/'||name==='/index.html'
  res.setHeader('Cache-Control','no-store')
  const own='/student?room=stars&who='+who
  let redirect
  if(home&&who&&q.get('login')!=='1')redirect=own
  if(name==='/student'&&role==='guest'||['/teacher','/tv'].includes(name)&&role!=='teacher')redirect='/'
  if(name==='/student'&&who&&(q.get('who')!==who||q.get('room')!=='stars'))redirect=own
  if(redirect){
   res.writeHead(302,{Location:redirect})
   return res.end()
  }
  const html=readFileSync(join(dist,'index.html'),'utf8')
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
  res.end(html.replace('<html ','<html data-demo="'+role+'" '))
 }
 return {host,init,room,authorize,page}
}
