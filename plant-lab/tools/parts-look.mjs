// node tools/parts-look.mjs <저장할 곳> · 잘라 낸 모든 부위를 한 장씩 세워 본다.
import {open,bundle,assetNames} from './serve.mjs'
import {writeFileSync} from 'node:fs'
const out=process.argv[2],only=process.argv.slice(3),names=assetNames().filter(n=>!['soil','sky','dandtex','bark'].includes(n)&&!/_t\d$/.test(n)&&(!only.length||only.some(o=>o.endsWith('*')?n.startsWith(o.slice(0,-1)):o===n)))
const code=await bundle(`
import * as T from 'three'
import {Kit,openAsset,release,rng} from './src/kit.ts'
import {Studio} from './src/studio.ts'
window.run=async names=>{
 const lib=new Map(),get=async n=>{if(!lib.has(n))lib.set(n,await openAsset(n,new Uint8Array(await(await fetch('/assets/'+n+'.bin')).arrayBuffer())))}
 for(const n of [...names,'sky','soil']){await get(n);const t=lib.get(n).head.tex;if(t)await get(t)}
 const C=230,cols=8,sheet=document.createElement('canvas');sheet.width=C*cols;sheet.height=C*Math.ceil(names.length/cols);const x=sheet.getContext('2d');x.fillStyle='#dfe6d8';x.fillRect(0,0,sheet.width,sheet.height)
 const s=new Studio(undefined,true);s.light(lib.get('sky'));s.size(C,C);const g=s.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info')
 for(const [i,n] of names.entries()){
  const k=new Kit(lib,rng(3)),a=lib.get(n),t=n.slice(2)
  if(a.head.k==='part')k.part(n,{at:[0,0,0],size:1/Math.max(a.head.hi[0]-a.head.lo[0],a.head.hi[1]-a.head.lo[1],a.head.hi[2]-a.head.lo[2])})
  else if(a.head.k==='strip')k.tube(n,[[0,0,0],[.1,.5,0],[0,1,0]],.09,.06)
  else if(a.head.prof)k.solid(t,{at:[0,0,0],to:[0,1,0],len:1})
  else if(a.head.cu!==undefined)k.disc(t,{at:[0,.5,0],to:[0,.6,1],r:.5,shape:r=>r*r*.3})
  else k.leaf(t,{at:[0,0,0],to:[0,1,.15],up:[0,.3,1],len:1})
  const r=k.build(),b=new T.Box3().setFromObject(r),c=b.getCenter(new T.Vector3()),d=b.getSize(new T.Vector3()).length();s.scene.add(r)
  s.camera.position.set(.5,.75,2).normalize().multiplyScalar(d*2.9).add(c);s.camera.lookAt(c);s.camera.updateProjectionMatrix();s.aim.copy(c);s.reach=1.6;s.reset();for(let q=0;q<20;q++)s.step();s.frame()
  x.drawImage(s.renderer.domElement,i%cols*C,(i/cols|0)*C);x.fillStyle='#223';x.font='14px sans-serif';x.fillText(n,i%cols*C+5,(i/cols|0)*C+15);release(r)
 }
 return [e&&g.getParameter(e.UNMASKED_RENDERER_WEBGL),sheet.toDataURL('image/jpeg',.9)]
}`)
const t=Date.now(),v=await open(code)
try{const [gpu,url]=await v.page.evaluate(n=>window.run(n),names);writeFileSync(out,Buffer.from(url.split(',')[1],'base64'));console.log(gpu,names.length,'개',(Date.now()-t)/1000+'초')}finally{console.log(v.errors.slice(0,6).join('\n'));await v.close()}
