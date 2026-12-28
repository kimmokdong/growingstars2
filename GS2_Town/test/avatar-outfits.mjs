import assert from 'node:assert/strict'
import fs from 'node:fs'
import { chromium } from 'playwright'

const dest='evidence/avatar-polish/outfits/'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const views=process.argv.length>2?process.argv.slice(2):['hair','apparel','field','poses','cards','catalog','lod','friends','editor']
const save=(id,png)=>fs.writeFileSync(dest+id+'.png',Buffer.from(png.split(',')[1],'base64'))
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[],metrics={browser:browser.version(),errors}
async function watch(p){
  // 독립 외형 검사 도중 다른 월드 파일 변경으로 Vite가 미리보기를 통째로 다시 읽지 않게 한다.
  await p.routeWebSocket(/[?&]token=/,()=>{})
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,940))}})
}
async function prepare(){
  // 미리보기에서 갱신된 게임과 같은 버전의 Three를 가져온다.
  const module=performance.getEntriesByType('resource').find(e=>/\/three(\.module)?\.js(\?|$)/.test(e.name))
  const T=await import(module.name)
  const {createAvatar,defaultLook}=await import('/src/avatar/index.ts')
  const {idle,cards}=await import('/src/avatar/options.ts')
  const {frame,sunlight,cardImage,boothStats}=await import('/src/avatar/portrait.ts')
  const {avatarAssets}=await import('/src/avatar/catalog.ts')
  const {chair}=await import('/src/avatar/set.ts')
  const board=document.querySelector('canvas'),ctx=board.getContext('2d')
  const g=new T.WebGLRenderer({antialias:true,alpha:true}),scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,10)
  sunlight(scene)
  const a={...defaultLook(1),hair:6,hairColor:2,top:4,topColor:4,bag:4,bagColor:0}
  const b={...defaultLook(),hair:7,hairColor:0,top:5,topColor:6,bag:4,bagColor:5}
  const c={...defaultLook(3),hair:5,top:4,topColor:1,bag:4,bagColor:3}
  const d={...defaultLook(2),hair:4,hairColor:1,top:5,topColor:2,bag:4,bagColor:4}
  const list=[a,b,c,d]
  function draw(look,{mode='studio',yaw=0,h=.735,span=1.62,pitch=.092,pose={},asset}={}){
    const actor=asset?null:createAvatar(look,{lite:mode==='lite',studio:mode==='studio'})
    const root=actor?actor.root:asset.create()
    root.rotation.y+=yaw
    if(actor)actor.pose({...idle,...pose})
    scene.add(root)
    frame(camera,span,h,pitch)
    g.render(scene,camera)
    const mesh=root.children[0]
    const sample={mode,calls:g.info.render.calls,triangles:g.info.render.triangles,bones:mesh.skeleton.bones.length,
      stored:mesh.geometry.index.count/3,textures:g.info.memory.textures,geometry:g.info.memory.geometries}
    if(pose.action==='sit'){
      const seat=chair()
      root.add(seat)
      g.render(scene,camera)
      root.remove(seat)
      seat.geometry.dispose()
      seat.material.dispose()
    }
    if(actor)actor.dispose()
    else root.userData.assetDispose()
    return sample
  }
  const table={
    hair:[4,403,[a,b].flatMap(look=>[0,-.691,1.57,2.883].map(yaw=>[look,{yaw,h:1.208,span:.736,pitch:.041}]))],
    apparel:[4,409,[a,b,c,d].flatMap(look=>[0,-.692,1.57,2.82].map(yaw=>[look,{yaw,h:.824,span:.875}]))],
    field:[4,410,[a,b,c,d].flatMap(look=>[0,Math.PI,Math.PI*.706,Math.PI*.356].map(yaw=>[look,{yaw,h:.796,span:.64}]))],
    poses:[4,359,[a,b,c,d].flatMap(look=>[['sit',0],['gather',.23],['happy',.474],['run',.186]].map(([action,phase],i)=>
      [look,{pitch:.394,yaw:[1.64,.694,-.63,2.606][i],h:i===1?1.05:.824,span:i===1?2.356:1.875,pose:{action,phase,move:1,time:.569}}]))],
    lod:[3,417,[a,b].flatMap(look=>[0,Math.PI].flatMap(yaw=>['studio','world','lite'].map(mode=>[look,{mode,yaw}])) )],
    catalog:[5,356,['hair-6','hair-7','top-4','top-5','bag-4'].map(id=>[a,{asset:avatarAssets.find(o=>o.id==='av-'+id)}])],
  }
  function start(cols,rows,pixel){
    board.width=cols*pixel;board.height=rows*pixel
    g.setSize(pixel,pixel,false)
  }
  function tile(i,cols,pixel,source){
    const x=i%cols*pixel,y=Math.floor(i/cols)*pixel
    const sky=ctx.createLinearGradient(0,y,0,y+pixel)
    sky.addColorStop(0,'#b9e9df');sky.addColorStop(1,'#f6f4d7')
    ctx.fillStyle=sky;ctx.fillRect(x,y,pixel,pixel)
    ctx.drawImage(source,x,y,pixel,pixel)
  }
  async function capture(id){
    const [cols,px,items]=table[id],stats=[]
    start(cols,Math.ceil(items.length/cols),px)
    for(const [i,[look,params]] of items.entries()){
      if(id==='catalog'&&!params.asset)throw Error('에셋 누락 '+i)
      stats.push(draw(look,params))
      tile(i,cols,px,g.domElement)
    }
    return {png:board.toDataURL(),stats,memory:{...g.info.memory}}
  }
  async function sheet(){
    start(5,4,277)
    for(const [i,look] of list.entries())for(const [j,key] of ['portrait','hair','top','bag','eyes'].entries()){
      const image=new Image()
      const png=cardImage(look,key)
      image.src=png
      await image.decode()
      tile(i*5+j,5,277,image)
      if(key==='portrait'){
        g.setSize(288,288,false)
        draw(look,{yaw:-.081,span:look.hair===6?.711:.614,h:1.202,pitch:.019})
        if(png!==g.domElement.toDataURL('image/png'))throw Error('학생증 불일치 '+i)
      }
    }
    return {png:board.toDataURL(),stats:boothStats(),catalog:avatarAssets.length,cards:[cards.hair.length,cards.top.length,cards.bag.length]}
  }
  function friends(){
    board.width=1366;board.height=768;g.setSize(board.width,board.height,false)
    const students=Array.from({length:24},(_,i)=>{
      const actor=createAvatar({...list[i%4],hairColor:i%8,topColor:(i*3)%8,bagColor:(i*5)%8},{lite:i!==0})
      const row=Math.floor(i/6)
      actor.root.position.set((i%6-2.5)*1.23+(row%2?.305:-.305),0,(row-1.5)*1.728)
      actor.root.rotation.y=.406*(i%3-1)+(i<12?Math.PI:0)
      scene.add(actor.root)
      return actor
    })
    frame(camera,5.424,.704,.732,1366/768)
    for(let k=0;k<20;k++){
      for(const [i,actor] of students.entries())actor.pose({...idle,action:i%3?'walk':'idle',move:1,time:i*.233+k/60,phase:(i*.183+k*.024)%1})
      g.render(scene,camera)
    }
    ctx.fillStyle='#dbeede';ctx.fillRect(0,0,1366,768);ctx.drawImage(g.domElement,0,0)
    const stats={drawCalls:g.info.render.calls,triangles:g.info.render.triangles,...g.info.memory}
    for(const a of students)a.dispose()
    g.render(scene,camera)
    return {png:board.toDataURL(),stats,memory:{...g.info.memory}}
  }
  window.outfits={capture,sheet,friends}
}
async function editor(width,height,touch=false){
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1})
  await watch(p)
  await p.goto(host+'/test/avatar-polish.html')
  await p.waitForFunction(()=>window.polish,null,{timeout:12000})
  await p.addStyleTag({content:"@font-face{font-family:Jua;src:url('/node_modules/@fontsource/jua/files/jua-korean-400-normal.woff2')}*{box-sizing:border-box}body{overflow:hidden}"})
  await p.evaluate(async()=>{
    const {openEditor,defaultLook}=await import('/src/avatar/index.ts')
    const host=document.createElement('main')
    document.body.appendChild(host)
    await document.fonts.load('18px Jua','내 모습 바꾸기')
    openEditor(host,{look:defaultLook(),step:'face',first:true,
      onApply:look=>window.result=look,onCancel:()=>window.result='cancelled'})
  })
  const hit=target=>touch?p.locator(target).tap():p.locator(target).click()
  const item=n=>'[data-act=item][data-id="'+n+'"]'
  const press=core=>p.keyboard.press(core)
  const ready=()=>p.waitForFunction(()=>document.querySelector('.gsav')?.dataset.ready==='yes'&&
    Array.from(document.querySelectorAll('.gsav-pick img')).every(e=>e.complete&&e.naturalWidth===288))
  const inspect=async (part,count,id)=>{
    await ready()
    const current=await p.locator('.gsav [data-act=item][aria-pressed=true]').getAttribute('data-id')
    if(current!==String(id))await p.screenshot({path:dest+'problem-'+part+'.png'})
    assert.equal(current,String(id),width+'px '+part+' 선택 '+current+' → '+id)
    const rows=await p.locator('.gsav-grid button').evaluateAll(btns=>btns.map(button=>{
      const label=button.querySelector('.gsav-label'),img=button.querySelector('img')
      return {text:label.textContent,clip:label.scrollWidth-label.clientWidth,img:img.clientHeight}
    }))
    assert.equal(rows.length,count)
    const clips=rows.filter(b=>b.clip>1||b.img<34)
    if(clips.length)console.log('편집기 표시 확인',width,part,clips)
    if(part==='bag')await p.waitForFunction(()=>Math.abs(Number(document.querySelector('.gsav-area').dataset.facing))>=179)
    else if(part==='top')await p.waitForTimeout(580)
    await p.screenshot({path:dest+'editor-'+width+'-'+part+'.png'})
    return {part,count,clips,smallestImagePx:Math.min(...rows.map(r=>r.img))}
  }
  const checked=[]
  // 키보드는 마지막 카드, 왼쪽 카드까지 이동한다. 태블릿은 실제 탭 동작으로 같은 항목을 고른다.
  if(touch){
    await hit('[data-tab=hair]');await ready();await hit(item(7))
  }else{
    await press('End')
    await p.locator(item(0)).focus()
    await press('End');await press('Enter')
    await p.waitForSelector(item(7)+'[aria-pressed=true]')
    await press('ArrowLeft');await press('Enter')
  }
  checked.push(await inspect('hair',8,touch?7:6))
  await hit('[data-act=next]')
  await ready()
  await hit(item(touch?5:4))
  await ready()
  await hit('[data-paint=topColor][data-id="'+(touch?2:4)+'"]')
  checked.push(await inspect('top',6,touch?5:4))
  await hit('[data-tab=bag]')
  await ready()
  await hit(item(4));await ready();await hit(item(3))
  assert.equal(await p.locator(item(3)).getAttribute('aria-pressed'),'true')
  await hit('[data-act=undo]')
  checked.push(await inspect('bag',5,4))
  await hit('[data-act=next]')
  const result=await p.evaluate(()=>window.result)
  assert.equal(result.hair,touch?7:6)
  assert.equal(result.top,touch?5:4)
  assert.equal(result.topColor,touch?2:4)
  assert.equal(result.bag,4)
  assert.equal(result.skin,1)
  assert.equal(await p.locator('.gsav').count(),0)
  await p.close()
  console.log('편집기',width,height,'선택·되돌리기·적용 통과')
  return {width,height,touch,checked,result}
}
try{
  const p=await browser.newPage({viewport:{width:1366,height:768}})
  await watch(p)
  await p.goto(host+'/test/avatar-polish.html')
  await p.waitForFunction(()=>window.polish,null,{timeout:12000})
  await p.evaluate(prepare)
  for(const id of views){
    assert.match(id,/^(hair|apparel|poses|field|lod|catalog|cards|friends|editor)$/)
    if(id==='editor')continue
    const {png,...data}=await p.evaluate(id=>id==='cards'?window.outfits.sheet():
       id==='friends'?window.outfits.friends():window.outfits.capture(id),id)
    save(id,png)
    metrics[id]=data
    if(id==='cards'){
      assert.deepEqual(data.cards,[8,6,5])
      assert.equal(data.stats.students,0)
      assert.equal(data.stats.geometry,0)
    }else{
      assert.deepEqual(data.memory,{geometries:0,textures:1})
      if(id==='friends')assert.equal(data.stats.drawCalls,24)
      else for(const row of data.stats){
        assert.equal(row.calls,1)
        assert.ok(row.bones<32)
        assert.ok(row.stored<({studio:54000,world:21500,lite:5400})[row.mode])
      }
    }
    console.log(id,Array.isArray(data.stats)?data.stats.length:data.stats)
  }
  await p.close()
  if(views.includes('editor')){
    metrics.ui=[]
    for(const s of [[1366,768,false],[1024,768,true],[768,1024,true],[800,600,true],[390,844,true],[360,740,true]]){
      metrics.ui.push(await editor(...s))
    }
    for(const row of metrics.ui)for(const check of row.checked)assert.deepEqual(check.clips,[])
  }
  assert.deepEqual(errors,[])
  if(!process.argv[2])fs.writeFileSync(dest+'measures.json',JSON.stringify(metrics,null,2)+'\n')
}finally{await browser.close()}
