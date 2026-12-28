const {fs,root,save,path,browserJob}=require('./common.cjs')
const {pathToFileURL}=require('node:url')
browserJob(async page=>{
 const url=pathToFileURL(path.join(root,'index.html')).href
 page.on('console',m=>{if(m.type()==='warning'&&!/stall|software WebGL/i.test(m.text()))console.log(m.text().slice(0,110))})
 await page.goto(url,{waitUntil:'domcontentloaded'})
 try{await page.waitForFunction(()=>!!window.art,null,{timeout:16000})}catch(e){console.log(await page.locator('#busy').innerText());throw e}
 console.log(await page.evaluate(()=>art.renderer))
 const snap=async(name)=>{save('shots/'+name+'.png',await page.screenshot())}
 const rows=[]
 await snap('start')
 for(const view of ['bank','trail','study','school','class']){
   for(const mode of ['d','raw','plain']){
     if(process.argv[2]&&process.argv[2]!=='all'&&mode!=='d')continue
     const clock=.76
     const data=await page.evaluate(async options=>art.set(options),{view,mode,clock})
     rows.push(data)
     console.log(view,mode,data.triangles,data.calls,data.nature,data.people)
     await snap(view+'-'+mode)
   }
 }
 save('work/screens.json',JSON.stringify(rows,null,2))
}).catch(e=>{console.error(e.message.slice(0,520));process.exitCode=1})
