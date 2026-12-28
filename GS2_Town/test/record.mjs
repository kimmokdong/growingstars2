import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {writeFile} from 'node:fs/promises'
import {delay} from './driver.mjs'

// 실제 동시 실행한 세 창만 영상으로 합친다. 시간 점프, 연출용 페이지, 게임 속도 조정은 없다.
export async function recordTrio(p,t,v,file){
 const screen=async (page,w,h)=>{
   const cdp=await page.context().newCDPSession(page)
   const frames=[]
   let recording=true
   cdp.on('Page.screencastFrame',e=>{
    if(!recording)return
    const ts=e.metadata.timestamp?e.metadata.timestamp*1000:Date.now()
    frames.push({ts,buf:Buffer.from(e.data,'base64')})
    void cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})
   })
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:w,maxHeight:h,everyNthFrame:1})
   return {frames,stop:async()=>{
    await cdp.send('Page.stopScreencast');recording=false;await cdp.detach()
   }}
 }
 const all=await Promise.all([screen(p,1366,768),screen(t,768,432),screen(v,768,432)])
 for(let n=0;n<40&&all.some(o=>!o.frames.length);n++)await delay(65)
 if(all.some(o=>!o.frames.length))throw Error('세 창의 첫 화면을 확인할 수 없습니다.')
 const start=Math.max(...all.map(o=>o.frames[0].ts))
 return async ()=>{
   const end=Date.now()
   await Promise.all(all.map(o=>o.stop()))
   const fps=24,frames=Math.round((end-start)*fps/1000)
   if(frames<=0||frames>24*90)throw Error('녹화 시각을 확인해 주세요. '+frames)
   const summary={start,end,fps,frames,seconds:frames/fps,windows:all.map((o,i)=>({role:['학생','교사','교실 TV'][i],sourceFrames:o.frames.length,first:o.frames[0].ts,last:o.frames.at(-1).ts}))}
   await writeFile(file+'.json',JSON.stringify(summary,null,2))
   const mux=spawn('ffmpeg',['-nostdin','-v','error','-y',
      ...[0,3,4].flatMap(k=>['-thread_queue_size','36','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:'+k]),
      '-filter_complex','[0:v]scale=1280:720:flags=lanczos,setsar=1[l];[1:v]scale=640:360:flags=lanczos,setsar=1[a];[2:v]scale=640:360:flags=lanczos,setsar=1[b];[a][b]vstack=inputs=2[r];[l][r]hstack=inputs=2[out]',
      '-map','[out]','-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','17','-preset','veryfast','-threads','4','-movflags','+faststart',file+'.mp4'],
      {windowsHide:true,stdio:['pipe','ignore','pipe','pipe','pipe']})
   let msg=''
   mux.stderr.on('data',v=>{msg+=v})
   const done=once(mux,'close')
   await Promise.all(all.map(async(o,k)=>{
    const pipe=mux.stdio[[0,3,4][k]]
    let pos=0
    for(let n=0;n<frames;n++){
      const time=start+n*1000/fps
      while(pos+1<o.frames.length&&o.frames[pos+1].ts<=time)pos++
      if(!pipe.write(o.frames[pos].buf))await once(pipe,'drain')
    }
    pipe.end()
   }))
   const [code]=await done
   if(code)throw Error('영상 저장 실패 '+msg)
   console.log('세 화면 무편집 영상',summary.seconds.toFixed(2)+'초',file+'.mp4')
 }
}
