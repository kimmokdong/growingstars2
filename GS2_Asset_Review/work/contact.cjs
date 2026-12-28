const fs = require('node:fs')
const path = require('node:path')
const url = require('node:url')
const { chromium } = require('../../GS2_QuarterView_Lab/node_modules/playwright')
const lib=path.resolve(__dirname,'../../../3d assets')
const db=JSON.parse(fs.readFileSync(path.join(lib,'asset_library/data.js'),'utf8').replace(/^[^=]*=/,'').trim().replace(/;$/,'')).assets
const urlFor=file=>url.pathToFileURL(path.resolve(lib,file)).href
let data=db.map((x,i)=>({i,pack:x.pack||x.collection,name:x.fileName.replace(/\.glb$/i,''),img:urlFor(x.preview),tri:x.triangles})).filter(x=>x.tri>0)
const select=(p,q,ex=/a^/,step=1)=>data.filter(x=>p.split(' ').includes(x.pack)&&q.test(x.name)&&!ex.test(x.name)).filter((x,i)=>!(i%step))
const sheets={
  'tree-a':[...select('p063',/tree/i,/crown|trunk|stump|root|twisted/i),...select('p062 p054',/tree/i,/colorful/i)],
  'tree-b':[...select('p082',/tree/i,/crown|trunk/i),...select('p057',/nature_tree_/i,/root|trunk/i,2),...select('p025 p085',/^tree_/i)],
  'tree-c':[...select('p061',/^(big_tree|tree|poplar_tree)_\d+[a-z]?_[A-Z]+$/i,/trunk/i,18), ...select('p019 p029 p052',/^(SM_)?Tree_[A-Za-z]|trees_/i,/trunk/i,3),...select('rounded angular',/nature.*tree/i,/dead|cut|stump|destroy|winter/i)],
  'rock-a':[...select('p063',/rock|clif|stone/i,/fence/i),...select('p062',/rock|stone/i,/fence/i)],
  'rock-b':[...select('p080',/rock|clif|stone/i,undefined,2),...select('p054 p057',/rock/i,/fence/i,3)],
  'rock-c':[...select('p061',/^(rock|stone)_\d+(_1)?_A$/i,undefined,2),...select('rounded angular',/nature.*(rock|stone|boulder)/i,/destroy|fence/i),...select('p053 p085',/^rock|^stone/i,undefined,3)],
  'flora':[...select('p063 p062 p054',/bush|fern|flower|grass|mushroom|reed|cattail/i,/cone/i,3),...select('angular rounded',/nature.*(bush|fern|flower|grass|mushroom|reed|cattail)/i,/destroy|dry/i,3)],
  'props':[...select('p025 p019',/bench|seesaw|swing|lamp|bin_|slide|basketball|playground|school/i,/car|Bus/i,2),...select('angular rounded',/bench|lamp|school|fishing|basketball|playground|fountain|swing/i,/destroy|apoc|hotel/i,5)],
}
if(process.argv[2])Object.assign(sheets,JSON.parse(process.argv[2]))
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
  const page=await b.newPage({viewport:{width:1152,height:680},offline:true})
  await page.goto(urlFor('index.html'),{waitUntil:'domcontentloaded'})
  for(const [n,d] of Object.entries(sheets)){
    if(process.argv[2] && !(n in JSON.parse(process.argv[2])))continue
    const all=d.map(v=>typeof v==='number'?data.find(x=>x.i===v):v).filter(Boolean)
    console.log(n,all.length)
    for(let j=0;j<all.length;j+=72){
     await page.evaluate(async items=>{
      const grid=document.createElement('main')
      grid.style='display:grid;grid-template-columns:repeat(9,1fr);gap:2px;background:#202630;'
      for(const it of items){
       const box=document.createElement('div')
       box.style='display:grid;background:#eeeae3;color:#323338;font:12px monospace;text-align:center;height:124px;'
       const img=new Image()
       img.src=it.img;img.style='height:104px;width:100%;object-fit:contain;'
       let label=document.createElement('div')
       label.textContent=it.i+'·'+it.pack.replace('angular','A').replace('rounded','R')+'·'+(it.tri>999?Math.round(it.tri/100)/10+'k':it.tri)
       box.append(img,label);grid.append(box)
      }
      document.head.replaceChildren()
      document.body.style='margin:0;padding:0'
      document.body.replaceChildren(grid)
      await Promise.all([...grid.querySelectorAll('img')].map(el=>el.decode().catch(()=>null)))
     },all.slice(j,j+72))
     await page.locator('main').screenshot({path:path.join(__dirname,n+(j?'-'+j:'')+'.jpg'),quality:87})
    }
  }
 }finally{await b.close()}
})()
