import {createHash,randomUUID} from 'node:crypto'
import {mkdirSync,readFileSync,renameSync,statSync,unlinkSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {ActionError,Classroom} from './session.mjs'
import {createStarsWorld} from './world.mjs'
import {levelOf,missions,stamps as awards} from '../src/field/shared/garden.ts'
import {lakeSpots} from '../src/town/lakePlan.ts'
import {validCards} from '../src/field/shared/lakeCards.ts'
import {nextDay} from './campus.mjs'
import {validDeskStyle} from '../src/field/shared/deskStyle.ts'

import {fishName,isFish} from '../src/river/species.ts'
import {recordCapture} from '../src/field/shared/study.ts'
import {species} from '../src/field/shared/bugs.ts'
import {storedSpecies} from '../src/field/shared/specimens.ts'
import {validDiscoveries} from '../src/field/shared/discovery.ts'
import {validStudy} from '../src/field/shared/study.ts'
import {validPlot} from './schoolPlot.mjs'

const schema='gs2-stars-1'
const hash=text=>createHash('sha256').update(text).digest('hex')
const pick=(source,keys)=>Object.fromEntries(keys.filter(k=>source[k]!==undefined).map(k=>[k,source[k]]))
const shared=['season','board','layout','timetable','seats','enabled','logs','previousLayout','menu','weather','campus']
const personal=['id','look','role','checked','note','bag','battleLog','catchBook','display','samples','featured','exhibitPoint','journal','decor']
const check=ok=>{if(!ok)throw Error('학급 기록의 형식이 올바르지 않아요.')}

// 접속, 위치, 진행 중 모험, 수업 타이머, 방송, 요청 번호는 새 실행에서 이어받지 않는다.
// 개인별 생태 관찰과 도전 재개 시각은 절대 시각으로 저장한다.
// 개인 소유와 반의 기증 기록을 같은 세대의 파일에 담는다.
function capture(room,picture){
 const {s}=room
 const pupils=s.pupils.map(p=>{
  const field=pick(p.field,['bugs','litter','foes','discoveries','outings','study'])
  if(p.field.finder)field.finder=pick(p.field.finder,['found','items','best','recent','misses'])
  const photos=Object.fromEntries(Object.entries(p.photos).map(([id,url])=>[id,picture(url)]))
  return {...pick(p,personal),field,photos}
 })
 const shares=s.shares.map(item=>item.photo?{...item,photo:picture(item.photo)}:item)
 const activities={}
 for(const [name,mod] of Object.entries(room.field.modules))if(mod.archive)activities[name]=mod.archive()
 return {...pick(s,shared),shares,pupils,activities}
}

// 이전 화분의 재배·완성 기록은 학급 저장 파일에만 유지한다. 새 재배법에는 승계하지 않는다.
const previousPlants=new Set(('strawberry tomato sunflower glory bean tulip rose pepper eggplant cucumber pumpkin '+
 'juniper maple sakura ficus grove echeveria zebra jade lithops adromischus aloe paper globe prickly snake monstera '+
 'pothos fern rattle bromelia peacock moth snow slipper anthurium peace flytrap pitcher pond').split(' '))
function validPots(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return false
 return Object.entries(v).every(([key,o])=>previousPlants.has(key)&&o&&Number.isInteger(o.step)&&o.step>=1&&o.step<=5&&
  (o.path===0||o.path===1&&o.step>=3)&&typeof o.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(o.day)&&
  Number.isSafeInteger(o.round)&&o.round>=1&&Number.isInteger(o.album)&&o.album>=0&&o.album<=3&&
  (o.step!==5||!!(o.album&(1<<o.path))))
}

function verify(data,room){
 const {pupils,seats,shares,activities}=data
 const ids=new Set(room.s.pupils.map(p=>p.id))
 const roster=list=>Array.isArray(list)&&list.length===ids.size&&new Set(list).size===ids.size&&list.every(id=>ids.has(id))
 check(roster(seats)&&roster(pupils.map(p=>p.id)))
 check(Array.isArray(shares)&&shares.every(item=>ids.has(item.owner)))
 check(Array.isArray(data.logs)&&Array.isArray(data.timetable)&&data.timetable.length===7)
 const {points,day,question}=data.campus
 check(Number.isSafeInteger(points)&&points>=0&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&typeof question==='string'&&question.length<=96)
 check(Array.isArray(activities.puzzle)&&activities.puzzle.every(([id,r])=>ids.has(id)&&Array.isArray(r.paths)))
 check(Number.isSafeInteger(activities.litter.total)&&Number.isSafeInteger(activities.litter.serial)&&Array.isArray(activities.litter.cleaned))
 check(Array.isArray(activities.tag.previous)&&activities.tag.history)
 const bugs=new Set()
 function unique(list){
  for(const bug of list){
   check(typeof bug.id==='string'&&!bugs.has(bug.id))
   bugs.add(bug.id)
  }
 }
 unique(activities.terrarium)
 for(const p of pupils){
  check(Array.isArray(p.bag)&&p.photos&&p.samples&&p.field.bugs.book)
  const {xp,stamps,notes,complete,mission}=p.journal
  if(p.journal.pots!==undefined)check(validPots(p.journal.pots))
  if(p.journal.plot!==undefined)check(validPlot(p.journal.plot,day))
  check(Number.isSafeInteger(xp)&&xp>=0&&typeof complete==='boolean'&&Array.isArray(stamps)&&Array.isArray(notes))
  check(mission===null||missions.some(m=>m.id===mission))
  check(new Set(stamps).size===stamps.length&&stamps.every(k=>k==='cultivate'||Object.hasOwn(awards,k)))
  const walks=p.journal.walks??[]
  check(Array.isArray(walks)&&walks.length===new Set(walks).size&&walks.every(id=>lakeSpots.some(spot=>spot.id===id)))
   const cards=p.journal.cards??[]
   check(validCards(cards,walks))
   check(notes.every(n=>n.card===undefined||cards.some(c=>c.id===n.card)))
  check(notes.every(n=>typeof n.id==='string'&&typeof n.day==='string'&&typeof n.text==='string'&&
   typeof n.checked==='boolean'&&typeof n.reply==='string'&&typeof n.question==='string'))
  if(p.decor!==undefined){
   const earned=previousPlants.has(p.decor?.plant)&&p.journal.pots?.[p.decor.plant]?.album
   check(validDeskStyle(earned?{...p.decor,plant:'none'}:p.decor,levelOf(xp),cards))
  }
  if(p.field.discoveries!==undefined)check(validDiscoveries(p.field.discoveries))
  if(p.field.study!==undefined)check(validStudy(p.field.study))
  unique(p.field.bugs.box)
 }
}

function restore(room,data){
 Object.assign(room.s,pick(data,shared),{shares:data.shares})
 // 채집 장식은 한 종에 하나로 합친다. 기증·방사할 살아 있는 개체는 모두 남긴다.
 for(const item of data.shares)if(item.item==='life'&&item.variant)item.variant=storedSpecies(item.variant)??item.variant
 for(const bug of data.activities.terrarium)delete bug.pattern
 for(const row of data.pupils){
  const p=room.pupil(row.id)
  Object.assign(p,pick(row,personal),{photos:row.photos})
  // 장착했던 구형 화분만 내려놓고 나머지 책상 장식과 누적 경험치는 보존한다.
  if(previousPlants.has(p.decor?.plant)){
   p.journal.previousDeskPlant=p.decor.plant
   p.decor={...p.decor,plant:'none'}
  }
  p.journal.stamps=p.journal.stamps.filter(key=>key!=='cultivate')
  Object.assign(p.field,pick(row.field,['bugs','litter','foes','finder','discoveries','outings','study']))
  p.samples.life=[...new Set((p.samples.life??[]).map(id=>storedSpecies(id)??id))]
  if(p.display==='life')p.featured=storedSpecies(p.featured)??p.featured
  for(const bug of p.field.bugs.box)delete bug.pattern
  for(const page of Object.values(p.field.bugs.book))delete page.patterns
  // 이전 학급에서 이미 낚았거나 채집한 종도 도감에 한 번만 반영한다.
  for(const [id,page] of Object.entries(p.catchBook))if(isFish(id)&&page.count>0)recordCapture(p.field,fishName(id),true)
  for(const [id,page] of Object.entries(p.field.bugs.book))if(Object.hasOwn(species,id)&&page.count>0)recordCapture(p.field,species[id].name,true)
 }
 for(const [name,mod] of Object.entries(room.field.modules))mod.load?.(data.activities[name])
}

function atomic(file,text){
 const temp=file+'.'+randomUUID()+'.tmp'
 try{
  writeFileSync(temp,text,{flag:'wx',mode:0o600,flush:true})
  renameSync(temp,file)
 }catch(error){
  try{unlinkSync(temp)}catch{}
  throw error
 }
}

function read(file){
 try{return readFileSync(file,'utf8')}catch(error){
  if(error.code!=='ENOENT')throw error
 }
}

// 두 포트에서 같은 반을 열어도 먼저 저장한 쪽의 기록을 옛 상태로 덮지 않는다.
function stamp(file){
 const s=statSync(file,{throwIfNoEntry:false,bigint:true})
 return s&&[s.ino,s.size,s.mtimeNs].join('-')
}
function exclusive(file,fn){
 mkdirSync(dirname(file),{recursive:true})
 const lock=file+'.lock'
 const owner=Number(read(lock))
 if(Number.isSafeInteger(owner)&&owner>0){
  try{process.kill(owner,0)}catch(e){
   if(e.code==='ESRCH')unlinkSync(lock)
  }
 }
 writeFileSync(lock,String(process.pid),{flag:'wx'})
 try{return fn()}finally{unlinkSync(lock)}
}

// 사진은 원본과 공개본이 같아도 한 번만 저장한다. 이동이나 교사 조작 때
// 24명 전체의 사진을 다시 직렬화하거나 디스크에 쓰지 않는다.
function readPicture(folder,id){
 check(typeof id==='string'&&/^[a-f0-9]{64}$/.test(id))
 const file=resolve(folder,id)
 for(const path of [file,file+'.bak']){
  const url=read(path)
  if(url&&hash(url)===id){
   if(path!==file)atomic(file,url)
   return url
  }
 }
 throw Error('학급 사진이 손상됐어요.')
}

function load(file,folder,room){
 let damaged=false
 for(const path of [file,file+'.bak']){
  const raw=read(path)
  if(raw===undefined)continue
  let doc
  try{
   doc=JSON.parse(raw)
   check(doc.schema===schema&&hash(JSON.stringify(doc.data))===doc.checksum)
   verify(doc.data,room)
  }catch{
   if(doc?.schema&&doc.schema!==schema)throw Error('다른 버전의 학급 기록이에요.')
   damaged=true
   continue
  }
  const album=new Map()
  const decode=id=>{
   if(!album.has(id))album.set(id,readPicture(folder,id))
   return album.get(id)
  }
  const {data}=doc
  for(const p of data.pupils)for(const key of Object.keys(p.photos))p.photos[key]=decode(p.photos[key])
  for(const item of data.shares)if(item.photo)item.photo=decode(item.photo)
  restore(room,data)
  if(path!==file){
   atomic(file,raw)
   console.warn('지속 학급의 예비본에서 기록을 복구했어요.')
  }
  return {checksum:doc.checksum,pictures:new Map([...album].map(([id,url])=>[url,id]))}
 }
 if(damaged)throw Error('원본과 예비본에서 올바른 학급 기록을 찾지 못했어요.')
 return {pictures:new Map()}
}

export class StarsRoom extends Classroom {
 constructor(file=process.env.GS2_STARS_FILE||resolve('data/stars/class.json'),now=Date.now(),{rows,roster}={}){
  if(rows&&roster)throw new ActionError('학생 계정과 체험 명단을 함께 사용할 수 없어요.')
  super(now,true,createStarsWorld(roster?null:file+'.layout.json'),{roster})
  this.persistent=true
  if(roster){
   nextDay(this.s,now)
   return
  }
  this.file=file
  this.folder=file+'.pictures'
  try{
   exclusive(file,()=>{
    const {pictures,checksum}=load(file,this.folder,this)
    // 자정을 넘겨 다시 켜면 첫 화면부터 오늘의 일과를 보여 준다.
    if(rows)this.roster(rows)
    nextDay(this.s,now)
    this.pictures=pictures
    this.checksum=checksum
    this.version=stamp(file)
   })
  }catch(error){
   console.error('지속 학급을 열지 못했습니다.',error.message)
   throw new ActionError('학급 저장 파일과 예비본, 다른 실행 창을 확인해 주세요. 기록을 초기화하지 않았어요.')
  }
 }
 command(as,who,body,now){
  if(body?.type==='reset')throw new ActionError('계속 키우는 학급은 시연 초기화로 지울 수 없어요.')
  return super.command(as,who,body,now)
 }
 save(){
  if(!this.file)return false
  const pictures=new Map()
  const data=capture(this,url=>{
   const id=this.pictures.get(url)??pictures.get(url)??hash(url)
   pictures.set(url,id)
   return id
  })
  const checksum=hash(JSON.stringify(data))
  if(checksum===this.checksum)return false
  verify(data,this)
  const raw=JSON.stringify({schema,checksum,data})
  exclusive(this.file,()=>{
   if(stamp(this.file)!==this.version)throw Error('다른 창에서 먼저 학급을 변경했어요.')
   for(const [url,id] of pictures){
    if(this.pictures.has(url))continue
    mkdirSync(this.folder,{recursive:true})
    const path=resolve(this.folder,id)
    atomic(path,url)
    atomic(path+'.bak',url)
   }
   atomic(this.file,raw)
   this.version=stamp(this.file)
   // 원본 교체가 끝나기 전에는 직전 예비본과 사진을 손대지 않는다.
   try{
    atomic(this.file+'.bak',raw)
    for(const [url,id] of this.pictures){
     if(pictures.has(url))continue
     const path=resolve(this.folder,id)
     unlinkSync(path)
     unlinkSync(path+'.bak')
    }
   }catch(error){console.warn('학급 예비본 갱신 또는 이전 사진 정리를 완료하지 못했어요.',error.message)}
   this.checksum=checksum
   this.pictures=pictures
  })
  return true
 }
}
