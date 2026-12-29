import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

// 실제 저장 학급에서 읽는 지도와 브라우저용 모델을 렌더러 없이 조합한다.
test('동네 건축은 지도 경계와 동 번호를 유지하고, 시야별 표현은 같은 자리에 반복 생성한다',async t=>{
  globalThis.location={search:'?room=stars'}
  t.after(()=>{delete globalThis.location})
  t.mock.method(globalThis,'fetch',async path=>{
    assert.match(path,/^\/map\/[a-z]+\.json$/)
    return {ok:true,json:async()=>JSON.parse(readFileSync(new URL('../public'+path,import.meta.url),'utf8'))}
  })
  const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  const load=file=>vite.ssrLoadModule('/src/town/'+file+'.ts')
  const {getData,inside}=await load('map')
  const {Paint}=await load('paint')
  const {roofDetails,roofing,roofSite}=await load('roofscape')
  const {blockStyle,upperFront,windowLife}=await load('blockStyle')
  const {Wall}=await load('buildings')
  const {core,outer}=await getData()
  const buildings=[...outer.features,...core.features].filter(b=>b.layer==='building')
  const flats=buildings.filter(b=>b.kind==='apartments')
  const drawRoof=b=>{
    const p=new Paint()
    roofDetails({brush:()=>p},b,b.height,roofing(b),false)
    return p.pack()
  }
  const drawFront=(b,mode)=>{
    const p=new Paint()
    const w=new Wall({brush:()=>p},[0,0],[34,0])
    upperFront(w,b,0,10,b.height/b.levels*.95,b.height-.48,mode)
    return p.pack()
  }
  // 오름공원 인근의 같은 규격 네 동이 지붕과 창 모두에서 구별되어야 한다.
  const same=flats.filter(b=>b.id>=642102957&&b.id<=642102960)
  assert.equal(same.length,4)
  assert.deepEqual(new Set(same.map(b=>b.number)),new Set(['202','203','206','207']))
  const heights=new Set(),skins=new Set()
  for(const b of same){
    const saved=JSON.stringify(b)
    assert.ok(roofSite(b))
    const roof=drawRoof(b),shell=drawFront(b,'shell'),detail=drawFront(b,'detail')
    heights.add(roof.bounds.max.y.toFixed(2))
    skins.add(JSON.stringify(shell.positions))
    assert.deepEqual(roof.positions,drawRoof(b).positions)
    assert.deepEqual(shell.positions,drawFront(b,'shell').positions)
    assert.deepEqual(detail.positions,drawFront(b,'detail').positions)
    assert.ok(shell.bounds.min.y>=2.3&&detail.bounds.min.y>=2.3)
    assert.ok(detail.bounds.max.z>shell.bounds.max.z&&detail.bounds.max.z<=1.5)
    assert.ok(shell.index.length/3<110)
    assert.equal(saved,JSON.stringify(b))
  }
  assert.equal(heights.size,4)
  assert.equal(skins.size,4)
  let count=0
  for(const b of buildings){
    const style=blockStyle(b)
    if(!style.shop&&!style.home)continue
    const site=roofSite(b)
    if(!site)continue
    if(b.kind==='apartments')count++
    // 난간을 제외한 옥상 구조물의 모든 정점이 해당 동 안에 있다.
    const roof=drawRoof(b)
    for(let i=0;i<roof.positions.length;i+=3){
      const x=roof.positions[i],y=roof.positions[i+1],z=roof.positions[i+2]
      assert.ok(y>=b.height-.00001&&inside(b.xy,x,z)&&!b.holes?.some(h=>inside(h,x,z)),String(b.id))
    }
  }
  assert.ok(count>flats.length*.9)
  assert.ok(roofSite(buildings.find(b=>b.id===642080908)))
  const court={...same[0],xy:[[0,0],[20,0],[20,20],[0,20]],holes:[[[1,1],[19,1],[19,19],[1,19]]]}
  assert.equal(roofSite(court),undefined)
  const p=new Paint(),w=new Wall({brush:()=>p},[0,0],[34,0])
  for(let i=0;i<11;i++)windowLife(w,same[0],1,i,0,.745,2.8)
  const props=p.pack()
  assert.ok(props.positions.length&&props.bounds.min.y>.4&&props.bounds.max.z<.9)
})
