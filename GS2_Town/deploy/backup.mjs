// 날짜별로 14칸을 돌려 쓰고, 완성한 압축 파일만 교체한다.
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,renameSync,realpathSync,lstatSync} from 'node:fs'
import {join,isAbsolute,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {randomUUID} from 'node:crypto'

const tar=process.platform==='win32'?join(process.env.SystemRoot,'System32','tar.exe'):'tar'
export function backup(data,folder,now=Date.now()){
 if(!data||!folder||!isAbsolute(data)||!isAbsolute(folder))throw Error('저장 폴더와 백업 폴더의 절대 경로가 필요합니다.')
 process.umask(0o077)
 const source=realpathSync(data)
 mkdirSync(folder,{recursive:true,mode:0o700})
 const dest=realpathSync(folder)
 if(dest===source||dest.startsWith(source+sep))throw Error('백업 위치는 학급 폴더 밖으로 정해 주세요.')
 const stamp=()=>['accounts.json','class.json','class.json.layout.json'].map(name=>{
  const info=lstatSync(join(source,name),{bigint:true,throwIfNoEntry:false})
  return info?[info.ino,info.size,info.mtimeNs].join('-'):''
 }).join('/')
 const version=stamp()
 const files=['accounts.json','class.json']
 for(const name of ['accounts.json.bak','class.json.bak','class.json.layout.json','class.json.pictures']){
  if(existsSync(join(source,name)))files.push(name)
 }
 for(const name of files)if(lstatSync(join(source,name)).isSymbolicLink())throw Error('학급 저장 경로를 확인하세요.')
 const day=Math.floor((now+9*3600000)/86400000)
 const out=join(dest,'gs2-'+String(day%14).padStart(2,'0')+'.tar.gz')
 const tmp=out+'.'+randomUUID()+'.tmp'
 execFileSync(tar,['-czf',tmp,'-C',source,...files],{windowsHide:true})
 execFileSync(tar,['-tzf',tmp],{windowsHide:true})
 if(version!==stamp())throw Error('백업 중 저장 내용이 바뀌었습니다. 다시 시도하세요.')
 renameSync(tmp,out)
 return out
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log('백업 완료',backup(process.env.GS2_DATA_DIR,process.argv[2]))
}
