import {Stage} from '../src/stage'
import {layouts,seasons,type Layout,type Student,type Zone,type Position,type Season} from '../src/data'
import {Navigator} from '../src/navigation'
import {DefaultLoadingManager} from 'three'
import {districts,districtAt} from '../src/field/shared/districts'
import {fullTown,getData,starsRoom} from '../src/town/map'

declare const __SCHOOL__:boolean
declare const __OPEN__:string[]
declare const __REGION__:string
declare const __TREES__:Record<string,string>
declare const __SAMPLE__:Student
const base=__SAMPLE__,trees=__TREES__,school=__SCHOOL__
const noon=Date.UTC(2026,4,2,4)
if(school){
 base.closedDistricts=districts.filter(d=>!__OPEN__.includes(d.id)).map(d=>d.id)
 base.weather='맑음'
}
// 조경 GLB는 이 측정 HTML에 내장된 8개만 사용한다.
DefaultLoadingManager.setURLModifier(url=>{
  const key=url.split('/').at(-1)!
  if(trees[key])return trees[key]
  if(/^(blob:|data:)/.test(url))return url
  throw Error('포함되지 않은 에셋 '+key)
})
const by=<T extends HTMLElement=HTMLElement>(name:string)=>document.getElementById(name) as T
const canvas=by<HTMLCanvasElement>('stage')
const select=(key:string)=>by<HTMLSelectElement>(key)
const layout=select('layout'),preview=select('preview'),season=select('season')
const start=by<HTMLButtonElement>('start'),report=by<HTMLButtonElement>('report'),panel=by<HTMLDialogElement>('panel')
const note=by('note'),rate=by('rate'),status=by('status'),meter=by('meter')
const guide=[by('title'),status,by('metadata')].map(el=>({el,text:el.textContent}))
const revision=document.querySelector<HTMLMetaElement>('meta[name=app-revision]')!.content
const fmt=(v:number)=>v.toFixed(1)
const put=(el:HTMLElement,text:string)=>{if(el.textContent!==text)el.textContent=text}
const nav=new Navigator()
const warm=2000,run=8000,total=warm+run
type Point={x:number;z:number}
type Scenario={id:string;name:string;actors:number;zone:Zone;span?:number;wide?:number;origin?:Point;vertical?:boolean;travel?:number}
const outdoors:Scenario[]=school?[
  {id:'shops',name:'7·8단지 상가',actors:24,zone:'town',origin:{x:94.5,z:-84},vertical:true,travel:12},
  {id:'road',name:'학교 앞 큰길',actors:24,zone:'town',origin:{x:62,z:-93},vertical:true,travel:15},
  {id:'brook',name:'한빛 실개천',actors:24,zone:'town',origin:{x:104,z:-182},travel:14},
  {id:'estate',name:'아파트 단지 산책로',actors:24,zone:'town',origin:{x:98,z:-99.5},travel:7},
  {id:'crowd',name:'행인 많은 거리',actors:24,zone:'town',origin:{x:-419.15,z:-49.61}},
  {id:'insects',name:'꽃밭 곤충 채집',actors:24,zone:'town',origin:{x:60.7,z:27}},
  {id:'battle',name:'한빛 숲길 전투',actors:24,zone:'town',origin:{x:137,z:69.5}},
  {id:'foes',name:'새암 숲 방해꾼',actors:24,zone:'town',origin:{x:-580,z:-362}}
]:[
  {id:'park',name:'한빛공원 모임',actors:24,zone:'town',span:9.2,wide:13.4,origin:{x:-515.2,z:-534.7}},
  {id:'bridge',name:'소리천 보행교',actors:24,zone:'town',span:9.6,wide:13.8,origin:{x:587,z:-573.5}},
  {id:'blocks',name:'덕이동 건물 사이',actors:24,zone:'town',span:9.45,wide:13.8,origin:{x:193,z:589}}
]
const scenes:Scenario[]=[
  {id:'five',name:'교실',actors:5,zone:'class',span:13,wide:16.7},
  {id:'class',name:'교실',actors:24,zone:'class',span:13,wide:16.7},
  {id:'yard',name:'운동장 달리기',actors:24,zone:'yard',...(__SCHOOL__?{}:{span:10.9,wide:14.8}),origin:{x:15,z:27}},
  ...outdoors
]
// 자동 측정의 기존 여섯 장면과 TXT 형식을 유지하고 추가 거리 두 곳은 선택해서 비교한다.
const previews:Scenario[]=school?scenes:[...scenes,
  {id:'paper',name:'문구점 거리',actors:24,zone:'town',span:10.5,wide:14.5,origin:{x:-701.22,z:-395}},
  {id:'eight',name:'8단지 상가',actors:24,zone:'town',span:10.5,wide:14.5,origin:{x:92.34,z:-78}}
]
for(const s of previews)preview.add(new Option(s.actors+'명 '+s.name,s.id))
preview.value='class'
const gauges=scenes.map(()=>{const item=document.createElement('span'),part=document.createElement('i');item.append(part);meter.append(item);return part})
const label=(s:Scenario)=>s.actors+'명 '+s.name

type Result={
  extra?:string
  name:string;actors:number;visible:number;frames:number;seconds:number;fps:number;p95:number;slow:number
  minPixels:number;low:string;maxPixels:number;high:string;qualityChanges:number;calls:number;triangles:number;distance:number
}
const empty=()=>({name:'',actors:0,visible:Infinity,frames:0,seconds:0,fps:0,p95:0,slow:0,minPixels:Infinity,low:'',maxPixels:0,high:'',qualityChanges:0,calls:0,triangles:0,distance:0})
let scene:Stage & {activity?:ReturnType<typeof import('./hardware-school').create>}
let current=scenes[1],records:Result[]=[],reportText='',sample:Result=empty()
let step=-1,failed=false,phase=0,begin=0,measureStart=0,last=0,windowStart=0,counter=0,intervals:number[]=[],oldPixels=0
let walkDistance=0,sampleOrigin=0,dpr=1,viewWidth=0,viewHeight=0
let loading='',elapsed=0
const cars=new Map<string,Point>()
const remote:Position[]=Array.from({length:24},()=>({x:0,z:0,yaw:0,zone:'town',move:true}))
let peaks:number[],nextCount:number
function state(s:Scenario):Student{
 const room=s.zone==='class'
 return {...base,layout:layout.value as Layout,season:season.value as Season,
  me:{...base.me,zone:s.zone,sit:room,simulation:false},
  seats:base.seats.map((seat,i)=>({...seat,online:i<s.actors,zone:s.zone,seated:room&&i<s.actors,simulation:false}))}
}
// 운동장에서는 대열 달리기, 정자 앞에서는 두 동심원 모임, 보행교와 건물 사이는 3열 보행이다.
// 실시간 네트워크 대신 본편의 원격 캐릭터 보간에 합성한 위치를 전달한다.
function target(s:Scenario,p:Point,i:number,u:number,back=false){
 const dest=remote[i]
 dest.zone=s.zone
 if(__SCHOOL__&&s.id==='crowd'){
   const n=i===0?13:i===13?0:i
   const row=Math.floor(n/3)-3.5,col=n%3-1
   const along=row+u*1.6-.8
   dest.x=p.x+along*.998+col*.055
   dest.z=p.z-along*.065+col*.84
   dest.yaw=1.636+(back?Math.PI:0)
 }else if(__SCHOOL__&&s.id==='foes'){
   dest.x=p.x+(i<4?[0,-3,2,-4][i]:(i%10-4.5)*1.2)
   dest.z=p.z+(i<4?[0,1,1,-2][i]:i<14?-3.7:3.7)
   dest.yaw=i<14?0:Math.PI
 }else if(__SCHOOL__&&(s.id==='insects'||s.id==='battle')){
   const net=s.id==='insects'
   const a=net?(i%4)*Math.PI/2+Math.floor(i/4)*Math.PI/12:(i-1)*2*Math.PI/23
   dest.x=net?p.x+Math.sin(a)*4.6:p.x-.6+Math.sin(a)*5.05
   dest.z=p.z+Math.cos(a)*(net?3.45:4.05)
   if(!i){dest.x=p.x;dest.z=p.z+(net?.2:1)}
   dest.yaw=Math.atan2(p.x-dest.x,p.z-dest.z)
 }else if(__SCHOOL__){
   const n=i===0?13:i===13?0:i, row=Math.floor(n/4)-3,col=n%4-1.5
   const yard=s.id==='yard'
   const lead=row*(yard?1.16:1.04)+col*.12
   const across=col*(yard?1.12:.85)
   const travel=(s.travel??25)*u
   dest.x=p.x+(s.vertical?across:travel+lead)
   dest.z=p.z+(s.vertical?travel+lead:across)
   dest.yaw=(s.vertical?0:Math.PI/2)+(back?Math.PI:0)
 }else if(s.id==='park'){
   const count=i===0?1:i<=9?9:14
   const r=i===0?.67:i<=9?1.81:3.18
   const velocity=i<=9?1:-1
   const a=(i===0?0:i<=9?(i-1)/9:(i-10)/count)*Math.PI*2+u*velocity*Math.PI*2
   dest.x=p.x+Math.sin(a)*r;dest.z=p.z+Math.cos(a)*r
   dest.yaw=a+velocity*Math.PI/2
 }else{
   const n=i===0?13:i===13?0:i, row=Math.floor(n/3)-4,col=n%3-1
   const yard=s.id==='yard',blocks=['blocks','paper','eight'].includes(s.id)
   const vertical=s.vertical||blocks
   const lead=row*(yard?1.45:1.04)+col*.12
   const across=col*(yard?1.64:blocks?.97:.8)
   const travel=(s.travel??(yard?25:blocks?15:22))*u
   dest.x=p.x+(vertical?across:travel+lead)
   dest.z=p.z+(vertical?travel+lead:across)
   dest.yaw=(vertical?0:Math.PI/2)+(back?Math.PI:0)
 }
 return dest
}
function prepareRoutes(){
 // 고정 시작점 주위에서 실제 충돌 판정을 만족하는 가장 가까운 대열을 찾는다.
 for(const s of previews){
   const anchor=s.origin
   if(!anchor)continue
   const candidates:Point[]=[]
   const n=s.id==='park'?19:s.id==='blocks'?8:s.id==='yard'?7:school?10:['paper','eight'].includes(s.id)?5:0
   for(let x=-n;x<=n;x++)for(let z=-n;z<=n;z++)candidates.push({x:x*.38,z:z*.38})
   candidates.sort((a,b)=>(a.x*a.x+a.z*a.z)-(b.x*b.x+b.z*b.z))
   const test=(p:Point)=>{
     if(__SCHOOL__&&['crowd','insects','battle','foes'].includes(s.id)){
       for(let i=0;i<s.actors;i++)for(let k=0;k<=(s.id==='crowd'?24:0);k++){
         const {x,z}=target(s,p,i,k/24)
         if(!__OPEN__.includes(districtAt(x,z)?.id??'')||scene.ground!.closedAt(x,z,.26)||!scene.town!.walkable(x,z,.26))return false
       }
       return true
     }
     // 직선은 같은 열의 맨 앞과 뒤까지 한 번에 훑는다.
     if(s.id!=='park'){
       for(let j=0;j<(__SCHOOL__?4:3);j++){
         // 학생 0번은 대열 한가운데 13번과 자리를 바꿔 걷는다.
         const a={...target(s,p,j===0?13:j,0)},b=target(s,p,j+(__SCHOOL__?20:21),1)
         const m=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.07)
         for(let k=0;k<=m;k++){
          const x=a.x+(b.x-a.x)*k/m,z=a.z+(b.z-a.z)*k/m
          if(__SCHOOL__&&(scene.ground!.closedAt(x,z,.26)||!__OPEN__.includes(districtAt(x,z)?.id??'')))throw Error(s.name+'에서 닫힌 구역에 들어갔어요.')
          if(!scene.town!.walkable(x,z,.26))return false
         }
       }
     }else{
       for(const i of [10,1,0])for(let k=0;k<320;k++){
         const v=target(s,p,i,k/320)
         if(!scene.town!.walkable(v.x,v.z,.28))return false
       }
     }
     return true
   }
   s.origin=candidates.map(d=>({x:anchor.x+d.x,z:anchor.z+d.z})).find(test)
   if(!s.origin)throw Error(s.name+'에서 안전하게 이동할 자리를 찾을 수 없어요.')
 }
}
function drive(u:number,dt:number,back=false,place=false){
 if(!current.origin)return
 const hero=scene.hero
 const p=target(current,current.origin,0,u,back)
 const distance=Math.hypot(hero.x-p.x,hero.z-p.z)
 if(place){hero.place(p,p.yaw);scene.refocus()}
 else if(__SCHOOL__&&['insects','battle','foes'].includes(current.id)){
   const {x,z}=hero
   scene.activity!.frame(dt)
   walkDistance+=Math.hypot(hero.x-x,hero.z-z)
   return
 }
 else{
   hero.yaw=p.yaw
   hero.x=p.x;hero.z=p.z
   hero.gait(dt,distance);walkDistance+=distance
 }
 for(let i=1;i<current.actors;i++){
   const next=target(current,current.origin,i,u,back)
   if(place){
     const id=base.seats[i].id
     scene.remotes.set(id,next)
     const peer=scene.peers.get(id)!
     peer.avatar.root.position.set(next.x,0,next.z)
     peer.v=0
   }
 }
}
function setScene(next:Scenario){
 current=next
 if(school){
  if(__SCHOOL__){
   scene.activity?.clear()
   peaks=[0,0,0,0];nextCount=0
  }
  elapsed=scene.time=0
  cars.clear()
  delete canvas.dataset.moving
 }
 scene.remotes.clear()
 scene.sync(state(next))
 scene.begin(next.zone,null)
 scene.frameAnchor=next.zone==='class'?{x:0,z:0}:undefined
 if(next.origin)drive(0,0,false,true)
 if(__SCHOOL__&&['insects','battle','foes'].includes(next.id)){
  scene.activity!.start(next.id,next.origin!)
 }
 nav.path=[]
 by('credit').hidden=!next.origin
 by('number').textContent=label(next)
 by('number').dataset.scene=next.id
 if(step<0&&by('note').dataset.live==='true'){
   put(note,'장면 미리보기')
   delete note.dataset.live
 }
 rate.textContent='―'
 phase=begin=measureStart=last=windowStart=counter=oldPixels=walkDistance=sampleOrigin=0
 sample=empty();intervals=[]
}
function settings(active:boolean){
 for(const el of [layout,preview,season,start,report]){el.hidden=active||school&&el===season;el.disabled=el.hidden}
 by('stop').hidden=!active;meter.hidden=!active;by('plan').hidden=active
 document.querySelector('footer')!.classList.toggle('running',active)
}
function idle(text:string){
 step=-1;settings(false)
 note.textContent=text
 start.textContent=records.length?'다시 측정':'자동 측정'
}
function resetOutput(){
 records=[];reportText=''
 for(const entry of guide)entry.el.textContent=entry.text
 by('rows').replaceChildren()
 by('table').hidden=by('save').hidden=true
 report.textContent='측정 안내'
}
function cancel(reason:string){
 if(step<0||failed)return
 resetOutput();preview.value='class'
 setScene(scenes[1])
 idle(reason)
}
function fail(msg:string){
 failed=true;step=-1
 resetOutput();settings(false)
 note.textContent=msg;status.textContent=msg
 start.disabled=layout.disabled=preview.disabled=season.disabled=true
 by('number').textContent='확인 필요';by('title').textContent='기기 설정을 확인해 주세요'
 by('metadata').textContent='측정이 끝나지 않아 부분 결과를 저장하지 않았습니다.'
 by('plan').textContent='파일을 다시 열어 주세요.'
 if(!panel.open)panel.showModal()
}
const pixels=(r:Result)=>r.low===r.high?r.low:r.low+' ~ '+r.high
function conclude(){
 const memory=(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory
 const load=school?loading+(memory?' · JS 메모리 '+fmt(memory.usedJSHeapSize/1024**2)+'MB':''):''
 const full=records.slice(1)
 const worst=full.reduce((a,b)=>a.fps<b.fps?a:b)
 const allVisible=full.every(v=>v.visible===24)
 const steady=full.every(v=>v.p95<=34)
 idle('측정 완료 · 24명 최저 평균 '+fmt(worst.fps)+'fps')
 const fastest=fmt(Math.max(...full.map(v=>v.fps))),lowest=fmt(worst.fps)
 by('title').textContent='24명 장면별 평균 '+(fastest===lowest?lowest:lowest+'~'+fastest)+'fps'
 status.textContent=!allVisible?'일부 화면에 학생 중심점이 모두 들어오지 않았어요. 가로 화면으로 바꿔 다시 비교해 보세요.':
   worst.fps<30?'일부 장면에서 평균 30fps에 미치지 못했습니다. 다른 탭을 닫거나 창을 줄여 비교해 보세요.':
   steady?'24명 장면 모두 평균 30fps 이상이고 95% 프레임 간격이 34ms 이내였습니다.':
   '24명 장면 모두 평균 30fps 이상입니다. 일부 구간에서 95% 프레임 간격이 34ms를 넘었습니다.'
 const info=[layouts[layout.value as Layout],seasons[season.value as Season],'화면 '+viewWidth+'×'+viewHeight,'장면당 '+run/1000+'초',
   '24명 중 화면 안 최소 '+Math.min(...full.map(v=>v.visible))+'명'].join(' · ')
 by('metadata').textContent=info
 if(school)by('metadata').append(document.createElement('br'),load)
 by('rows').replaceChildren()
 for(const r of records){
   const row=document.createElement('tr')
   row.dataset.low=String(r.fps<30)
   for(const value of [r.name,fmt(r.fps),fmt(r.p95)+'ms',fmt(r.slow)+'%',pixels(r)]){
     const col=document.createElement('td');col.textContent=value;row.appendChild(col)
   }
   by('rows').append(row)
 }
 reportText=['그로잉스타즈 2 · '+(school?__REGION__:'동네 900m')+' · 오프라인 학교 기기 측정','측정판 '+revision,info,
   ...(school?[load]:[]),status.textContent,
   '구간별 준비 2초 제외 · 실제 동시 접속, 통신, '+(school?'':'전투 및 ')+'게임 메뉴 제외',
   '95% 간격은 95백분위 프레임 시간입니다. 화면 안 인원은 중심점 기준이며 물체 가림은 고려하지 않습니다.',
   ...records.map(r=>[r.name,fmt(r.fps)+'fps','95% 간격 '+fmt(r.p95)+'ms','33.5ms 초과 '+fmt(r.slow)+'%',
   '내부 해상도 '+pixels(r),'조정 '+r.qualityChanges+'회','화면 안 최소 '+r.visible+'명',
   '평균 그리기 '+fmt(r.calls)+'회','평균 삼각형 '+Math.round(r.triangles)+'개',
   '이동 '+fmt(r.distance)+'m',r.frames+'프레임',r.seconds.toFixed(3)+'초'+(__SCHOOL__?r.extra:'')].join(' / ')),
   '지도 © OpenStreetMap contributors · ODbL 1.0 · 조경 dogfooter'].join('\r\n')
 by('table').hidden=by('save').hidden=false;report.textContent='결과 보기'
 preview.value=current.id
 panel.showModal()
}
function visible(){
 const inside=(p:Point)=>scene.screen(p.x,.75,p.z).inside?1:0
 let count=inside(scene.hero)
 for(const friend of scene.peers.values())if(friend.avatar.root.visible)count+=inside(friend.avatar.root.position)
 return count
}
function measure(t:number){
 const age=t-begin
 const progress=Math.min(1,age/total)
 gauges[step].style.width=(100*progress).toFixed(1)+'%'
 meter.setAttribute('aria-valuenow',String(Math.floor((step+progress)/scenes.length*100)))
 if(!phase){
   put(note,(step+1)+' / '+scenes.length+'　준비 '+Math.max(1,Math.ceil((warm-age)/1000))+'초')
   if(age<warm)return
   phase=1;measureStart=t;sampleOrigin=walkDistance
   sample.name=label(current);sample.actors=current.actors
   return
 }
 // 기준 프레임과 마지막 프레임의 시각 차이가 실제 프레임 간격 합과 같아야 한다.
 const time=t-measureStart,dt=t-last
 if(dt<=0)return
 intervals.push(dt)
 put(note,(step+1)+' / '+scenes.length+'　측정 중 '+Math.max(0,Math.ceil((run-time)/1000))+'초')
 if(1+scene.peers.size!==current.actors){
   fail('학생 모델 수가 맞지 않아요. 파일을 다시 열어 주세요.');return
 }
 sample.visible=Math.min(sample.visible,visible())
 if(__SCHOOL__&&time>=nextCount){
   scene.activity!.count().forEach((n,i)=>peaks[i]=Math.max(peaks[i],n))
   nextCount=time+200
 }
 const {calls,triangles}=scene.renderer.info.render
 sample.calls+=calls;sample.triangles+=triangles
 const px=canvas.width*canvas.height,size=canvas.width+'×'+canvas.height
 if(px<sample.minPixels){sample.minPixels=px;sample.low=size}
 if(px>sample.maxPixels){sample.maxPixels=px;sample.high=size}
 if(oldPixels&&px!==oldPixels)sample.qualityChanges++
 oldPixels=px
 if(time<run)return
 intervals.sort((a,b)=>a-b)
 const n=intervals.length
 sample.frames=n;sample.seconds=time/1000;sample.fps=n/sample.seconds
 sample.p95=intervals[Math.ceil(.95*n)-1]
 sample.slow=100*intervals.filter(v=>v>33.5).length/n
 sample.calls/=n;sample.triangles/=n
 sample.distance=walkDistance-sampleOrigin
 if(__SCHOOL__)sample.extra=' / 행인 최대 '+peaks[0]+'명 / 차량 최대 '+peaks[1]+'대 / 곤충 최대 '+peaks[2]+'마리 / 전투 상대 최대 '+peaks[3]+'마리'
 records.push(sample)
 gauges[step].style.width='100%'
 if(++step<scenes.length)setScene(scenes[step])
 else conclude()
}
function tick(t:number){
 if(failed)return
 if(document.hidden||panel.open){last=windowStart=counter=0;requestAnimationFrame(tick);return}
 try{
   if(step>=0&&(canvas.clientWidth!==viewWidth||canvas.clientHeight!==viewHeight||devicePixelRatio!==dpr)){
     cancel('창 크기가 바뀌었어요. 다시 측정해 주세요.')
   }
   if(__SCHOOL__&&step<0&&begin&&t-begin>=total&&['insects','battle','foes'].includes(current.id))setScene(current)
   if(!begin)begin=t
   const dt=last?Math.min(.06,(t-last)/1000):0
   if(school)elapsed=t-begin
   scene.time+=dt;scene.hero.update(dt)
   const phaseTime=step<0?(t-begin)/total%2:Math.min(1,(t-begin)/total)
   if(current.id==='park')drive(phaseTime,dt)
   else drive(phaseTime>1?2-phaseTime:phaseTime,dt,phaseTime>1)
   if(__SCHOOL__&&current.origin)scene.draw(dt,nav,undefined,scene.activity!.after)
   else scene.draw(dt,nav,Math.max(current.span!,current.wide!/scene.aspect))
   if(current.id==='road'&&!canvas.dataset.moving){
    for(const car of scene.town!.traffic!.cars){
     if(!scene.screen(car.x,.7,car.z).inside)continue
     const id=car.line+':'+car.slot,prev=cars.get(id)
     if(!prev)cars.set(id,car)
     else if(Math.hypot(prev.x-car.x,prev.z-car.z)>.1)canvas.dataset.moving='true'
    }
   }
   put(by('size'),canvas.width+'×'+canvas.height)
   if(!windowStart)windowStart=t
   else if(++counter&&t-windowStart>=670){
     put(rate,fmt(counter*1000/(t-windowStart)));windowStart=t;counter=0
    if(step<0&&(current.id==='paper'||current.id==='eight')){
      note.dataset.live='true'
      put(note,'미리보기 · 화면 안 '+visible()+'명')
    }
   }
   if(step>=0)measure(t)
   if(begin)last=t
 }catch(e){
   console.error(e);fail('장면을 그리지 못했어요. 파일을 다시 열어 주세요.');return
 }
 requestAnimationFrame(tick)
}
start.onclick=()=>{
 if(step>=0||failed)return
 resetOutput()
 viewWidth=canvas.clientWidth;viewHeight=canvas.clientHeight;dpr=devicePixelRatio
 settings(true);step=0
 for(const p of gauges)p.style.width='0'
 setScene(scenes[0])
}
for(const select of [preview,season,layout])select.onchange=()=>{
 if(step===-1&&!failed)setScene(previews.find(s=>s.id===preview.value)!)
}
report.onclick=()=>panel.showModal()
by('back').onclick=()=>panel.close()
panel.onclose=()=>{last=windowStart=counter=0;begin=0}
by('stop').onclick=()=>cancel('측정을 중단했어요. 처음부터 다시 시작할 수 있어요.')
by('save').onclick=()=>{
 if(!reportText)return
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+reportText],{type:'text/plain;charset=utf-8'}))
 a.download='그로잉스타즈2_'+(school?'운정초새암':'확장판')+'_기기측정.txt';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
window.addEventListener('resize',()=>cancel('화면이 바뀌었어요. 다시 측정해 주세요.'))
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel('다른 탭으로 바뀌었어요. 다시 측정해 주세요.')})
canvas.addEventListener('webglcontextlost',()=>fail('그래픽 연결이 끊겼어요. 사용하지 않는 탭을 닫고 파일을 다시 열어 주세요.'))
async function main(){
 try{
   await document.fonts.load('24px Jua','운정초와 소리천')
   scene=new Stage(canvas,state(scenes[1]))
   if(school){
    scene.serverNow=()=>noon+elapsed
    // 학교 앞 신호가 바뀌고 두 차선의 차량이 움직이는 시점부터 시작한다.
    const clock={at:noon,elapsed:6000,lanes:{}}
    scene.trafficClock=()=>clock
   }
   setScene(scenes[1])
   scene.draw(0,nav,Math.max(13,16.7/scene.aspect))
   const started=performance.now()
   let prev=started,longest=0
   const frame=()=>{
    const now=performance.now()
    longest=Math.max(longest,now-prev)
    prev=now
   }
   const watch=()=>{frame();if(!loading&&!failed)requestAnimationFrame(watch)}
   if(school)requestAnimationFrame(watch)
   await scene.readyTown()
   if(school){
    frame()
    loading='전체 지도 준비 '+((prev-started)/1000).toFixed(3)+'초 · 최장 프레임 '+(longest/1000).toFixed(3)+'초'
    const ground=scene.ground!
    canvas.dataset.full=String(starsRoom&&fullTown&&!!(await getData()).boundary?.length)
    canvas.dataset.closed=ground.districts.map(d=>d.id).join(',')
    canvas.dataset.schoolOpen=String(!ground.closedAt(...districts[0].label))
    canvas.dataset.parkOpen=String(!ground.closedAt(-515,-535))
    canvas.dataset.forestOpen=String(!ground.closedAt(-579,-363))
    canvas.dataset.hillClosed=String(!!ground.closedAt(-110,-665))
    canvas.dataset.lakeClosed=String(!!ground.closedAt(211,-1607))
    if(__SCHOOL__)scene.activity=(await import('./hardware-school')).create(scene,base,remote)
   }
   prepareRoutes()
   if(failed)return
   idle('장면 미리보기')
   // 첫 준비 시간이 실시간 속도 표시에 섞이지 않게 한다.
   requestAnimationFrame(tick)
 }catch(e){
   fail(e instanceof Error&&/이동할 자리|닫힌 구역/.test(e.message)?e.message:
     '3D를 시작할 수 없어요. Chrome의 WebGL 2 설정과 파일을 확인해 주세요.')
   console.error(e)
 }
}
main()
