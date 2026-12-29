import * as T from 'three'
import {release,smooth,type Trap} from './kit.ts'
import {Studio} from './studio.ts'
import {Shelf,box} from './scene.ts'
import {frame} from './frame.ts'

// 선택한 화분 하나를 돌려 보는 3D 화면. 멈춰 있으면 빛을 계속 더해 그림자가 고와진다.
export function createViewer(canvas:HTMLCanvasElement,shelf:Shelf,busy:(on:boolean)=>void){
 const s=new Studio(canvas);let ready=false,stopped=false,raf=0,ticket=0,root:T.Object3D|undefined,b=new T.Box3(),yaw=0,pitch=.3,zoom=1,moving=0,turning=false
 // 덫은 순식간에 닫혀 잠시 머물다가 천천히 열린다. 값은 건드린 때이고, 시간은 밀리초다.
 const SNAP=150,HOLD=2600,OPEN=2600,touched=new Map<Trap,number>();let traps:Trap[]=[]
 const shut=(ms:number)=>ms<=0?0:ms<SNAP?(ms/SNAP)**1.6:ms<SNAP+HOLD?1:1-smooth(0,1,(ms-SNAP-HOLD)/OPEN)
 function pose(t:number){
  let moved=false,closed=0
  for(const [trap,since] of touched){const ms=t-since,v=shut(ms);if(ms>0&&(ms<SNAP+60||ms>SNAP+HOLD)){trap.set(v);moved=true}if(v>.5)closed++;if(ms>=SNAP+HOLD+OPEN)touched.delete(trap)}
  canvas.dataset.traps=closed+'/'+traps.length;if(moved)s.reset()
 }
 function poke(x?:number,y?:number){
  if(!traps.length)return;const now=performance.now()
  // 이미 닫혔으면 더 오래 물고, 열리는 중이면 그 자리에서 다시 닫힌다.
  const go=(p:Trap,wait=0)=>{const old=touched.get(p),v=old===undefined?0:shut(now-old);touched.set(p,v>0?now-SNAP*v**(1/1.6):now+wait)}
  if(x===undefined||y===undefined)traps.forEach((p,i)=>go(p,i*85))
  else{const at=new T.Vector3(),far=(p:Trap)=>{p.group.getWorldPosition(at).project(s.camera);return Math.hypot((at.x+1)/2*canvas.clientWidth-x,(1-at.y)/2*canvas.clientHeight-y)};go(traps.reduce((a,b)=>far(b)<far(a)?b:a))}
  wake()
 }
 const lit=shelf.need('sky').then(()=>{s.light(shelf.lib.get('sky')!);ready=true})
 const wake=()=>{s.reset();if(!raf&&!stopped)raf=requestAnimationFrame(draw)}
 function size(){const w=canvas.clientWidth,h=canvas.clientHeight;if(w&&h){s.size(w,h,Math.min(1.75,devicePixelRatio));wake()}}
 const watch=new ResizeObserver(size);watch.observe(canvas)
 function draw(t:number){
  raf=0;if(stopped||!root||!ready)return
  if(turning){yaw+=.006;s.reset()}
  if(touched.size)pose(t)
  // 확대할수록 화분 몸통 대신 식물을 본다. 뿌리를 보여 주는 화분은 가운데를 그대로 본다.
  if(!s.count)frame(s,b,canvas.width/canvas.height,{yaw,pitch,zoom,look:root.userData.dug?undefined:Math.max(.08,b.max.y*.5)})
  const quick=turning||touched.size>0||t-moving<120;for(let i=0;i<(quick?4:3);i++)s.step()
  s.frame();if(turning||touched.size||s.count<120)raf=requestAnimationFrame(draw)
 }
 async function show(id:string,n:number,p:number,keep=false,parts=shelf){
  const my=++ticket;busy(true)
  try{const [r]=await Promise.all([parts.build(id,n,p),lit]);if(my!==ticket||stopped){release(r);return}
   if(root)release(root);root=r;b=box(r);touched.clear();traps=r.userData.traps??[];canvas.dataset.traps='0/'+traps.length;s.scene.add(r);if(!keep){yaw=0;pitch=.3;zoom=1}canvas.dataset.model=[id,n,p].join('-');if(!canvas.width||s.camera.aspect===1)size();wake()
  }finally{if(my===ticket)busy(false)}
 }
 const pointers=new Map<number,{x:number;y:number}>();let gap=0,tap:{x:number;y:number;at:number}|undefined
 canvas.onpointerdown=e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);gap=0;turning=false;tap=pointers.size===1?{x:e.clientX,y:e.clientY,at:performance.now()}:undefined}
 // 끌지 않고 톡 누르면 가장 가까운 덫을 건드린다.
 canvas.onpointerup=e=>{if(tap&&performance.now()-tap.at<450&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<7)poke(e.offsetX,e.offsetY);tap=undefined}
 canvas.onpointermove=e=>{
  const o=pointers.get(e.pointerId);if(!o)return;const dx=e.clientX-o.x,dy=e.clientY-o.y;o.x=e.clientX;o.y=e.clientY
  if(pointers.size>1){const [p,q]=[...pointers.values()],g=Math.hypot(p.x-q.x,p.y-q.y);if(gap)zoom=T.MathUtils.clamp(zoom*g/gap,.7,5);gap=g}
  else{yaw-=dx*.011;pitch=T.MathUtils.clamp(pitch+dy*.008,-.05,1.35)}
  moving=performance.now();wake()
 }
 canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);gap=0;wake()}
 function adjust(k:string){
  if(k==='reset'){yaw=0;pitch=.3;zoom=1;turning=false}
  if(k==='left'||k==='right')yaw+=k==='left'?-.5:.5
  if(k==='near'||k==='far')zoom=T.MathUtils.clamp(zoom*(k==='near'?1.28:1/1.28),.7,5)
  if(k==='spin')turning=!turning
  if(k==='snap'){poke();return turning}
  wake();return turning
 }
 canvas.onwheel=e=>{e.preventDefault();adjust(e.deltaY>0?'far':'near')}
 return {show,adjust,traps:()=>traps.length,pause(){ticket++;touched.clear();traps=[];cancelAnimationFrame(raf);raf=0;turning=false;if(root){release(root);root=undefined}},dispose(){stopped=true;cancelAnimationFrame(raf);watch.disconnect();if(root)release(root);s.dispose()}}
}
