// 프로젝트가 직접 만든 산출물만 모아 전달용 ZIP을 만든다. 기존 파일은 덮어쓰지 않는다.
import {zipSync,unzipSync} from 'three/addons/libs/fflate.module.js'
import {readdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,basename,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=process.cwd()
const folder='GS2_QuarterView_Lab'
const destination=resolve(dirname(root),folder+'.zip')
const digest=buf=>createHash('sha256').update(buf).digest('hex')
const build=digest(await readFile('그로잉스타즈2.html'))
const readResults=async name=>{
  const data=JSON.parse(await readFile('output/playwright/'+name+'.json','utf8'))
  assert.equal(data.sha256,build,name+'의 검증 대상이 현재 실행 파일과 다릅니다.')
  return data
}
const results=['checks','performance','performance-low','combat','film']
const [check,base,low,battle,film]=await Promise.all(results.map(readResults))
assert.ok(!check.errors.length && !check.external.length && check.screens.length>=27)
assert.ok(base.trials.length===6 && low.trials.length===6 && battle.rows.length===2)
assert.ok(film.points.every(p=>p.ok))
const files=['.gitignore','README.md','THIRD_PARTY_NOTICES.txt','그로잉스타즈2.html','index.html','package.json','package-lock.json','tsconfig.json','vite.config.ts','release.mjs','review.mjs','package.mjs',
  'output/검증결과.md','output/화풍비교.html','output/공원플레이.mp4',
  ...[...check.screens,'Performance.png','Performance-low.png',...results.map(s=>s+'.json')].map(s=>'output/playwright/'+s)]
for (const sub of ['src','tests']){
  const items=await readdir(sub,{withFileTypes:true})
  for (const item of items)if(item.isFile() && /\.(?:ts|css|mjs)$/.test(item.name))files.push(sub+'/'+item.name)
}
const archive=Object.create(null)
for(const path of new Set(files)){
  if(path.includes('..') || path.includes('\\') || path.startsWith('/'))throw new Error('포장할 경로를 확인하세요.')
  if(path.startsWith('output/playwright/') && !/^[a-z0-9-]+\.(png|json)$/i.test(basename(path)))throw new Error(path+' 파일명 오류')
  const content=await readFile(path)
  assert.ok(content.length>0,path+' 파일이 비어 있습니다.')
  archive[folder+'/'+path]=[new Uint8Array(content.buffer,content.byteOffset,content.byteLength),{level:/\.(?:mp4|png)$/.test(path)?0:6}]
}
const zip=zipSync(archive)
const testZip=data=>{
  const decoded=unzipSync(data)
  assert.equal(Object.keys(decoded).length,Object.keys(archive).length)
  for(const [key,[src]] of Object.entries(archive))assert.equal(digest(decoded[key]),digest(src),key+' 압축 검증에 실패했습니다.')
}
testZip(zip)
await writeFile(destination,zip,{flag:'wx'})
testZip(await readFile(destination))
console.log('검증 완료',destination,Object.keys(archive).length+'개 파일',(zip.byteLength/1048576).toFixed(1)+' MiB')
