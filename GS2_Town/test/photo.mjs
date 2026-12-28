import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.GS2_URL||'http://127.0.0.1:5304'
assert.equal(new URL(base).hostname,'127.0.0.1')
const dir='evidence/portrait'
const b=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await b.newPage()
 const errors=[]
 p.on('pageerror',e=>{console.log(String(e));errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,550));console.log(errors.at(-1))}})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)errors.push('외부 요청 '+r.url())})
 await p.goto(base+'/test/photo.html')
 await p.waitForFunction(()=>window.draw!=null,null,{timeout:16000})
 const sites=await p.evaluate(()=>window.sites)
 const views=[]
 await mkdir(dir,{recursive:true})
 const frame=async(name,id,opt={},setting)=>{
  const {image,...ret}=await p.evaluate(([id,opt,setting])=>window.draw(id,opt,setting),[id,opt,setting])
  assert.ok(ret.restored&&ret.calls>1&&ret.triangles>60000)
  await writeFile(dir+'/'+name+'.jpg',Buffer.from(image.split(',')[1],'base64'))
  views.push({name,id,...opt,...ret})
 }
 const custom=process.argv[2]&&process.argv[2]!=='--full'
 if(custom){
   const jobs=JSON.parse(Buffer.from(process.argv[2],'base64').toString('utf8'))
   for(const job of jobs)await frame(...job)
 }else{
   for(const id of sites){
     await frame(id,id)
     if(process.argv.includes('--full')){
       await frame(id+'-mirror',id,{look:9,mirror:true,pose:'wave',season:'summer'})
       await frame(id+'-closer',id,{look:1,close:true,pose:'hello',season:'autumn'})
       await frame(id+'-winter',id,{look:9,close:true,mirror:true,pose:'cheer',season:'winter'})
     }
   }
   if(process.argv.includes('--full')){
     assert.equal(new Set(views.map(v=>v.name)).size,52)
     assert.equal(new Set(views.map(v=>v.id)).size,13)
   }
   await writeFile(dir+'/camera.json',JSON.stringify(views,null,2))
 }
 await p.evaluate(()=>window.cleanup())
 console.log('촬영',views.length,'장 · 그리기',Math.max(...views.map(v=>v.calls)),'삼각형',Math.max(...views.map(v=>v.triangles)),'오류',errors)
 assert.deepEqual(errors,[])
}finally{await b.close()}
