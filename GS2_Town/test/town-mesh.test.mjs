import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {Color,Group,Matrix4,OrthographicCamera} from 'three'

function drain(it){
  let yields=0,s=it.next()
  while(!s.done){yields++;s=it.next()}
  return {value:s.value,yields}
}

test('마을 표면과 고정 그림자의 메모리 및 분할 처리',async t=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  const load=file=>vite.ssrLoadModule('/src/town/'+file+'.ts')
  const {Paint}=await load('paint')
  const {FixedShadows}=await load('shadows')
  const {enableTerrain,riseAt}=await load('terrain')
  const {followTerrain,terrainPatches}=await load('terrainMesh')

  await t.test('시야 밖 건축물은 치수만 저장하고 재방문 때 색·문양·건물 번호까지 동일하게 복원한다',async()=>{
    const {SurfacePlan}=await load('surfacePlan')
    const draw=p=>{
      const light=0xffe9cf,dark=0x443927,uv=[[.25,.25],[.5,.25],[.5,.5],[.25,.5]]
      p.lot(19);p.lot(19)
      p.floor(-372,.001,-1070,4,6,light,.7,uv)
      p.panel(-371,1,-1068,5,2,.8,dark,uv)
      p.box(-371,3,-1068,3,6,8,light,.33,dark)
      p.sides([[-370,-1068],[-368,-1068],[-370,-1066]],1,9,light,dark)
      p.beam([-370,0,-1068],[-371,4,-1067],.4,.7,dark)
      p.lot(0)
      p.rod([-369,0,-1068],[-368,5,-1069],.4,dark,9,.24,false)
      p.disk(-369,0,-1068,3,2,light,7,-.68)
      p.lot(75)
      p.ellipsoid(-365,1,-1065,2,3,4,dark,7,5,.53)
    }
    for(const textured of [false,true]){
      const paint=new Paint(1.5,textured),plan=new SurfacePlan(1.5,textured)
      draw(paint);draw(plan)
      const original=paint.pack(),build=plan.finish()
      assert.ok(plan.bounds.clone().expandByScalar(.001).containsBox(original.bounds))
      assert.deepEqual(build(),original)
      const rebuilt=build()
      assert.deepEqual(rebuilt,original)
      assert.notEqual(rebuilt.positions.buffer,original.positions.buffer)
    }
  })

  await t.test('같은 자리의 북쪽·쿼터뷰·화면 비율 전환, 전망 확대, 셔틀 왕복과 검수 시야에 맞춰 건물을 생성·해제한다',async t=>{
    const {TownArt}=await load('art')
    const {northView,quarterView}=await load('compass')
    const old=globalThis.window
    globalThis.window={innerWidth:1366,innerHeight:768}
    t.after(()=>{if(old===undefined)delete globalThis.window;else globalThis.window=old})
    const art=new TownArt({boundary:[],features:[]},{})
    const row=(x,z)=>art.brush(x,z,'building').box(x,1,z,.4,2,.4,0x567890)
    row(10,-5);row(0,0);row(62,0);row(-307,-998)
    art.bake()
    drain(art.indexRegions())
    assert.equal(art.root.children.length,0)
    const show=(x,z,view=northView)=>{
      art.tick(0,{x,z},view)
      return art.root.children.map(m=>Math.round(m.geometry.boundingBox.min.x+.2)||0).sort((a,b)=>a-b)
    }
    assert.deepEqual(show(0,0),[0])
    const first=art.root.children[0]
    let released=0
    first.geometry.addEventListener('dispose',()=>released++)
    window.innerWidth=1900
    assert.deepEqual(show(0,0),[0,10])
    window.innerWidth=1366
    assert.deepEqual(show(0,0,quarterView),[0,10])
    art.setRange(4)
    assert.deepEqual(show(0,0),[0,10,62])
    art.setRange(1)
    assert.deepEqual(show(-307,-998),[-307])
    assert.equal(released,1)
    const camera=new OrthographicCamera(-3,3,3,-3,.1,60)
    camera.position.set(62,20,0);camera.lookAt(62,0,0)
    art.setRange(1,camera)
    assert.deepEqual(show(-307,-998),[62])
    art.setRange(1)
    assert.deepEqual(show(0,0),[0])
    assert.notEqual(art.root.children[0],first)
    assert.deepEqual(art.root.children[0].geometry.attributes.position.array,first.geometry.attributes.position.array)
    art.dispose()
    assert.equal(art.root.children.length,0)
  })

  await t.test('떨어진 그늘은 인접한 64m 구역만 펼치고 퇴장 때 텍스처와 재질을 해제한다',()=>{
    const shadow=new FixedShadows(true),source=new Paint(),pages=[]
    source.box(0,1,0,4,2,4,0xffffff)
    const geo=source.build()
    const locations=Array.from({length:32},(_,i)=>new Matrix4().setPosition(i*16+8,0,4+Math.floor(i/4)))
    drain(shadow.instances(geo,locations))
    drain(shadow.finish({root:new Group(),defer:(bounds,stream)=>pages.push({bounds,stream})}))
    assert.equal(pages.length,8)
    for(const [i,{bounds,stream}] of pages.entries()){
      assert.equal(bounds.min.x,i*64)
      assert.equal(bounds.max.x,(i+1)*64)
      const mesh=stream.create(),mat=mesh.material,map=mat.uniforms.mask.value
      assert.equal(map.image.width,4*82)
      // 각 구획의 그림자를 남쪽으로 1m씩 옮겼다. 공용 작업 배열의 마지막 값만 남아서는 안 된다.
      const center=(4+i)*5+1
      assert.equal(map.image.data[center*map.image.width+41],255)
      assert.equal(map.image.data[(center+13)*map.image.width+41],0)
      assert.ok(map.image.data.includes(255))
      assert.ok(map.image.data.some(n=>n>0&&n<255))
      let released=0
      for(const obj of [mat,map])obj.addEventListener('dispose',()=>released++)
      stream.release(mesh);mesh.geometry.dispose()
      assert.equal(released,2)
      const again=stream.create()
      assert.deepEqual(again.material.uniforms.mask.value.image.data,map.image.data)
      stream.release(again);again.geometry.dispose()
    }
    geo.dispose()
  })

  await t.test('16비트 경계를 넘어도 건물 번호·색·UV·순서가 유지되고 다시 그릴 때 이전 버퍼를 덮지 않는다',()=>{
    const p=new Paint(2,true),white=0xffffff,brick=0xc37a51
    p.lot(17)
    for(let i=0;i<16383;i++)p.floor(i,1,0,.8,1,white)
    p.lot(42)
    p.quad([0,0,0],[0,0,1],[1,0,1],[1,0,0],brick,undefined,[brick,white,white,brick])
    const packed=p.pack(),color=new Color(brick)
    assert.ok(packed.index instanceof Uint32Array)
    assert.deepEqual([...packed.index.slice(-6)],[65532,65533,65534,65532,65534,65535])
    assert.deepEqual([...packed.lots.slice(-5)],[17,42,42,42,42])
    assert.deepEqual([...packed.colors.slice(-3)],color.toArray().map(x=>Math.round(x*65535)))
    assert.deepEqual([...packed.normals.slice(-3)],[0,127,0])
    assert.deepEqual([...packed.uv.slice(-4)],[.5,-.5,.5,-0])
    assert.equal(packed.positions.buffer,packed.uv.buffer)
    assert.equal(packed.index.buffer.byteLength,packed.positions.byteLength+packed.uv.byteLength+
      packed.normals.byteLength+packed.colors.byteLength+packed.index.byteLength)
    assert.equal(p.length,0)
    p.floor(-99,0,0,3,1,white)
    assert.ok(p.pack().index instanceof Uint16Array)
    assert.equal(packed.positions.at(-3),1)
  })

  await t.test('인스턴스 투영 도중 양보하고 동·서 타일의 여백 픽셀을 가장자리와 일치시킨다',()=>{
    const source=new Paint(),shadow=new FixedShadows(true)
    source.box(0,1,0,3,2,2,0xffffff)
    const box=source.build()
    const matrices=Array.from({length:421},()=>new Matrix4().setPosition(16,0,8))
    assert.ok(drain(shadow.instances(box,matrices)).yields>0)
    const art={root:new Group(),disposeCallbacks:[]}
    drain(shadow.finish(art))
    const [mesh]=art.root.children
    const {width,height,data}=mesh.material.uniforms.mask.value.image
    assert.equal(height,82)
    assert.ok(data.some(v=>v===255))
    for(let y=0;y<height;y++){
      const edge=y*width+81
      assert.equal(data[edge],data[edge-1])
      assert.equal(data[edge+1],data[edge+2])
    }
    for(const free of art.disposeCallbacks)free()
    box.dispose();mesh.material.dispose();mesh.geometry.dispose()
  })

  await t.test('한 장의 긴 면도 절단 도중 양보하고 나뉜 구역의 경계까지 높이·UV·법선을 보존한다',()=>{
    const columns=48,rows=48,step=4
    const samples=Array.from({length:columns*rows},(_,i)=>[i,12+(i%columns)*7+Math.floor(i/columns)*11])
    enableTerrain({columns,rows,west:0,north:0,step,samples})
    const p=new Paint(4,true)
    p.floor(90,0,90,160,160,0xffffff)
    const {value:raised,yields}=drain(followTerrain(p.pack()))
    assert.ok(yields>1)
    const {value:parts}=drain(terrainPatches(raised))
    assert.ok(parts.length>=4)
    assert.equal(parts.reduce((sum,q)=>sum+q.index.length,0),raised.index.length)
    for(const q of parts){
      for(let i=0;i<q.positions.length;i+=3){
        const x=q.positions[i],z=q.positions[i+2]
        assert.ok(Math.abs(q.positions[i+1]-riseAt(x,z))<.0001)
        assert.equal(q.uv[i/3*2],x/4)
        assert.equal(q.uv[i/3*2+1],-z/4)
        assert.ok(q.normals[i]<0&&q.normals[i+1]>120&&q.normals[i+2]<0)
      }
    }
  })
})
