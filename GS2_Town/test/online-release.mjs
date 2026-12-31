// 배포본만 있는 새 폴더에서 15일치 순환과 복원 후 재접속을 확인한다.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,readdirSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {fixture,pupils} from './online-fixture.mjs'
import {pictures,checkStatic} from './online-static.mjs'
import {backup} from '../deploy/backup.mjs'
import {restore} from '../deploy/restore.mjs'

const tar=process.platform==='win32'?join(process.env.SystemRoot,'System32','tar.exe'):'tar'
const archive=resolve(process.argv[2]),cwd=mkdtempSync(join(tmpdir(),'gs2-release-'))
const list=execFileSync(tar,['-tzf',archive],{encoding:'utf8'}).trim().split(/\r?\n/)
assert.ok(list.every(f=>/^(src|server|dist)\//.test(f)&&!/(^|\/)(data|test|docs|evidence|node_modules|\.env|building-map\.html|accounts\.json)(\/|$)/.test(f)))
assert.deepEqual(list.filter(f=>f.startsWith('dist/catalog/')&&!f.endsWith('/')).sort(),(await pictures()).map(name=>'dist/'+name))
execFileSync(tar,['-xzf',archive],{cwd,windowsHide:true})
const f=await fixture(cwd)
try{
 console.log('배포본 정적 파일 검사',await checkStatic(f))
 const {teacher,code}=await f.enroll([pupils[0]])
 const student=f.client()
 await student.ok('/api/login',{...pupils[0],code})
 const {epoch}=await teacher.ok('/api/state')
 const board='달빛이 비치는 교실'
 await teacher.ok('/api/event',{id:randomUUID(),epoch,type:'board',data:{text:board}})
 assert.ok((await student.ok('/')).toString().includes('data-online'))
 const map=await student.request('/map/town.json',undefined,{'accept-encoding':'gzip'})
 assert.equal(map.headers['content-encoding'],'gzip')
 const model=list.find(n=>n.endsWith('.glb'))
 const glb=await student.request(model.slice(4),undefined,{'accept-encoding':'br'})
 assert.equal(glb.headers['content-encoding'],'br')
 const before=performance.now()
 await f.stop()
 console.log('종료 시간',Math.round(performance.now()-before),'ms')
 const pics=join(f.folder,'class.json.pictures')
 mkdirSync(pics,{recursive:true})
 const text='가상 사진 파일',name=createHash('sha256').update(text).digest('hex')
 writeFileSync(join(pics,name),text)
 const folder=join(f.dir,'backups')
 let last
 for(let day=0;day<15;day++)last=backup(f.folder,folder,Date.now()+day*86400000)
 assert.equal(readdirSync(folder).length,14)
 const dest=join(f.dir,'restored')
 restore(last,dest)
 assert.throws(()=>restore(last,dest))
 assert.equal(readFileSync(join(dest,'class.json.pictures',name),'utf8'),text)
 f.env.GS2_DATA_DIR=dest
 await f.start()
 assert.equal((await teacher.ok('/api/state')).board,board)
 assert.equal((await student.ok('/api/state')).me.id,'s01')
 console.log('배포본 단독 실행 · 지도와 모델 압축 · 백업 14개 · 새 폴더 복원 및 세션 확인 통과')
}finally{await f.close()}
