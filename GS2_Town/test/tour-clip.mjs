// --film 옵션은 독립된 시험 학급에서만 작동한다. 실제 학생 화면에서 렌더링된 프레임과 시각을 기록한다.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createWriteStream} from 'node:fs'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const dir='evidence/renewal/camera'
const enabled=process.argv.includes('--film')
export function camera(){
 let active
 async function begin(page,name){
   if(!enabled)return
   const url=new URL(page.url())
   assert.ok(!active&&/^[a-z0-9-]+$/.test(name)&&process.argv.includes('--stable')&&
     url.hostname==='127.0.0.1'&&+url.port>5500&&url.origin===process.env.GS2_URL&&url.pathname==='/student'&&
     url.searchParams.get('room')==='test'&&process.env.GS2_ROOM==='test')
   const build=JSON.parse(await readFile('dist/release.json','utf8')).hash
   await mkdir(dir,{recursive:true})
   const file=dir+'/'+name
   const out=createWriteStream(file+'.mjpg')
   const session=await page.context().newCDPSession(page)
   const info={build,name,viewport:page.viewportSize(),ms:[],bytes:0}
   let start
   session.on('Page.screencastFrame',({data,metadata,sessionId})=>{
     session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
     if(!active)return
     start??=metadata.timestamp
     const t=Math.round((metadata.timestamp-start)*1000)
     if(info.ms.length&&t-info.ms.at(-1)<21)return
     if(t>24000)return
     const frame=Buffer.from(data,'base64')
     info.ms.push(t);info.bytes+=frame.length
     out.write(frame)
   })
   active={session,file,info,out}
   await session.send('Page.startScreencast',{format:'jpeg',quality:94,everyNthFrame:1})
 }
 async function finish(){
   if(!active)return
   const {session,file,info,out}=active
   await session.send('Page.stopScreencast').catch(()=>{})
   active=undefined
   await session.detach().catch(()=>{})
   const done=once(out,'finish')
   out.end();await done
   info.frames=info.ms.length
   info.duration=info.ms.at(-1)
   await writeFile(file+'.json',JSON.stringify(info,null,2)+'\n')
   console.log('촬영',info.name,info.frames,'장',info.duration,'ms')
 }
 return {begin,finish}
}
