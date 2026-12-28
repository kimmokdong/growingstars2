import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const folder=new URL('../evidence/town/',import.meta.url)
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.routeWebSocket(url=>url.host===new URL(host).host,()=>{})
  await page.goto(host+'/town/preview.html?room=neighbor')
  await page.waitForFunction(()=>window.frame,undefined,{timeout:45000})
  const read=async name=>JSON.parse(await readFile(new URL(name+'.json',folder),'utf8'))
  const [school,walk]=await Promise.all([read('walking'),read('walking900')])
  const routes=Object.fromEntries(walk.recommended.map(r=>[r.to,r.points]))
  for(const r of school.reports)if(r.from==='entrance')routes[r.to]=r.raw.map(v=>[v.x,v.z])
  const {atlas,scales,probes,regions}=await page.evaluate(async routes=>{
    const {drawMap,landmarks,getData}=await import('/src/town/map.ts')
    await getData()
    const c=document.createElement('canvas')
    const ctx=c.getContext('2d',{willReadFrequently:true})
    const scales=[56,300,1900]
    const probes=[]
    c.width=c.height=360
    for(const point of landmarks){
      const rows=[]
      for(const meters of scales){
        drawMap(ctx,point,c.width,meters)
        if(!ctx.getTransform().isIdentity)throw Error('지도 위치가 초기화되지 않음')
        const pixels=new Uint32Array(ctx.getImageData(0,0,360,360).data.buffer)
        const colors=new Set()
        for(let i=0;i<pixels.length;i+=5)colors.add(pixels[i])
        rows.push(colors.size)
      }
      probes.push({id:point.id,colors:rows})
    }
    // 확대할 때 전체 지도 한 장을 늘리면 횡단선과 점선이 뭉개져 해당 범위를 다시 그린다.
    const regions={}
    c.width=c.height=800
    const byId=id=>landmarks.find(p=>p.id===id)
    for(const [id,path] of Object.entries(routes)){
      const p=byId(id),a=byId('entrance')
      const pts=[...path,[p.x,p.z]]
      if(!p.stop)pts.unshift([a.x,a.z])
      const x=pts.map(q=>q[0]),z=pts.map(q=>q[1])
      const lo=Math.min(...x),top=Math.min(...z),hi=Math.max(...x),bottom=Math.max(...z)
      const side=Math.max(108,Math.max(hi-lo,bottom-top)*1.28)
      const cx=(hi+lo)/2,cz=(top+bottom)/2
      drawMap(ctx,{x:cx,z:cz},800,side)
      regions[id]={viewBox:[cx-side/2,cz-side/2,side,side],png:c.toDataURL().split(',')[1]}
    }
    c.width=c.height=1900
    drawMap(ctx,{x:0,z:0},1900,1900)
    ctx.fillStyle='#fffdef';ctx.fillRect(1245,1840,646,48)
    ctx.fillStyle='#25444d';ctx.font='20px "Malgun Gothic"';ctx.textAlign='right'
    ctx.fillText('© OpenStreetMap contributors · ODbL  |  게임에서 그린 가상 지도',1870,1870)
    return {atlas:c.toDataURL().split(',')[1],scales,probes,regions}
  },routes)
  await mkdir(new URL('atlas/',folder),{recursive:true})
  for(const [id,area]of Object.entries(regions)){
    await writeFile(new URL('atlas/'+id+'.png',folder),Buffer.from(area.png,'base64'))
    delete area.png
  }
  assert.equal(Object.keys(regions).length,22)
  await writeFile(new URL('atlas.png',folder),Buffer.from(atlas,'base64'))
  const failed=probes.filter(row=>row.colors.some(c=>c<2))
  await writeFile(new URL('atlas-check.json',folder),JSON.stringify({browser:browser.version(),scales,probes,regions,failed,errors},null,2)+'\n')
  assert.deepEqual(failed,[])
  assert.equal(probes.length,30)
  assert.deepEqual(errors,[])
  console.log('게임용 지도 30개 중심점 × 축척 3종, 호출 후 좌표계 복원, 빈 화면 여부 확인')
}finally{await browser.close()}
