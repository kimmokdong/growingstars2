// 임시 학급에서 실제 3D 모델이 만드는 보행 경계를 비교한다. 게임 클라이언트가 서버 지도를 바꾸지는 않는다.
import {chromium} from 'playwright'
import {readFile,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'

const dir=await mkdtemp(join(tmpdir(),'gs2-walk-'))
const server=spawn(process.execPath,['server/main.mjs','--dev'],{windowsHide:true,env:{...process.env,GS2_PORT:'0',GS2_STARS_FILE:join(dir,'class.json')}})
let browser
try{
 const base=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('개발 서버 대기 시간 초과')),20000)
  server.stderr.on('data',v=>process.stderr.write(v))
  server.stdout.on('data',text=>{
   const url=String(text).match(/http:\/\/127\.0\.0\.1:\d+/)
   if(url){clearTimeout(timer);resolve(url[0])}
  })
  server.on('exit',code=>{clearTimeout(timer);reject(Error('서버 종료 '+code))})
 })
 browser=await chromium.launch({channel:'chrome',headless:true})
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
 page.on('request',r=>{if(r.url().includes('/api/pilot8'))errors.push('검수 전용 API 호출')})
 await page.goto(base+'/student?room=stars&exportGround=1')
 await page.getByRole('button',{name:'체험 이어하기'}).click()
 await page.waitForFunction(()=>window.__starsProps?.length>10000,null,{timeout:75000})
 const value=await page.evaluate(()=>JSON.stringify(window.__starsProps))
 const path='public/map/unjeong-solids.json'
 const same=value===(await readFile(path,'utf8')).trim()
 assert.deepEqual(errors,[])
 console.log('운정 전체 지도 장애물',JSON.parse(value).length,'개 · 기존 자료와 일치',same)
 if(!same&&process.argv.includes('--write'))await writeFile(path,value)
 else assert.ok(same,'3D 배치 변경 확인 후 --write 옵션으로 갱신하세요.')
}finally{
 await browser?.close()
 if(server.exitCode===null)server.kill()
 await rm(dir,{recursive:true,force:true,maxRetries:3})
}
