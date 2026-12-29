import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises'
import {harness} from './driver.mjs'

const emit=process.argv.includes('--emit')
const h=await harness('catalog')
const dest=emit&&process.argv.includes('--stage')?'evidence/catalog-stage':'public/catalog'
const seen=[],missing=[],clean=[],byHash=new Map(),dupes=[]
const checksum=(bin)=>createHash('sha256').update(bin).digest('hex')
try{
  if(emit)await mkdir(dest,{recursive:true})
  const old=emit?[]:JSON.parse(await readFile(dest+'/index.json','utf8'))
  const p=await h.open('assets-lab','&audit=1')
  await p.waitForFunction(()=>window.__catalog?.ids)
  const ids=await p.evaluate(()=>window.__catalog.ids)
  assert.equal(ids.length,new Set(ids).size,'같은 ID가 두 번 포함되어 있습니다.')
  if(!emit)assert.deepEqual(ids,old.map(k=>k.id),'목록과 현재 모델이 다릅니다.')
  let n=0
  const start=Date.now()
  for(const id of ids){
    try{
      assert.match(id,/^[a-z0-9_-]+$/i)
      const {info,thumb,memory}=await p.evaluate(async id=>await window.__catalog.inspect(id),id)
      assert.ok(info.name&&info.id===id&&info.notes&&info.license&&info.group&&info.module)
      assert.ok(info.triangles>0&&info.materials>0&&info.visibleTriangles>0&&info.texels>=0&&info.size.every(Number.isFinite))
      assert.ok(info.calls>0&&info.calls<250&&info.triangles<1750000,'예상 비용을 벗어남 '+info.calls+' / '+info.triangles)
      assert.ok(info.footprint.every((px,i)=>px>18&&info.views[i]>0),'비어 있는 화면 '+JSON.stringify(info.footprint))
      assert.ok(info.pixels>40&&info.pixels<252*218,'썸네일 영상 영역 오류')
      assert.ok((await stat(info.module)).isFile())
      assert.ok(thumb.startsWith('data:image/webp;base64,'))
      const image=Buffer.from(thumb.split(',')[1],'base64')
      const hash=checksum(image)
      assert.ok(image.length>180,'썸네일 파일이 작습니다.')
      const outFile=dest+'/'+id+'.webp'
      if(emit)await writeFile(outFile,image)
      else{
        const baseline=old.find(s=>s.id===id)
        assert.equal(checksum(await readFile(outFile)),baseline.hash,'썸네일 무결성')
        assert.equal(info.triangles,baseline.triangles,'삼각형 수가 달라 다시 검수가 필요합니다.')
        assert.equal(info.name,baseline.name,'견본명이 바뀌었습니다.')
      }
      if(byHash.has(hash))dupes.push([id,byHash.get(hash)])
      else byHash.set(hash,id)
      seen.push({...info,hash,status:'실제 3D 모델 4방향 렌더 확인 · 배치 검토 가능'})
      if(memory.geometries||memory.textures>1)clean.push({id,...memory})
      if(++n%32===0)console.log('검수',n,'/',ids.length,((Date.now()-start)/1000).toFixed(1)+'초')
    }catch(e){missing.push({id,error:String(e.message)});console.error(id,e.message.slice(0,170))}
  }
  const costly=field=>[...seen].sort((x,y)=>y[field]-x[field]).slice(0,5).map(v=>[v.id,v[field]])
  const report={total:ids.length,loaded:seen.length,seconds:(Date.now()-start)/1000,duplicateThumbs:dupes,missing,
    calls:costly('calls'),triangles:costly('triangles'),textures:costly('textures'),retained:clean,
    projectedChecks:seen.length*4,glErrors:h.errors}
  console.log(JSON.stringify({...report,retained:clean.slice(0,2),missing:missing.slice(0,2)}))
  await h.save('report',report)
  assert.deepEqual(missing,[])
  assert.deepEqual(clean,[],'렌더러 공용 한 장 이외의 GPU 자원이 남았습니다.')
  assert.deepEqual(dupes,[],'서로 다른 견본의 썸네일이 같습니다.')
  assert.deepEqual(h.errors,[])
  if(emit)await writeFile(dest+'/index.json',JSON.stringify(seen,null,2)+'\n')
  if(!emit){
   const v=await h.open('assets-lab')
   const ready=async()=>v.waitForFunction(()=>document.querySelector('#c-state')?.classList.contains('verified')&&document.querySelector('#c-loading').hidden)
   await ready();await h.shot(v,'students',450)
   const layout=await v.locator('#c-list button').first().evaluate(el=>({
     height:el.getBoundingClientRect().height,overflow:el.scrollHeight-el.clientHeight,
     thumb:el.querySelector('figure').getBoundingClientRect().height}))
   assert.ok(layout.thumb>64&&layout.height>110&&layout.overflow<3,'도감 행 높이 '+JSON.stringify(layout))
   for(const [tab,query,name]of [[0,'미소','face'],[1,'책상','desk'],[2,'학교 현관','building'],[2,'P2','play'],[3,'구깃이','enemy'],[3,'수첩','insect'],[3,'책장 올빼미','owl'],[3,'별꼬리잉어','koi'],[4,'수족관','tank']]){
     await v.locator('[data-tab="'+tab+'"]').click()
     await v.locator('#c-search').fill(query)
     const first=v.locator('[data-asset]').first()
     await first.click();await ready()
     assert.equal(await first.getAttribute('aria-pressed'),'true')
     await h.shot(v,name,190)
     if(name==='desk'){
       await v.locator('#c-dim').click()
       await v.locator('#c-canvas').press('ArrowLeft')
       await v.locator('#c-info').evaluate(el=>el.scrollTop=el.scrollHeight)
       await h.shot(v,'desk-dim')
       await v.locator('#c-dim').click()
     }
   }
   await v.locator('[data-tab="2"]').click();await v.locator('#c-search').fill('P4')
   await ready();await v.locator('#c-rotate').click();await v.waitForTimeout(320)
   await v.locator('#c-rotate').click()
   for(const [width,height] of [[1366,768],[1024,768],[768,1024],[390,844]]){
     await v.setViewportSize({width,height})
     await h.shot(v,'map-'+width,260)
     assert.ok(await v.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight))
   }
   await v.locator('#c-full').click()
   await h.shot(v,'wide')
   await v.keyboard.press('Escape')
   assert.deepEqual(h.errors,[])
  }
}finally{await h.close()}
