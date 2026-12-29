// 교사용 정적 사본만 생성한다. 서버나 운영 DB에 검수 답안을 전송하지 않는다.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {applyPilot} from '../src/town/mapPatch.ts'
import {expandArea} from '../src/town/pilotDistrict.ts'
import {inside} from '../src/town/map.ts'
import {districtCrossings} from '../src/town/crossings.ts'

const dir='evidence/map-pilot/',text=p=>readFileSync(p,'utf8'),read=p=>JSON.parse(text(p))
const core=read('public/map/town.json'),outer=read('public/map/outer.json')
const records=read(dir+'audit.json').buildings,ref=read(dir+'world-review.json')
const audit=new Map(records.map(b=>[b.id,b])),sources=new Map(ref.sources.map(b=>[b.id,b]))
const legacy=read('src/town/retail.json')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage()
 await p.goto(pathToFileURL(resolve(dir+'editor.html')).href)
 const packet=await p.evaluate(()=>review.snapshot())
 applyPilot(core,packet)
 writeFileSync(dir+'review-packet.json',JSON.stringify(packet))
}finally{await browser.close()}
expandArea(core,read(dir+'world.json'),outer)
const features=core.features.concat(outer.features),boundary=core.boundary
const rows=[]
for(const b of features){
 const [x,z,u,v]=b.bounds
 if(b.layer!=='building'||!inside(boundary,(x+u)/2,(z+v)/2))continue
 const teacherId=ref.refs[b.id]||null,record=audit.get(teacherId)
 const causes=[]
 if(!record&&!b.base)causes.push('게임 윤곽과 일치하는 교사 도형 미확정')
 if(record?.state==='검토 필요'&&record.score>=5)causes.push(...record.cause)
 const shops=[]
 if(b.plaza){
   for(const [label] of b.plaza.shops)shops.push({label,floor:'1층'})
   if(b.levels>=2)for(const label of b.plaza.upstairs)shops.push({label,floor:'위층'})
 }else if(b.id===642080908){
   const ordered=[...b.frontage.faces[0].stores].sort((a,b)=>Number(a[1]==='academy')-Number(b[1]==='academy'))
   ordered.forEach(([label],i)=>shops.push({label,floor:i<2?'1층':'2층'}))
 }else for(const f of legacy[b.id]?.faces||[]){
   for(const [label] of f.stores)shops.push({label,floor:'1층'})
   for(const [label] of f.upper||[])shops.push({label,floor:'위층'})
 }
 const name=b.plaza?.title||b.name||legacy[b.id]?.title||record?.name||''
 const shopSite=!!shops.length||!!b.plaza||['commercial','retail','office'].includes(b.kind)
 rows.push({key:teacherId?'map/'+teacherId:'osm/'+b.id,teacherId,id:b.id,name,
  xy:b.xy,holes:b.holes,kind:b.kind,number:b.number,levels:b.levels,base:b.base,
  address:b.plaza?.address||record?.address||'',causes,score:record?.score,shops,shopSite})
}
// 보류는 게임 건물과 독립된 교사 후보로 남긴다. 번호나 상호가 유사해도 자동 병합하지 않는다.
for(const [teacherId,name,address,reason] of ref.held){
 const b=sources.get(teacherId),r=audit.get(teacherId)
 rows.push({key:'hold/'+teacherId,teacherId,id:null,held:true,name,address,xy:b.xy,holes:b.holes,
  kind:b.kind,number:b.number,causes:[reason,...(r?.cause||[])],score:r?.score,shops:[]})
}
// 사용자가 본 도형에만 결정을 적용한다. 원본 대조 이력과 게임 충돌 도형은 유지한다.
const batch=read('mapping/site-review-20261228.json')
const decisions=new Map(batch.decisions.map(d=>[d.key,d]))
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
let excluded=0
for(let i=rows.length-1;i>=0;i--){
 const b=rows[i],d=decisions.get(b.key)
 if(!d||!same(b.xy,d.xy)||!same(b.holes,d.holes))continue
 if(b.held&&d.excluded){rows.splice(i,1);excluded++;continue}
 if(d.location==='있음')b.confirmed=true
 if(b.shopSite&&d.business==='영업 중'&&same(b.shops,d.shops))b.operating=true
}
if(new Set(rows.map(r=>r.key)).size!==rows.length)throw Error('건물 식별자가 중복됩니다.')
const roads=new Set(features.filter(f=>f.layer==='road'&&!f.tunnel).map(f=>f.id))
const crossings=districtCrossings.filter(c=>roads.has(c.road)).map(({a,b})=>[a,b])
const paths=features.filter(b=>['water','lake','road','rail','park','campus','path','playground'].includes(b.layer)&&!b.tunnel)
 .map(b=>({layer:b.layer,width:b.width,xy:b.xy,holes:b.holes,bridge:b.bridge}))
const payload={batch:{date:batch.date,source:batch.source,excluded},rows,boundary,paths,crossings,port:Number(process.env.GS2_PORT)||5838}
const html=text('mapping/game-review.html').replace('__REVIEW__',()=>JSON.stringify(payload).replaceAll('<','\\u003c'))
for(const path of [dir+'check.html','../그로잉스타즈2_인게임검수.html'])writeFileSync(path,html)
console.log({game:rows.filter(b=>!b.held).length,held:ref.held.length,excluded,confirmed:rows.filter(b=>b.confirmed).length,check:rows.filter(b=>!b.held&&!b.confirmed&&b.causes.length).length,
 signs:rows.flatMap(b=>b.shops).length,operating:rows.filter(b=>b.operating).length,sites:rows.filter(b=>b.shopSite).length,missing:rows.filter(b=>b.shopSite&&!b.shops.length).length})
