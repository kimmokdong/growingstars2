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
  const {roofDetails,roofing,roofSite,clearRoof}=await load('roofscape')
  const {roofArea,roofPlan}=await load('roofKits')
  const {blockStyle,upperFront,windowLife}=await load('blockStyle')
  const {Wall}=await load('buildings')
  const {core,outer}=await getData()
  const {TownArt}=await load('art')
  const {recolorTree}=await load('seasons')
  const {BufferGeometry,Float32BufferAttribute}=await import('three')
  // 좁은 판, 넓은 판과 영문 혼합에서도 UV 비율과 중심을 확인한다.
  for(const [label,width] of [['호수공원 셔틀',2.6],['당근놀이터',5.8],['GS25',.53]]){
    const panels=[]
    const art={brush:()=>({panel:(...args)=>panels.push(args)}),letters:{uv:c=>{
      const w=/[0-9A-Z]/.test(c)?.43:.93
      return [[0,0],[w,0],[w,1],[0,1]]
    }}}
    TownArt.prototype.sign.call(art,label,0,1,0,width,.45)
    if(label==='당근놀이터'){
      const [,a]=panels
      assert.ok(Math.abs(a[0]-panels[0][0]-a[4]*(.93-9/57))<1e-8)
    }
    const left=panels[0][0]-panels[0][3]/2,right=panels.at(-1)[0]+panels.at(-1)[3]/2
    assert.ok(Math.abs(left+right)<1e-8&&right<=width/2+1e-8)
    for(const [,,,w,h,,,uv] of panels)assert.ok(Math.abs(w/h-uv[1][0])<1e-8&&h<=.45*57/47)
  }
  const tree=new BufferGeometry()
  const vertices=156
  tree.setAttribute('position',new Float32BufferAttribute(Array.from({length:vertices*3},(_,i)=>Math.sin(i)*.1),3))
  tree.setAttribute('color',new Float32BufferAttribute(Array.from({length:vertices*3},(_,i)=>i%3===0?.8:.04),3))
  tree.userData.fruit=[{start:0,center:[0,0,0],r:.1}]
  const snapshot=()=>['position','color'].map(name=>tree.getAttribute(name).array.slice())
  const ripe=snapshot()
  recolorTree(tree,'apple','spring')
  const flowers=snapshot()
  assert.ok(flowers[1][1]>.4)
  recolorTree(tree,'apple','summer')
  assert.notDeepEqual(snapshot(),ripe)
  recolorTree(tree,'apple','winter')
  assert.ok(snapshot()[0].every(n=>n===0))
  recolorTree(tree,'apple','autumn')
  assert.deepEqual(snapshot(),ripe)
  recolorTree(tree,'apple','spring')
  assert.deepEqual(snapshot(),flowers)
  tree.dispose()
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
  // 같은 구역의 옥상을 합쳐도 동별 가림 번호는 남고, 재입장해도 모양이 같다.
  const streams=[]
  const host={architecture:true,data:{boundary:true},walk:{},material:()=>undefined,
    defer:(_,stream)=>streams.push(stream)}
  for(const b of [same[0],{...same[0],id:same[1].id}])roofDetails(host,b,b.height,roofing(b),true)
  assert.equal(streams.length,1)
  const first=streams[0].create(),again=streams[0].create()
  const tags=m=>m.geometry.getAttribute('townLot').array
  assert.deepEqual(new Set(tags(first)),new Set([1,2]))
  assert.deepEqual(tags(first),tags(again))
  assert.deepEqual(first.geometry.getAttribute('position').array,again.geometry.getAttribute('position').array)
  for(const m of [first,again]){m.geometry.dispose();m.material.dispose()}
  host.cuts.dispose()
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
  // 중정과 외곽에서 설비까지의 거리를 확인한다.
  const large={...same[0],bounds:[0,0,82,60],xy:[[0,0],[82,0],[82,60],[0,60]],holes:[[[14,8],[48,8],[48,31],[14,31]]]}
  assert.equal(roofArea(large),82*60-34*23)
  const variants=new Set()
  for(let id=1;id<=4;id++){
    const block={...large,id}
    const plan=roofPlan(block,0,undefined,clearRoof)
    assert.ok(plan.length>8)
    assert.deepEqual(plan,roofPlan(block,0,undefined,clearRoof))
    assert.ok(plan.every(({x,z})=>clearRoof(block,x,z,2.98)))
    assert.ok(plan.some(q=>q.length>=8.5))
    for(const q of plan){
      const half=(q.length-4.25)/2
      for(let d=-half;d<=half;d+=4.25){
        assert.ok(clearRoof(block,q.x+d*Math.cos(q.yaw),q.z-d*Math.sin(q.yaw),3.05))
      }
    }
    variants.add(plan.map(q=>q.kind).join('/'))
  }
  assert.equal(variants.size,4)
  for(const b of buildings){
    if(b.base||b.height<3||roofArea(b)<120)continue
    const {positions,bounds}=drawRoof(b)
    assert.ok(bounds.max.y>b.height+.33,'설비가 없는 옥상 '+b.id)
    for(let i=0;i<positions.length;i+=3){
      const x=positions[i],z=positions[i+2]
      assert.ok(inside(b.xy,x,z)&&!b.holes?.some(h=>inside(h,x,z)),String(b.id))
    }
  }
  const p=new Paint(),w=new Wall({brush:()=>p},[0,0],[34,0])
  for(let i=0;i<11;i++)windowLife(w,same[0],1,i,0,.745,2.8)
  const props=p.pack()
  assert.ok(props.positions.length&&props.bounds.min.y>.4&&props.bounds.max.z<.9)
})
