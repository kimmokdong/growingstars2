import {Stage} from '../src/stage'
import {layouts,type Layout,type Student} from '../src/data'
import {Navigator} from '../src/navigation'
import {DefaultLoadingManager} from 'three'
declare const __TREES__:Record<string,string>
const trees=__TREES__
// 로더의 표준 URL 변환 지점에서 파일에 함께 넣은 GLB를 연결한다.
DefaultLoadingManager.setURLModifier(url=>trees[url.split('/').at(-1)!]??url)

declare const __SAMPLE__:Student
declare const __GAME_BUILD__:string
const base=__SAMPLE__,build=__GAME_BUILD__
const by=<T extends HTMLElement=HTMLElement>(name:string)=>document.getElementById(name) as T
const canvas=by<HTMLCanvasElement>('stage')
const layout=by<HTMLSelectElement>('layout')
const start=by<HTMLButtonElement>('start'),report=by<HTMLButtonElement>('report'),panel=by<HTMLDialogElement>('panel')
const note=by('note'),bar=by('bar'),rate=by('rate'),status=by('status')
const nav=new Navigator()
const counts=[5,24]
const warm=2850,run=12000
type Result={actors:number,fps:number,p95:number,slow:number,width:number,height:number,calls:number,triangles:number,frames:number,seconds:number}
let scene:Stage,records:Result[]=[],reportText=''
let step=-1,show=24,phase=0,last=0,baseT=0,prev=0,frames=0,elapsed:number[]=[]
const fmt=(v:number)=>v.toFixed(1)
const put=(el:HTMLElement,text:string)=>{if(el.textContent!==text)el.textContent=text}
function state(n:number):Student{
 return {...base,layout:layout.value as Layout,seats:base.seats.map((seat,i)=>({...seat,online:i<n,seated:i!==0&&i<n,simulation:i!==0}))}
}
function apply(n:number){
 show=n;scene.sync(state(n));by('number').textContent=n+'명 교실'
 rate.textContent='―';frames=0;prev=0;last=0;elapsed=[]
 phase=0;baseT=performance.now()
}
function idle(text:string){
 step=-1;start.disabled=layout.disabled=report.disabled=false
 note.textContent=text;start.textContent=records.length===2?'다시 측정':'두 장면 측정'
}
function cancel(){
 if(step===-1)return
 records=[];bar.style.width='0';apply(24)
 idle('화면이 바뀌었어요. 처음부터 다시 측정해 주세요.')
}
function fail(msg:string){
 step=-1;note.textContent=msg;status.textContent=msg;start.disabled=layout.disabled=true
 by('number').textContent='확인 필요';by('title').textContent='기기 설정을 확인해 주세요'
 if(!panel.open)panel.showModal()
}
function conclude(){
 const full=records[1]
 idle('측정 완료　·　24명 평균 '+fmt(full.fps)+'fps')
 bar.style.width='100%'
 by('title').textContent='24명 교실 평균 '+fmt(full.fps)+'fps'
 const stable=full.p95<=34
 status.textContent=full.fps>=30?stable?'이 화면 크기에서 평균 30fps를 넘기고 프레임 간격도 안정적이었습니다.':'평균 30fps에 도달했습니다. 간혹 느려지는 구간이 있어요.':'평균 30fps에 미치지 못했습니다. 창을 줄이거나 다른 탭을 닫고 비교해 보세요.'
 const info=layouts[layout.value as Layout]+'　·　화면 '+canvas.clientWidth+'×'+canvas.clientHeight+'　·　각 장면 12초'
 by('metadata').textContent=info+'　·　느린 프레임 '+fmt(full.slow)+'%'
 by('rows').replaceChildren()
 for(const r of records){
   const row=document.createElement('tr')
   for(const value of [r.actors+'명',fmt(r.fps),fmt(r.p95)+'ms',r.width+'×'+r.height]){
     const col=document.createElement('td');col.textContent=value;row.appendChild(col)
   }
   by('rows').appendChild(row)
 }
 reportText=['그로잉스타즈 2 교실 성능 측정',build,info,status.textContent,...records.map(r=>
   [r.actors+'명',fmt(r.fps)+'fps','95% '+fmt(r.p95)+'ms','33.5ms 초과 '+fmt(r.slow)+'%',r.width+'×'+r.height,
    r.calls+'회 그리기',r.triangles+'개 삼각형',r.frames+'프레임',r.seconds.toFixed(2)+'초'].join(' / ')),
    '오프라인 3D 교실 장면. 동네·네트워크·학생 동시 접속은 포함하지 않음.'].join('\r\n')
 by('table').hidden=by('save').hidden=false;report.textContent='결과 보기'
 panel.showModal()
}
function measure(t:number){
 if(!phase){
   put(note,show+'명 교실 준비 중　'+Math.max(1,Math.ceil((warm-t+baseT)/1000))+'초')
   if(t-baseT<warm)return
   phase=1;baseT=t;elapsed=[];return
 }
 const time=t-baseT
 if(last)elapsed.push(t-last)
 put(note,show+'명 교실 측정 중　'+Math.max(0,Math.ceil((run-time)/1000))+'초')
 bar.style.width=(50*(step+Math.min(1,time/run))).toFixed(1)+'%'
 if(time<run||!elapsed.length)return
 const data=scene.stats
 if(data.actors!==show){fail('학생 모델 수가 맞지 않아요. 파일을 다시 열어 주세요.');return}
 elapsed.sort((a,b)=>a-b)
 records.push({actors:data.actors,seconds:time/1000,frames:elapsed.length,fps:1000*elapsed.length/time,
  p95:elapsed[Math.ceil(.95*elapsed.length)-1],slow:100*elapsed.filter(v=>v>33.5).length/elapsed.length,
  calls:data.calls,triangles:data.triangles,width:canvas.width,height:canvas.height})
 if(step===0){step=1;apply(24)}else conclude()
}
function tick(t:number){
 if(document.hidden||panel.open){last=prev=0;frames=0;requestAnimationFrame(tick);return}
 const dt=last?Math.min(.06,(t-last)/1000):0
 scene.time+=dt;scene.hero.update(dt)
 // 본편의 24명 교실 구도와 같은 투영 크기를 5명 장면에도 적용한다.
 scene.draw(dt,nav,Math.max(13,16.7/scene.aspect))
 if(!prev)prev=t
 else if(++frames&&t-prev>=750){put(rate,fmt(frames*1000/(t-prev)));prev=t;frames=0}
 if(step>=0)measure(t)
 last=t
 requestAnimationFrame(tick)
}
start.onclick=()=>{
 if(step>=0)return
 records=[];step=0;bar.style.width='0%'
 start.disabled=layout.disabled=report.disabled=true
 apply(5)
}
layout.onchange=()=>{if(step===-1)apply(24)}
report.onclick=()=>panel.showModal()
by('back').onclick=()=>panel.close()
by('save').onclick=()=>{
 if(!reportText)return
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+reportText],{type:'text/plain;charset=utf-8'}))
 a.download='그로잉스타즈2_교실측정.txt';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
window.addEventListener('resize',cancel)
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
canvas.addEventListener('webglcontextlost',()=>{fail('그래픽 연결이 끊겼어요. 사용하지 않는 탭을 닫고 파일을 다시 열어 주세요.')})
async function main(){
 await document.fonts.ready
 try{
   scene=new Stage(canvas,state(24))
   scene.begin('class',null);scene.frameAnchor={x:0,z:0}
   apply(24);idle('5명 → 24명　·　약 30초')
   requestAnimationFrame(tick)
 }catch(e){
   fail('3D를 시작할 수 없어요. Chrome에서 WebGL 2가 허용되는지 확인해 주세요.')
   console.error(e)
 }
}
main()
