// 현재 빌드와 서버가 실제로 읽는 파일만 배포한다.
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {copyFileSync,readFileSync,writeFileSync,statSync,mkdirSync,mkdtempSync,realpathSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,relative,dirname,join,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import ts from 'typescript'
import {itemArt} from '../src/student-art.ts'
import {souvenirs} from '../src/field/shared/finder.ts'
import {allFish} from '../src/river/species.ts'
import {creatureNames} from '../src/creatures/index.ts'
import {onlineFiles} from '../server/online.mjs'

const tar=process.platform==='win32'?join(process.env.SystemRoot,'System32','tar.exe'):'tar'
const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)))
// 브라우저 전용 모듈에서 선언한 표만 읽는다.
function table(file,key){
 const tree=ts.createSourceFile(file,readFileSync(join(root,file),'utf8'),ts.ScriptTarget.Latest)
 for(const statement of tree.statements){
  if(!ts.isVariableStatement(statement))continue
  for(const row of statement.declarationList.declarations){
   if(row.name.text===key&&ts.isObjectLiteralExpression(row.initializer))return row.initializer.properties
  }
 }
 throw Error('그림 목록을 확인하세요. '+file+' '+key)
}
export function catalogPictures(){
 const pictures=new Set()
 const add=id=>{
  if(!id||!/^[\w-]+$/.test(id))throw Error('그림 번호를 확인하세요.')
  pictures.add('catalog/'+id+'.webp')
 }
 const items=table('src/data.ts','items').map(row=>row.name.text)
 const figures=table('src/artworks.ts','figures')
 // 아이템과 보물 중 공용 그림판이나 SVG를 쓰는 항목은 따로 포장하지 않는다.
 for(const id of [...items,...souvenirs.map(s=>s.id),...figures.map(row=>row.name.text)]){
  for(const match of itemArt(id).matchAll(/src="\/catalog\/([\w-]+)\.webp"/g))add(match[1])
 }
 for(const row of figures)add(row.initializer.elements[1].text)
 for(const id of Object.keys(creatureNames))add('creature-'+id)
 for(const fish of allFish)if(fish.portrait===undefined)add('fish-'+fish.id)
 return [...pictures].sort()
}

if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url))pack()
function pack(){
 process.chdir(root)
 const files=new Set(),hash=createHash('sha256')
 function include(file,checksum){
  const actual=realpathSync(file)
  if(!actual.startsWith(root+sep)||resolve(file)!==actual||!statSync(file).isFile())throw Error('배포 경로를 확인하세요.')
  const bytes=readFileSync(file)
  if(checksum&&createHash('sha256').update(bytes).digest('hex')!==checksum)throw Error('빌드가 바뀌었습니다. 다시 빌드해 주세요.')
  const name=relative(root,actual).replaceAll('\\','/')
  files.add(name)
  hash.update(name).update(bytes)
  return bytes
 }
 function source(file){
  const name=relative(root,file).replaceAll('\\','/')
  if(files.has(name))return
  if(name==='src/field/shared/roads.json'){include(file);return}
  if(!/^(server\/[\w/.-]+\.mjs|src\/(field\/shared|town|river)\/[\w.-]+\.ts)$/.test(name))throw Error('배포 모듈 목록 확인 '+name)
  const ast=ts.createSourceFile(name,include(file).toString('utf8'),ts.ScriptTarget.Latest)
  for(const node of ast.statements){
   if(!ts.isImportDeclaration(node)&&!ts.isExportDeclaration(node)||node.isTypeOnly||node.importClause?.isTypeOnly)continue
   const dep=node.moduleSpecifier?.text
   if(dep?.startsWith('.'))source(resolve(dirname(file),dep))
  }
 }
 source(resolve('server/main.mjs'))
 include('server/field/layout.json')
 const release=JSON.parse(readFileSync('dist/release.json','utf8'))
 const catalog=catalogPictures()
 const assets=onlineFiles(release.files,catalog)
 if(!assets.some(f=>f.name==='index.html'))throw Error('먼저 npm run build를 실행하세요.')
 for(const f of assets)include('dist/'+f.name,f.sha256)
 const id=hash.digest('hex').slice(0,14)
 const out=resolve('output','gs2-online-'+id+'.tar.gz')
 mkdirSync(dirname(out),{recursive:true})
 const temp=mkdtempSync(join(tmpdir(),'gs2-package-'))
 mkdirSync(join(temp,'dist'))
 writeFileSync(join(temp,'dist/release.json'),JSON.stringify({hash:id,files:assets,catalog}))
 for(const file of files){
  const target=join(temp,file)
  mkdirSync(dirname(target),{recursive:true})
  copyFileSync(file,target)
 }
 execFileSync(tar,['-czf',out,'server','src','dist'],{cwd:temp,windowsHide:true})
 const list=execFileSync(tar,['-tzf',out],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/).filter(name=>!name.endsWith('/'))
 files.add('dist/release.json')
 if(list.length!==files.size||list.some(f=>!files.delete(f)))throw Error('배포 목록과 압축 파일이 다릅니다.')
 console.log(relative(root,out),list.length+'개 파일 · '+(statSync(out).size/1048576).toFixed(2)+' MiB')
}
