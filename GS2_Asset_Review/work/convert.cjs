const {models,raw,bundle,save,browserJob}=require('./common.cjs')
browserJob(async page=>{
 await page.addScriptTag({content:bundle('bake.js')})
 const rows=[]
 for(const m of models){
  const {stats,data}=await page.evaluate(async ([meta,b64])=>window.bake(meta,b64),[m,raw(m)])
  const file='models/gs2-'+m.key+'.glb'
  save(file,Buffer.from(data,'base64'))
  console.log(m.key,JSON.stringify(stats))
  rows.push({...m,...stats,file})
 }
 save('models/manifest.json',JSON.stringify(rows,null,2))
}).catch(e=>{console.error(e.message.slice(0,1600));process.exitCode=1})
