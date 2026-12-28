import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'

// 서버를 열지 않는다. 저장된 두 판의 실제 번들과 원본 지도·에셋에서 동일한 장면을 비교한다.
const base=fileURLToPath(new URL('../evidence/',import.meta.url))
const resultDir=resolve(base,'slow-tuned','views')
const hash=buffer=>createHash('sha256').update(buffer).digest('hex')
const scenes={
 top:[0,0,1860,89.99,0],sky:[0,0,470,45,29],campus:[28,29,120,53,24],
 school:[28,-.6,10,35,26],garden:[54.15,-2.64,7.9,33,33],park:[-517,-537,13,35,34],
 apartment:[-66,-7,9,34,70],street:[29,192,9.5,45,34],tower:[-112,-36,13,43,45],
 library:[26.86,579.67,9.24,21,13],station:[635.03,-566.4,9.8,22,-99],deck:[584.61,-132.97,8.5,48,45],
 playground:[-138.2,15.2,25,53,24]
}
async function copyInMemory(dir){
 const root=resolve(base,dir)
 const manifest=JSON.parse(await readFile(resolve(root,'snapshot.json'),'utf8'))
 const assets=new Map(),resources={}
 for(const row of manifest.files){
   if(!row.path.startsWith('dist/'))continue
   const route=row.path.slice(4)
   const body=await readFile(resolve(root,'snapshot',row.path))
   assert.equal(hash(body),row.sha256)
   assets.set(route,body)
   if(/^\/(nature|map)\//.test(route))resources[route]=row.sha256
 }
 const locate=regex=>[...assets.keys()].find(k=>regex.test(k))
 const student=locate(/\/student-[\w-]+\.js$/)
 const three=locate(/\/three-[\w-]+\.js$/)
 const index=locate(/\/index-[\w-]+\.js$/)
 const font=locate(/\/jua-[\w-]+\.woff2$/)
 // 부트스트랩만 생략한다. 게임의 createTown 구현과 같은 번들의 Three 클래스는 그대로 둔다.
 const entry=assets.get(index).toString()
 const cut=entry.replace(/\}[\w$]+\(\)\.catch\([^;]+;export\{/,'}export{')
 assert.notEqual(cut.length,entry.length)
 assets.set(index,cut)
 const code=assets.get(student).toString()
 const end=code.indexOf('inYard:')
 const begin=code.lastIndexOf('async function ',end)
 const name=code.slice(begin,end).match(/^async function ([\w$]+)/)?.[1]
 assert.ok(name&&code.slice(begin,end).includes('setSeason:'))
 assets.set(student,code+'\nexport{'+name+' as loadTown};')
 const lib=assets.get(three).toString()
 const names=['Scene','WebGLRenderer','HemisphereLight','DirectionalLight','OrthographicCamera','Color']
 const bindings=names.map(label=>{
   const i=lib.indexOf('this.is'+label+'=')
   assert.ok(i>=0,label)
   const key=[...lib.slice(0,i).matchAll(/class ([\w$]+)/g)].at(-1)[1]
   return key+' as '+label
 })
 assets.set(three,lib+'\nexport{'+bindings.join(',')+'};')
 return {id:manifest.id,student,three,font,assets,resources}
}
const before=await copyInMemory('slow-device')
const after=await copyInMemory('slow-tuned/warm')
assert.deepEqual(after.resources,before.resources)
console.log(before.id,after.id,Object.keys(after.resources).length,'개 지도·모델 동일')
if(process.argv.includes('--check-files'))process.exit()
const browser=await chromium.launch({channel:'chrome',headless:true})
const routesOnly=process.argv.includes('--routes')
const host='http://127.0.0.1:59343'
async function capture(bundle,side){
 const {id,student,three,font,assets}=bundle
 const folder=resolve(resultDir,side)
 await mkdir(folder,{recursive:true})
 const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1,serviceWorkers:'block'})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,220))})
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,220))})
 await page.route('**/*',route=>{
   const q=new URL(route.request().url()),url=q.pathname
   if(q.origin!==host){errors.push('외부 요청 차단');return route.abort()}
   if(url==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="UTF-8"><main id="app"></main>'})
   const mime={js:'text/javascript',woff2:'font/woff2',glb:'model/gltf-binary',json:'application/json'}
   if(!assets.has(url)){errors.push('없는 파일 '+url);return route.abort()}
   return route.fulfill({contentType:mime[url.split('.').pop()],body:assets.get(url)})
 })
 await page.goto(host)
 try{
  if(routesOnly){
    const {landmarks}=await import('../src/town/map.ts')
    const known=JSON.parse(await readFile(resolve(base,'town','walking900.json'),'utf8'))
    const result=await page.evaluate(async({student,landmarks,blocked})=>{
      const {loadTown}=await import(student)
      const town=await loadTown(),paths=[],distinct=new Map(),issues=[]
      const {walkable,route}=town
      let closed=0,steps=0,ambits=0,recoveries=0
      for(const p of landmarks){
        if(!walkable(p.x,p.z,.22))issues.push(p.id)
        for(const q of landmarks){
          if(p.id===q.id)continue
          const path=route(p,q)
          if(!path.length){closed++;continue}
          let prev=p
          for(const at of path){
            const pair=[[prev.x,prev.z],[at.x,at.z]]
            const key=pair.map(v=>v.join(',')).sort().join('/')
            if(!distinct.has(key))distinct.set(key,pair)
            prev=at
          }
          if(Math.hypot(prev.x-q.x,prev.z-q.z)>.015)issues.push([p.id,q.id])
          paths.push([p.id,q.id,path.map(v=>[v.x,v.z])])
        }
        if(/^arena|^bus|^water/.test(p.id)){
          const radius=p.id.startsWith('arena')?6:p.id==='water'?.75:1.25,n=radius*20
          for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
            if(i*i+j*j>n*n)continue
            ambits++
            if(!walkable(p.x+.05*i,p.z+.05*j,.22))issues.push([p.id,i,j])
          }
        }
        const home=landmarks.find(q=>q.id===(p.stop&&p.id!==p.stop?p.stop:p.stop==='bus6'?'P9':'entrance'))
        for(const scale of [.32,.81])for(let i=0;i<8;i++){
          const a=i*Math.PI/4,x=p.x+Math.sin(a)*p.radius*scale,z=p.z+Math.cos(a)*p.radius*scale
          if(!walkable(x,z,.22))continue
          recoveries++
          if(!route({x,z},home).length)issues.push([p.id,home.id,x,z])
        }
      }
      for(const [[x,z],[a,b]] of distinct.values()){
        const n=Math.max(1,Math.ceil(Math.hypot(a-x,b-z)/.08))
        for(let i=0;i<=n;i++){
          const u=x+(a-x)*i/n,v=z+(b-z)*i/n
          steps++
          if(!walkable(u,v,.22))issues.push([u,v])
        }
      }
      for(const {x,z} of blocked)if(walkable(x,z,.22))issues.push({x,z})
      town.dispose()
      return {nodes:landmarks.length,open:paths.length,closed,segments:distinct.size,steps,ambits,recoveries,blocked,issues,paths}
    },{student,landmarks,blocked:known.blocked})
    const {paths,...stats}=result
    const expected=new Set(known.routes.map(q=>q.from+'/'+q.to))
    stats.edgesChanged=paths.filter(([a,b])=>!expected.has(a+'/'+b)).length
    const digest=hash(JSON.stringify(paths))
    return {id,stats,digest,errors}
  }
  const entrance=await page.evaluate(async({student,three,font,warm})=>{
    const face=new FontFace('Jua','url('+font+')')
    document.fonts.add(await face.load())
    const T=await import(three)
    const {loadTown}=await import(student)
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(innerWidth,innerHeight)
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,2200)
    const scene=new T.Scene()
    scene.background=new T.Color(0xc4dfea)
    const sun=new T.DirectionalLight(0xfff0cf,1.82)
    sun.position.set(-4.75,14,6.9)
    scene.add(sun,new T.HemisphereLight(0xe8f4ff,0xc6cec9,1.92))
    const town=await loadTown(warm?{renderer}:undefined)
    scene.add(town.root)
    window.inspectScene=([x,z,span,pitch,yaw])=>{
      const h=span*.5,w=h*innerWidth/innerHeight
      Object.assign(camera,{left:-w,right:w,top:h,bottom:-h})
      camera.updateProjectionMatrix()
      const y=span<15?1.38:span>130?0:2
      const a=yaw*Math.PI/180,k=pitch*Math.PI/180,r=span>90?600:span>20?110:30
      camera.position.set(x+r*Math.sin(a)*Math.cos(k),y+r*Math.sin(k),z+r*Math.cos(a)*Math.cos(k))
      camera.lookAt(x,y,z)
      town.setRange(Math.max(1,span/17))
      town.tick(1.23,{x,z})
      renderer.render(scene,camera)
      const {calls,triangles}=renderer.info.render
      return {calls,triangles,png:renderer.domElement.toDataURL().split(',')[1]}
    }
    window.releaseScene=()=>{town.dispose();renderer.dispose()}
    return town.root.userData.entrance??null
  },{student,three,font,warm:side==='after'})
  const images={}
  for(const [name,view] of Object.entries(scenes)){
    const {png,...stats}=await page.evaluate(view=>window.inspectScene(view),view)
    const bytes=Buffer.from(png,'base64')
    await writeFile(resolve(folder,name+'.png'),bytes)
    images[name]={...stats,sha256:hash(bytes)}
  }
  await page.evaluate(()=>window.releaseScene())
  assert.deepEqual(errors,[])
  return {id,student,three,entrance,images,errors}
 }finally{await page.close()}
}
try{
 const first=await capture(before,'before')
 const last=await capture(after,'after')
 if(routesOnly){
   await writeFile(resolve(resultDir,'routes.json'),JSON.stringify({first,last},null,2)+'\n')
   console.log('경로와 통행 제한',last.stats)
   assert.deepEqual(first.stats,last.stats)
   assert.equal(first.digest,last.digest)
   assert.equal(last.stats.open,662)
   assert.equal(last.stats.closed,208)
   assert.equal(last.stats.edgesChanged,0)
   assert.deepEqual(last.stats.issues,[])
   assert.deepEqual([...first.errors,...last.errors],[])
   console.log('경로 좌표 일치',last.digest)
 }else{
 const diff=Object.keys(scenes).filter(k=>first.images[k].sha256!==last.images[k].sha256)
 await writeFile(resolve(resultDir,'checks.json'),JSON.stringify({
   browser:browser.version(),resources:after.resources,scenes,first,last,diff
 },null,2)+'\n')
 console.log('동일 시점',Object.keys(scenes).length,'장면 중 차이',diff,'현관',last.entrance)
 for(const k of Object.keys(scenes)){
   assert.equal(first.images[k].calls,last.images[k].calls,k)
   assert.equal(first.images[k].triangles,last.images[k].triangles,k)
 }
 }
}finally{await browser.close()}
