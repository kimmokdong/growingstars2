// 실제 근거리 상가 메시를 생성하고 멀어졌다 돌아온 뒤에도 중복이 없는지 확인한다.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFile,writeFile} from 'node:fs/promises'
const base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838),out='evidence/map-pilot/'
const browser=await chromium.launch({channel:'chrome'})
const p=await browser.newPage({viewport:{width:1366,height:768}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
try{
 await p.goto(base+'/pilot8')
 await p.evaluate(()=>localStorage.setItem('gs2.pilot8.game',JSON.stringify(review.snapshot())))
 await p.goto(base+'/town/preview.html?room=test&pilot=8')
 await p.waitForFunction(()=>window.frame,undefined,{timeout:60000})
 const legacy=JSON.parse(await readFile('src/town/retail.json','utf8'))
 const result=await p.evaluate(async legacy=>{
   const {inside,getData}=await import('/src/town/map.ts'),{features,boundary}=await getData()
   const tour=[],signs=()=>view.town.root.userData.hangingSigns
   let valid=0,added=0,kept=0
   for(const b of features){
     const [x,z,u,v]=b.bounds
     if(b.layer!=='building'||b.base||!inside(boundary,(x+u)/2,(z+v)/2))continue
     for(const f of (b.frontage||legacy[b.id])?.faces||[]){
       const a=b.xy[f.edge],d=b.xy[(f.edge+1)%b.xy.length],len=Math.hypot(d[0]-a[0],d[1]-a[1])
       const unit=b.plaza?.sides?.find(s=>s.edge===f.edge)??b.plaza
       const labels=[...f.stores.map(s=>s[0]),...(b.levels>1?(unit?.upstairs||f.upper?.map(s=>s[0])||[]):[])]
       if(!labels.length)continue
       const should=Math.abs(d[1]-a[1])/len>.9
       const pt={x:(a[0]+d[0])/2,z:(a[1]+d[1])/2}
       view.show(pt,12,48,0,false,valid+1)
       const pick=()=>signs().filter(s=>labels.includes(s.label)&&Math.hypot(s.x-pt.x,s.z-pt.z)<len*.5+1.7&&
        Math.abs((d[0]-a[0])*(s.z-a[1])-(d[1]-a[1])*(s.x-a[0]))/len<2.5)
       const before=pick()
       view.show(pt,12,48,45,false,valid+1.2)
       const ok=JSON.stringify(before)===JSON.stringify(pick())&&JSON.stringify(before.map(s=>s.label).sort())===JSON.stringify(should?labels.sort():[])
       tour.push({id:b.id,expected:should?labels.length:0,signs:before,ok})
       valid++
       if(should)added+=before.length
       else kept++
     }
   }
   const revisit=[]
   for(let i=0;i<3;i++){
     view.show({x:-787,z:-231},10,48,0,false,101+i)
     view.show({x:518,z:-521},10,48,0,false,101.5+i)
     revisit.push(signs().filter(s=>s.label==='고흐미술학원'&&Math.hypot(s.x-518,s.z+521)<12).length)
   }
   return {valid,kept,added,revisit,tour}
 },legacy)
 const failures=result.tour.filter(a=>!a.ok)
 console.log(result.valid,result.kept,result.added,result.revisit,failures.map(f=>[f.id,f.expected,f.signs.length]))
 for(const [key,x,z,a] of [
   ['shops-north',518.12,-521,0],['shops-angled',518.12,-521,45],['shops-cover',517,-521,0],['8-north',77.68,-73,0],
   ['mart-north',-787,-231,0],['shops-short',714.8,-586,0],['shops-legacy',85.68,205,0],
   ['stationwide-8',628,-567,45],['shopswide-8',518,-520,45],['martwide-8',-787,-231,45],['cinemawide-8',526,-565,45],['fountainwide-8',370,-1187,39],['lakewide-8',212,-1608,45]
 ]){
   const wide=key.includes('wide')
   await p.evaluate(([x,z,a,wide])=>view.show({x,z},wide?24:8.4,48,a,true,3.2,{x,z,streetCheck:true}),[x,z,a,wide])
   await p.screenshot({path:out+'full-'+key+'.jpg',quality:94})
 }
 await writeFile(out+'signs-test.json',JSON.stringify({...result,errors},null,2))
 assert.deepEqual(errors,[])
 assert.deepEqual(failures,[])
 assert.ok(result.added>0&&result.kept>0&&result.revisit.every(n=>n===1))
}finally{await browser.close()}
