import assert from 'node:assert/strict'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read=async p=>JSON.parse(await readFile(p+'.json','utf8'))
const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex')
const release=await read('dist/release')
const load=path=>read('evidence/'+path)
const suite=await load('verified/results')
const proof={build:release.hash,ok:false,node:process.version,tests:[],separate:[],recordings:[]}
assert.equal(suite.build,release.hash)
assert.ok(suite.passed&&suite.checked===release.files.length)
const files=(await readdir('server')).filter(p=>p.endsWith('.mjs')).sort()
const paths=['test/driver.mjs','test/routes.mjs','test/watch-model.mjs','test/capture.mjs',...files.map(p=>'server/'+p)]
assert.deepEqual(suite.environment,await Promise.all(paths.map(hash)))
const required=['unit','entrypoints','catalog','classroom','day','seating','recall','tablet','shared','perf','class24','river','gallery','arenas','sights','duplicate','greeting','souvenir','recovery']
for(const key of required)assert.ok(suite.tests.some(t=>t.label===key),key+' 빠짐')
for(const row of suite.tests){
 assert.equal(row.exit,0,row.label)
 if(row.label!=='unit'){
   assert.equal(await hash('test/'+row.label+'.mjs'),row.script,row.label+' 검사 코드 변경')
   assert.ok(row.validated,row.label)
 }
 proof.tests.push(row.label)
}
const checks={
 'cohorts/results':v=>v.ok&&v.build.hash===release.hash&&v.checks.length>=35&&v.firstPackets.withCard===22&&v.recall.returnedOnce===24&&v.adjacent.unwantedEvents===0&&v.shutdown.closed&&v.shutdown.openStreams===0,
 'avatar/browser-results':v=>v.complexion.tone==='#ffc79f'&&v.complexion.rows.length===12&&v.complexion.rows.every(q=>q.identical)&&v.layouts.length===48&&v.layouts.every(r=>!r.overflow)&&v.resources.length===20&&v.resources.every(r=>r.after.students===0)&&v.errors.length===0,
 'portable':v=>v.build===release.hash&&v.ok&&v.requests===suite.checked,
 'report-check':v=>v.build===release.hash&&v.ok&&v.errors.length===0&&v.clips.length===7&&v.marks.length===5&&v.layout.length===4&&v.photoSites===13&&v.photoFrames===52,
 'rehearsal/results':v=>v.errors.length===0&&v.shareMs>0&&v.broadcastMs>0,
 'seating/walk/results':v=>v.passed===12&&v.reset,
 'hardware/results':v=>v.ok&&v.rows.length===6&&v.outbound.length===0&&v.errors.length===0,
 'stamps/results':v=>v.passed&&v.runs.length===44&&v.runs.every(r=>r.restored)&&!v.errors.length,
 'devices/results':v=>v.ok&&v.real.matches&&v.reference===v.real.edition&&v.checks.length>=29&&!v.errors.length&&!v.outbound.length,
 'schoolday/results':v=>v.passed&&v.returns.length===2&&v.holdMs>=600000&&v.errors.length===0,
 'battle-end/results':v=>v.passed&&v.runs.length===4&&v.errors.length===0,
 'profile/results':v=>v.passed&&!v.source&&v.standard&&v.pair&&v.allTabsPassed&&v.separated&&v.corridor.meters>.95&&v.stress.sevenSse<=5&&v.latencies.length>=3&&v.errors.length===0,
 'tv-art/results':v=>v.passed&&!v.source&&!v.flat&&v.rotations.gallery.unique===120&&v.rotations.ribbon.unique===120&&v.issues.length===0&&!v.errors.length,
 'print/results':v=>v.ok&&v.matches&&v.rows.length===12&&!v.errors.length,
 'slow-tuned/views/pixels':v=>Object.keys(v).length===13&&Object.values(v).every(p=>!p.changed),
 'slow-tuned/warm/full':v=>v.ok&&!v.errors.length&&v.metrics.some(p=>p.id==='firstOutdoor'&&p.inputs[0].firstStateMs<1000),
 'portrait/camera':v=>v.length===52&&v.every(q=>q.calls>0&&q.restored),
 'verified/duplicate/duplicate':v=>v.passed&&!v.baseline&&!v.errors.length,
 'verified/souvenir/results':v=>v.passed&&v.downloads.length===1,
 'verified/greeting/results':v=>v.passed&&v.frames.length===7,
 'verified/recovery/results':v=>v.passed&&v.runs.length===3,
 'verified/class24/results':v=>v.studentBrowsers+v.logical===24&&v.proof.sameClass===24&&v.metrics.net.deliveredToNodePeers===v.metrics.net.expected,
 'verified/catalog/report':v=>v.loaded===v.total&&v.projectedChecks===v.total*4&&!v.glErrors.length&&!v.missing.length
}
for(const [key,fn] of Object.entries(checks)){
 assert.ok(fn(await load(key)),key+' 추가 검증')
 proof.separate.push({key,sha256:await hash('evidence/'+key+'.json')})
}
assert.equal((await load('devices/results')).reference,(await load('hardware/results')).revision)
for(const item of (await load('print/results')).rows){
 assert.equal(item.sha256,await hash('dist/catalog/'+item.id+'.webp'),item.id)
}
for(const key of ['rehearsal/share-live','greeting/hello','clips/quest','clips/battle','river/fieldbook','river/sori-stream','gallery/new-postcard','arenas/owl']){
 proof.recordings.push({key,sha256:await hash('evidence/'+key+'.mp4')})
}
const paper=await read('output/pdf/check')
assert.ok(paper.ok&&paper.build===release.hash&&paper.rows.length===3&&paper.rows.every(r=>r.padding>=27&&r.pictureClearance>=0&&!r.overflow.length))
assert.equal(paper.sha256,await hash('output/pdf/등교와_반_전시.pdf'))
proof.paper=paper.sha256
for(const [path,expected] of Object.entries((await load('cohorts/results')).build.serverSource)){
 assert.equal(await hash(path),expected,path)
}
proof.ok=true
await writeFile('evidence/inspection.json',JSON.stringify(proof,null,2)+'\n')
console.log('빌드',release.hash,'· 통합',proof.tests.length,'· 세부 대조',proof.separate.length,'· 영상',proof.recordings.length)
