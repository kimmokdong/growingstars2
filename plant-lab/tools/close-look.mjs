// node tools/close-look.mjs <그림.jpg> <식물-단계-방법[:확대[:좌우각[:위아래각]]] ...> · 완성된 화면에서 3D 보기를 확대해 찍는다.
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {root} from './serve.mjs'
const need=createRequire(root+'/../GS2_Town/package.json'),{chromium}=need('playwright'),[out,...want]=process.argv.slice(2)
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
try{
 const shots=await Promise.all(want.map(async w=>{
  const [m,near='0',yaw='0',pitch='0']=w.split(':'),[id,n,p]=m.split('-'),q=await b.newPage({viewport:{width:1000,height:900}});await q.goto(pathToFileURL(root+'/dist/plant-stages.html').href)
  await q.evaluate(([id,n,p])=>{document.querySelector('#c-'+id+' [data-p="'+p+'"]')?.click();document.querySelector('#c-'+id+' .tile:nth-child('+n+')').click()},[id,n,p])
  await q.waitForFunction(m=>document.querySelector('canvas').dataset.model===m&&!document.querySelector('.model.busy'),m,{timeout:15000})
  const c=await q.locator('canvas').boundingBox(),x=c.x+c.width/2,y=c.y+c.height/2
  if(+yaw||+pitch){await q.mouse.move(x,y);await q.mouse.down();await q.mouse.move(x+ +yaw,y+ +pitch,{steps:4});await q.mouse.up()}
  for(let i=0;i<+near;i++)await q.click('[data-turn=near]');await q.waitForTimeout(1500);const s=(await q.locator('canvas').screenshot({type:'jpeg',quality:92})).toString('base64');await q.close();return s
 }))
 const q=await b.newPage({viewport:{width:1880,height:Math.ceil(shots.length/2)*570}});await q.setContent('<body style="margin:0;display:grid;grid-template-columns:1fr 1fr">'+shots.map(s=>'<img style="width:940px;height:570px;object-fit:cover" src="data:image/jpeg;base64,'+s+'">').join(''));await q.waitForTimeout(200);await q.screenshot({path:out,type:'jpeg',quality:88})
}finally{await b.close()}
