import {icon} from './icons'
import {seasons,type Student} from './data'
import {initialShot,viewName,visited,photoLens,poses,names} from './postcard'
import type {Stage} from './stage'
import './snap-view.css'

export type Lens={dispose:()=>void;update:(s:Student)=>void}
const poseMarks=[
  'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8.8 10v.45m6.4-.45v.45M8.6 14a4.2 4.2 0 0 0 6.8 0',
  'M8 13 5 7q-.6-2.5 1.9-1.7L11 11 8 5c-.7-2.1 1.5-3 2.5-1.35L14 10l-2-6c-.3-2 1.8-2.6 2.6-.75l2.7 6.6-.6-3c-.2-2 2-2.2 2.5-.5L21 13c1 7-6 11-11 7l-6-5c-1.5-1.3 0-3.2 1.4-2.5l3.2 1.2M6 20l-3-2M21 2l1 2',
  'M9 9a3 3 0 1 1 6 0 3 3 0 1 1-6 0ZM8 21v-5L3 9M16 21v-5l5-7M4 3v3m-1.5-1.5h3M20 3v3m-1.5-1.5h3M9 14h6',
  'M7 9c-2-3 3-6 5-3 2-3 7 0 5 3-1 2-3 3-5 5-2-2-4-3-5-5ZM3 12c0 4 3 6 7 6m11-6c0 4-3 6-7 6M8 18v3m8-3v3'
]
const mark=(d:string)=>`<svg aria-hidden="true" class="gs-icon" viewBox="0 0 24 24"><path d="${d}"/></svg>`
const button=(cmd:string,body:string,label='')=>`<button type="button" data-shot="${cmd}" ${label?'aria-label="'+label+'"':''}>${body}</button>`
export function photoFrame(s:Student){
 return `<div class="snap-layout">
 <div class="snap-window">
  <div class="snap-paper"><canvas width="1280" height="800" tabindex="0" autofocus data-shot-view aria-label="3D 기념사진. 드래그 또는 좌우 방향키로 몸을 돌리고 스페이스로 촬영해요."></canvas><span class="snap-loading" role="status">동네 풍경을 불러오고 있어요…</span></div>
  <div class="snap-tune">
   ${button('left',icon('revert'),'왼쪽으로 돌리기')+button('right',icon('revert'),'오른쪽으로 돌리기')+button('reset','정면')+button('mirror',icon('swap')+'자리 바꾸기')+button('distance',icon('expand')+'가까이')}
  </div>
 </div>
 <div class="snap-palette">
  <div class="snap-place">
    <small>${icon('pin')} 촬영 장소 <span id="snap-count"></span></small>
    <div>${visited(s).length>1?button('prev',icon('back'),'이전 장소'):''}<strong id="snap-where" aria-live="polite"></strong>${visited(s).length>1?button('next',icon('arrow'),'다음 장소'):''}</div>
  </div>
  <div class="snap-live">
   <h3>어떤 모습으로 찍을까요?</h3>
   <div class="snap-poses">${poses.map((k,i)=>button(k,mark(poseMarks[i])+names[i])).join('')}</div>
   <small>${visited(s).length>1?'화면을 밀어 몸을 돌려 보세요.':'탐험 엽서를 모으면 촬영 장소가 늘어요.'}</small>
   ${button('take',icon('camera')+'사진 찍기')}
  </div>
  <div class="snap-save" hidden>
   <h3>한 장 완성!</h3>
   <p>내 기기에 저장할 수 있어요. 반 전시나 TV에는 올라가지 않아요.</p>
   ${button('again',icon('revert')+'다시 찍기')}
   ${button('download',mark('M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5')+'사진 저장')}
  </div>
 </div>
 </div><small class="snap-copy">게임 속 재구성 장면　·　지도 © OpenStreetMap contributors · ODbL</small>`
}
function printCard(img:HTMLCanvasElement,title:string,season:string){
 const c=document.createElement('canvas')
 c.width=1344;c.height=936
 const g=c.getContext('2d',{alpha:false})!
 g.fillStyle='#fffdf3';g.fillRect(0,0,c.width,c.height)
 g.drawImage(img,32,32,1280,800)
 g.fillStyle='#21654e';g.font='43px Jua, sans-serif';g.textBaseline='middle'
 g.fillText(title,40,884)
 const tx=60+g.measureText(title).width
 g.fillStyle='#f6cc70';g.beginPath();g.roundRect(tx,859,98,50,24);g.fill()
 g.fillStyle='#553d21';g.font='29px Jua, sans-serif';g.textAlign='center';g.fillText(season,tx+49,885)
 g.textAlign='right';g.fillStyle='#205a48';g.font='30px Jua, sans-serif';g.fillText('그로잉스타즈 2',1304,872)
 g.fillStyle='#566257';g.font='18px sans-serif';g.fillText('게임 속 풍경   ·   © OpenStreetMap contributors · ODbL',1304,903)
 return c
}

export function attachCamera(view:HTMLCanvasElement,stage:Stage,s:Student,first:string,shutter:()=>void):Lens{
 const spots=visited(s)
 if(!spots.includes(first)||!stage.town||!stage.currentLook)throw Error('기념사진 준비가 끝나지 않았어요.')
 const lens=photoLens(stage.renderer,stage.town,stage.currentLook)
 const sheet=view.closest<HTMLElement>('.snap-layout')!
 const pick=(cmd:string)=>sheet.querySelector<HTMLButtonElement>('[data-shot="'+cmd+'"]')!
 const controls=new AbortController(),events={signal:controls.signal}
 let shot=initialShot(first),season=s.season,saved:HTMLCanvasElement|undefined,raf=0,dead=false
 let drag:{id:number;x:number;yaw:number}|undefined
 function show(moving=false){
  if(raf)cancelAnimationFrame(raf)
  raf=0
  if(dead||saved)return
  lens.draw(view,shot,undefined,moving)
  view.dataset.turn=String(Math.round(shot.yaw))
  if(moving)return
  sheet.querySelector<HTMLElement>('#snap-count')!.textContent=(spots.indexOf(shot.site)+1)+' / '+spots.length
  sheet.querySelector<HTMLElement>('#snap-where')!.textContent=viewName(shot.site)
  for(const k of poses)pick(k).setAttribute('aria-pressed',String(shot.pose===k))
  pick('distance').innerHTML=icon(shot.close?'minimize':'expand')+(shot.close?'전신':'가까이')
 }
 function saveMode(on:boolean){
  sheet.classList.toggle('snap-done',on)
  sheet.querySelector<HTMLElement>('.snap-live')!.hidden=on
  sheet.querySelector<HTMLElement>('.snap-tune')!.hidden=on
  sheet.querySelector<HTMLElement>('.snap-save')!.hidden=!on
  sheet.querySelectorAll<HTMLButtonElement>('.snap-place button').forEach(b=>b.disabled=on)
  view.tabIndex=on?-1:0
  drag=undefined
 }
 function run(key:string){
   if(saved){
     if(key==='download'){
       const a=document.createElement('a')
       a.download='그로잉스타즈2_'+viewName(shot.site)+'_기념사진.png'
       a.href=saved.toDataURL('image/png');a.click()
     }else if(key==='again'){
       saved=undefined;saveMode(false);show();view.focus({preventScroll:true})
     }
     return
   }
   if(key==='take'){
     show()
     saved=printCard(view,viewName(shot.site),seasons[season])
     view.width=saved.width;view.height=saved.height
     view.getContext('2d')!.drawImage(saved,0,0)
     saveMode(true)
     shutter()
     pick('download').focus()
     return
   }
   if(key==='next'||key==='prev'){
    const j=(spots.indexOf(shot.site)+(key==='next'?1:-1)+spots.length)%spots.length
    shot.site=spots[j]
   }else if(key==='mirror')shot.mirror=!shot.mirror
   else if(key==='distance')shot.close=!shot.close
   else if(key==='left'||key==='right')shot.yaw+=(key==='left'?-20:20)
   else if(key==='reset')shot.yaw=0
   else{
     const found=poses.find(p=>p===key)
     if(found)shot.pose=found
   }
   show()
 }
 try{show()}catch(e){lens.dispose();throw e}
 sheet.querySelector<HTMLElement>('.snap-loading')!.hidden=true
 sheet.addEventListener('click',e=>{
   const choice=(e.target as Element).closest<HTMLButtonElement>('button[data-shot]')
   if(choice&&!choice.disabled)run(choice.dataset.shot!)
 },events)
 view.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||saved)return
   const key=({ArrowRight:'right',ArrowLeft:'left',Home:'reset',Space:'take',Enter:'take'} as Record<string,string>)[e.code]
   if(key){e.preventDefault();e.stopPropagation();if(!e.repeat)run(key)}
 },events)
 view.addEventListener('pointerdown',e=>{
   if(saved||!e.isPrimary||e.button!==0||drag)return
   drag={id:e.pointerId,x:e.clientX,yaw:shot.yaw}
   view.setPointerCapture(e.pointerId);view.focus({preventScroll:true})
 },events)
 view.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return
   shot.yaw=drag.yaw+(e.clientX-drag.x)*292/Math.max(190,view.clientWidth)
   if(!raf)raf=requestAnimationFrame(()=>show(!!drag))
 },events)
 const drop=(e:PointerEvent)=>{
   if(drag?.id!==e.pointerId)return
   drag=undefined
   if(raf||view.width===640)show()
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)view.addEventListener(name,drop,events)
 return {
  update(info){if(season!==info.season){season=info.season;show()}},
  dispose(){
   if(dead)return
   dead=true;controls.abort();if(raf)cancelAnimationFrame(raf)
   lens.dispose();stage.refocus();saved=undefined
  }
 }
}
