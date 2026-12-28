import { chromium } from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const list=process.argv.slice(2)
const folder=list.includes('initial')?'initial':list.includes('draft')?'draft':'field'
const out=new URL('../evidence/town/'+folder+'/',import.meta.url)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[],issues=[]
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,630))
    if(e.type()==='warning'&&!issues.includes(e.text().slice(0,190)))issues.push(e.text().slice(0,190))
 })
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 // 독립 캡처 도중 로컬 Vite 자동 새로고침으로 검수 장면이 초기화되는 현상을 막는다.
 await page.routeWebSocket(url=>url.host===new URL(host).host,()=>{})
 await page.goto(host+'/town/preview.html?room=neighbor')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:45000})
 const views={},build=await page.evaluate(()=>window.view.town.root.userData.timings)
 const shots={}
 for(const name of ['entrance','gate','P0','P1','P2','P3','P4','life','battle','quest','water'])shots[name]=[name]
 for(let i=0;i<=6;i++)shots['bus'+i]=['bus'+i]
 for(let i=1;i<=5;i++)shots['arena'+i]=['arena'+i]
 for(let i=5;i<=11;i++){
  shots['P'+i]=['P'+i]
  shots['card-P'+i]=['P'+i]
 }
 Object.assign(shots,{whole:['W',1860,89.99,0,false],banks:['water',31,53,21,false],bridge:['P8',52,45,-11,false],
    west:['P5',82,42,38,false],north:['P7',90,53,20,false],south:['P9',88,42,29,false],
    rail:['P11',62,42,-67,false],sori:['P8',150,34,-23,false],meadow:['arena1',17,50,29,false],
    under:[{x:573.68,z:-236,face:Math.PI},11,43,27],tunnel:[{x:573.68,z:-243.21,face:Math.PI}],
    crossing:[{x:-550,z:-449,face:Math.PI},14,50,45],deck:[{x:583.05,z:-133.48},7.7,37,55,false],
    path:[{x:430,z:75},13,48,32],westway:[{x:-592.7,z:-58},10,48,45],eastway:[{x:577,z:-431},11,48,45]})
 for(const [id,args] of Object.entries(shots)){
   if(!list.includes(id)&&!list.includes('all'))continue
   views[id]=await page.evaluate(([id,args])=>id.startsWith('card-')?window.view.postcard(args[0]):window.view.show(...args),[id,args])
   await writeFile(new URL(id+'.png',out),await page.screenshot({type:'png'}))
   console.log(id,views[id].calls,views[id].triangles,views[id].constructionMs)
 }
 if(list.includes('all')||folder!=='field')await writeFile(new URL('render.json',out),JSON.stringify({browser:browser.version(),build,views,errors,issues},null,2)+'\n')
 if(errors.length||issues.length)console.log(JSON.stringify({errors:errors.slice(0,2),issues:issues.slice(0,2)}))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
