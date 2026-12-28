// 환경 레이어는 건물·상가·활동 구역 수정본과 독립적으로 기록한다.
;(()=>{
 const {types,zones,items,walks}=__ENVIRONMENT__
 const schema='gs2.environment.v1',base=new Map(items.map(row=>[row[0],row]))
 const lanes=walks.map(([width,xy])=>({p:path(xy,false),width}))
 const button=$('gardenLayer'),fmt=n=>+n.toFixed(2)
 let changes=new Map(),all=new Map(),past=[],future=[],pick='',adding=false,kind='rose',ghost=null,notice='',active=false
 const current=()=>all.get(pick)
 const packet=()=>({schema,edits:[...changes.values()]})
 const rowOK=row=>Array.isArray(row)&&typeof row[0]==='string'&&/^[-_a-zA-Z0-9]{1,64}$/.test(row[0])&&
   (row.length===1&&base.has(row[0])||row.length===7&&Object.hasOwn(types,row[1])&&row.slice(2,6).every(Number.isFinite)&&
    inBounds([row[2],row[3]])&&Math.abs(row[4])<=360&&row[5]>=.4&&row[5]<=2&&typeof row[6]==='boolean'&&!(row[1]==='lotus'&&row[6]))
 function parse(value){
  if(value?.schema!==schema||!Array.isArray(value.edits)||value.edits.length>1500||!value.edits.every(rowOK)||new Set(value.edits.map(r=>r[0])).size!==value.edits.length)
   throw Error('환경 수정본 형식이나 경계, 중복 번호를 확인해 주세요.')
  return new Map(value.edits.map(r=>[r[0],r]))
 }
 function sync(save=false){
  all=new Map(base)
  for(const [id,row] of changes)if(row.length===1)all.delete(id);else all.set(id,row)
  if(save)try{localStorage.setItem(schema,JSON.stringify(packet()));notice='이 브라우저에 저장됨'}
  catch{notice='저장 공간 부족 · 환경 파일을 내보내세요'}
 }
 try{changes=parse(JSON.parse(localStorage.getItem(schema)||'{"schema":"gs2.environment.v1","edits":[]}'))}
 catch(e){notice=e.message}
 sync()
 function replace(next,id){
  if(next.size>1500)return msg('환경 수정본은 최대 1,500건까지 저장할 수 있어요.')
  past.push([changes,pick]);if(past.length>70)past.shift()
  future=[];changes=next;pick=id;adding=false;sync(true);show();paint()
 }
 function put(row){
  if(!rowOK(row)){msg('지도 경계 안에서 크기 0.4~2배, 회전 ±360°로 조정하세요.');show();paint();return}
  const next=new Map(changes)
  if(JSON.stringify(row)===JSON.stringify(base.get(row[0])))next.delete(row[0])
  else next.set(row[0],row)
  replace(next,row[0])
 }
 function undoChange(from,to){
  if(!from.length)return
  to.push([changes,pick]);[changes,pick]=from.pop();adding=false;sync(true);show();paint()
 }
 function fresh(){return 'u-'+crypto.randomUUID()}
 function focusZone(key){
  if(!zones[key])return
  ;[,cx,cz]=zones[key]
  scale=Math.min(22,Math.max(6,Math.min(W,H)/41));pick='';adding=false;show();paint()
 }
 function warning(r){
  const [,name,x,z,,,b]=r
  if(rows.some(h=>!gone(h)&&inside(h.xy,[x,z])&&!h.holes?.some(g=>inside(g,[x,z]))))return '건물과 겹칩니다. 위치를 옮겨 주세요.'
  if(name==='lotus')return '수면에서만 표시합니다. 다리 위에는 놓을 수 없어요.'
  if(b&&walks.some(([width,line])=>line.slice(1).some((end,i)=>nearestEdge([line[i],end],[x,z]).best<width*.5+.35)))return '길과 가까워요. 3D에서 통행을 막는 배치는 보류됩니다.'
  return '보행로와 기존 시설의 충돌 여부는 3D에서 다시 검사합니다.'
 }
 const action=(key,label,cls='outline',off=false)=>'<button type="button" class="'+cls+'" data-env="'+key+'" '+(off?'disabled':'')+'>'+label+'</button>'
 function show(){
  if(!active)return
  const r=current(),id=r?.[0],t=r?.[1]||kind
  const input=(i,label,min,max,step)=>'<label>'+label+'<input type="number" data-coordinate="'+i+'" value="'+r[i]+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>'
  const options=Object.entries(types).map(([k,v])=>'<option value="'+k+'" '+(t===k?'selected':'')+'>'+v[0]+'</option>').join('')
  const recent=[...changes].reverse().slice(0,24).map(([id,row])=>'<button class="outline" data-recall="'+id+'">'+(row.length===1?'삭제 취소 · '+types[base.get(id)[1]][0]:types[row[1]][0]+' · '+row[2]+', '+row[3])+'</button>').join('')
  sheet.innerHTML='<div class="envBox"><div class="row spread"><h2>환경 오브젝트</h2><span class="tag">'+all.size.toLocaleString()+'개</span></div>'+
   '<select aria-label="환경 장소 이동" id="envJump"><option value="">장소로 이동</option>'+Object.entries(zones).map(([k,[s]])=>'<option value="'+k+'">'+s+'</option>').join('')+'</select>'+
   '<div class="row">'+action('select','선택 · 이동',adding?'outline':'dark')+action('new','＋ 새로 배치',adding?'dark':'outline')+'</div>'+
   '<label>종류<select id="envKind">'+options+'</select></label>'+
   (adding?'<p class="envInfo">지도에서 놓을 곳을 누르세요. Esc로 취소할 수 있어요.</p>':r?
    '<div class="envCoords">'+input(2,'동서 X (m)',-2500,2500,.01)+input(3,'남북 Z (m)',-2500,2500,.01)+input(4,'회전 (°)',-360,360,1)+input(5,'크기 (배)',.4,2,.01)+'</div>'+
    '<div class="row">'+action('turnL','↶ 15°')+action('turnR','↷ 15°')+'<label class="envCheck"><input type="checkbox" id="envSolid" '+(r[6]?'checked ':'')+(t==='lotus'?'disabled':'')+'>충돌</label></div>'+
    '<div class="row">'+action('clone','복제')+action('delete','삭제')+action('restore','기본 배치','outline',!changes.has(id)||!base.has(id))+'</div><p class="envInfo">'+warning(r)+'</p>':
    '<p class="envInfo">연노랑은 게임 산책로입니다. 점을 누른 뒤 드래그하거나 방향키로 이동하세요. Shift를 누르면 1m씩 옮겨요. 빈 곳을 끌면 지도가 움직입니다.</p>')+
   '<div class="row">'+action('undo','실행 취소','outline',!past.length)+action('redo','다시 실행','outline',!future.length)+'</div>'+
   '<div class="row">'+action('save','환경 내보내기','go')+action('load','환경 불러오기')+'<input type="file" hidden id="envFile" accept=".json"></div>'+
   '<div class="small">건물 검수와 별도 저장 · 수정 '+changes.size+'건<br>'+esc(notice)+'</div>'+
   (recent?'<details><summary>최근 수정 내역</summary><div class="envLog">'+recent+'</div></details>':'')+
   (location.protocol==='file:'?'<label>로컬 검수 서버 포트<input id="envPort" type="number" min="1024" max="65535" value="'+port+'"></label>':'')+'</div>'
  foot.innerHTML=action('play','선택 위치 3D 보기','dark fill')
  map.style.cursor=adding?'crosshair':'grab'
 }
 let port=5842
 function toggle(){
  if(inField)switchLayer(false)
  mode('');pendingMode=false;adding=false;active=!active
  button.setAttribute('aria-pressed',String(active))
  button.textContent=active?'건물 지도로':'환경 배치'
  document.body.classList.toggle('editingEnv',active)
  if(active){show();map.setAttribute('aria-label','환경 배치 지도')}
  else{map.style.cursor='';map.setAttribute('aria-label',mapLabel);panel();stats()}
  paint()
 }
 function hit(p){
  let best=14,found=''
  const q=toWorld(p)
  for(const [id,,x,z] of all.values()){
   const d=Math.hypot(x-q[0],z-q[1])*scale
   if(d<best){best=d;found=id}
  }
  return found
 }
 function selectAt(p){
  if(adding){
   const [x,z]=toWorld(p).map(fmt)
   return put([fresh(),kind,x,z,0,1,!!types[kind][3]])
  }
  pick=hit(p);show();paint()
 }
 function draw(){
  if(!active)return
  c.save()
  const radius=Math.min(8,Math.max(1.65,scale*.46)),occupied=new Set()
  function marker(row,on){
   const [id,t,x,z,a,k,b]=row
   if(Math.abs(x-cx)*scale>W/2+50||Math.abs(z-cz)*scale>H/2+50)return
   const [u,v]=toScreen([x,z])
   if(scale<1&&!on&&!changes.has(id)){
    const cell=Math.floor(u/6)+10000*Math.floor(v/6)
    if(occupied.has(cell))return
    occupied.add(cell)
   }
   const [name,col,r,wall,len]=types[t],sz=on?10:radius
   c.save();c.translate(u,v);c.rotate(-a*Math.PI/180)
   if(scale>5||on){
    c.beginPath()
    if(b){c.moveTo(-len*k*scale,0);c.lineTo(len*k*scale+.01,0);c.lineWidth=Math.max(2,(wall||Math.min(.47,r*.5))*2*k*scale);c.lineCap='round';c.strokeStyle='#d057423d';c.stroke()}
    else{c.arc(0,0,r*k*scale,0,2*Math.PI);c.fillStyle=col+'32';c.fill()}
    c.beginPath();c.moveTo(0,0);c.lineTo(0,sz+5);c.strokeStyle='#163b37';c.lineWidth=2;c.stroke()
   }
   c.beginPath();c.arc(0,0,sz,0,Math.PI*2);c.fillStyle=col;c.fill()
   if(scale>=1||on||changes.has(id)){c.strokeStyle=on?'#113d35':changes.has(id)?'#ffde56':'white';c.lineWidth=on?3:1.3;c.stroke()}
   c.restore()
   if(on){
    c.font='bold 13px sans-serif';c.textAlign='center';c.textBaseline='middle';const w=c.measureText(name).width+22
    c.fillStyle='#134c41';c.beginPath();c.roundRect(u-w/2,v-42,w,24,8);c.fill();c.fillStyle='white';c.fillText(name,u,v-30)
   }
  }
  for(const r of all.values())if(r[0]!==pick)marker(r,false)
  if(current())marker(ghost||current(),true)
  c.restore()
 }
 function launch(){
  const row=current(),x=row?.[2]??fmt(cx),z=row?.[3]??fmt(cz)
  if(!inBounds([x,z]))return msg('지도 경계 안을 선택하세요.')
  const origin=location.protocol==='file:'?'http://127.0.0.1:'+port:location.origin
  const payload={...packet(),x,z,id:pick}
  window.open(origin+'/pilot8?play=envEdit-sky#'+encodeURIComponent(JSON.stringify(payload)),'_blank','noopener')
 }
 button.onclick=toggle
 function restore(id){const n=new Map(changes);n.delete(id);replace(n,id)}
 document.addEventListener('click',e=>{
  if(!active)return
  const btn=e.target.closest('button')
  if(!btn)return
  if(btn.dataset.recall){
   const id=btn.dataset.recall
   if(!all.has(id))return restore(id)
   pick=id;adding=false;const r=current();cx=r[2];cz=r[3];scale=20;show();paint();return
  }
  const k=btn.dataset.env,r=current()
  if(!k)return
  if(k==='play')return launch()
  if(k==='undo')return undoChange(past,future)
  if(k==='redo')return undoChange(future,past)
  if(k==='load')return $('envFile').click()
  if(k==='save'){
   const link=document.createElement('a')
   link.download='그로잉스타즈2_환경배치.json'
   link.href=URL.createObjectURL(new Blob([JSON.stringify(packet(),null,2)],{type:'application/json'}));link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),5000);return
  }
  if(k==='new'||k==='select'){kind=$('envKind').value;adding=k==='new';pick='';show();paint();return}
  if(!r)return
  if(k==='delete'){const next=new Map(changes);if(base.has(pick))next.set(pick,[pick]);else next.delete(pick);return replace(next,'')}
  if(k==='restore')return restore(pick)
  const copy=r.slice()
  if(k==='clone'){copy[0]=fresh();copy[2]=fmt(copy[2]+types[copy[1]][2]*copy[5]*2+.5)}
  else if(k==='turnR'||k==='turnL')copy[4]=(copy[4]+(k==='turnL'?15:-15))%360
  else return
  put(copy)
 })
 sheet.addEventListener('change',async e=>{
  if(!active)return
  const el=e.target
  if(el.id==='envJump')return focusZone(el.value)
  if(el.id==='envPort'){port=el.validity.valid&&el.value?+el.value:5842;return}
  if(el.id==='envFile'){
   try{
    const file=el.files[0]
    if(!file||file.size>1000000)throw Error('1MB 이하의 환경 수정본을 골라 주세요.')
    const next=parse(JSON.parse(await file.text()))
    if(active)replace(next,'')
   }catch(err){msg(err.message)}
   el.value='';return
  }
  if(el.id==='envKind')kind=el.value
  if(!current())return
  const row=current().slice()
  if(el.id==='envKind'){row[1]=kind;row[6]=!!types[kind][3]}
  else if(el.id==='envSolid')row[6]=el.checked
  else if(el.dataset.coordinate){if(!el.value||!el.validity.valid){show();return msg('숫자 범위를 확인해 주세요.')};row[+el.dataset.coordinate]=fmt(+el.value)}
  else return
  put(row)
 })
 window.addEventListener('keydown',e=>{
  if(!active||dialog.open||e.target.matches('input,select,textarea'))return
  e.stopImmediatePropagation()
  if(e.key==='Escape'){adding=false;pick='';show();paint();return}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();return e.shiftKey?undoChange(future,past):undoChange(past,future)}
  if(!current())return
  if(e.key==='Delete')return sheet.querySelector('[data-env=delete]').click()
  const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(!d)return
  e.preventDefault()
  const row=current().slice()
  for(let i=0;i<2;i++)row[2+i]=fmt(row[2+i]+d[i]*(e.shiftKey?1:.1))
  put(row)
 },true)
 environmentLayer={get active(){return active},draw,tap:selectAt,
  paths(stroke){if(active&&scale>.7)for(const lane of lanes)stroke(lane.p,'#fff4ce',lane.width)},
  start(p){ghost=null;if(adding)return false;const id=hit(p);if(!id)return false;pick=id;paint();return true},
  drag(p,o){const row=current()?.slice();if(!row)return;row[2]=fmt(row[2]+(p[0]-o[0])/scale);row[3]=fmt(row[3]+(p[1]-o[1])/scale);ghost=row;paint()},
  drop(){const row=ghost;ghost=null;if(row)put(row);else show()},
  cancel(){ghost=null;paint()}}
 if(params.get('layer')==='environment'&&!params.has('play')){toggle();focusZone(Object.hasOwn(zones,params.get('place'))?params.get('place'):'envRose')}
})()
