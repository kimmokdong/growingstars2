// pilot.py가 검사용 HTML에만 삽입한다. 교사 수정본과 활동 구역은 게임에 전달하지 않는다.
;(()=>{
 // 저장본을 읽을 때 편집기의 지도 그리기 함수는 아직 초기화되지 않았다.
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 const db=new Map(review.records.map(r=>[r.id,r]))
 const layers={final:['채택선','#22745f'],vworld:['브이월드','#b64246'],osm:['OSM','#4951c4'],game:['기존 게임','#0b87a1']}
 review.show={final:true,game:true}
 $('layer').hidden=true
 document.title='전체 지도 검수 · 그로잉스타즈 2'
 review.overlay=stroke=>{
  for(const [key,items] of Object.entries(review.layers)){
   if(!review.show[key])continue
   c.save()
   if(key==='game')c.setLineDash([6/scale,3/scale])
   for(const b of items){
    if(Math.abs(b.xy[0][0]-cx)>W/scale/2+250||Math.abs(b.xy[0][1]-cz)>H/scale/2+250)continue
    stroke(shape({...b,holes:b.holes||[]}),layers[key][1],1.65/scale)
   }
   c.restore()
  }
 }
 function edges(xy){
  const sign=xy.reduce((s,[x,z],i)=>{const [u,v]=xy[(i+1)%xy.length];return s+x*v-u*z},0)>0?1:-1
  return xy.map((a,i)=>{
   const b=xy[(i+1)%xy.length],len=distance(a,b),nx=sign*(b[1]-a[1])/len,nz=-sign*(b[0]-a[0])/len
   return {a,b,len,nx,nz,i,x:(a[0]+b[0])/2,z:(a[1]+b[1])/2}
  })
 }
 const dot=(a,b)=>a.nx*b.nx+a.nz*b.nz
 function match(orig,xy){
  if(!orig)return null
  const scores=edges(xy).filter(e=>dot(e,orig)>.93&&e.len>=3.4).map(e=>{
   const ends=Math.min(distance(e.a,orig.a)+distance(e.b,orig.b),distance(e.a,orig.b)+distance(e.b,orig.a))
   return {e,err:ends*.5+5*(1-dot(e,orig))}
  }).sort((a,b)=>a.err-b.err)
  return scores[0]?.err<6&&!(scores[1]&&scores[1].err-scores[0].err<.6)?scores[0].e:null
 }
 review.remap=(b,xy)=>match(edges(b.xy)[b.front],xy)?.i??-1
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 const intersects=(a,b,c,d)=>[0,1].every(i=>Math.min(a[i],b[i])<=Math.max(c[i],d[i])&&Math.max(a[i],b[i])>=Math.min(c[i],d[i]))&&
    turn(a,b,c)*turn(a,b,d)<=0&&turn(c,d,a)*turn(c,d,b)<=0
 review.simple=xy=>xy.every((a,i)=>{
  const b=xy[(i+1)%xy.length]
  return distance(a,b)>.04&&xy.every((p,j)=>j<=i+1||!i&&j===xy.length-1||!intersects(a,b,p,xy[(j+1)%xy.length]))
 })
 // 원래 양쪽 입면을 재대조한다. 8단지는 단지 안쪽 동향의 긴 면이 보행 가능하며 학생 카메라에 보인다.
 function frontage(b,r){
  const candidates=edges(b.xy)
  if(b.front>=0)return candidates[b.front]
  const prior=edges(r.old)
  const options=r.signs.map(f=>match(prior[f.edge],b.xy)).filter(Boolean)
  function rate(e){
   let access=0
   for(const line of review.roads)for(let j=1;j<line.length;j++){
    if(intersects([e.x,e.z],[e.x+e.nx*24,e.z+e.nz*24],line[j-1],line[j]))access=2
   }
   const clear=[.25,.5,.75].every(t=>!rows.some(other=>other!==b&&!gone(other)&&inside(other.xy,
      [e.a[0]*(1-t)+e.b[0]*t+e.nx*2,e.a[1]*(1-t)+e.b[1]*t+e.nz*2])))
   return clear?e.len+5*(e.nx+e.nz)+access:-Infinity
  }
  return options.filter(e=>Number.isFinite(rate(e))).sort((a,b)=>rate(b)-rate(a))[0]
 }
 // 허용된 네 도형만 전송한다. 임의의 새 건물과 면 번호가 사라진 입면은 보류한다.
 review.snapshot=()=>{
  const items=[]
  for(const r of review.records.filter(r=>r.target)){
   const b=byId.get(r.id),src=original.get(r.id)
   if(gone(b)){items.push({id:r.target,omit:true});continue}
   if(b.kind!==src.kind)throw Error('시범 건물의 용도가 변경됐습니다. 대응 관계를 먼저 재검토하세요.')
   if(!review.simple(b.xy)||area(b.xy)/area(src.xy)<.72||area(b.xy)/area(src.xy)>1.28||
      b.xy.some(p=>nearestEdge(src.xy,p).best>4)||src.xy.some(p=>nearestEdge(b.xy,p).best>4))
     throw Error(brief(b)+' · 원본에서 벗어난 윤곽입니다. 기존 미리보기를 유지합니다.')
   const item={id:r.target,xy:b.xy,number:b.number,levels:b.levels||src.levels,height:b.height||src.height}
   if(b.id===firstShop){
    const e=frontage(b,r)
    if(!e||e.len<3.5)throw Error('긴 외벽을 정면으로 지정하세요. 벽 번호는 자동 복사하지 않습니다.')
    const stores=marked(b).map(s=>[signName(s).trim(),s.kind]).filter(([n])=>n)
    item.front={a:e.a,b:e.b,n:[e.nx,e.nz],stores:stores.slice(0,Math.min(4,Math.floor(e.len/3.5)))}
   }
   items.push(item)
  }
  return {version:1,items}
 }
 const urgent=()=>review.records.filter(r=>r.score>=5&&byId.has(r.id)&&!gone(byId.get(r.id))&&byId.get(r.id).status!=='done')
 const link=(provider,term)=>provider==='naver'?'https://map.naver.com/p/search/'+encodeURIComponent(term):'https://map.kakao.com/link/search/'+encodeURIComponent(term)
 review.info=b=>{
  const r=db.get(b.id),m=r?.candidates[0],q=['파주시',b.address||b.district||b.name].join(' ')
  const signs=r?.signs?.flatMap(f=>f.stores.map(s=>s[0]))||[]
  const count=urgent().length
  const flag=gone(b)?'제외':b.status==='done'?'확인됨':'검토 필요'
  const scope=r?.target?'8단지 시범':r?.link||'신규 보류'
  return `<div style="padding:12px 0;display:grid;gap:9px">
  <div class="row"><button data-p="prev" class="outline">이전</button><button data-p="next" class="outline">우선 검토 ${count}건 ›</button><button data-p="home" class="go">8단지</button></div>
  <div class="row">${Object.entries(layers).map(([k,[name,color]])=>`<button style="border:1px solid ${color};color:${review.show[k]?'white':color};background:${review.show[k]?color:'white'};padding:4px 7px" aria-pressed="${!!review.show[k]}" data-p="${k}">${name}</button>`).join('')}</div>
  <div class="small"><b>${flag} · ${scope}</b><br>${esc(r?.cause.join(' · ')||'추가 경고 없음')}${!r?.target?'<br>전체 지도는 생성 시점 기준입니다. 즉시 편집은 8단지 상가·814~816동에서 가능합니다.':''}</div>
  ${signs.length?`<div class="small">기존　${esc(signs.join(' / '))}<br>시범　<b>${esc(marked(b).map(signName).join(' / ')||'표시 없음')}</b><br>영업·호수 미확인 · 게임 순서로 표시</div>`:''}
  <div class="row"><button data-p="launch" class="dark fill">전체 지도 3D 플레이</button><button data-p="original" class="outline">기존 게임</button></div>
  <details id="evidence"><summary>출처 · 도형 대조 · 편집 이력</summary>
  <p style="overflow-wrap:anywhere">${esc(b.id)} · ${r?.source||'수동'}<br>GIS 2026-12-09 · OSM 2026-12-28<br>동 번호 근거　${esc(r?.dong||'없음')}<br>상가정보 ${data.shopsDate} · ${esc(r?.shops.join(' / ')||'해당 없음')}</p>
  ${m?`<p>게임 ${m.id} · 교차 ${m.area}㎡ · IoU ${m.iou} · 작은 쪽 ${(100*m.ratio).toFixed(1)}% · 중심차 ${m.distance}m</p>`:''}
  <p>입력 수정본　${esc(r?.history.join(', ')||'없음')}<br>현재 변경　${esc(Object.keys(edits[b.id]||{}).join(', ')||'없음')}</p>
  <button data-p="outline" class="outline">외곽선 다시 그리기</button>
  <label>검수 날짜<input type="date" data-f="checked" value="${esc(b.checked)}"></label>
  </details>
  <input id="mapQuery" aria-label="개별 지도 검색어" value="${esc(q)}">
  <div class="row"><a target="_blank" rel="noreferrer" id="naver" href="${esc(link('naver',q))}">네이버 지도</a>　<a target="_blank" rel="noreferrer" id="kakao" href="${esc(link('kakao',q))}">카카오맵</a>
  <button class="go" data-p="name">건물명</button><button class="go" data-p="block">단지명</button></div>
  ${Object.keys(review.stale).length?'<b>누락·충돌 '+Object.keys(review.stale).length+'건 · audit.json 확인</b>':''}
  </div>`
 }
 document.addEventListener('input',e=>{
  if(e.target.id==='mapQuery')for(const id of ['kakao','naver'])$(id).href=link(id,e.target.value)
 })
 document.addEventListener('click',e=>{
  const k=e.target.closest('[data-p]')?.dataset.p
  if(!k)return
  const b=byId.get(selected)
  if(layers[k]){review.show[k]=!review.show[k];panel(true);paint()}
  if(k==='home')select(firstShop)
  if(k==='name'||k==='block'){
   $('mapQuery').value='파주시 '+(k==='name'?title(b):b.district||b.name)
   $('mapQuery').dispatchEvent(new Event('input',{bubbles:true}))
  }
  if(k==='next'||k==='prev'){
   const queue=urgent(),i=queue.findIndex(q=>q.id===selected)
   if(!queue.length)return msg('우선 검토를 마쳤습니다.')
   select(queue[((i<0&&k==='prev'?0:i)+(k==='next'?1:-1)+queue.length)%queue.length].id)
  }
  if(k==='outline'){
   if(b.holes.length)return msg('중정이 있는 도형은 원본을 유지합니다.')
   mode('');review.redraw=true;mode('draw')
  }
  if(k==='launch'||k==='original'){
   if(location.protocol==='file:')return msg('로컬 검수 서버 주소로 열어 주세요.')
   try{
    if(k==='launch')localStorage.setItem('gs2.pilot8.game',JSON.stringify(review.snapshot()))
    window.open('/student?room='+(k==='launch'?'test':'test2')+'&qa=1&pilot='+(k==='launch'?'8':'original'),'_blank','noopener')
   }catch(error){msg(error.message)}
  }
 })
 window.addEventListener('load',()=>{
  const q=new URLSearchParams(location.search),start=q.get('play')
  if(!start||location.hostname!=='127.0.0.1')return
  try{
   localStorage.setItem('gs2.pilot8.game',JSON.stringify(review.snapshot()))
   const url=new URL('/student?room=test&pilot=8',location.origin)
   url.searchParams.set('start',start)
   if(start.startsWith('traffic')||q.get('room')==='traffic'){
    url.searchParams.set('room','traffic')
    if(/^s(?:0[1-9]|1\d|2[0-4])$/.test(q.get('who')))url.searchParams.set('who',q.get('who'))
   }
   if(q.has('qa'))url.searchParams.set('qa','1')
   if(start==='envEdit-sky'){
    const f=JSON.parse(decodeURIComponent(location.hash.slice(1)))
    if(f.schema!=='gs2.environment.v1'||!Array.isArray(f.edits)||f.edits.length>1500||!Number.isFinite(f.x)||!Number.isFinite(f.z)||!inBounds([f.x,f.z]))throw Error('환경 수정본이나 위치를 확인해 주세요.')
    sessionStorage.setItem(f.schema,JSON.stringify(f))
    url.searchParams.set('ex',String(f.x));url.searchParams.set('ez',String(f.z))
   }
   location.replace(url)
  }catch(error){msg(error.message)}
 },{once:true})
})()
