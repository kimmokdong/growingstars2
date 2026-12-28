import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

// 수업용 기기에서 누르는 측정 버튼과 같은 경로를 오프라인 Chrome에서 실행한다.
export async function run({open,out,save,facts,args}) {
  const low=args.has('--low')
  const data={
    facts,sha256:createHash('sha256').update(await readFile('그로잉스타즈2.html')).digest('hex'),
    width:1280,height:720,quality:low?'절전':'기본',dpr:1,
    path:'갈림길에서 화면 왼쪽으로 0.55초 걷고 복귀, 위쪽으로 41틱 걷고 복귀, 왼쪽으로 26틱 달리고 복귀. 정지를 포함하여 5.5초를 네 번 반복',
    frames:'requestAnimationFrame 시간차. 렌더링 후 WebGLRenderer.info의 호출과 삼각형을 매 프레임 수집. 고정 그림자는 워밍업에서만 생성',
    trials:[]
  }
  const tab=await open(1280,720,false,'lab'+(low?'&low':''))
  await tab.waitForTimeout(1650)
  const button=cmd=>tab.locator('[data-cmd="'+cmd+'"]').first()
  await tab.keyboard.press('p')
  const start=await tab.evaluate(()=>window.gs.state())
  await button('menu').click()
  await button('bench').click()
  await tab.locator('#measure').waitFor({state:'visible'})
  await tab.waitForTimeout(280)
  await tab.screenshot({path:out+'/temp/measure'+(low?'-low':'')+'.png'})
  for (const mode of [5,24]) for(const style of ['A','B','C']) {
    const i=data.trials.length
    await tab.waitForFunction(n=>window.gs.test?.rows.length>n,i,{timeout:120000,polling:600})
    const trial=await tab.evaluate(n=>window.gs.test.rows[n],i)
    data.trials.push(trial)
    console.log(JSON.stringify(trial))
    assert.equal(trial.style,style)
    assert.equal(trial.mode,mode)
    assert.ok(trial.durationMs>=22000 && trial.warmupMs>=5500)
    assert.deepEqual(trial.people,[mode])
    assert.deepEqual(trial.resolution,[low?'960×540':'1280×720'])
    assert.ok(trial.maxDistance>.7 && trial.maxDistance<.8)
    await save(low?'performance-low':'performance',data)
  }
  await tab.locator('#comparison').waitFor({state:'visible'})
  await tab.screenshot({path:out+(low?'/Performance-low.png':'/Performance.png')})
  const [download]=await Promise.all([tab.waitForEvent('download'),button('saveTest').click()])
  const obj=JSON.parse(await readFile(await download.path(),'utf8'))
  assert.deepEqual(data.trials,obj.trials)
  await button('dismissTest').click()
  const after=await tab.evaluate(()=>window.gs.state())
  for (const k of ['player','time','actors','style','paused','zoom','camera','enemies','mode'])assert.deepEqual(after[k],start[k])
  await tab.close()
}
