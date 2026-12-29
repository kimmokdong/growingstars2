// GS2_Town에서 node tools/teacher-district-map.mjs 실행. 권역과 상태는 교사용 화면에서 따로 그린다.
// opening-map과 같은 저장 학급의 실제 지형을 사용하되 브라우저에는 작은 바탕 그림 한 장만 보낸다.
import {readFileSync,writeFileSync} from 'node:fs'
globalThis.location={search:'?room=stars'}
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(readFileSync('public'+url,'utf8'))})
const {getData}=await import('../src/town/map.ts')
const {features}=await getData()
const groups=[]
function draw(layer,fill,stroke,size=0,extra=''){
 const paths=new Map()
 for(const f of features){
  if(f.layer!==layer||f.xy.length<2)continue
  const width=size||Math.max(5,Math.round(f.width||0))
  const points=f.xy.map(([x,y])=>Math.round(x)+','+Math.round(y))
  const d='M'+points.join(' ')+(f.closed?'Z':'')
  const key='fill="'+(f.closed?fill:'none')+'" stroke="'+stroke+'" stroke-width="'+width+'"'
  if(!paths.has(key))paths.set(key,[])
  paths.get(key).push(d)
 }
 for(const [style,parts] of paths)groups.push('<path '+style+' '+extra+' d="'+parts.join('')+'"/>')
}
draw('park','#b6d5a0','#a8c490',3)
draw('green','#c4d9a7','none')
draw('campus','#ffe1a3','#eebd7b',3)
draw('pitch','#c5d6a2','#f9ffea',4)
draw('playground','#f2bf90','none')
draw('path','none','#fffcef',4)
draw('building','#ccbdab','#b9af9e',1.8)
draw('road','none','#d3c5b0')
draw('road','none','#fffdf5',7)
draw('rail','none','#8a8a80',8)
draw('rail','none','#fffef0',4,'stroke-dasharray="7 16"')
draw('water','#71bdd3','#76becd')
draw('lake','url(#water)','#6aafbb',5)
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1030 -1930 2240 2520" stroke-linejoin="round" stroke-linecap="round">
<title>운정초 주변 지도 · © OpenStreetMap contributors</title>
<defs><linearGradient id="water" x1="0" y1="0" x2="0.6" y2="1"><stop stop-color="#6bb9cf"/><stop offset="1" stop-color="#99d9de"/></linearGradient></defs>
<rect x="-1030" y="-1930" width="2240" height="2520" fill="#fff5d9"/>
${groups.join('\n')}
</svg>
`
writeFileSync('public/map/teacher-districts.svg',svg)
