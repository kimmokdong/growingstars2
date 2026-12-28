// 한 탭에서 24명의 관절과 전투 이펙트를 함께 갱신하는 추가 검사.
// CPU 제한은 Chromium 렌더러의 합성 부하이며 학교 기기의 실측을 대신하지 않는다.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'

export async function run({open,save,facts}){
  const sha256=createHash('sha256').update(await readFile('그로잉스타즈2.html')).digest('hex')
  const rows=[]
  for(const slowdown of [1,4]){
    const page=await open(1280,720,false,'lab&crowd')
    await page.waitForFunction(()=>gs.stage.designs.size===3)
    const client=await page.context().newCDPSession(page)
    await client.send('Emulation.setCPUThrottlingRate',{rate:slowdown})
    // 처음 컴파일되는 재질·셰이더는 측정 구간에서 제외한다.
    await page.keyboard.press('i')
    await page.waitForTimeout(950)
    await page.keyboard.down('d')
    await page.waitForTimeout(470)
    await page.keyboard.up('d')
    for(const code of ['j','u','k']){
      await page.keyboard.press(code)
      await page.waitForTimeout(820)
    }
    await page.waitForTimeout(1800)
    await page.keyboard.press('p')
    await page.keyboard.press('r')
    await page.keyboard.press('n')
    await page.waitForTimeout(190)
    const trial=await page.evaluate(async()=>{
      const g=window.gs
      const times=[],people=[],actions=new Set(),seen=new Set()
      let peakCalls=0,peakTriangles=0,sumCalls=0,sumTriangles=0,prior=0,start=0,cycle=-1,index=0
      const held=new Set()
      const press=(key,down)=>{
        if(held.has(key)===down)return
        if(down)held.add(key)
        else held.delete(key)
        window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'Key'+key,key:key.toLowerCase(),bubbles:true,cancelable:true}))
      }
      const tap=key=>{press(key,true);press(key,false)}
      function neutral(){for (const k of [...held])press(k,false)}
      // 갈림길로 복귀할 때도 키로만 움직인다. 시간에 맞춰 같은 행동을 반복한다.
      function steer(){
        const h=g.game.hero
        const right=(h.x-h.z)*Math.SQRT1_2, down=(h.x+h.z)*Math.SQRT1_2
        press('A',right>.11)
        press('D',right<-.11)
        press('W',down>.11)
        press('S',down<-.11)
      }
      const sequence=[
        [0,()=>press('D',true)],[390,()=>neutral()],[482,()=>tap('I')],
        [1000,()=>{press('W',true);press('D',true);tap('J')}],
        [1200,()=>neutral()],[1530,()=>tap('U')],[2450,()=>{press('A',true);tap('K')}],
        [2590,()=>neutral()],[3460,()=>{press('D',true);tap('K')}],[3600,()=>neutral()],
        [3930,()=>tap('J')],[4360,()=>tap('J')]
      ]
      await new Promise(resolve=>{
        const frame=t=>{
          if(!start){
            start=t
            tap('P')
          }else{
            const stats=g.stats()
            times.push(t-prior)
            people.push(stats.visible)
            actions.add(g.game.hero.action)
            for(const e of g.game.events)seen.add(e.kind)
            peakCalls=Math.max(peakCalls,stats.calls)
            peakTriangles=Math.max(peakTriangles,stats.triangles)
            sumCalls+=stats.calls
            sumTriangles+=stats.triangles
          }
          prior=t
          const ms=t-start, lap=Math.floor(ms/5500),local=ms%5500
          if(ms>=22000){neutral();return resolve()}
          if(lap!==cycle){cycle=lap;neutral();index=0}
          while(index<sequence.length && local>=sequence[index][0])sequence[index++][1]()
          if(local>4770)steer()
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      })
      const total=prior-start
      times.sort((a,b)=>a-b)
      const result={
        count:times.length,ms:Math.round(total),fps:+(1000*times.length/total).toFixed(2),
        p95Ms:+times[Math.ceil(times.length*.95)-1].toFixed(2),
        maxMs:+times.at(-1).toFixed(2),over33ms:times.filter(t=>t>1000/30).length,
        visible:[Math.min(...people),Math.max(...people)],calls:[Math.round(sumCalls/times.length),peakCalls],
        triangles:[Math.round(sumTriangles/times.length),peakTriangles],
        actions:[...actions],events:[...seen],hits:g.game.hitCount,dodged:g.game.dodged,foes:g.game.defeated,
        actors:g.game.actors().length,quality:g.stage.low?'절전':'기본',resolution:[g.stats().width,g.stats().height]
      }
      return result
    })
    console.log(slowdown+'배 CPU 제한',trial)
    assert.equal(trial.actors,24)
    assert.equal(trial.visible[1],24)
    assert.ok(trial.ms>=22000 && trial.hits>0)
    for(const name of ['attack','dodge','star','whirl'])assert.ok(trial.actions.includes(name),name+' 동작 없음')
    for(const kind of ['hit','shoot','spin','slide','slash'])assert.ok(trial.events.includes(kind),kind+' 효과 없음')
    rows.push({slowdown,...trial})
    await page.close()
  }
  await save('combat',{facts,sha256,description:'화풍 B 기본 화질, 가상 24명, 행동을 5.5초씩 4회 반복. 실제 rAF 기준. 화면 내 인원은 최소·최대, 호출과 삼각형은 평균·최대. CPU 감속은 개발자 도구의 주 스레드 제한이며 데스크톱 GPU는 동일함.',rows})
}
