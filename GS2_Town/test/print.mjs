// TV에 한 점을 크게 전시할 때의 해상도와 파일 크기를 원본 모델 기준으로 대조한다.
// node test/one.mjs print --source [--apply]  적용은 검증을 모두 마친 뒤에만 진행한다.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,access} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {harness} from './driver.mjs'

const digest=data=>createHash('sha256').update(data).digest('hex')
const file='public/catalog/index.json'
const list=JSON.parse(await readFile(file,'utf8'))
const selected=list.filter(q=>/^(action-(net-(butterfly|stag)|crumple)|creature-.+|fish-.+)$/.test(q.id))
assert.equal(selected.length,12)
const update=process.argv.includes('--apply')
const h=await harness('print')
const rows=[],staged=[]
try{
 const p=await h.open('assets-lab','&audit=1')
 await p.waitForFunction(()=>window.__catalog?.ids)
 for(const k of ['before','after'])await mkdir(h.out+'/'+k,{recursive:true})
 for(const row of selected){
  const name=row.id+'.webp',src='public/catalog/'+name
  const old=await readFile(src)
  assert.equal(row.hash,digest(old))
  const before=h.out+'/before/'+name
  if(!await access(before).then(()=>true,()=>false))await writeFile(before,old,{flag:'wx'})
  const first=await readFile(before)
  const check=await p.evaluate(async ({id,orig})=>{
    const q=await window.__catalog.inspect(id)
    const size=async src=>{
     const i=new Image();i.src=src;await i.decode()
     return [i.naturalWidth,i.naturalHeight]
    }
    return {a:await size(orig),b:await size(q.thumb),thumb:q.thumb,info:q.info}
  },{id:row.id,orig:'data:image/webp;base64,'+first.toString('base64')})
  // 새로 내려받은 저장소는 이전 검수 자료 없이 이미 확대된 그림으로 시작한다.
  assert.deepEqual(check.a,check.a[0]===252?[252,218]:[756,654])
  assert.deepEqual(check.b,[756,654])
  assert.equal(row.name,check.info.name);assert.equal(row.triangles,check.info.triangles)
  assert.ok(check.info.footprint.every(v=>v>18))
  const dst=Buffer.from(check.thumb.split(',')[1],'base64')
  await writeFile(h.out+'/after/'+name,dst)
  staged.push({row,src,bytes:dst})
  rows.push({id:row.id,before:check.a,after:check.b,original:first.length,large:dst.length,sha256:digest(dst)})
 }
 const added=rows.reduce((n,v)=>n+v.large-v.original,0)
 assert.equal(new Set(rows.map(q=>q.sha256)).size,rows.length)
 assert.ok(added<660000)
 assert.deepEqual(h.errors,[])
 if(update){
   for(const q of staged){
     assert.equal(digest(await readFile(q.src)),q.row.hash)
     await writeFile(q.src,q.bytes)
     q.row.hash=digest(q.bytes)
   }
   await writeFile(file,JSON.stringify(list,null,2)+'\n')
 }
 const matches=(await Promise.all(staged.map(async q=>digest(await readFile(q.src))===digest(q.bytes)))).every(Boolean)
 await h.save('results',{chrome:h.browser.version(),ok:true,matches,added,rows,errors:h.errors})
 console.log('전시 그림',rows.length,'개 · 추가',added,'바이트 · 현재 파일 일치',matches)
}finally{await h.close()}
