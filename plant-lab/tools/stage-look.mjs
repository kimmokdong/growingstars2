// node tools/stage-look.mjs <저장할 곳> <칸 크기> <한 줄 칸 수> <식물 이름...> · 단계별 모습을 한 장으로 본다.
import {open,bundle,assetNames} from './serve.mjs'
import {writeFileSync} from 'node:fs'
const [out,C,cols,...ids]=process.argv.slice(2)
const code=await bundle(`
import {release} from './src/kit.ts'
import {Studio} from './src/studio.ts'
import {Shelf,box} from './src/scene.ts'
import {frame} from './src/frame.ts'
import {crops,looks,stepOf} from './src/crops.ts'
window.run=async(names,ids,C,cols)=>{
 const shelf=new Shelf(async n=>new Uint8Array(await(await fetch('/assets/'+n+'.bin')).arrayBuffer()),names),bad=[],cells=[];await shelf.need('sky')
 for(const w of ids){const [id,only]=w.split(':'),c=crops.find(c=>c.id===id);if(!c){bad.push('없는 식물 '+id);continue}for(const [n,p] of looks(c))if(!only||only===n+''||only===n+'-'+p)cells.push([c,n,p])}
 const sheet=document.createElement('canvas');sheet.width=C*cols;sheet.height=Math.round(C*1.05)*Math.ceil(cells.length/cols);const x=sheet.getContext('2d');x.fillStyle='#e9eddf';x.fillRect(0,0,sheet.width,sheet.height)
 const s=new Studio(undefined,true);s.light(shelf.lib.get('sky'));s.size(C,Math.round(C*1.05))
 for(const [i,[c,n,p]] of cells.entries()){try{
  const r=await shelf.build(c.id,n,p),b=box(r);s.scene.add(r);frame(s,b,C/Math.round(C*1.05));s.reset();for(let q=0;q<(C>400?40:18);q++)s.step();s.frame()
  let tri=0;r.traverse(o=>{if(o.isMesh)tri+=(o.geometry.index?.count??0)/3})
  const X=i%cols*C,Y=(i/cols|0)*Math.round(C*1.05);x.drawImage(s.renderer.domElement,X,Y);x.fillStyle='#223';x.font='13px sans-serif';x.fillText(c.id+' '+n+(p?'-'+p:'')+' '+(tri/1000|0)+'k',X+4,Y+14);release(r)}catch(e){bad.push(c.id+n+p+' '+e)}
 }
 return [bad,sheet.toDataURL('image/jpeg',.9)]
}`)
const t=Date.now(),v=await open(code)
try{const [bad,url]=await v.page.evaluate(a=>window.run(...a),[assetNames(),ids,+C,+cols]);writeFileSync(out,Buffer.from(url.split(',')[1],'base64'));console.log((Date.now()-t)/1000+'초',bad.join('\n'))}finally{console.log(v.errors.filter(e=>!/X4122|404/.test(e)).slice(0,6).join('\n'));await v.close()}
