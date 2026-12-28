import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const group=process.argv[2]||'after'
assert.match(group,/^[a-z0-9-]+$/)
const folder=new URL('../evidence/renewal/'+group+'/',import.meta.url)
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1648,height:768}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,500));console.error(errors.at(-1))}})
 await page.routeWebSocket(url=>url.host===new URL(host).host,()=>{})
 await page.goto(host+'/town/preview.html?room=neighbor')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:65000})
 const views={railOver:[629,-242.98,49,22,25,0],railWide:[629,-243,26,10,14.5,0],
 riverWalk:[593.23,-239.02],riverHigh:[593.25,-244,36,26,19,0],riverArch:[573.7,-243.23],railW:[616,-247.816],railSlope:[621,-247.73],railN:[628,-247.55],railS:[628,-238.677],
 railE:[638,-238.373],railEnd:[645,-246.99],railBelow:[613.34,-243.48],railBeside:[623,-251.46],
 burger:[479.6,-476.7],artwalk:[516.55,-516.5],alley:[500,-506.47],orange:[844.55,-254.5],noodle:[402,476],
  corner:[3.75,-84.72],corner2:[8.16,-85.05],side:[-1.5,-80],lane:[-7,-87],facing:[22.5,-79.3],
 school:['entrance'],gate:['gate'],yard:['P0'],green:['life'],street:[60.8,-9.02],detour:[57.77,5.81],garden:[54.15,-2.64],suburb:[-66,-7],
 block:[-706,-388,78,0,108,0],yard8:[83,-74,80,0,85,0],side8:[85,-75,59,45,28,1],
 drop:[-304,-354,68,45,55,1],nearby:[516,-567,75,0,56,0],yard3:[-199,-268,75,5,58,0],
 paper:[-700.85,-387.76,21,89,10.9],paperWalk:[-701.42,-390.28],books:[-718.47,-446.8,21,-2,10.9],
 art:[-700.82,-354.58,21,88,10.9],toy:[-700.07,-422.15,21,88,10.9],ice:[-787.39,-230.25,21,-2,10.9],
 ice2:[548.06,-649.61,21,86,10.9],piano:[-775.16,-336.3,21,0,10.9],paint:[-299.3,-352.97,21,54,10.9],
 castle:[-697.5,-388.35,40,49],shops:[93.6,-70],shopsWest:[75,-70,20,-90],shopsEast:[94.3,-70,20,90],shopsDoor:[85,-50,27,8],shops4:[-298,-348,24,46],library:[26.86,579.67],station:[635.03,-566.4],avenue:[-518,-539],park:[-517,-537],deck:['water']}
 const results={}
 for(const [id,view] of Object.entries(views)){
   if(process.argv.length>3&&!process.argv.slice(3).includes(id))continue
   results[id]=await page.evaluate(async ([x,z,el=48,az=45,span=8.35,hero=1])=>{
    const {town,renderer,scene,camera,show}=window.view
    const p=z===undefined?x:{x,z,face:Math.PI*1.25}
    const result=show(p,span,el,az,!!hero)
    camera.position.y-=.59
    camera.updateMatrixWorld()
    renderer.render(scene,camera)
    return {...result,allowed:town.walkable(result.point.x,result.point.z,.2)}
   },view)
   await page.screenshot({path:new URL(id+'.png',folder).pathname.replace(/^\/([A-Z]:)/,'$1').replaceAll('%20',' ')})
   const r=results[id]
   console.log(id,r.allowed,r.calls,r.triangles)
 }
 await writeFile(new URL('scenes.json',folder),JSON.stringify({browser:browser.version(),errors,results},null,2)+'\n')
 assert.equal(errors.length,0)
}finally{await browser.close()}
