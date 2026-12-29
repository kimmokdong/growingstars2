// node tools/opening-map.mjs · 실제 게임 데이터로만 그리는 공개 범위 협의용 지도.
// 지도 파일과 저장 학급은 읽거나 변경하는 API에 연결하지 않는다.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=file=>JSON.parse(readFileSync(file,'utf8'))
globalThis.location={search:'?room=stars'}
globalThis.fetch=async url=>({ok:true,json:async()=>read('public'+url)})
const {getData,landmarks,lakeWalks,brookDeck,lakeStops,reachable,inside}=await import('../src/town/map.ts')
const map=await getData(),data=read('src/town/environment.json')
const pins=[...landmarks,...lakeWalks,...lakeStops,brookDeck].filter(reachable)
const {districts}=await import('../src/field/shared/districts.ts')
const notes=[
 '교실을 꾸미고 텃밭에 물을 줘요. 교문을 나서면 놀이터 다섯 곳과 꽃밭, 작은 낚시터, 첫 전투가 이어져요.',
 '새암공원 시비길에서 첫 원정 엽서를 찍고, 숲터와 한빛공원 쉼터를 잇는 산책을 열어요.',
 '오름 마당에서 두 종류의 적을 만나고, 바람개비 길에서 북쪽 주거지로 이어져요.',
 '학교 앞 실개천에서 익힌 낚시를 넓은 물가에서 즐겨요. 둔치 연속전과 역 앞 거리까지 이어져요.',
 '셔틀로 현장학습을 떠나요. 네 곳의 그림엽서 12장으로 물방울 고래와 노을 풍차를 받을 수 있어요.',
 '동쪽 승강장을 열면 엽서 6장이 더해져요. 서쪽 네 곳까지 완성하면 별빛 우체통이 열려요.',
 '현재 운정 경계 안 남쪽 부지를 남겨 뒀어요. 경계 밖 덕이도서관과 덕이근린공원은 포함하지 않아요.'
]
const zones=districts.map(({name,sub,label,xy},i)=>({name,sub,note:notes[i],label,shape:xy,i,count:0,buses:[],cards:0}))
const zoneAt=(x,z)=>zones.find(d=>inside(d.shape,x,z))
for(const [,,x,z] of data.items)zoneAt(x,z).count++
for(const p of pins){
 const zone=zoneAt(p.x,p.z)
 if(p.id.startsWith('bus'))zone.buses.push(p.name)
 if(p.id.startsWith('Lake'))zone.cards+=3
}
assert.equal(zones.reduce((n,z)=>n+z.count,0),data.items.length)
assert.deepEqual(zones.map(z=>z.buses.length),[1,2,1,2,1,1,0])
assert.deepEqual(zones.map(z=>z.cards),[0,0,0,0,12,6,0])
for(const p of pins.filter(p=>['P0','P1','P2','P3','P4','arena1','gate','life','quest','battle','entrance'].includes(p.id)||p===brookDeck))assert.equal(zoneAt(p.x,p.z).i,0,p.name)
const pts=xy=>xy.map(([x,z])=>Math.round(x)+','+Math.round(z)).join(' ')
const layer=(key,fill,stroke,size=1)=>map.features.filter(f=>f.layer===key&&f.xy.length>1).map(f=>
 '<'+(f.closed?'polygon':'polyline')+' points="'+pts(f.xy)+'" fill="'+(f.closed?fill:'none')+'" stroke="'+stroke+'" stroke-width="'+(size||Math.max(3,f.width))+'"/>').join('')
const ground=layer('park','#bdd6ad','#b7ccae')+layer('campus','#ffdca0','#d4c79d')+
 layer('building','#c1bfb2','#aaa797')+layer('path','none','#fcf8e6',3)+layer('road','none','#b2b49f',0)+
 layer('road','none','#fffef3',6)+layer('rail','none','#8b958d',6)+layer('water','#91cad7','#79bfce',0)+layer('lake','#8dcad6','#81bdca',3)
const titles=['운정초','새암 · 한빛','오름공원','야당역','호수 서·중앙','호수 동쪽','남쪽 예비']
const colors=['#126752','#9a562b','#546338','#854671','#146c85','#405b9b','#616963']
const patches=zones.map(({shape,i})=>'<polygon data-area="'+i+'" points="'+pts(shape)+'" fill="'+colors[i]+'"/>').join('')
const labels=zones.map(({label:[x,z],i})=>{
 const w=108+titles[i].length*42
 return '<g data-label="'+i+'" transform="translate('+x+' '+z+')"><rect x="'+(-w/2)+'" y="-40" width="'+w+'" height="80" rx="37"/><text y="15">'+(i===6?'':(i+1)+' ')+titles[i]+'</text></g>'
}).join('')
const dots=pins.map(p=>{
 const i=zoneAt(p.x,p.z).i,bus=p.id.startsWith('bus'),lake=p.id.startsWith('Lake')
 return '<circle cx="'+p.x+'" cy="'+p.z+'" r="'+(bus?19:lake?17:10)+'" fill="'+(bus?'#234842':lake?'#ef8836':'#fff')+'" stroke="'+(bus||lake?'#fff':'#2e695e')+'" stroke-width="5" data-dot="'+i+'"><title>'+p.name+'</title></circle>'
}).join('')
const out='evidence/opening'
mkdirSync(out,{recursive:true})
const html=`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>운정초에서 시작하는 우리 동네 · 그로잉스타즈 2</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f4eb;color:#163c37;font:15px/1.5 'Malgun Gothic',sans-serif;word-break:keep-all;letter-spacing:-.035em}main{max-width:1230px;margin:auto;padding:24px 4%}
header,.row,nav,footer,.legend,.badge{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}header{font-size:14px;font-weight:700;border-bottom:1px solid #d7d9cc;padding-bottom:12px}h1,h2,p{margin:0}h1{font-size:clamp(23px,3vw,32px);letter-spacing:-.065em}small,header span,footer,.legend{font-size:13px;color:#526c63}nav{justify-content:start}button{font:inherit;letter-spacing:inherit;border:1px solid #ccd4c7;cursor:pointer;color:inherit;background:#fffdf5;padding:9px 13px;border-radius:14px;font-weight:700}nav button[aria-pressed=true]{background:#1b5146;color:white;border-color:#1b5146}button:focus-visible{outline:3px solid #d58c37}button:hover{border-color:#1b5146}.row{margin:18px 0}.layout{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(340px,1fr);gap:26px}figure{margin:0;background:#e6ece0;border-radius:22px;position:relative;padding:12px;display:flex;flex-direction:column;justify-content:center;box-shadow:inset 0 0 0 1px #d9e1d0}
svg{width:100%;height:auto;max-height:76vh;display:block}svg text{text-anchor:middle;fill:#fffdf4;font:bold 43px 'Malgun Gothic',sans-serif}
[data-area]{stroke:#fff;stroke-width:5;fill-opacity:.23;cursor:pointer;transition:fill-opacity .2s}
[data-area].off{fill:#c8cfc6;fill-opacity:.66;stroke-dasharray:17 9}[data-area]:hover{fill-opacity:.39}
[data-label]{cursor:pointer}[data-label].off rect{fill:#687770}circle.off{opacity:.32}svg>g{stroke-linecap:round;stroke-linejoin:round}
.legend{justify-content:center;gap:14px;padding-top:6px}.legend span:before{content:'●';margin-right:4px;color:#234842}.legend span:nth-child(2):before{color:#d57122}.legend span:last-child:before{content:'○'}.north{position:absolute;top:22px;left:22px;text-align:center;font-size:13px;font-weight:700}
.badge{background:#1d5046;color:#fffbe5;border-radius:18px;padding:15px 18px;justify-content:space-around}.badge strong{display:block;font-size:23px}.badge div{font-size:12px;text-align:center}
aside>p{font-size:13px;color:#52695d;margin:8px 2px 13px}#choices{display:grid;gap:6px}
#choices button{display:flex;align-items:center;text-align:left;gap:10px;padding:8px 12px;line-height:1.3}#choices small{font-weight:400;display:block;margin-top:3px}#choices i{font-size:14px;font-style:normal;display:grid;place-items:center;border-radius:50%;height:29px;width:29px;flex:none;background:#e4e9e0}#choices button[aria-pressed=true]{background:#e7f2e5;border-color:#759985}
#choices em{font-size:12px;font-style:normal;white-space:nowrap;color:#5d7067;margin-left:auto}#choices button[aria-pressed=true] i{background:var(--c);color:white}
#detail{margin-top:12px;padding:12px 16px;border-left:4px solid #e5aa50;background:#fffdf5;border-radius:4px 12px 12px 4px;font-size:14px;min-height:93px}
footer{margin:17px 0;align-items:flex-start}footer p{max-width:78%}
@media(max-width:800px){.layout{grid-template-columns:1fr;gap:14px}.row{margin:14px 0}main{padding:16px 3%}nav{gap:5px}nav button{font-size:13px;padding:8px 10px}svg{height:auto;max-height:62vh}figure{padding:6px}.north{top:12px;left:12px}footer p{max-width:none}.legend{gap:9px}}
</style>
</head>
<body>
<main>
<header>✦　그로잉스타즈 2　/　운정 <span>공개 범위 협의용　·　게임 설정은 바뀌지 않아요</span></header>
<div class="row"><h1>학교에서 어디까지 열어 둘까요?</h1><nav aria-label="공개 범위 예시"></nav></div>
<div class="layout">
<figure>
<div class="north">▲<br>북쪽</div>
<svg viewBox="-990 -1855 2180 2410" aria-label="운정초 주변의 게임 지도">
<defs><clipPath id="rim"><polygon points="${pts(map.boundary)}"/></clipPath></defs>
<g clip-path="url(#rim)"><rect x="-980" y="-1850" width="2150" height="2400" fill="#fff9e5"/>${ground}${patches}</g>
<polygon points="${pts(map.boundary)}" fill="none" stroke="#456b61" stroke-width="5" pointer-events="none"/>
${dots}${labels}</svg>
<figcaption class="legend"><span>셔틀</span><span>그림엽서 명소</span><span>활동 지점</span></figcaption>
</figure>
<aside>
<div class="badge" aria-live="polite"><div>환경 배치 항목<strong id="count"></strong></div><div>셔틀 승강장<strong id="stops"></strong></div><div>그림엽서<strong id="cards"></strong></div></div>
<p>지도나 목록을 눌러 공개 범위를 비교하세요. 환경 수치는 배치 원본 ${data.items.length.toLocaleString('ko-KR')}건 중 선택한 구역의 개수예요. 건물·지형 등은 별도이며 메모리 절감률과 다릅니다.</p>
<div id="choices"></div><div id="detail" aria-live="polite"></div>
</aside>
</div>
<footer><p>경계는 도로와 생활권을 따라 잡은 초안입니다. 실제 개방 전에는 횡단보도와 아파트 출입구, 닫힌 지역을 가로지르는 길을 점검해야 합니다. 떨어진 호수공원은 셔틀 직행으로 연결하는 안입니다.</p><span>© OpenStreetMap contributors · 게임용 재구성</span></footer>
</main>
<script>
const zones=${JSON.stringify(zones)},colors=${JSON.stringify(colors)}
const cases=[['학교부터',[0]],['학교와 호수',[0,4,5]],['서쪽까지',[0,1]],['전체',[0,1,2,3,4,5,6]]]
const q=s=>document.querySelector(s)
let active=new Set([0])
const nav=q('nav'),choices=q('#choices')
function render(index){
 let count=0,bus=0,cards=0
 for(const z of zones){
  const on=active.has(z.i)
  if(on){count+=z.count;bus+=z.buses.length;cards+=z.cards}
  choices.children[z.i].setAttribute('aria-pressed',on)
  choices.children[z.i].lastElementChild.textContent=z.i===0?'기본':on?'공개':'닫힘'
 }
 for(const el of document.querySelectorAll('[data-area],[data-dot],[data-label]')){
  el.classList.toggle('off',!active.has(Number(el.dataset.area??el.dataset.label??el.dataset.dot)))
 }
 cases.forEach(([,a],i)=>nav.children[i].setAttribute('aria-pressed',active.size===a.length&&a.every(k=>active.has(k))))
 q('#count').textContent=count.toLocaleString('ko-KR')+'건'
 q('#stops').textContent=bus+'곳'
 q('#cards').textContent=cards+'장'
 const z=zones[index]
 q('#detail').innerHTML='<strong>'+z.name+'　·　'+z.count.toLocaleString('ko-KR')+'건</strong><br>'+z.note
}
function toggle(i){
 if(i!==0){if(active.has(i))active.delete(i);else active.add(i)}
 render(i)
}
for(const z of zones){
 const b=document.createElement('button')
 b.innerHTML='<i>'+(z.i===6?'–':z.i+1)+'</i><span>'+z.name+'<small>'+z.sub+'</small></span><em></em>'
 b.style.setProperty('--c',colors[z.i]);b.onclick=()=>toggle(z.i)
 choices.append(b)
 const label=q('[data-label="'+z.i+'"]')
 label.setAttribute('fill',colors[z.i])
}
q('svg').onclick=e=>{const item=e.target.closest('[data-area],[data-label],[data-dot]');if(item)toggle(Number(item.dataset.area??item.dataset.label??item.dataset.dot))}
for(const [text,list] of cases){
 const b=document.createElement('button')
 b.textContent=text;b.onclick=()=>{active=new Set(list);render(list[0]===0&&list.length===3?4:list.length===2?1:0)};nav.append(b)
}
render(0)
</script>
</body></html>`
writeFileSync(out+'/index.html',html)
console.log(zones.map(z=>[z.name,z.count,z.buses,z.cards]))
