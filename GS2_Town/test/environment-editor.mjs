// 실제 건물지도에서 화분을 옮겨 내보낸 뒤 학생 화면의 최종 배치 좌표와 비교한다.
import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const out='evidence/map-pilot/',base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5842)
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
fs.mkdirSync(out+'gardens',{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome'})
const p=await browser.newPage({viewport:{width:1366,height:768}})
const errors=[]
p.context().on('weberror',e=>errors.push(e.error().message))
try{
 await p.goto(base+'/pilot8?layer=environment&place=envRose')
 p.setDefaultTimeout(6500)
 const snap=async (page,id)=>page.screenshot({path:out+'gardens/'+id+'.jpg',quality:94})
 await p.waitForTimeout(550);await snap(p,'editor')
 const act=k=>p.click('[data-env="'+k+'"]')
 const point=async (x,z)=>p.evaluate(([x,z])=>{let q=map.getBoundingClientRect(),[u,v]=toScreen([x,z]);return [q.left+u,q.top+v]},[x,z])
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gs2.environment.v1')).edits)
 await act('new');await p.selectOption('#envKind','planter')
 await p.mouse.click(...await point(379,-1173))
 const before=await state();console.log(before)
 await act('turnL');await act('clone');assert.equal((await state()).length,2);await act('delete');assert.equal((await state()).length,1);await act('undo');assert.equal((await state()).length,2);await act('redo');assert.equal((await state()).length,1)
 await p.mouse.move(...await point(379,-1173));await p.mouse.down();await p.mouse.move(...await point(380.5,-1172.4),{steps:8});await p.mouse.up()
 await snap(p,'edit-item')
 const row=(await state())[0];console.log('after',row);assert.ok(row[2]>380);assert.equal(row[4],15)
 const [save]=await Promise.all([p.waitForEvent('download'),act('save')]);await save.saveAs(out+'gardens/demo-edit.json')
 await act('delete');await p.setInputFiles('#envFile',out+'gardens/demo-edit.json');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('gs2.environment.v1')).edits.length)
 await p.reload();assert.deepEqual(await state(),[row]);await p.mouse.click(...await point(row[2],row[3]))
 await snap(p,'reopen')
 const [q]=await Promise.all([p.context().waitForEvent('page'),act('play')]);q.on('pageerror',e=>console.log('student',e))
 await q.waitForURL('**/student?**',{timeout:16000});await q.goto(q.url()+'&qa=1')
 await q.locator('[data-pick="continue"]:visible').first().click({timeout:14000});await q.waitForSelector('#gs-flight:visible',{timeout:70000});await q.waitForTimeout(1000);await snap(q,'preview-edit')
 await q.waitForFunction(()=>window.pilot8,undefined,{timeout:30000})
 const edits=await q.evaluate(()=>pilot8.town.root.userData.environment.custom)
 console.log('3D 배치',edits)
 assert.deepEqual(edits,[row])
 assert.deepEqual(errors,[])
}finally{await browser.close()}
