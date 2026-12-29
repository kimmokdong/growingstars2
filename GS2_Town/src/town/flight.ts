import {field,riseAt,gradeX,gradeZ} from './terrain.ts'
import {closestLake,lakePoint} from './lakeWalk'
import {lakeTrail} from './lakePlan'
import {hills} from './hills'
import {tour,tourGroups} from './gardenTour'
import {playSites,siteKeys} from './playSites'
import {Vector3,OrthographicCamera,LineSegments,BufferGeometry,Float32BufferAttribute,LineBasicMaterial} from 'three'
import type {Game} from '../game'
import {drawMap,getData,type Point,inside,squaredToSegment} from './map'
import './flight.css'

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(v,b))
export async function flight(game:Game,strip:HTMLElement,stops:Record<string,[string,Point]>,start:string,fly=false,jump?:(p:Point)=>boolean){
 const data=await getData(),ring=data.boundary,stage=game.stage,town=stage.town
 if(!ring||!town)return
 const enter=document.createElement('button')
 enter.textContent='자유 카메라'
 enter.style.cssText='color:#183f38;background:#a3edd2;border:none;border-radius:8px;padding:5px 8px;font:inherit;cursor:pointer'
 strip.prepend(enter)
 const panel=document.createElement('section')
 panel.id='gs-flight'
 panel.hidden=true
 panel.innerHTML=`<header><b>자유 카메라</b><select aria-label="바로 보기"><option value="">장소 이동</option></select>
 <button data-prev aria-label="이전 조경" title="이전 조경 (Page Up)">◀</button><button data-next aria-label="다음 조경" title="다음 조경 (Page Down)">▶</button>
 <button data-home>내 위치</button><button data-north>북쪽 ↑</button><button data-top>수직 보기</button>
 <button data-contour aria-pressed="false" title="게임 지면을 1m 간격으로 표시">등고선 1m</button>
 <button data-exit>플레이 복귀　Esc</button></header>
 <aside><canvas width="600" height="600" aria-label="전체 지도에서 위치 이동"></canvas>
 <div><span>전체 지도 · 클릭 이동</span><button data-fold>접기</button></div></aside>
 <footer><button hidden data-walk>이곳에서 걷기</button><output></output><div><button data-plus aria-label="확대">＋</button><button data-minus aria-label="축소">−</button></div>
 <span>WASD · 드래그 이동　 Shift 빠르게　 휠 확대　 Q E 회전　 R F 기울기</span></footer>`
 if(start==='envEdit'){
  const id=JSON.parse(sessionStorage.getItem('gs2.environment.v1')||'{}')?.id
  const env=town.root.userData.environment
  if(id&&env?.skipped.includes(id)){
   const warning=document.createElement('b')
   warning.textContent='선택한 배치는 길이나 시설과 겹쳐 보류되었습니다.'
   warning.style.cssText='background:#ffdf94;padding:6px;border-radius:8px;color:#612d14'
   panel.querySelector('header')!.append(warning)
  }
 }
 const labels=town.root.userData.playgrounds?siteKeys.map(key=>{
   const s=playSites[key],pin=document.createElement('span')
   pin.textContent=s.name
   pin.style.cssText='position:absolute;pointer-events:none;transform:translate(-50%,-100%);padding:3px 9px;border-radius:12px;font-size:12px;border:1px solid #fff9e988;box-shadow:0 2px 5px #27332d38;background:#'+s.ink.toString(16).padStart(6,'0')
   panel.prepend(pin)
   return {pin,point:new Vector3(s.x,riseAt(s.x,s.z)+4,s.z)}
 }):[]
 const projection=new Vector3()
 document.body.append(panel)
 const select=panel.querySelector('select')!,output=panel.querySelector('output')!
 const canvas=panel.querySelector('canvas')!,ctx=canvas.getContext('2d')!
 const base=document.createElement('canvas')
 base.width=base.height=600
 const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1])
 const cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2
 const scale=555/Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))
 const px=(x:number)=>300+(x-cx)*scale,pz=(z:number)=>300+(z-cz)*scale
 const bg=base.getContext('2d')!
 drawMap(bg,{x:cx,z:cz},600,600/scale)
 for(const id of ['station','mart','lake','school']){
   const [name,p]=stops[id]
   bg.font='bold 29px system-ui';bg.textAlign='center';bg.lineWidth=8;bg.strokeStyle='#fffee8';bg.fillStyle='#174941'
   bg.strokeText(name,px(p.x),pz(p.z));bg.fillText(name,px(p.x),pz(p.z))
 }
 for(const {view:[x,z]} of Object.values(hills)){
   const a=px(x),b=pz(z)
   bg.fillStyle='#19755e';bg.strokeStyle='#fcffe5';bg.lineWidth=3
   bg.beginPath();bg.moveTo(a,b-11);bg.lineTo(a+11,b+8);bg.lineTo(a-11,b+8);bg.closePath();bg.fill();bg.stroke()
 }
 // 주황색 원을 누르면 해당 장소의 전경으로 맞춘다.
 const markers=town.root.userData.lakeGardens?lakeTrail.map(([id],i)=>{
   const point=lakePoint(i),u=px(point.x),v=pz(point.z)
   bg.fillStyle='#d96040';bg.strokeStyle='#fffee5';bg.lineWidth=3.5
   bg.beginPath();bg.arc(u,v,9,0,Math.PI*2);bg.fill();bg.stroke()
   const key=id==='envLakeMill'?'envLakeWind':id==='envLakeHeron'?'envLakeSilver':id
   return {key,u,v}
 }):[]
 if(markers.length)canvas.title='주황색 원을 누르면 호수공원 명소로 이동합니다.'
 const places:Record<string,[string,Point]>={...stops,split:['경의로 분기',{x:454,z:-538}],fire:['119안전센터',{x:-375,z:-430}],church:['삼마교회',{x:-437,z:-476}]}
 const slopes=document.createElement('optgroup')
 slopes.label='언덕과 산책길'
 for(const [label,keys] of tourGroups){
   const group=document.createElement('optgroup')
   group.label=label
   for(const key of keys)if(stops[key])group.append(new Option(stops[key][0],key))
   if(group.children.length)select.append(group)
 }
 select.append(slopes)
 for(const [key,[name]] of Object.entries(places)){
   if(Object.hasOwn(tour,key))continue
   if(Object.hasOwn(hills,key))slopes.append(new Option(name,key))
   else select.add(new Option(name,key))
 }
 const camera=new OrthographicCamera(-1,1,1,-1,.1,1150)
 const pos={x:0,z:0},keys=new Set<string>()
 let span=60,angle=0,tilt=58,drag:number|undefined,dirty=true
 const button=(attr:string)=>panel.querySelector<HTMLButtonElement>('[data-'+attr+']')!
 function locate(x:number,z:number){
   // 경계 밖을 누르면 가장 가까운 경계에 붙인다. 오목한 호수공원 권역도 클릭 한 번에 이동한다.
   if(!inside(ring!,x,z)){
     let min=Infinity,ax=x,az=z
     for(const [i,a] of ring!.entries()){
       const b=ring![(i+1)%ring!.length],d=squaredToSegment(x,z,...a,...b)
       if(d>=min)continue
       const u=b[0]-a[0],v=b[1]-a[1],t=clamp(((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1),0,1)
       ax=a[0]+u*t;az=a[1]+v*t;min=d
     }
     x=ax;z=az
   }
   pos.x=x;pos.z=z;dirty=true
 }
 const home=()=>{locate(game.hero.x,game.hero.z);select.value=''}
 const zoom=(step:number)=>{
   const next=clamp(span*Math.exp(step),7,188)
   if(next!==span){span=next;dirty=true}
 }
 const pan=(u:number,v:number)=>locate(pos.x+Math.cos(angle)*u+Math.sin(angle)*v,pos.z-Math.sin(angle)*u+Math.cos(angle)*v)
 const clear=()=>{keys.clear();drag=undefined}
 let contour:LineSegments<BufferGeometry,LineBasicMaterial>|undefined
 const toggle=button('contour')
 toggle.hidden=!field
 toggle.onclick=()=>{
   if(!field)return
   if(!contour){
     const geo=new BufferGeometry()
     geo.setAttribute('position',new Float32BufferAttribute(field.contours(),3))
     contour=new LineSegments(geo,new LineBasicMaterial({color:0xfff6ba,transparent:true,opacity:.9,depthWrite:false}))
     contour.visible=false
     town.root.add(contour)
   }
   contour.visible=!contour.visible
   toggle.setAttribute('aria-pressed',String(contour.visible))
 }
 const leave=()=>{
   if(contour){
     contour.removeFromParent();contour.geometry.dispose();contour.material.dispose();contour=undefined
     toggle.setAttribute('aria-pressed','false')
   }
   clear();game.flightFrame=undefined;panel.hidden=true;strip.hidden=false
   document.body.classList.remove('gs-flying')
   town.setRange(1);stage.refocus();game.controls.clear();game.hero.stop();stage.canvas.focus()
 }
 const walker=button('walk')
 walker.onclick=()=>{
  const i=closestLake(pos)
  if(i>=0&&jump?.(lakePoint(i)))leave()
 }
 const down=(code:string,other?:string)=>Number(keys.has(code)||!!other&&keys.has(other))
 const move=(dt:number)=>{
   const fast=down('ShiftLeft','ShiftRight'),step=dt*(fast?Math.max(155,span*3.3):Math.max(9,span*.76))
   const u=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),v=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')
   const turn=down('KeyE')-down('KeyQ'),rise=down('KeyR')-down('KeyF')
   if(u||v)pan(u*step/Math.hypot(u,v),v*step/Math.hypot(u,v))
   const nextTilt=clamp(tilt+rise*dt*52,18,89.9)
   if(turn||nextTilt!==tilt){angle+=turn*dt*1.65;tilt=nextTilt;dirty=true}
   if(down('Equal','NumpadAdd'))zoom(-dt*1.6)
   if(down('Minus','NumpadSubtract'))zoom(dt*1.6)
 }
 const paint=(dt:number)=>{
   if(!game.outdoors||game.active||stage.town!==town){leave();return false}
   if(keys.size)move(dt)
   const h=span/2,w=h*stage.canvas.clientWidth/Math.max(1,stage.canvas.clientHeight)
   const k=tilt*Math.PI/180,sy=Math.sin(angle),cy=Math.cos(angle)
   if(dirty||camera.right!==w){
     camera.left=-w;camera.right=w;camera.top=h;camera.bottom=-h;camera.updateProjectionMatrix()
     const site=town.root.userData.lakeGardens&&jump?closestLake(pos):-1
     walker.hidden=site<0
     if(site>=0)walker.title=lakeTrail[site][1]+' 관찰 지점으로 학생 이동'
     const floor=riseAt(pos.x,pos.z),level=floor+(span<20?1.6:4)
     camera.position.set(pos.x+sy*Math.cos(k)*520,level+Math.sin(k)*520,pos.z+cy*Math.cos(k)*520)
     camera.lookAt(pos.x,level,pos.z)
     town.setRange(Math.max(1.15,(Math.hypot(w,h/Math.sin(k))+16)/20),camera)
     for(const {pin,point} of labels){
       projection.copy(point).project(camera)
       pin.hidden=span<43||Math.abs(projection.x)>.98||Math.abs(projection.y)>.95
       if(pin.hidden)continue
       pin.style.left=(1+projection.x)*50+'%'
       const offset=Math.min(.32,12/span)
       pin.style.top=Math.max(11,(1-projection.y-offset)*50)+'%'
     }
     ctx.drawImage(base,0,0)
     ctx.save();ctx.translate(px(pos.x),pz(pos.z));ctx.rotate(-angle)
     ctx.strokeStyle='white';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,15,0,Math.PI*2);ctx.stroke()
     ctx.fillStyle='#e34d33';ctx.fill();ctx.beginPath();ctx.moveTo(0,-35);ctx.lineTo(-10,-19);ctx.lineTo(10,-19);ctx.fill()
     ctx.restore()
     const grade=Math.hypot(gradeX(pos.x,pos.z),gradeZ(pos.x,pos.z))
     const height=field?'지면 +'+floor.toFixed(1)+' m · 경사 '+Math.round(grade*100)+'%':'평지 비교'
     output.value=Math.round(pos.x)+', '+Math.round(pos.z)+' m　'+height+'　시야 '+Math.round(span)+' m　'+Math.round(tilt)+'°'
     dirty=false
   }
   stage.time+=dt
   stage.illuminate()
   const view={x:sy,z:cy,slope:1/Math.tan(k)}
   town.tick(stage.time,pos,view)
   town.sun?.render(stage.renderer,pos,view)
   // 카메라 전용 렌더링 동안만 학생·발밑 표시·길 안내를 숨긴다. 방과 캐릭터의 위치는 그대로다.
   const hidden=stage.scene.children.filter(o=>o.visible&&o!==town.root&&!('isLight' in o))
   for(const o of hidden)o.visible=false
   try{stage.renderer.render(stage.scene,camera)}finally{for(const o of hidden)o.visible=true}
   return true
 }
 enter.onclick=()=>{
   if(game.active||!game.outdoors||game.busy||!panel.hidden)return
   game.controls.clear();game.hero.stop();clear();home()
   span=60;angle=0;tilt=58
   panel.hidden=false;strip.hidden=true;document.body.classList.add('gs-flying')
   enter.blur();game.flightFrame=paint
 }
 button('exit').onclick=leave
 button('home').onclick=home
 button('north').onclick=()=>{angle=0;tilt=58;dirty=true}
 button('top').onclick=()=>{angle=0;tilt=89.9;dirty=true}
 button('fold').onclick=()=>{canvas.hidden=!canvas.hidden;button('fold').textContent=canvas.hidden?'열기':'접기'}
 button('plus').onclick=()=>zoom(-.34)
 button('minus').onclick=()=>zoom(.34)
 // 가로 간판이 보이도록 상가의 바깥에서 바라본다. 학생 시점과 이동 방향은 유지한다.
 const reviews:Record<string,[number,number,number,number,number]>={
   trafficSouth:[-79,105,50,57,0],trafficJunction:[73.6,-187.6,36,54,0],trafficGate:[66.88,-9,18,48,0],trafficEntry:[68,-96,33,54,0],trafficShops:[68,-85,20,48,0],
   envRose:[382,-1158,52,52,-9],envBlossom:[85,-1550.3,14,36,-58],
   envWaterGarden:[370,-1186,13,40,8],envPier:[316,-1146,17,48,30],
   envArcade:[521,-518,17,43,24],envPlaza:[628,-569,19,45,-24],envAvenue:[-787,-231,21,43,34],
   envShop:[79,-74,25,37,-68],envSeven:[30,-111.7,15,37,-43],
   envDok:[32.8,-110.4,9,37,-46],envWaffle:[41.1,-107.2,16,38,19],envSevenOther:[-237.1,-176.3,18,38,37],
   envShuttle:[61.7,37.6,14,54,23],envMarket:[79,-66,11,36,-59],
   envSnack:[79,-82,11,36,-58]
 }
 function go(key:string){
   if(Object.hasOwn(tour,key)&&stops[key]){
    const [,,,x,z,size,e,a]=tour[key]
    span=size;tilt=e;angle=a*Math.PI/180;locate(x,z);return
   }
   if(key.startsWith('envBlock')&&stops[key]){
    const p=stops[key][1]
    span=key.endsWith('Bike')?10:21
    tilt=key.endsWith('Bike')?29:key==='envBlock7In'?53:key.endsWith('In')?42:64
    // 바로 남쪽에 아파트가 붙은 마당은 빈 쪽에서 바라본다.
    angle=({envBlockHighpark:Math.PI,envBlock7In:.92,envBlock7Bike:-.61} as Record<string,number>)[key]??.16
    locate(p.x,p.z-2);return
   }
   if(key.startsWith('envPark')&&stops[key]){
    const p=stops[key][1]
    span=key==='envParkRink'?51:43;tilt=45;angle=-.23;locate(p.x,p.z);return
   }
   if(key==='envEdit'&&stops.envEdit){const p=stops.envEdit[1];locate(p.x,p.z);tilt=48;angle=0;span=11;return}
   if(Object.hasOwn(reviews,key)&&Object.hasOwn(stops,key)){
     const [x,z,size,e,a]=reviews[key]
     span=size;tilt=e;angle=a*Math.PI/180;locate(x,z)
     return
   }
   if(Object.hasOwn(hills,key)){
     const [x,z,size,e,a]=hills[key].view
     span=size;tilt=e;angle=a*Math.PI/180;locate(x,z)
   }else{
     const p=places[key]?.[1]
     if(p)locate(p.x,p.z)
   }
 }
 const visits=tourGroups.flatMap(([,ids])=>ids.filter(k=>stops[k]))
 const flip=(step:number)=>{
   if(!visits.length)return
   const i=visits.indexOf(select.value)
   select.value=visits[(i<0?(step>0?0:visits.length-1):i+step+visits.length)%visits.length]
   go(select.value)
 }
 for(const name of ['prev','next']){
   const b=button(name)
   b.hidden=!visits.length
   b.onclick=()=>{flip(name==='prev'?-1:1);b.blur()}
 }
 select.onchange=()=>{go(select.value);select.blur()}
 const key=(e:KeyboardEvent)=>{
   if(panel.hidden||e.ctrlKey||e.metaKey||e.altKey)return
   e.stopImmediatePropagation()
   if(e.code==='Escape'){e.preventDefault();leave();return}
   if(e.target===select||e.code==='Tab'||e.code==='Enter')return
   e.preventDefault()
   if(e.code==='PageDown'||e.code==='PageUp'){
    if(e.type==='keydown'&&!e.repeat)flip(e.code==='PageDown'?1:-1)
    return
   }
   if(e.type==='keydown')keys.add(e.code)
   else keys.delete(e.code)
 }
 addEventListener('keydown',key,true);addEventListener('keyup',key,true);addEventListener('blur',clear)
 panel.onwheel=e=>{e.preventDefault();zoom(clamp(e.deltaY*(e.deltaMode?.05:.0015),-.44,.44))}
 canvas.onpointerdown=e=>{
   const r=canvas.getBoundingClientRect()
   const x=(e.clientX-r.left)/r.width*600,z=(e.clientY-r.top)/r.height*600
   const mark=markers.find(m=>Math.hypot(m.u-x,m.v-z)<12)
   if(mark){go(mark.key);select.value=mark.key;return}
   locate(cx+(x-300)/scale,cz+(z-300)/scale)
 }
 panel.onpointerdown=e=>{
   if(e.target!==panel)return
   drag=e.pointerId;panel.setPointerCapture(drag)
 }
 panel.onpointermove=e=>{
   if(e.pointerId!==drag)return
   const m=span/innerHeight
   pan(-e.movementX*m,-e.movementY*m/Math.sin(tilt*Math.PI/180))
 }
 panel.onlostpointercapture=()=>{drag=undefined}
 if(fly&&Object.hasOwn(stops,start)){enter.click();go(start);select.value=start}
 else if(['sky','hills','flat-hills'].includes(start))enter.click()
 if(start==='hills'||start==='flat-hills')go('hill-saeam')
}
