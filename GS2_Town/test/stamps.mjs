import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile,access} from 'node:fs/promises'
const base=process.env.GS2_URL||'http://127.0.0.1:5304'
assert.equal(new URL(base).hostname,'127.0.0.1')
const out='evidence/stamps'
const sweep=process.argv.includes('--angles')
const focus=process.argv.includes('--focus')
const before=process.argv.includes('--before')
const b=await chromium.launch({channel:'chrome',headless:true})
const errors=[],runs=[]
try{
 const p=await b.newPage({viewport:{width:1024,height:576}})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.on('request',r=>{if(r.method()!=='GET'||(/^https?:/.test(r.url())&&new URL(r.url()).origin!==base))errors.push(r.url())})
 await p.goto(base+'/test/stamps.html?qa=1')
 await p.waitForFunction(()=>!!window.stampList,null,{timeout:14500})
 const sites=await p.evaluate(()=>window.stampList)
 async function image(id,opts={},season='spring'){
   const {src,ms,restored}=await p.evaluate(([site,setting,time])=>window.shootStamp(site,setting,time),[id,opts,season])
   assert.ok(restored&&src.startsWith('data:image/jpeg;base64,')&&src.length>3000&&src.length<=132000,id)
   runs.push({id,season,ms:+ms.toFixed(2),options:opts,restored,bytes:src.length})
   return src
 }
 async function save(name,src){
   const path=out+'/'+name+'.jpg'
   if(before&&await access(path).then(()=>true,()=>false))return
   await mkdir(path.substring(0,path.lastIndexOf('/')),{recursive:true})
   await writeFile(path,Buffer.from(src.split(',')[1],'base64'))
 }
 const sheet=async(name,images,columns=3)=>{
  const frames=await p.evaluate(async ({images,columns})=>{
   const w=300,h=183,row=h+27,sheet=document.createElement('canvas')
   sheet.width=w*columns;sheet.height=row*Math.ceil(images.length/columns)
   const c=sheet.getContext('2d')
   c.fillStyle='#173932';c.fillRect(0,0,sheet.width,sheet.height);c.fillStyle='white';c.font='17px Jua'
   for(const [i,[text,url]] of images.entries()){
     const img=new Image();img.src=url;await img.decode()
     if(img.naturalWidth!==480||img.naturalHeight!==292)throw Error('엽서 크기를 확인해 주세요.')
     const x=i%columns*w,y=Math.floor(i/columns)*row
     c.fillText(text,x+9,y+20);c.drawImage(img,x,y+27,w,h)
   }
   return sheet.toDataURL('image/jpeg',.93)
  },{images,columns})
  await save(name,frames)
 }
 if(process.argv.includes('--detail')){
   const alternatives={
    P3:[[71,36,10.15],[73,36,10.15],[74,36,9.8],[76,36,9.8],[75,39,9.9],[73,40,10.05]],
    P4:[[174,30,12.8],[180,30,12.8],[184,30,13.1],[170,33,13.7],[175,35,13.9],[180,33,13.7]],
    P5:[[36,31,9],[36,32,8.25],[34,26,7.9]],
    P7:[[19,31,9],[19,28,8.1],[19,31,8.7]]
   }
   const list=[]
   for(const [id,options] of Object.entries(alternatives))for(const [azimuth,elevation,span] of options)
     list.push([id+' '+azimuth+'° · '+elevation+'° · '+span,await image(id,{azimuth,span,elevation})])
   await sheet('angles/detail',list)
 }else if(focus){
   const azimuths=[[88,239,249,260,268,276],[88,94,101,261,267,274],[75,84,150,158,166,176],[2,154,160,171,180,185]]
   for(const [i,id] of sites.slice(0,4).entries()){
     const list=[]
     for(const elevation of [24,39])for(const azimuth of azimuths[i]){
       const span=(elevation===24?[8.2,7.9,8.8,8.9]:[8.5,10,10.4,10.9])[i]
       list.push([id+'  '+azimuth+'° · '+elevation+'°',await image(id,{azimuth,span,elevation})])
     }
     await sheet('angles/'+id+'-focus',list)
   }
 }else if(sweep){
   const elevation=Number(process.argv.find(s=>s.startsWith('--tilt='))?.slice(7)||32)
   const span=Number(process.argv.find(s=>s.startsWith('--span='))?.slice(7)||9.8)
   for(const id of sites.slice(0,4)){
     const list=[]
     for(let azimuth=0;azimuth<360;azimuth+=30)list.push([id+'  '+azimuth+'°',await image(id,{azimuth,span,elevation})])
     await sheet('angles/'+id+'-'+elevation,list)
   }
 }else{
   const scenarios=before?['before']:['after','summer','autumn','winter']
   for(const name of scenarios){
     const season=['before','after'].includes(name)?'spring':name
     const list=[]
     if(name==='summer')await p.setViewportSize({width:768,height:1024})
     if(name==='autumn')await p.setViewportSize({width:1366,height:768})
     if(name==='winter')await p.setViewportSize({width:1024,height:768})
     await p.waitForTimeout(160)
     for(const id of sites){
       const src=await image(id,{},season)
       await save(name+'/'+id,src);list.push([id,src])
     }
     await sheet(name,list)
   }
   assert.equal(runs.length,before?11:44)
   await writeFile(out+'/'+(before?'baseline':'results')+'.json',JSON.stringify({browser:b.version(),runs,errors,passed:errors.length===0},null,2)+'\n')
 }
 assert.deepEqual(errors,[])
 console.log('엽서 촬영',runs.length,'장 · 모두 촬영 후 카메라 원위치 · 파일 최대',Math.max(...runs.map(r=>r.bytes)),'문자')
}finally{await b.close()}
