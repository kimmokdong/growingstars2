import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {plazas} from '../src/town/pilotDistrict.ts'

test('상가 차양은 업종별 단면과 재질을 유지하고 간판과 진열창을 가리지 않는다',async t=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  const load=file=>vite.ssrLoadModule('/src/town/'+file+'.ts')
  const {Wall}=await load('buildings')
  const {Paint}=await load('paint')
  const {shopCanopy}=await load('shopCanopy')
  const {storefront}=await load('shopfront')
  const sample=(kind,style,top,width,variant,detail)=>{
    const paint=new Paint(),w=new Wall({brush:()=>paint},[-width/2,0],[width/2,0])
    const featured=kind==='nail'||kind==='tailor'
    shopCanopy(w,0,top,width,kind,0xc5677d,style,variant,detail,featured)
    return paint.pack()
  }

  // 정문 상가의 실제 점포 목록과 건물 번호를 사용한다.
  const plaza=plazas[1182992142],before=structuredClone(plaza)
  const corners=plaza.sides.slice(0,2).map(({shops:[[label,kind]]})=>{
    const paint=new Paint(),signs=[]
    const wall=new Wall({brush:()=>paint,sign:name=>signs.push(name),shadow:()=>{}},[-4,0],[4,0])
    storefront(wall,0,7.86,3.55,label,kind,1182992142,true,true)
    assert.deepEqual([...new Set(signs)],[label])
    const {bounds}=paint.pack()
    assert.ok(bounds.min.x>=-4&&bounds.max.x<=4&&bounds.min.z>=0&&bounds.max.z<1)
    return sample(kind,1,2.64,6,1182992142,true)
  })
  assert.deepEqual(plaza,before)
  assert.notDeepEqual(corners[0].positions,corners[1].positions)
  assert.notDeepEqual(corners[0].colors,corners[1].colors)
  assert.deepEqual(corners[0].positions,sample('nail',1,2.64,6,1182992142,true).positions)
  assert.ok(corners[1].bounds.max.z>corners[0].bounds.max.z)

  const kinds={nail:1,salon:1,cafe:0,book:0,tailor:0,pharmacy:3,market:2,bakery:1,unmanned:3}
  for(const [kind,style] of Object.entries(kinds))for(const detail of [true,false]){
    for(const [width,y] of [[2.42,2.098],[6.4,2.64],[8.29,3.17]]){
      const {positions,bounds,index}=sample(kind,style,y,width,14,detail)
      assert.ok(index.length/3<=(detail?360:60),kind+' '+index.length/3)
      assert.ok(bounds.min.x>=-width/2-.001&&bounds.max.x<=width/2+.001)
      assert.ok(bounds.min.z>=.2&&bounds.max.z<=.9&&bounds.max.y<y+.02)
      // 48도 시점에서 차양 끝의 투영이 진열품 높이보다 위에 있어야 한다.
      const min=kind==='nail'||kind==='tailor'?1.51:1.39
      for(let i=0;i<positions.length;i+=3){
        const visible=positions[i+1]-(positions[i+2]-.193)*Math.tan(48*Math.PI/180)
        assert.ok(visible>=min,kind+' '+visible)
      }
    }
  }
})
