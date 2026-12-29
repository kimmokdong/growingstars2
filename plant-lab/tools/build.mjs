// node tools/build.mjs [식물 이름...] · dist/plant-stages.html 과 dist/data 를 만든다. 이름을 주면 그 식물 사진만 다시 찍는다.
import {open,bundle,assetNames,root} from './serve.mjs'
import {writeFileSync,readFileSync,mkdirSync,existsSync,readdirSync,unlinkSync} from 'node:fs'
const only=process.argv.slice(2),store=root+'/tools/shots.json',saved=existsSync(store)?JSON.parse(readFileSync(store)):{shots:{},used:{}}
const code=await bundle(`
import * as T from 'three'
import {release} from './src/kit.ts'
import {Studio} from './src/studio.ts'
import {Shelf,box} from './src/scene.ts'
import {frame} from './src/frame.ts'
import {crops,looks} from './src/crops.ts'
const W=400,H=420;let shelf,s
window.list=()=>crops.map(c=>c.id)
window.ready=async names=>{shelf=new Shelf(async n=>new Uint8Array(await(await fetch('/assets/'+n+'.bin')).arrayBuffer()),names);await shelf.need('sky');s=new Studio(undefined,true);s.light(shelf.lib.get('sky'));s.size(W,H)}
window.shoot=async id=>{
 const c=crops.find(c=>c.id===id),shots={},used=new Set(['sky']),all=new T.Box3(),g=[]
 for(const [n,p] of looks(c)){const r=await shelf.build(id,n,p),b=box(r);r.traverse(o=>{if(o.isMesh&&o.name){used.add(o.name);const t=shelf.lib.get(o.name)?.head.tex;if(t)used.add(t)}});all.union(b);g.push([r,n,p])}
 // 한 식물의 모든 단계는 같은 거리에서 찍어 자란 크기를 견줄 수 있다.
 for(const [r,n,p] of g){s.scene.add(r);frame(s,all,W/H,{pitch:.27});s.reset();for(let i=0;i<56;i++)s.step();s.frame();shots[[id,n,p].join('-')]=s.renderer.domElement.toDataURL('image/webp',.88);release(r)}
 return {shots,used:[...used]}
}`)
const t=Date.now(),v=await open(code)
try{
 await v.page.evaluate(n=>window.ready(n),assetNames());const ids=await v.page.evaluate(()=>window.list())
 for(const id of ids){if(only.length?!only.includes(id):saved.used[id]&&!process.env.ALL)continue;const r=await v.page.evaluate(i=>window.shoot(i),id);for(const k of Object.keys(saved.shots))if(k.startsWith(id+'-'))delete saved.shots[k];Object.assign(saved.shots,r.shots);saved.used[id]=r.used;writeFileSync(store,JSON.stringify(saved))}
 for(const id of Object.keys(saved.used))if(!ids.includes(id)){delete saved.used[id];for(const k of Object.keys(saved.shots))if(k.startsWith(id+'-'))delete saved.shots[k]}
 writeFileSync(store,JSON.stringify(saved))
 const names=[...new Set(Object.values(saved.used).flat())].sort();mkdirSync(root+'/dist/data',{recursive:true})
 for(const f of readdirSync(root+'/dist/data'))if(!names.includes(f.slice(0,-3)))unlinkSync(root+'/dist/data/'+f)
 let size=0;for(const n of names){const b=readFileSync(root+'/assets/'+n+'.bin').toString('base64');size+=b.length;writeFileSync(root+'/dist/data/'+n+'.js',`GS(${JSON.stringify(n)},"${b}")`)}
 const credits=existsSync(root+'/CREDITS.txt')?readFileSync(root+'/CREDITS.txt','utf8'):''
 const js=(await bundle(`import './src/page.ts'`)),safe=x=>JSON.stringify(x).replaceAll('<','\\u003c')
 const html=readFileSync(root+'/src/page.html','utf8').replace('<!--코드-->',()=>`<script>const SHOTS=${safe(saved.shots)},ASSETS=${safe(names)},CREDITS=${safe(credits)}</script><script>${js.replaceAll('</script','<\\/script')}</script>`)
 writeFileSync(root+'/dist/plant-stages.html',html)
 console.log((Date.now()-t)/1000+'초',ids.length+'종',Object.keys(saved.shots).length+'가지 모습','화면',(html.length/1e6).toFixed(1)+'MB','재료',names.length+'개',(size/1e6).toFixed(1)+'MB')
}finally{console.log(v.errors.filter(e=>!/X4122|404/.test(e)).slice(0,5).join('\n'));await v.close()}
