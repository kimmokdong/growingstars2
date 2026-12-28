// 실제 브라우저의 키 입력과 게임 화면을 30fps로 기록한다.
// 실시간 FPS 측정은 이 영상을 사용하지 않고 benchmark.mjs에서 따로 수행한다.
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {spawn,execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const probe=process.argv.includes('--probe')
const fps=30, rate=44100
const plan=[
  // 프레임 수, 유지할 키, 한 번씩 누를 키, 도착 시 검사할 조건
  [26],[9,'s'],[25,'','p1'],[25,'','2'],[25,'','3'],[17,'','2'],[0,'','p'],[9,'w'],[10,'','h'],
  [17,'d'],[12,'','','warn'],[5,'s','k'],[24,'','','dodge'],[15,'w','i'],[9,'w'],[28,'','u','whirl'],
  [12,'d'],[13,'sd','j'],[13,'','j'],[15,'','j'],[18,'','','defeat'],
  [9,'as'],[10],[58,'','e','berries'],[61,'a'],[12],[44,'','e','flowers'],
  [11,'w'],[12,'wa'],[12],[76,'','e','bite'],[53,'','e','fish'],
  [18,'wd'],[68,'wa'],[54,'','','find'],[100,'sd'],[4,'wd'],[12,'','','back'],
  [51,'','hn','class'],[41,'','1'],[41,'','3'],[52,'','2','done']
]
const length=plan.reduce((sum,[n])=>sum+n,0)
const file='그로잉스타즈2.html'
const output='output/공원플레이.mp4'
const tmp='output/playwright/temp/'
await mkdir(tmp,{recursive:true})
const audioFile=tmp+'effects.pcm',videoFile=tmp+'game.mp4'
const errors=[],points=[]
const browser=await chromium.launch({channel:process.env.GS2_CHROME??'chrome',headless:true})
let child,closed
try {
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  // 원래 Feedback에서 만든 효과음을 녹화용 시계에 맞추어 재생한다.
  // OS 음량이나 마이크를 사용하지 않으며 소스의 음색·효과음 판정은 그대로다.
  await page.addInitScript(({length,rate,fps})=>{
    const offline=new OfflineAudioContext(1,Math.ceil(length*rate/fps),rate)
    window.mix=offline
    window.frameNumber=0
    window.AudioContext=class {
      constructor(){
        return new Proxy(offline,{get(o,key){
          if(key==='state')return 'running'
          if(key==='currentTime')return window.frameNumber/fps
          const value=Reflect.get(o,key,o)
          return typeof value==='function'?value.bind(o):value
        }})
      }
    }
  },{length,rate,fps})
  await page.goto(pathToFileURL(resolve(file)).href+'?lab&manual')
  await page.waitForSelector('html[data-ready="true"]',{state:'attached'})
  await page.evaluate(()=>document.fonts.ready)
  const cdp=await page.context().newCDPSession(page)
  if(!probe){
    child=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','16','-filter_threads','2','-threads','5','-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',videoFile],
      {windowsHide:true,stdio:['pipe','ignore','inherit']})
    closed=once(child,'close')
  }
  let cursor=0
  for (const [n,hold='',press='',check] of plan){
    for(const code of hold)await page.keyboard.down(code)
    for(const code of press)await page.keyboard.press(code)
    for(let i=0;i<n;i++){
      await page.evaluate(({frame,fps})=>{window.frameNumber=frame;window.gs.step(1/fps)},{frame:cursor++,fps})
      if(!probe){
        const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:95,fromSurface:true,optimizeForSpeed:true})
        if(!child.stdin.write(Buffer.from(data,'base64')))await once(child.stdin,'drain')
      }
    }
    for(const code of [...hold].reverse())await page.keyboard.up(code)
    if(check){
      const s=await page.evaluate(()=>window.gs.state())
      const good={
        warn:s.enemies[0].state==='warn',
        dodge:s.hp===84 && s.enemies[0].state==='rest',
        whirl:s.defeated===1 && s.hits>=3,
        defeat:s.defeated===2 && s.level===13,
        berries:s.berries===3,flowers:s.flowers===1,bite:s.fishing==='bite',fish:s.fish===1,
        find:s.found,back:Math.hypot(s.player.x,s.player.z)<.15,
        class:s.stats.visible===24,done:s.mode===24 && s.style==='B' && s.found && s.fish===1 && s.defeated===2
      }
      const point={frame:cursor,name:check,x:+s.player.x.toFixed(2),z:+s.player.z.toFixed(2),ok:good[check]}
      points.push(point)
      console.log(point)
      assert.ok(good[check],check)
    }
  }
  if(!probe)child.stdin.end()
  assert.deepEqual(errors,[])
  const pcm=await page.evaluate(async()=>{
    const samples=(await window.mix.startRendering()).getChannelData(0)
    const words=new Int16Array(samples.length)
    for(let i=0;i<words.length;i++)words[i]=Math.min(32767,Math.max(-32768,Math.round(samples[i]*32767)))
    const bytes=new Uint8Array(words.buffer)
    let bin=''
    for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return btoa(bin)
  })
  const audio=Buffer.from(pcm,'base64')
  let peak=0
  for(let i=0;i<audio.length;i+=2)peak=Math.max(peak,Math.abs(audio.readInt16LE(i)))
  assert.ok(peak>1000 && peak<32767,'효과음 피크 검사')
  console.log(length+'프레임, '+(length/fps).toFixed(2)+'초, 효과음 최대치 '+peak)
  if(!probe){
    await writeFile(audioFile,audio)
    assert.equal((await closed)[0],0,'동영상 인코딩 실패')
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',videoFile,'-f','s16le','-ar',String(rate),'-ac','1','-i',audioFile,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','128k','-movflags','+faststart',output],{windowsHide:true})
    const tracks=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,codec_type,width,height,duration,nb_frames','-of','json',output],{windowsHide:true})).streams
    for (const tr of tracks)assert.ok(Math.abs(+tr.duration-length/fps)<.04)
    assert.equal(+tracks.find(t=>t.codec_type==='video').nb_frames,length)
    assert.equal(tracks.length,2)
    const sha256=createHash('sha256').update(await readFile(file)).digest('hex')
    await writeFile('output/playwright/film.json',JSON.stringify({sha256,fps,length,points,tracks},null,2)+'\n')
    console.log(output,tracks)
  }
} finally{
  if(child && child.exitCode===null)child.kill()
  await browser.close()
}
