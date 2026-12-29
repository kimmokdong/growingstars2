import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {setTimeout as wait} from 'node:timers/promises'
import {basename,resolve} from 'node:path'
const release=JSON.parse(await readFile('dist/release.json','utf8'))
const cwd=resolve('evidence/portable',release.hash,basename(process.cwd()))
const out=process.argv.includes('--renewal')?'evidence/renewal':'evidence'
const report={build:release.hash,dependencies:false,requests:0}
assert.deepEqual((await readdir(cwd)).sort(),['dist','server','src'])
const host=spawn(process.execPath,['server/main.mjs'],{env:{...process.env,GS2_PORT:'0'},cwd,windowsHide:true,stdio:['ignore','pipe','pipe']})
let msg=''
host.stdout.on('data',chunk=>msg+=chunk)
host.stderr.on('data',chunk=>process.stderr.write(chunk))
try{
 for(let k=0;k<65&&!msg.match(/http:\/\/127.0.0.1:\d+/);k++)await wait(92)
 const url=msg.match(/http:\/\/127.0.0.1:\d+/)?.[0]
 assert.ok(url)
 const health=await (await fetch(url+'/api/health')).json()
 assert.equal(health.dev,false)
 assert.equal(health.app,'gs2-town')
 assert.equal(health.build,'2027.3.0')
 assert.equal(health.port,Number(new URL(url).port))
  assert.equal(health.stars,true)
  const saved=await fetch(url+'/api/state?room=stars&as=student&who=s24')
  assert.equal(saved.status,200)
  const state=await saved.json()
  assert.ok(state.persistent&&state.me.id==='s24'&&state.me.journal.level===1&&state.campus.points===0)
 report.server=health
 for(const f of release.files){
   const r=await fetch(url+'/'+f.name)
   assert.equal(r.status,200,f.name)
   const content=Buffer.from(await r.arrayBuffer())
   assert.equal(createHash('sha256').update(content).digest('hex'),f.sha256,f.name)
   report.requests++
 }
 if(process.argv.includes('--renewal')){
   const editor=await readFile(resolve(cwd,'../그로잉스타즈2_건물지도.html'))
   assert.ok(editor.equals(await readFile(resolve(cwd,'dist/building-map.html'))))
   report.editor=editor.length
   if(process.argv.includes('--devices')){
     report.devices={}
     for(const role of ['성능측정','결과비교']){
       const name='학교기기_한빛마을_'+role+'.html'
       const content=await readFile(resolve(cwd,'../학교기기',name))
       assert.ok(content.equals(await readFile('evidence/renewal/devices/'+name)))
       report.devices[role]=content.length
     }
   }
 }
 const preview=spawn(process.execPath,['test/entrypoints.mjs'],{
    env:{...process.env,GS2_URL:url,GS2_ROOM:'test',GS2_EVIDENCE:out+'/portable-check'},windowsHide:true,stdio:'inherit'
 })
 const [code]=await once(preview,'exit')
 assert.equal(code,0)
 const q=JSON.parse(await readFile(out+'/portable-check/launch.json','utf8'))
 report.browser=q.version;report.checks=q.checks;report.ok=true
 console.log('압축 해제본 통과',release.hash,report.requests+'개 파일 일치')
}finally{
 if(host.exitCode===null){const done=once(host,'close');host.kill();await done}
 await writeFile(out+'/portable.json',JSON.stringify(report,null,2))
}
