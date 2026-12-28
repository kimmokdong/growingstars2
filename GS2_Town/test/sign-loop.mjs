// 배포 지도 사본에서 게임에 보이는 건물만 순서대로 검토한다. Chrome의 임시 프로필만 사용한다.
import {chromium} from 'playwright'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const map=new URL('../../그로잉스타즈2_건물지도.html',import.meta.url)
const html=await readFile(map)
const source=html.toString('utf8').split('id="source">')[1].split('</script>')[0]
if(JSON.parse(source).schema==='gs2.unjeong.buildings.v2'){
 console.log('간판 비교 건너뜀 · 교사용 지도는 브이월드 도형을 쓰고 게임 3D는 기존 도형을 사용합니다.')
 process.exit(0)
}
const folder=new URL('../evidence/renewal/editor84/signs/',import.meta.url)
const json=async n=>JSON.parse(await readFile(new URL('../'+n,import.meta.url),'utf8'))
const shops=await json('src/town/retail.json')
const {hash:build}=await json('dist/release.json')
const expected=new Map(Object.entries(shops).filter(([,v])=>v.faces.length)
 .map(([key,v])=>[key,v.faces.flatMap(f=>f.stores.map(s=>s[0])).sort()]))
const count=[...expected.values()].flat().length
for(const path of ['../public/building-map.html','../dist/building-map.html'])assert.ok(html.equals(await readFile(new URL(path,import.meta.url))))
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
const out={build,browser:browser.version(),errors:[],external:[],signs:count,buildings:expected.size,route:[],passed:false}
const p=await browser.newPage({offline:true,hasTouch:true,viewport:{width:1280,height:800},acceptDownloads:false})
p.on('pageerror',e=>out.errors.push(e.message))
p.on('request',r=>{if(!/^(file:|data:|blob:)/.test(r.url()))out.external.push(r.url())})
p.setDefaultTimeout(5400)
const shot=async id=>{await p.waitForTimeout(320);await p.screenshot({path:fileURLToPath(new URL(id+'.png',folder))})}
const toggle=p.locator('[data-act=filter][data-key=signs]')
const next=p.locator('[data-act=next]')
const done=p.locator('[data-act=done]')
const check=async()=>{
 const key=String(await p.evaluate(()=>byId.get(selected).osm))
 const signs=await p.locator('#signs [data-act=jumpShop]').allTextContents()
 const title=await p.locator('#heading').innerText()
 assert.deepEqual(signs.map(s=>s.trim()).sort(),expected.get(key),title+' 간판 대조')
 assert.equal(await toggle.getAttribute('aria-pressed'),'true')
 return {key,title,signs}
}
try{
 await p.goto(map.href)
 assert.equal((await toggle.innerText()).trim(),'간판 '+count)
 await toggle.tap()
 await shot('filter')
 for(let i=0;i<expected.size;i++){
   const item=await check()
   assert.ok(!out.route.some(q=>q.key===item.key),'재방문 '+item.title)
   assert.equal((await done.innerText()).trim(),'확인 완료')
   if(item.signs.length===4)await shot('corner')
   await done.tap()
   assert.equal((await done.innerText()).trim(),'확인 취소')
   out.route.push(item)
   if(i===6){
     await p.reload()
     assert.deepEqual(await check(),item)
     assert.equal((await done.innerText()).trim(),'확인 취소')
     out.reload=true
   }
   await next.tap()
 }
 assert.match(await p.locator('#toast').innerText(),/다른 미확인 건물이 없습니다/)
 assert.ok((await p.locator('#progress').innerText()).includes(expected.size+' / '))
 assert.equal(out.route.flatMap(s=>s.signs).length,count)
 assert.deepEqual(out.errors,[])
 assert.deepEqual(out.external,[])
 await shot('complete')
 out.passed=true
 console.log(expected.size,'곳',count,'간판, 저장 후 이어보기와 완료 확인')
}finally{
 await writeFile(new URL('results.json',folder),JSON.stringify(out,null,2)+'\n')
 await browser.close()
}
