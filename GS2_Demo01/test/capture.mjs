import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {writeFile} from 'node:fs/promises'
import {delay} from './driver.mjs'

// Chrome에서 그린 장면을 실제 시각에 맞춰 보존한다. 장면 정지·게임 속도 변경 없이 직전 프레임을 유지한다.
export async function recordGame(p,path,w=1280,h=720){
 const fps=30,cdp=await p.context().newCDPSession(p)
 const encoder=spawn('ffmpeg',['-nostdin','-v','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
   '-vf','scale='+w+':'+h+':flags=lanczos,setsar=1','-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','17','-preset','veryfast','-threads','3','-movflags','+faststart',path+'.mp4'],
   {windowsHide:true,stdio:['pipe','ignore','pipe']})
 const done=once(encoder,'close')
 let error='',start=0,n=0,last=null,taken=0,queue=Promise.resolve(),active=true,maxDelay=0,prev=0
 encoder.stderr.on('data',b=>error+=b)
 const push=async ts=>{
   if(!last)return
   const count=Math.min(fps*240,Math.round((ts-start)*fps/1000))
   while(n<count){
    if(!encoder.stdin.write(last))await once(encoder.stdin,'drain')
    n++
   }
 }
 cdp.on('Page.screencastFrame',e=>{
   if(!active)return
   const ts=e.metadata.timestamp*1000||Date.now()
   queue=queue.then(async()=>{
     if(!start)start=ts
     if(prev)maxDelay=Math.max(maxDelay,ts-prev)
     prev=ts
     await push(ts)
     last=Buffer.from(e.data,'base64');taken++
     if(active)await cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})
   })
 })
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:93,maxWidth:w,maxHeight:h,everyNthFrame:1})
 for(let i=0;i<36&&!start;i++)await delay(70)
 return async ()=>{
  const finish=Date.now()
  active=false;await cdp.send('Page.stopScreencast');await queue;await cdp.detach()
  await push(finish)
  encoder.stdin.end()
  const [code]=await done
  if(code||!start||n<3)throw Error('영상 기록 실패 '+error)
  const report={start,finish,fps,seconds:n/fps,sourceFrames:taken,frames:n,maxInterval:Math.round(maxDelay),width:w,height:h}
  await writeFile(path+'.json',JSON.stringify(report,null,2))
  console.log(path,report)
  return report
 }
}
