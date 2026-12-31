// 비어 있는 새 경로에서만 계정·학급·사진의 무결성을 검사한다.
import {execFileSync} from 'node:child_process'
import {readFileSync,mkdirSync,renameSync,readdirSync,existsSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {isAbsolute,join} from 'node:path'
import {pathToFileURL} from 'node:url'
const tar=process.platform==='win32'?join(process.env.SystemRoot,'System32','tar.exe'):'tar'
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
export function restore(archive,dest){
 if(!archive||!dest||!isAbsolute(dest)||existsSync(dest))throw Error('복원할 새 폴더의 절대 경로를 지정하세요.')
 process.umask(0o077)
 const list=execFileSync(tar,['-tzf',archive],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/)
 const detail=execFileSync(tar,['-tvzf',archive],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/)
 if(list.some(name=>!/^(?:(accounts|class)\.json(?:\.bak)?|class\.json\.layout\.json|class\.json\.pictures\/(?:[a-f0-9]{64}(?:\.bak)?)?)$/.test(name))||
  detail.some(line=>!/^[-d]/.test(line)))throw Error('학급 백업 파일인지 확인하세요.')
 const tmp=dest+'.'+randomUUID()+'.tmp'
 mkdirSync(tmp,{mode:0o700})
 execFileSync(tar,['-xzf',archive,'-C',tmp],{windowsHide:true})
 const read=name=>JSON.parse(readFileSync(join(tmp,name),'utf8'))
 for(const name of ['accounts.json','class.json']){
  const doc=read(name)
  if(hash(JSON.stringify(doc.data))!==doc.checksum)throw Error('백업 내용이 손상됐습니다.')
 }
 if(list.includes('class.json.layout.json'))read('class.json.layout.json')
 const folder=join(tmp,'class.json.pictures')
 if(existsSync(folder))for(const file of readdirSync(folder)){
  if(hash(readFileSync(join(folder,file)))!==file.split('.')[0])throw Error('사진이 손상됐습니다.')
 }
 const {pupils,shares}=read('class.json').data
 for(const id of [...pupils.flatMap(p=>Object.values(p.photos)),...shares.map(s=>s.photo).filter(Boolean)]){
  if(!/^[a-f0-9]{64}$/.test(id)||!existsSync(join(folder,id)))throw Error('학급 사진이 빠져 있습니다.')
 }
 renameSync(tmp,dest)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 restore(process.argv[2],process.argv[3])
 console.log('새 경로에 복원했습니다. 서버 시작 전 경로와 소유자를 확인하세요.')
}
