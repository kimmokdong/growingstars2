import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('..',import.meta.url))
process.chdir(root)

async function collect(){
 const {createServer}=await import('vite')
 const {chromium}=await import('playwright')
 const server=await createServer({root,server:{host:'127.0.0.1',port:0,hmr:false}})
 await server.listen()
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/')
  return await page.evaluate(async()=>{
   const {Space,Walking}=await import('/src/town/walk.ts')
   const {createTown}=await import('/src/town/index.ts')
   const add=Space.prototype.add,setup=Walking.prototype.setup
   const streets=new WeakSet(),solids=[]
   Walking.prototype.setup=function*(...args){
    yield* setup.apply(this,args)
    streets.add(this.solid)
   }
   Space.prototype.add=function(b){
    if(streets.has(this))solids.push(b)
    return add.call(this,b)
   }
   const town=await createTown()
   town.dispose()
   return solids
  })
 }finally{
  await browser?.close()
  await server.close()
 }
}

const sample=process.argv[2]
const solids=sample?JSON.parse(readFileSync(sample,'utf8')):await collect()
if(!Array.isArray(solids)||!solids.length)throw Error('조경 장애물을 찾지 못했어요.')
const json=JSON.stringify(solids,(_,v)=>typeof v==='number'?Number(v.toFixed(3)):v)
writeFileSync('public/map/solids.json',json+'\n')
console.log('조경 장애물 '+solids.length+'개 저장')
