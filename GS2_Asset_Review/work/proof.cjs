const {fs,raw,save,read,root,path,bundle,browserJob}=require('./common.cjs')
const meta=JSON.parse(read('models/manifest.json')), data=Object.fromEntries(meta.map(m=>[m.key,{raw:raw(m),d:fs.readFileSync(path.join(root,m.file)).toString('base64')}]))
browserJob(async page=>{
 const code=bundle('proof.js')
 for(const angle of [48,22]){
 await page.goto('about:blank')
 await page.addScriptTag({content:code})
 await page.evaluate(async ([d,m,a])=>window.test(d,m,a),[data,meta,angle])
 await page.screenshot({path:path.join(__dirname,'proof-'+angle+'.png'),fullPage:true})
 }
},{width:1248,height:1465}).catch(err=>{console.error(err.message.slice(0,1300));process.exitCode=1})
