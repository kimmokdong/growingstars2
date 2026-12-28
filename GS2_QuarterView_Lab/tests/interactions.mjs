import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'

function probe(page,out) {
  const state=()=>page.evaluate(()=>window.gs.state())
  const step=async(time=0)=>page.evaluate(t=>{window.gs.step(t);return window.gs.state()},time)
  const key=async(code,time=0)=>{await page.keyboard.press(code);return step(time)}
  const hold=async(codes,time=0)=>{
    for (const code of codes)await page.keyboard.down(code)
    const snap=await step(time)
    for (const code of [...codes].reverse())await page.keyboard.up(code)
    return snap
  }
  const shot=async(name)=>{
    const png=await page.screenshot({path:out+'/'+name+'.png'})
    // WebGL 캔버스가 비워져 HUD만 남은 프레임이 저장되는 것도 실패로 판정한다.
    const scenery=await page.evaluate(async src=>{
      const img=new Image()
      img.src='data:image/png;base64,'+src
      await img.decode()
      const c=document.createElement('canvas')
      c.width=64;c.height=32
      const ctx=c.getContext('2d')
      ctx.drawImage(img,0,0,64,32)
      const pixels=new Uint32Array(ctx.getImageData(8,8,48,16).data.buffer)
      return new Set(pixels).size
    },png.toString('base64'))
    assert.ok(scenery>180,name+' 배경색 다양성 부족 '+scenery)
  }
  return {step,key,hold,shot,state}
}

function rngStats(s) {
  const { actor,visible,...other } = s
  const {stats,style,manual,paused,...rest}=other
  return rest
}
export async function run({out,open,save,facts,errors,external,args}) {
  const page=await open()
  const {state,key,step,hold,shot} = probe(page,out)
  const sha256=createHash('sha256').update(await readFile('그로잉스타즈2.html')).digest('hex')
  const summary={facts,sha256,tests:[],measurements:{},screens:[]}
  const ok=(name,val=true)=>{assert.ok(val,name);summary.tests.push(name);console.log('통과',name)}
  const snap=async(name)=>{await shot(name);summary.screens.push(name+'.png')}
  const approximately=(a,b,t=.001)=>Math.abs(a-b)<t
  const initial=await step()
  console.log('첫 프레임',initial.stats)
  ok('첫 위치와 직교 카메라 발 중심',initial.style==='B' && initial.actors.length===5 && approximately(initial.feet.x,640) && approximately(initial.feet.y,439.2))
  summary.measurements.feet=initial.feet
  const paused=await key('p')
  const partial=await page.evaluate(()=>{
    const s=gs.stage, start=s.design.root
    // 분할 조립 중에 A를 누르는 상황과 완전히 준비된 C를 누르는 상황을 한 번씩 만든다.
    let count=0
    const partial=s.prepare('A',0)
    while(!s.prepare('C',0) && count<200)count++
    return {partial,count,original:s.design.root===start,styles:[...s.designs.keys()].join('')}
  })
  ok('분할 준비 중에도 B 장면 유지, A 일부 준비, C 완성',partial.original && !partial.partial && partial.count>24 && partial.count<200 && partial.styles==='BC')
  const variants=[]
  const proportions=summary.measurements.proportions={}
  for(const [keyCode,style] of [['1','A'],['2','B'],['3','C']]) {
    const s=await key(keyCode,1.4)
    assert.deepEqual(rngStats(s),rngStats(paused))
    assert.equal(s.style,style)
    const col=await page.evaluate(()=>window.gs.stage.design.obstacles)
    if (variants.length) assert.deepEqual(col,variants[0])
    variants.push(col)
    // 같은 카메라에서 실제 스키닝된 정점의 범위로 키와 화면 전신 높이를 측정한다.
    const size=await page.evaluate(()=>{
      const {stage}=window.gs
      const mesh=stage.design.pupils[0].root.children[0]
      const {position,skinIndex}=mesh.geometry.attributes
      const v=stage.focus.clone()
      let low=Infinity, high=-Infinity, crown=-Infinity, chin=Infinity, top=-Infinity, bottom=Infinity
      for(let i=0;i<position.count;i++){
        mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
        high=Math.max(high,v.y)
        low=Math.min(low,v.y)
        if(mesh.skeleton.bones[skinIndex.getX(i)].name==='머리'){
          crown=Math.max(crown,v.y)
          chin=Math.min(chin,v.y)
        }
        v.project(stage.camera)
        top=Math.max(top,v.y)
        bottom=Math.min(bottom,v.y)
      }
      const height=high-stage.design.pupils[0].root.position.y
      return {height,lowestPoint:low,head:crown-chin,ratio:height/(crown-chin),screenPercent:(top-bottom)*50}
    })
    proportions[style]=size
    ok(style+' 주인공 전신 높이, 등신, 화면 높이의 13~16% 충족',Math.abs(size.height-1.45)<.015 && Math.abs(size.ratio-({A:3,B:4,C:5.5})[style])<.12 && size.screenPercent>=13 && size.screenPercent<=16)
    await snap(style)
  }
  ok('일시정지 중 3개 화풍의 영웅·NPC·적·카메라·충돌·시각 동일')
  for (const [pose,codes,duration,settle] of [['Face',['s'],.315,.43],['Run',['s','d'],.185,0]]) {
    await key('r')
    await key('p')
    await hold(codes,duration)
    await step(settle)
    const ref=await key('p')
    for(const [code,style] of [['1','A'],['2','B'],['3','C']]){
      const v=await key(code,.5)
      assert.deepEqual(rngStats(v),rngStats(ref))
      assert.equal(v.style,style)
      await snap(style+'-'+pose)
    }
    ok((pose==='Face'?'정면 대기':'오른쪽 아래로 달리기')+' 중 같은 시점의 세 가지 캐릭터 비교',ref.player.action===(pose==='Face'?'idle':'run'))
  }
  await key('r')
  await key('2')
  const crowd=await key('n')
  ok('24명 화면 내 배치',crowd.stats.visible===24)
  summary.measurements.crowd = await page.evaluate(()=>{
    const gs=window.gs
    const a=gs.game.actors()
    const bounds=['#profile','#actions','#minimap'].map(s=>document.querySelector(s).getBoundingClientRect())
    return a.map((p,i)=>{
      const pos=gs.stage.project(p.x,1.23+gs.groundY(p.x,p.z),p.z)
      const foot=gs.stage.project(p.x,gs.groundY(p.x,p.z),p.z)
      return {i,u:Math.round(pos.x),v:Math.round(pos.y),foot:Math.round(foot.y),hidden:bounds.some(r=>pos.x>r.left-13 && pos.x<r.right+13 && pos.y>r.top-13 && pos.y<r.bottom+13)}
    })
  })
  await snap('B-24')
  ok('24명 모두 머리 위치가 HUD 외부',!summary.measurements.crowd.some(m=>m.hidden))
  for(const k of ['3','1','2','3','1','2'])await key(k)
  const memory=()=>page.evaluate(()=>{
    const gpu=gs.stage.renderer.info
    return {geometries:gpu.memory.geometries,textures:gpu.memory.textures,programs:gpu.programs.length}
  })
  const baseline=await memory()
  for(let j=0;j<20;j++)for(const k of ['3','1','2'])await key(k)
  const final=await memory()
  assert.deepEqual(final,baseline)
  assert.deepEqual(rngStats(await state()),rngStats(crowd))
  summary.measurements.switches={count:60,baseline,final}
  ok('24명 모드에서 60회 화풍 전환 후 GPU 지오메트리·텍스처·프로그램 수와 게임 상태 유지')
  await key('p')
  const moved=await step(1.3)
  ok('추가 19명 전원 애니메이션 이동',moved.actors.slice(5).every((p,i)=>Math.hypot(p.x-crowd.actors[5+i].x,p.z-crowd.actors[5+i].z)>.1))
  let s=await key('r')
  assert.deepEqual(rngStats(s),rngStats(initial))
  ok('R로 공통 상태와 타이머, 인원, 포즈 복원')
  for(const [codes,dx,dy] of [
    [['w'],0,-1],[['ArrowRight'],1,0],[['s'],0,1],[['ArrowLeft'],-1,0],
    [['w','a'],-1,-1],[['ArrowUp','ArrowRight'],1,-1],[['s','d'],1,1],[['ArrowDown','ArrowLeft'],-1,1]
  ]) {
    await key('r')
    const {player:p}=await hold(codes,.2)
    const length=Math.hypot(dx,dy)
    assert.ok(approximately((p.x-p.z)*Math.SQRT1_2,.636*dx/length))
    assert.ok(approximately((p.x+p.z)*Math.SQRT1_2,.636*dy/length))
  }
  ok('브라우저 키보드 8방향, 0.2초 이동 거리 0.636m')
  await key('r')
  s=await hold(['Shift','ArrowDown'],.4)
  ok('Shift로 걷기',s.player.action==='walk' && Math.hypot(s.player.x,s.player.z)<.6)
  await key('r')
  await page.keyboard.down('a')
  const beforeBlur=await step(.1)
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  s=await step(.2)
  await page.keyboard.up('a')
  ok('키를 누른 채 포커스를 잃으면 즉시 정지',s.player.x===beforeBlur.player.x && s.player.z===beforeBlur.player.z)
  await key('r')
  s=await hold(['a','w'],1.61)
  summary.measurements.bridge={x:s.player.x,z:s.player.z,height:await page.evaluate(()=>gs.groundY(gs.game.hero.x,gs.game.hero.z))}
  await snap('B-Bridge')
  ok('다리 중앙의 상판 높이 추종',summary.measurements.bridge.height>.38)
  s=await hold(['s','a'],.67)
  ok('난간을 통과하지 않음',s.player.z<.83)
  s=await hold(['w','a'],1.91)
  await step(.19)
  console.log('발견 좌표',s.player.x,s.player.z,s.found,s.faded)
  await snap('B-Explore')
  ok('다리 건너 별빛 쉼터 발견',s.found && s.player.x < -10.1)
  ok('쉼터에서 시야를 막은 나무만 반투명화',s.faded.some(k=>k.startsWith('숲길 나무')))
  s=await hold(['s','d'],3.62)
  ok('다리 건너 돌아오기와 1회 발견 보상',s.player.x>-.5 && s.xp===93)
  ok('돌아오면 나무 가림 해제',s.faded.length===0)

  await key('r')
  await hold(['a'],1.16)
  s=await hold(['w','a'],1.8)
  summary.measurements.bank={x:s.player.x,z:s.player.z}
  ok('하천에서 차단되고 낚시 안내 표시',s.player.x>-3.68 && s.near==='river')
  await step(.3)
  s=await key('e',.8)
  ok('E로 캐스팅 후 입질 대기',s.fishing==='waiting')
  const bob=await page.evaluate(()=>{
    const o=gs.fx.line.bobber.getWorldPosition(gs.fx.line.target.clone())
    return o.toArray()
  })
  summary.measurements.bob=bob
  ok('물 위 찌와 줄 연결',Math.abs(bob[0]+5.12)<1.25 && Math.abs(bob[1]+.115)<.06)
  await snap('B-Fishing')
  const fishWait=await key('1')
  assert.equal(fishWait.fishing,s.fishing)
  await key('2')
  s=await step(1.36)
  ok('입질에 맞춰 안내 변경',s.fishing==='bite')
  await snap('B-Bite')
  s=await key('e',.48)
  await snap('B-Catch')
  ok('낚아 올린 물고기를 입체로 표시',await page.evaluate(()=>gs.fx.prize.visible && gs.fx.prize.position.y>1))
  s=await step(.19)
  ok('두 번째 E로 낚시 성공',s.fish===1 && s.fishing==='none')
  await key('e',1)
  s=await key('e',.08)
  ok('입질 전 회수하면 물고기 획득 없음',s.fishing==='none' && s.fish===1)
  await key('e',.94)
  s=await hold(['ArrowRight'],.13)
  ok('이동으로 낚시 취소',s.fishing==='none')
  await key('r')
  await hold(['a'],.78)
  s=await hold(['a','s'],.55)
  assert.equal(s.near,'flowers')
  s=await key('e',.8)
  ok('꽃 채집과 비법 기운 회복',s.flowers===1 && s.focus===48)
  await key('r')
  await hold(['d'],.62)
  s=await hold(['d','s'],.56)
  console.log('산딸기',s.player,s.near)
  ok('산딸기 상호작용 범위',s.near==='berries')
  await step(.22)
  await snap('B-Berries')
  s=await key('e',.54)
  await snap('B-Pick')
  s=await step(.32)
  ok('산딸기 3개 채집과 재수확 차단',s.berries===3 && s.near==='none')
  await key('r')
  await hold(['a','w'],.29)
  s=await hold(['d','w'],2.04)
  await step(.31)
  console.log('학교',s.player,s.faded)
  await snap('B-Gate')
  ok('열린 교문으로 들어가 차양 또는 문 가림 완화',s.player.z<-5.86 && s.faded.length>0)
  s=await hold(['s','a'],1.3)
  ok('빠져나오면 가림 해제',s.faded.length===0)
  await key('r')
  s=await hold(['w','d'],2.36)
  ok('닫힌 담장과 기둥 충돌',s.player.z>-5.2)
  await key('r')
  s=await hold(['d'],.57)
  await step(.18)
  await snap('B-Combat')
  ok('전투 구역 접근 시 돌진 예고',s.enemies[0].state==='warn')
  await page.keyboard.down('s')
  s=await key('k',.142)
  await page.keyboard.up('s')
  await snap('B-Dodge')
  ok('회피 동작 중 기존 예고 범위 유지',s.player.action==='dodge' && s.enemies[0].state==='warn')
  s=await step(.89)
  ok('진로 이탈 후 체력 유지',s.hp===84)
  await key('r')
  await hold(['d'],.34)
  const warn=await step(.1)
  s=await step(1.58)
  console.log('피격 전후',warn.enemies[0],s.hp)
  ok('멈춰 있으면 적이 돌진해 체력 감소',s.hp<84)
  await key('r')
  await hold(['d'],.34)
  await step(.87)
  await page.keyboard.down('w')
  await page.keyboard.down('d')
  s=await key('k',.38)
  await page.keyboard.up('w')
  await page.keyboard.up('d')
  console.log('정면 회피',s.dodged,s.hp)
  ok('무적 시간 내 정면 회피',s.dodged>0 && s.hp===84)
  await key('r')
  await hold(['d'],.57)
  await page.keyboard.down('w')
  await page.keyboard.down('d')
  s=await key('j',.225)
  await page.keyboard.up('w')
  await page.keyboard.up('d')
  await snap('B-Hit')
  ok('수동 J 연필 타격',s.hits===1 && s.enemies[0].hp<65)
  const before=await key('p')
  for (const code of ['1','3','2']) {
    const after=await key(code,.79)
    assert.deepEqual(rngStats(after),rngStats(before))
  }
  ok('타격 중 일시정지 후 전환해도 방향·포즈·체력·동작 단계 유지')
  await key('p')
  await step(.24)
  s=await key('u',.29)
  await snap('B-Whirl')
  ok('U 회오리 다중 타격과 기운 소모',s.hits>1 && s.focus<35)
  await step(.55)
  await key('j',.58)
  s=await step(.1)
  ok('적 처치와 획득 경험치',s.defeated>=1 && s.xp>=92)
  await key('r')
  s=await key('i',.35)
  await snap('B-Star')
  ok('I 별 투사체 생성',s.shots.length===1)
  s=await step(.5)
  ok('원거리 명중',s.hits===1 && s.shots.length===0 && s.enemies[0].hp===30)
  const zoomed=await key('Equal')
  assert.equal(zoomed.zoom,1.1)
  assert.equal((await key('Minus')).zoom,1)
  ok('비교 줌 확대·복귀')
  await key('r')
  await key('h')
  await key('f')
  await shot('temp/stats')
  ok('숨긴 측정 표시 열기',await page.locator('#metrics').isVisible())
  await key('f')
  const preBench=await step()
  await page.locator('[data-cmd="menu"]').click()
  await page.locator('[data-cmd="bench"]').click()
  await page.locator('[data-cmd="stopTest"]').click()
  const postBench=await step()
  assert.deepEqual(rngStats(preBench),rngStats(postBench))
  ok('측정 중단 후 게임 상태 복귀')
  ok('실시간 그림자 갱신 비활성',await page.evaluate(()=>!gs.stage.renderer.shadowMap.autoUpdate && !gs.stage.renderer.shadowMap.needsUpdate))
  await page.setViewportSize({width:1366,height:768})
  await page.waitForFunction(()=>gs.stats().width===1366 && gs.stats().height===768)
  await step()
  await snap('B-1366')
  await layout(page,ok,summary,'1366×768')
  await page.setViewportSize({width:1280,height:720})
  await page.waitForFunction(()=>gs.stats().width===1280 && gs.stats().height===720)
  await step()
  await layout(page,ok,summary,'1280×720')
  await page.close()
  await tabletTest({out,open,ok,summary})
  await liveTest({out,open,ok,summary})
  summary.errors=errors
  summary.external=external
  await save('checks',summary)
}

async function layout(page,ok,summary,name){
  const test=await page.evaluate(()=>{
    const visible=['#profile','#minimap','#experience','#compare','#pad','.action']
    const nodes=visible.flatMap(s=>[...document.querySelectorAll(s)]).filter(n=>n.offsetWidth>0)
    const boxes=nodes.map(n=>{
      const b=n.getBoundingClientRect()
      return {id:n.id||n.dataset.cmd,x:b.x,y:b.y,r:b.right,b:b.bottom}
    })
    const cropped=boxes.filter(b=>b.x<0 || b.y<0 || b.r>innerWidth || b.b>innerHeight)
    const overlaps=[]
    for (const [i,b] of boxes.entries()) for(const c of boxes.slice(i+1)) {
      if(Math.min(b.r,c.r)>Math.max(b.x,c.x)+2 && Math.min(b.b,c.b)>Math.max(b.y,c.y)+2)overlaps.push([b.id,c.id])
    }
    const blocked=[]
    for(const o of [gs.game.hero,...gs.game.enemies]){
      const p=gs.stage.project(o.x,.67,o.z)
      for(const b of boxes) if(p.x>b.x&&p.x<b.r&&p.y>b.y&&p.y<b.b)blocked.push(b.id)
    }
    return {boxes,cropped,overlaps,blocked,stats:gs.stats()}
  })
  console.log(name,test.cropped,test.overlaps,test.blocked)
  summary.measurements[name]=test
  ok(name+' HUD 경계·조작 겹침과 전투 시야',test.cropped.length+test.overlaps.length+test.blocked.length===0)
}
async function tabletTest({out,open,ok,summary}){
  const page=await open(1024,768,true,'lab&manual')
  const {state,step,shot}=probe(page,out)
  await step()
  await layout(page,ok,summary,'태블릿 1024×768')
  const send=await page.context().newCDPSession(page)
  const point=async(selector,id,dx=0,dy=0)=>{
    const r=await page.locator(selector).boundingBox()
    assert.ok(r,selector)
    return {id,x:r.x+r.width*(.5+dx),y:r.y+r.height*(.5+dy),radiusX:5,radiusY:5}
  }
  const touch=async(type,points)=>send.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  const tap=async(cmd,time=0)=>{
    await page.locator('[data-cmd="'+cmd+'"]').first().tap()
    return step(time)
  }
  await tap('pause')
  let s=await tap('C',1.2)
  ok('터치로 일시정지·화풍 변경',s.paused && s.style==='C' && s.time===0)
  await tap('B')
  await tap('menu')
  await tap('crowd')
  assert.equal((await state()).stats.visible,24)
  await tap('reset')
  await tap('pause')
  await tap('menu')
  await tap('hide')
  await shot('B-Tablet')
  summary.screens.push('B-Tablet.png')
  const stick=await point('#pad',0,.38,0)
  await touch('touchStart',[stick])
  s=await step(.52)
  assert.ok(s.player.x>1)
  const attack=await point('[data-cmd="attack"]',1)
  await touch('touchStart',[stick,attack])
  s=await step(.18)
  await shot('B-Touch')
  summary.screens.push('B-Touch.png')
  ok('동시 조작 · 두 손가락으로 이동하며 공격',s.player.action==='attack' && s.player.move>0)
  await touch('touchEnd',[stick])
  await step(.25)
  const dodge=await point('[data-cmd="dodge"]',2)
  await touch('touchStart',[stick,dodge])
  s=await step(.13)
  ok('두 손가락으로 이동하며 회피',s.player.action==='dodge')
  await touch('touchEnd',[])
  await step(.4)
  const stopped=await state()
  s=await step(.25)
  ok('모든 손가락을 떼면 정지',stopped.player.x===s.player.x && stopped.player.z===s.player.z)
  await touch('touchStart',[stick])
  await step(.04)
  await touch('touchCancel',[])
  s=await step(.26)
  ok('터치 취소 시 가상 스틱 중립',await page.evaluate(()=>gs.input.finger===-1 && !gs.input.stick.right && !gs.input.stick.down))
  await touch('touchStart',[stick])
  await page.setViewportSize({width:1100,height:780})
  await page.waitForTimeout(80)
  await step(.2)
  ok('해상도 변경 시 스틱 해제',await page.evaluate(()=>gs.input.finger===-1))
  await touch('touchEnd',[])
  await page.setViewportSize({width:1024,height:768})
  await page.waitForTimeout(60)
  await page.touchscreen.tap(520,16)
  await page.touchscreen.tap(520,16)
  await step()
  ok('두 번 탭으로 비교 조작판 복원',await page.locator('#compare').isVisible())
  await tap('menu')
  await tap('reset')
  s=await tap('star',.38)
  ok('터치 별 던지기',s.shots.length===1)
  await step(.25)
  s=await tap('whirl',.19)
  ok('터치 회오리',s.player.action==='whirl')
  await tap('menu')
  await tap('reset')
  const left=await point('#pad',0,-.41,0)
  await touch('touchStart',[left])
  await step(1.42)
  await touch('touchEnd',[])
  s=await tap('use',2.14)
  assert.equal(s.fishing,'bite')
  s=await tap('use',.7)
  ok('터치 E로 캐스팅과 낚기',s.fish===1)
  await page.close()
}

async function liveTest({out,open,ok,summary}){
  const page=await open(1280,720,false,'lab')
  await page.waitForTimeout(450)
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(325)
  await page.keyboard.up('ArrowRight')
  const a=await page.evaluate(()=>gs.state())
  ok('실시간 프레임에서 실제 키 입력·해제',a.player.x>.24 && a.player.z<-.24 && a.time>.45)
  await page.keyboard.press('k')
  await page.waitForTimeout(80)
  const b=await page.evaluate(()=>gs.state())
  ok('실시간 입력으로 회피 시작',b.player.action==='dodge')
  await page.keyboard.press('p')
  const t=await page.evaluate(()=>gs.game.time)
  await page.setViewportSize({width:1366,height:768})
  await page.waitForTimeout(130)
  await probe(page,out).shot('temp/resize-paused')
  assert.equal(t,await page.evaluate(()=>gs.game.time))
  ok('실시간으로 놀다가 일시정지 후 창을 바꿔도 장면 유지',await page.evaluate(()=>gs.stats().width===1366))
  await page.setViewportSize({width:1280,height:720})
  await page.keyboard.press('r')
  await page.keyboard.press('1')
  await page.keyboard.press('3')
  await page.keyboard.press('2')
  await page.keyboard.press('p')
  await page.keyboard.press('n')
  await page.keyboard.press('f')
  await page.waitForTimeout(960)
  summary.measurements.live=await page.evaluate(()=>({stats:gs.stats(),audio:document.hasFocus(),hud:document.querySelector('#metrics').textContent}))
  ok('실시간 모드 24명과 계측 HUD',summary.measurements.live.stats.visible===24)
  await page.screenshot({path:out+'/B-Metrics.png'})
  summary.screens.push('B-Metrics.png')
  await page.close()
  const plain=await open(1280,720,false,'')
  await plain.waitForTimeout(250)
  ok('주소 옵션 없이 오프라인 HTML 시작',await plain.locator('canvas#park').isVisible() && await plain.locator('#error').isHidden())
  await plain.screenshot({path:out+'/B-Play.png'})
  summary.screens.push('B-Play.png')
  await plain.close()
}
