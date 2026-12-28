// npm run build 후 test/one.mjs의 lot-visit, visit-street(기본과 --paper), field-open을
// 그리고 tour-activity를 --stable --film 으로 각각 실행한다. 녹화한 Chrome 화면의 시각을 따라 30 fps 무음 안내 영상을 만든다.
import {chromium} from 'playwright'
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const root='evidence/renewal'
const folder=root+'/camera'
const output=root+'/final'
const fps=30,w=1600,h=900
const clips=[
 ['academy','한빛마을 8단지','태권도장과 학원 앞을 지나가요. 가게 앞에서도 흐름이 끊기지 않아요.'],
 ['paper','문구점 거리','노란 차양과 색연필을 찾아보세요. 간판은 가게가 향한 쪽에만 보여요.'],
 ['apartment','719동 모퉁이','아파트 뒤로 들어가면 지붕이 낮아져요. 오른쪽 위 지도로 내 위치를 확인해요.'],
 ['crossing','학교 옆 건널목','길이 막히면 E로 가까운 건널목을 찾고 Space를 길게 눌러 따라가요.'],
 ['rail','야당과선교','보행로를 따라 철길 위로 올라가요.'],
 ['butterfly','꽃밭에서 곤충 관찰','나비가 꽃에 앉았을 때 조용히 다가가세요.',[['E','관찰 시작'],['Shift','살금살금 걷기'],['E','포충망 휘두르기']]],
 ['footsteps','학용품 모험','발판에서 화살표 방향을 골라 길을 열어요.',[['E','발판 살펴보기'],['WASD','방향 고르기'],['E','방향 확정']]],
 ['battle','종이 방해꾼','전투를 시작하고 비법을 쓴 뒤, 스틱으로 방향을 잡으며 회피해요.',[['J','공격'],['U','비법'],['K','방향 회피']]]
]
const version=JSON.parse(await readFile('dist/release.json','utf8')).hash
const font=(await readFile(root+'/ui/jua.woff2')).toString('base64')
const logo=(await readFile('public/mark.svg')).toString('base64')
const chrome=await chromium.launch({headless:true,channel:'chrome'})
const dest=[]
const fmt=v=>String(v).padStart(2,'0')
const backdrop='#104c40'
const limit={academy:5.8,paper:5,apartment:5.1,crossing:6.8,rail:6,butterfly:6.6,footsteps:6.6,battle:5.3}
const xml=(id,n,label,description,keys)=>`<!doctype html><html lang="ko"><meta charset="utf-8">
<style>
@font-face{font-family:gs;src:url(data:font/woff2;base64,${font})}
*{box-sizing:border-box}
body{margin:0;width:1600px;height:900px;overflow:hidden;background:${backdrop};color:#1a4439;font-family:gs}
footer{display:flex;align-items:center;position:absolute;bottom:0;height:112px;width:100%;gap:25px;padding:0 36px;background:#fffbed;border-top:5px solid #ffce53}
i{font-style:normal;font-size:30px;color:#604818;background:#ffdc72;display:grid;place-items:center;width:58px;height:58px;border-radius:19px}
b{font-size:37px;letter-spacing:-1px;font-weight:400;line-height:1.1}
small{font-size:25px;line-height:1.25;color:#396257}
.brand{margin-left:auto;display:flex;gap:14px;font-size:28px;align-items:center;color:#1f6950}
ol{list-style:none;margin:0;padding:0;display:flex;gap:5px}
li{width:22px;height:6px;background:#d1e2d7;border-radius:6px}
li.on{background:#20765e}li.now{background:#ffbd3c}
aside{color:#fffce6;width:465px;position:absolute;right:47px;top:50px;height:680px;display:flex;flex-direction:column;justify-content:center}
h2{font-weight:400;font-size:55px;margin:15px 0 16px;letter-spacing:-1px}
.tag{width:fit-content;background:#ffdc72;color:#594015;border-radius:24px;padding:6px 21px;font-size:25px}
.key{display:flex;align-items:center;gap:27px;margin:12px 0;border-radius:21px;background:#1b6153;padding:20px 25px;font-size:35px}
var{font-style:normal;display:grid;place-items:center;width:116px;height:65px;border-radius:14px;background:#fffaed;color:#1a5848;font-size:35px;box-shadow:0 6px #bdcebc}
p{color:#d4f4dd;font-size:26px;line-height:1.48}
</style>
${keys?`<aside><div class="tag">운동장 밖에서 바로</div><h2>${label}</h2>${keys.map(([k,v])=>`<div class="key"><var>${k}</var>${v}</div>`).join('')}<p>태블릿에서는 왼쪽 스틱으로 움직이고<br>오른쪽 버튼으로 행동해요.</p></aside>`:''}
<footer><i>${fmt(n+1)}</i><b>${label}</b><small>${description}</small>
<div class="brand"><img width="54" height="54" src="data:image/svg+xml;base64,${logo}"><div>그로잉스타즈 2<ol>${clips.map((_,i)=>`<li class="${i<n?'on':i===n?'now':''}"></li>`).join('')}</ol></div></div>
</footer></html>`

const run=(exe,args,input,place=folder)=>{
 const f=spawnSync(exe,args,{cwd:place,windowsHide:true,input,maxBuffer:2**21})
 if(f.status!==0)throw Error(f.stderr?.toString().slice(-800)||String(f.error))
 return f.stdout.toString()
}
const encode=(args,bytes)=>run('ffmpeg',['-v','error','-threads','2','-filter_complex_threads','2','-y',...args],bytes)
const partial=process.argv.includes('--sample')
const chapter=(n)=>fmt(Math.floor(n/fps/60))+':'+fmt(Math.floor(n/fps)%60)
let offset=0
try{
 const card=await chrome.newPage({viewport:{width:w,height:h}})
 for(const [i,[id,title,desc,keys]] of clips.entries()){
   const file=folder+'/'+id
   const html=xml(id,i,title,desc,keys)
   await card.setContent(html)
   const check=await card.evaluate(async ()=>{
     await document.fonts.ready
     await Promise.all([...document.images].map(im=>im.decode()))
     return [...document.querySelectorAll('footer,footer>b,footer>small,.key,.tag,aside,h2,.brand>div')].filter(el=>{
       const box=el.getBoundingClientRect()
       return box.right>innerWidth+1||box.top<0||box.bottom>innerHeight+1||el.scrollWidth>el.clientWidth+1||
         (el.matches('footer>b,footer>small')&&box.height>47)
     }).map(el=>el.innerText.slice(0,25))
   })
   assert.deepEqual(check,[],id+' 설명 잘림 '+check.join(','))
   await card.screenshot({path:file+'-mat.png'})
   const info=await readFile(file+'.json','utf8').then(JSON.parse).catch(()=>null)
   if(!info&&partial)continue
   assert.ok(info&&info.frames>10&&info.build===version,id+' 촬영본 필요')
   const bytes=await readFile(file+'.mjpg')
   assert.equal(bytes.length,info.bytes)
   const ends=Buffer.from([255,217]),jpeg=[]
   for(let pos=0;pos<bytes.length;){
      const end=bytes.indexOf(ends,pos)
      assert.ok(end>pos&&bytes[pos]===255&&bytes[pos+1]===216)
      jpeg.push(bytes.subarray(pos,end+2));pos=end+2
   }
   assert.equal(jpeg.length,info.ms.length)
   const {width:vw,height:vh}=info.viewport
   const sw=keys?1024:Math.min(1600,Math.round(788*vw/vh/2)*2)
   const sh=keys?768:Math.round(sw*vh/vw/2)*2
   const x=keys?16:Math.round((w-sw)/4)*2
   const y=Math.round((788-sh)/4)*2
   const start=Math.max(0,info.duration-limit[id]*1000)*(id==='crossing'?.72:id==='rail'?.26:['battle','footsteps'].includes(id)?0:1)
   const length=Math.min(info.duration,limit[id]*1000)
   const frames=Math.max(1,Math.round(length/1000*fps))
   let idx=0
   const pick=[]
   for(let j=0;j<frames;j++){
     const ms=start+j*1000/fps
     while(idx+1<jpeg.length&&(info.ms[idx]+info.ms[idx+1])*.5<ms)idx++
     pick.push(jpeg[idx])
   }
   const cfg=['-loop','1','-framerate','30','-i',id+'-mat.png','-f','mjpeg','-framerate','30','-i','pipe:0',
     '-filter_complex',`[1:v]scale=${sw}:${sh}:flags=lanczos:in_range=full:out_range=tv,format=yuv420p[game];[0:v][game]overlay=${x}:${y}:shortest=1,setsar=1[out]`,
     '-map','[out]','-an']
   if(partial){
     encode([...cfg,'-frames:v','1','-q:v','2',id+'-check.jpg'],pick[Math.floor(pick.length*.65)])
   }else{
     encode([...cfg,'-frames:v',String(frames),'-c:v','libx264','-crf','17','-preset','veryfast','-threads','3','-pix_fmt','yuv420p',id+'.mp4'],Buffer.concat(pick))
   }
   dest.push({id,title,chapter:chapter(offset),start:offset,frames,sourceFrames:jpeg.length,sourceMs:info.duration,fromMs:Math.round(start)})
   offset+=frames
   console.log(title,frames)
 }
}finally{await chrome.close()}
if(!partial){
 await writeFile(folder+'/timeline.txt',dest.map(d=>"file '"+d.id+".mp4'").join('\n')+'\n')
 const chapters=[';FFMETADATA1','title=그로잉스타즈 2 · 한빛마을 산책',...dest.flatMap(d=>['[CHAPTER]','TIMEBASE=1/30','START='+d.start,'END='+(d.start+d.frames),'title='+d.title])]
 await writeFile(folder+'/guide.txt',chapters.join('\n')+'\n')
 encode(['-f','concat','-safe','1','-i','timeline.txt','-i','guide.txt','-map','0:v:0','-map_chapters','1','-map_metadata','1','-c:v','copy','-an','-movflags','+faststart','street-tour.mp4'])
 const result=JSON.parse(run('ffprobe',['-v','error','-show_streams','-show_chapters','-show_format','-of','json','street-tour.mp4']))
 const stream=result.streams.find(s=>s.codec_type==='video')
 assert.equal(+stream.nb_frames,offset)
 assert.ok(result.streams.every(s=>s.codec_type!=='audio')&&stream.codec_name==='h264'&&stream.width===w&&stream.height===h)
 assert.ok(result.chapters.length===clips.length&&Math.abs(+result.format.duration-offset/fps)<.05)
 const bytes=await readFile(folder+'/street-tour.mp4')
 const sha256=createHash('sha256').update(bytes).digest('hex')
 await mkdir(output,{recursive:true})
 await copyFile(folder+'/street-tour.mp4',output+'/street-tour.mp4')
 await writeFile(output+'/street-tour.json',JSON.stringify({build:version,clips:dest,frames:offset,width:w,height:h,fps,silent:true,sha256,bytes:bytes.length,passed:true},null,2)+'\n')
 console.log('영상',offset,'장',offset/fps,'초',bytes.length)
}
