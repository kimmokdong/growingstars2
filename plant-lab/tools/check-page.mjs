// node tools/check-page.mjs [사진 폴더] · 화면 조작과 3D 확인 세 묶음을 동시에 돌린다.
// dist/plant-stages.html 을 파일로 열어 모든 식물·단계·경로의 3D 화면을 확인한다.
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {root} from './serve.mjs'
const need=createRequire(root+'/../GS2_Town/package.json'),{chromium}=need('playwright'),out=process.argv[2]||'',part=process.argv[3]
if(!part){
 const {spawn}=need('node:child_process'),done=await Promise.all(['page','0','1','2'].map(k=>new Promise(r=>{let t='';const c=spawn(process.execPath,[process.argv[1],out,k]);c.stdout.on('data',d=>t+=d);c.stderr.on('data',d=>t+=d);c.on('close',e=>{console.log('['+k+']\n'+t.trim());r(e)})})))
 process.exit(done.some(e=>e)?1:0)
}
const url=pathToFileURL(root+'/dist/plant-stages.html').href,b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
const bad=[],say=(ok,t)=>{if(!ok)bad.push(t);console.log(ok?'통과':'실패',t)}
// 실제로 화면에 합성된 그림을 찍어 화분의 붉은 흙색이 있는지 본다.
const seen=async p=>{const b=(await p.locator('canvas').screenshot()).toString('base64');return p.evaluate(async b=>{const m=await createImageBitmap(await(await fetch('data:image/png;base64,'+b)).blob()),k=new OffscreenCanvas(96,64),x=k.getContext('2d');x.drawImage(m,0,0,96,64);const d=x.getImageData(0,0,96,64).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>d[i+1]*1.35&&d[i]>70)n++;return n},b)}
const fresh=async(o={})=>{const p=await b.newPage({viewport:{width:1500,height:950},...o});p.on('pageerror',e=>bad.push('오류 '+e.message));p.on('console',m=>{if(m.type()==='error')bad.push('콘솔 '+m.text().slice(0,200))});await p.goto(url);return p}
// 화면 버퍼는 합성 뒤에 비워지므로 화면이 그린 바로 뒤에 읽는다. 타이머를 거쳐 예약하면 늘 화면의 그리기 다음 차례가 된다. 빛을 다 더하고 그리기를 멈춘 뒤라면 비어 읽히므로 그때는 seen 으로 다시 본다.
const drawn=p=>p.evaluate(()=>new Promise(r=>{const c=document.querySelector('canvas'),k=document.createElement('canvas');k.width=k.height=48;const x=k.getContext('2d',{willReadFrequently:true});let t=0;const f=()=>{x.clearRect(0,0,48,48);x.drawImage(c,0,0,48,48);const d=x.getImageData(0,0,48,48).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)n++;n>60||++t>40?r(n):late()},late=()=>setTimeout(()=>requestAnimationFrame(f));late()}))
try{
 const p=await fresh(),n=await p.locator('article').count()
 if(part==='page'){
 say(n===89,`식물 줄 ${n}개`)
 await p.evaluate(()=>document.querySelectorAll('img[loading]').forEach(i=>i.loading='eager'));await p.waitForTimeout(600)
 say(await p.evaluate(()=>[...document.querySelectorAll('.tile img')].every(i=>i.complete&&i.naturalWidth===400)),'모든 단계 사진이 열림')
 say(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로로 넘치지 않음')
 // 재료를 하나도 받지 않은 새 화면에서 단계를 쉴 새 없이 바꿔도 마지막에 고른 단계가 열려야 한다.
 // 재료 도착 시간을 파일마다 다르게 늦춰 느린 컴퓨터의 상황을 만든다.
 const late=async id=>{const q=await b.newPage();let k=0;await q.route('**/data/**',async r=>{const n=k++;await new Promise(f=>setTimeout(f,60+n*97%340));await r.continue()});await q.goto(url)
  await q.evaluate(id=>{document.querySelector('#c-'+id+' .tile').click();[2,1,3,2,4].forEach((s,i)=>setTimeout(()=>document.querySelector('.rail [data-n="'+s+'"]').click(),60+i*90))},id)
  try{await q.waitForFunction(id=>document.querySelector('canvas').dataset.model?.startsWith(id+'-4-')&&!document.querySelector('.model.busy'),id,{timeout:9000});return 0}catch{return 1}finally{await q.close()}}
 let stuck=0;for(const pair of [['strawberry','tomato'],['pumpkin','rose'],['orchid','carrot']])stuck+=(await Promise.all(pair.map(late))).reduce((a,b)=>a+b)
 say(!stuck,'단계를 빠르게 바꿔도 멈추지 않음'+(stuck?' (6종 가운데 '+stuck+'종 멈춤)':''))
 if(out)await p.screenshot({path:out+'/P1.jpg',type:'jpeg',quality:85})
 await p.fill('#find','토마토');say(await p.locator('article:visible').count()===1,'이름으로 찾기');await p.fill('#find','없는식물');say(await p.locator('#none').isVisible(),'없는 이름 안내');await p.fill('#find','')
 const g=p.locator('#filters button').filter({hasText:"식충식물"});await g.click();const few=await p.locator('article:visible').count();say(few===5,`무리 고르기 ${few}개`);if(out){await p.waitForTimeout(300);await p.screenshot({path:out+'/P5.jpg',type:'jpeg',quality:85})}await p.locator('#filters button').first().click()
 }else{
 // 모든 식물의 모든 단계와 경로를 3D로 연다.
 const all=await p.evaluate(k=>[...document.querySelectorAll('article')].map(a=>({id:a.id,n:a.querySelectorAll('.tile').length,p:a.querySelectorAll('[data-p]').length})).filter((_,i)=>i%3===k),+part);let count=0;const t=Date.now(),again=[]
 for(const a of all){
  await p.evaluate(id=>document.querySelector('#'+id+' .tile').click(),a.id)
  for(let w=0;w<Math.max(1,a.p);w++){if(a.p)await p.evaluate(w=>document.querySelector('dialog .paths [data-p="'+w+'"]').click(),w)
   for(let s=1;s<=a.n;s++){
    await p.evaluate(s=>document.querySelector('.rail [data-n="'+s+'"]').click(),s)
    try{await p.waitForFunction(([id,s])=>{const c=document.querySelector('canvas');return !c.hidden&&c.dataset.model?.startsWith(id+'-'+s+'-')&&!document.querySelector('.model.busy')},[a.id.slice(2),s],{timeout:15000});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));if(await drawn(p)<60){const d=await seen(p);again.push(`${a.id.slice(2)}-${s}-${w}:${d}`);if(d<150)bad.push(`${a.id} ${s}단계 ${w}번 길이 비어 보임 ${d}`)};count++}catch(e){bad.push(`${a.id} ${s}단계 ${w}번 길 열리지 않음`)}
   }}
  await p.keyboard.press('Escape')
 }
 say(!bad.length,`3D 화면 ${count}가지, ${((Date.now()-t)/1000).toFixed(0)}초`)
 const heap=await p.evaluate(()=>performance.memory?.usedJSHeapSize/1e6|0);console.log('메모리',heap+'MB','다시 본 단계(화분색 칸 수)',again.join(' ')||'없음')
 }
 if(part==='page'){
 // 조작
 await p.evaluate(()=>document.querySelector('#c-tomato .tile:last-child').click());await p.waitForFunction(()=>document.querySelector('canvas').dataset.model==='tomato-5-0'&&!document.querySelector('.model.busy'));await p.waitForTimeout(1200)
 if(out)await p.screenshot({path:out+'/P2.jpg',type:'jpeg',quality:88})
 const snap=async()=>(await p.locator('canvas').screenshot()).toString('base64'),one=await snap(),c=await p.locator('canvas').boundingBox()
 await p.mouse.move(c.x+c.width/2,c.y+c.height/2);await p.mouse.down();await p.mouse.move(c.x+c.width/2+160,c.y+c.height/2+20,{steps:6});await p.mouse.up();await p.waitForTimeout(250);say(await snap()!==one,'끌어서 돌리기')
 await p.mouse.wheel(0,-300);await p.waitForTimeout(500);if(out)await p.screenshot({path:out+'/P3.jpg',type:'jpeg',quality:88})
 await p.keyboard.press('ArrowLeft');say((await p.locator('dialog h3').textContent()).includes('4단계'),'방향키로 단계 바꾸기')
 await p.click('[data-turn=spin]');say(await p.getAttribute('[data-turn=spin]','aria-pressed')==='true','계속 돌리기')
 const fps=await p.evaluate(()=>new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;const d=performance.now()-t;d>1500?r(Math.round(n*1000/d)):requestAnimationFrame(f)};requestAnimationFrame(f)}));console.log('돌리는 동안',fps+'fps')
 // 덫: 톡 누르면 하나가 닫히고, 버튼을 누르면 모두 닫히며, 시간이 지나면 다시 열린다.
 say(!await p.isVisible('[data-turn=snap]'),'덫이 없는 식물에는 덫 버튼이 없음');await p.click('#close');await p.evaluate(()=>document.querySelector('#c-flytrap .tile:nth-child(4)').click());await p.waitForFunction(()=>document.querySelector('canvas').dataset.model==='flytrap-4-0'&&!document.querySelector('.model.busy'));await p.waitForTimeout(900)
 const trap=()=>p.evaluate(()=>document.querySelector('canvas').dataset.traps),cv=await p.locator('canvas').boundingBox();if(out)await p.screenshot({path:out+'/T0.jpg',type:'jpeg',quality:90})
 await p.mouse.click(cv.x+cv.width*.5,cv.y+cv.height*.3);await p.waitForTimeout(500);const one1=await trap();say(one1==='1/11','덫 하나 건드리기 '+one1)
 await p.click('[data-turn=snap]');await p.waitForTimeout(1500);const all1=await trap();say(all1==='11/11','모든 덫 건드리기 '+all1);if(out)await p.screenshot({path:out+'/T1.jpg',type:'jpeg',quality:90})
 await p.waitForTimeout(5400);const none=await trap();say(none==='0/11','다시 열리기 '+none)
 await p.click('#close');say(!await p.locator('dialog').evaluate(d=>d.open),'닫기');await p.close()
 const m=await fresh({viewport:{width:390,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:2});say(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'휴대폰 폭에 맞음')
 await m.evaluate(()=>document.querySelector('#c-strawberry .tile:last-child').click());await m.waitForFunction(()=>document.querySelector('canvas').dataset.model&&!document.querySelector('.model.busy'));await m.waitForTimeout(900);if(out)await m.screenshot({path:out+'/P4.jpg',type:'jpeg',quality:85});await m.close()
 // 재료를 읽지 못할 때는 사진으로 보여 준다.
 const f=await b.newPage();await f.route('**/data/**',r=>r.abort());await f.goto(url);await f.evaluate(()=>document.querySelector('#c-rose .tile').click());await f.waitForTimeout(1200);say(await f.locator('#note').isVisible()&&await f.locator('.model img').isVisible(),'재료가 없을 때 사진과 안내');await f.close()
 }
}finally{await b.close()}
console.log(bad.length?bad.slice(0,20).join('\n'):'모두 통과');process.exitCode=bad.length?1:0
