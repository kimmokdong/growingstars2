import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {setTimeout as wait} from 'node:timers/promises'
import {basename,resolve} from 'node:path'
const release=JSON.parse(await readFile('dist/release.json','utf8'))
const cwd=resolve('evidence/portable',release.hash,basename(process.cwd()))
const report={build:release.hash,dependencies:false,requests:0}
assert.deepEqual((await readdir(cwd)).sort(),['dist','server'])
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
 assert.equal(health.port,Number(new URL(url).port))
 report.server=health
 for(const f of release.files){
   const r=await fetch(url+'/'+f.name)
   assert.equal(r.status,200,f.name)
   const content=Buffer.from(await r.arrayBuffer())
   assert.equal(createHash('sha256').update(content).digest('hex'),f.sha256,f.name)
   report.requests++
 }
 const preview=spawn(process.execPath,['test/entrypoints.mjs'],{
    env:{...process.env,GS2_URL:url,GS2_ROOM:'test',GS2_EVIDENCE:'evidence/portable-check'},windowsHide:true,stdio:'inherit'
 })
 const [code]=await once(preview,'exit')
 assert.equal(code,0)
 const q=JSON.parse(await readFile('evidence/portable-check/launch.json','utf8'))
 report.browser=q.version;report.checks=q.checks;report.ok=true
 console.log('압축 해제본 통과',release.hash,report.requests+'개 파일 일치')
}finally{
 if(host.exitCode===null){const done=once(host,'close');host.kill();await done}
 await writeFile('evidence/portable.json',JSON.stringify(report,null,2))
}
