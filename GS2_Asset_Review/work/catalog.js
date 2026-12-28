const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('ko-KR')
const fileSize=n=>n>1048576?(n/1048576).toFixed(2)+' MiB':Math.round(n/1024)+' KiB'
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const info=window.CATALOG
const {stats,selected,others,tags,perf}=info
let view='bank',before='raw'
const caption={raw:'원본 GLB',plain:'경량 몸체',d:'경량 + 리프 카드'}
function choose(key,fn){
 const buttons=document.querySelectorAll('[data-'+key+']')
 buttons.forEach(b=>b.onclick=()=>{
   buttons.forEach(el=>el.setAttribute('aria-pressed',String(el===b)))
   fn(b.dataset[key])
 })
}
function swap(){
  $('after').src='./shots/'+view+'-d.png';$('before').src='./shots/'+view+'-'+before+'.png'
  $('rawBadge').textContent=caption[before]
  $('before').alt=caption[before]+' 적용 장면'
}
choose('v',k=>{view=k;swap()});choose('b',k=>{before=k;swap()})
$('drag').oninput=e=>{
 const x=Number(e.target.value);$('hero').style.setProperty('--pos',x+'%')
 $('rawBadge').hidden=x<19;$('dBadge').hidden=x>75
}
$('metrics').innerHTML=[
 ['적용 모델 삼각형',fmt(stats.tris)+' → '+fmt(stats.conv)],
 ['전체 GLB 파일 합계',fileSize(stats.bytes)+' → '+fileSize(stats.size)],
 ['원본 대비 삼각형 감소',((1-stats.conv/stats.tris)*100).toFixed(1)+'%'],
 ['나무마다 추가한 리프 카드','70 ~ 108장']
].map(([label,n])=>'<div><span>'+label+'</span><b>'+n+'</b></div>').join('')
function primary(k='d'){
 $('selected').innerHTML=selected.map((x,i)=>{
   const tris=k==='raw'?x.tri:k==='plain'?x.body:x.converted
   const s=fmt(tris)+'개'+(x.cards>0&&k==='d'?' · 잎 카드 '+x.cards+'장':k==='raw'?' · 1024²':k==='plain'&&x.cards?' · 몸체만':' · 256²')
   return '<article class="'+(i>3?'stone':'tree')+'"><div class="frame"><img alt="'+x.name+' '+caption[k]+'" src="tiles/'+x.key+'-'+k+'.webp"><span class="tag">'+x.desc+'</span></div><div class="info"><h3>'+x.name+'</h3><div class="numbers">삼각형 '+s+'</div><p>'+x.note+'</p><small>'+x.id+'　/　'+fileSize(x.size)+' → '+fileSize(x.bytes)+'</small><div class="links"><a href="'+x.source+'" title="'+esc(x.path)+'">원본 GLB</a><a href="'+x.glb+'" download>D안 GLB ↓</a></div></div></article>'
 }).join('')
}
primary();choose('t',primary)
$('cats').innerHTML=['전체',...tags].map((t,i)=>'<button data-g="'+(i-1)+'" aria-pressed="'+(i===0)+'">'+t+'</button>').join('')
function extra(k){
 const rows=others.filter(x=>k<0||x.g===Number(k))
 $('allnum').textContent=rows.length+'종'
 $('extra').innerHTML=rows.map(x=>{
   const lic=x.license?'<a href="'+x.license+'">'+x.state+'</a>':'<small class="unconfirmed">'+x.state+'</small>'
   return '<article><div class="frame"><img alt="'+x.name+'" src="'+x.thumb+'"><span class="tag">'+x.brand+'</span></div><div class="info"><h3>'+x.name+'</h3><div class="numbers">삼각형 '+fmt(x.tri)+'개 · '+x.map+'</div><p>'+x.note+'</p><small>'+x.pack+'　/　'+fileSize(x.size)+'<br>'+esc(x.file)+'</small><div class="links">'+lic+'<a href="'+x.source+'" title="'+esc(x.path)+'">원본 ↗</a></div></div></article>'
 }).join('')
}
extra(-1);choose('g',extra)
for(const view of ['bank','class']){
 for(const k of ['raw','plain','d']){
   const m=perf[view+'-'+k]
   $('bench').insertAdjacentHTML('beforeend','<tr class="'+(k==='d'?'mark':'')+'">'+[view==='bank'?'개울가':'학생 24명',caption[k],fmt(m.nature),fmt(m.triangles),m.calls,m.gpuMedian==null?'미지원':m.gpuMedian.toFixed(3)+' ms',m.avgFPS.toFixed(1)].map(t=>'<td>'+t+'</td>').join('')+'</tr>')
 }
}
const c=perf['class-d'],simple=perf['class-plain'],raw=perf['class-raw']
$('budget').textContent='학생 24명 장면에서 GPU 시간이 가장 짧았던 쪽은 경량 몸체입니다. 리프 카드로 잎의 윤곽을 복원하면 삼각형 '+fmt(c.triangles-simple.triangles)+'개와 그리기 호출 '+(c.calls-simple.calls)+'회가 추가됩니다. 원본과 비교한 전체 삼각형 감소율은 '+((1-c.triangles/raw.triangles)*100).toFixed(1)+'%입니다.'
$('inventory').textContent='소장 카탈로그 · 개별 모델 '+fmt(info.count)+'개 · 팩 '+info.packs+'개'
