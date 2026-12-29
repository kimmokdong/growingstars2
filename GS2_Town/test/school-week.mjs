// 24명이 일주일간 같은 저장 학급에 등교한다. 이동은 검증한 지점 사이를 축약하고 실제 명령을 사용한다.
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {StarsRoom} from '../server/stars.mjs'
import {plotSites,plotApproach,plotOwner} from '../src/field/shared/plotSites.ts'
import {needs,canPickSpecial,isSpecial,plotCrops} from '../src/field/shared/plotPlan.ts'
import {count} from '../src/field/shared/crops.ts'
import {TERRARIUM} from '../src/field/shared/terrarium.ts'
import {garden,levelOf} from '../src/field/shared/garden.ts'
import {lakeSpots} from '../src/town/lakePlan.ts'
const file=join(mkdtempSync(join(tmpdir(),'gs2-week-')),'class.json')
const start=Date.parse('2027-01-04T09:00:00+09:00')
let now=start,room=new StarsRoom(file,start),seq=0
const people=Array.from({length:24},(_,i)=>plotOwner(i))
const crops=['lettuce','strawberry','cactus','tomato','bean','aloe','hydrangea','carrot']
const row=who=>room.pupil(who)
const send=(who,type,data={},id='week-'+ ++seq)=>room.command(who?'student':'teacher',who||'s01',{type,data,epoch:room.s.epoch,id},now)
const teach=(type,data)=>send(null,type,data)
const move=(who,point)=>{
 const p=row(who)
 assert.ok(room.position(who,{...point,yaw:0,warp:p.warp,zone:p.zone},now),who+' '+JSON.stringify(point))
}
const zone=(who,zone)=>send(who,'zone',{zone})
const [farm,tap,toolshed]=plotSites
const results=[]
let replays=0,reconnects=0,waters=0,uses=0
const counts={}
function plot(who,action,extra={}){
 const day=room.s.campus.day,j=row(who).journal
 const data={owner:who,action,day,revision:j.plot?.revision??0,...extra}
 const id='repeat-'+ ++seq
 send(who,'school-plot',data,id)
 const previous=JSON.stringify(j)
 assert.equal(send(who,'school-plot',data,id).duplicate,true)
 assert.throws(()=>send(who,'school-plot',data))
 assert.equal(JSON.stringify(j),previous)
 replays+=2
 counts[action]=(counts[action]??0)+1
}
for(let day=0;day<7;day++){
 now=start+day*86400000
 room.tick(now,false)
 const date=room.s.campus.day
 const weekend=day>=5,notes=[]
 teach('free',{minutes:0})
 const morning=people.map(id=>row(id).journal.xp)
 const active=people.filter((_,i)=>weekend?i%3===0:!(day===2&&i%5===0))
 for(const who of active){
  const i=people.indexOf(who),group=Math.floor(i/8),p=row(who),j=p.journal
  send(who,'join')
  assert.equal(p.zone,'class')
  send(who,'mission',{day:date,mission:group===2?'explore':group===1?'create':'care'})
  if(group>0){
   teach('role',{student:who,role:p.role,checked:true})
   send(who,'diary',{text:'관찰 기록 '+who+' '+date,question:room.s.campus.question,day:date})
   notes.push(j.notes[0].id)
  }
  const crop=crops[i%8]
  if(!j.plot?.plant){
   move(who,{x:-4.5,z:TERRARIUM.z})
   const observe=(stage,begin)=>room.fieldAct(who,{type:'discover',id:'seed-'+ ++seq,epoch:room.s.epoch,data:{crop,stage,begin}},now)
   assert.ok(observe(1,true).ok)
   now+=1500
   assert.ok(observe(count(plotCrops.get(crop)),false).ok)
   assert.deepEqual(p.field.study.seeds,[crop])
  }
  zone(who,'hall');zone(who,'yard')
  const bed=plotApproach(who)
  move(who,bed)
  if(!j.plot?.plant)plot(who,'sow',{crop,path:0})
  assert.deepEqual(p.field.study.seeds,[])
  const v=j.plot,required=needs(v,date)
  if(required.waterDue&&!required.remaining){
   if(!v.water){move(who,tap);plot(who,'fill');move(who,bed)}
   plot(who,'water');waters++
  }
  if(required.item){
   if(isSpecial(required.item)&&!canPickSpecial(v)){
    zone(who,'town');move(who,garden);send(who,'tend')
    zone(who,'yard')
   }
   move(who,toolshed);plot(who,'take',{item:required.item})
   move(who,bed);plot(who,'apply');uses++
  }
  if(day===0)plot(who,'note',{text:'새싹 비공개 '+who})
  else if(!j.stamps.includes('plot')&&!needs(v,date).done)plot(who,'note',{text:date+' 잎 가장자리 모양을 관찰했어요.'})
  if(group===2){
   zone(who,'town');move(who,garden);send(who,'tend')
   const spot=lakeSpots[day%lakeSpots.length]
   move(who,spot);send(who,'lake-visit',{site:spot.id})
   send(who,'lake-visit',{site:spot.id})
  }
  if(day===3||i%7===0){
   const before=JSON.stringify(j)
   room.disconnect(who,now);send(who,'join');reconnects++
   assert.equal(JSON.stringify(row(who).journal),before)
  }
 }
 if(notes.length){
  teach('review',{ids:notes,reply:'관찰 잘 읽었어요.'})
  assert.throws(()=>teach('review',{ids:notes}))
 }
 if(!day){
  assert.equal(room.snapshot('student','s01').count,24)
  for(const view of [room.snapshot('student','s02'),room.snapshot('tv'),room.snapshot('teacher')])
   assert.ok(!JSON.stringify(view).includes('새싹 비공개 s01'))
  teach('swap',{a:'s01',b:'s24',from:room.s.seats.indexOf('s01'),to:room.s.seats.indexOf('s24')})
 }
 teach('recall')
 now+=11000;room.tick(now,false)
 assert.equal(room.s.mode,'lesson')
 for(const who of active)assert.equal(row(who).zone,'class')
 const end=people.map(who=>row(who).journal)
 const snapshot=JSON.stringify(end)
 const groups=[0,1,2].map(g=>end.slice(8*g,8*g+8).reduce((a,j,i)=>a+j.xp-morning[8*g+i],0))
 results.push({day:date,attendance:active.length,xp:groups,points:room.s.campus.points,complete:end.filter(j=>j.complete).length,finished:end.filter(j=>needs(j.plot,date).done).length})
 room.save()
 room=new StarsRoom(file,now+1)
 assert.equal(JSON.stringify(people.map(who=>row(who).journal)),snapshot)
}
const perStudent=people.map((id,i)=>{
 const j=row(id).journal
 return {id,group:['텃밭','텃밭·역할·일기','텃밭·역할·일기·정원·호수'][Math.floor(i/8)],crop:j.plot.plant.crop,stage:j.plot.plant.stage,xp:j.xp,level:levelOf(j.xp)}
})
const report={results,perStudent,counts,replays,reconnects,waters,uses}
mkdirSync('evidence/school-plot',{recursive:true})
writeFileSync('evidence/school-plot/week.json',JSON.stringify(report,null,2))
console.table(results);console.table(perStudent);console.log({counts,replays,reconnects,waters,uses})
