import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'

// 개발 서버의 미리보기만 사용한다. 시연용 세션의 학생이나 교사 상태는 변경하지 않는다.
const origin = process.env.GS2_URL || 'http://127.0.0.1:5303'
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname))
const stage = process.argv.find(arg => ['--before', '--after', '--catalog'].includes(arg))?.slice(2)
const location = 'evidence/school/' + (stage ? stage + '/' : '')
const directory = new URL('../' + location, import.meta.url)
await mkdir(directory, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const shots = {
  gym: 'focus=gym',
  sidelines: 'focus=gym&x=11&z=19.6',
  underHoop: 'focus=gym&x=0&z=12.6',
  behindHoop: 'focus=gym&x=0&z=9',
  stairs: 'focus=gym&x=8&z=-11.75',
  onstage: 'focus=gym&x=1&z=-19.29',
  court: 'focus=gym&x=-3&z=2',
  lab: 'focus=lab',
  hallwayWing: 'focus=hall&x=.45&z=10.7&span=11.7&az=61',
  hallClass: 'focus=hall&x=-1.13&z=3.9',
  hallLab: 'focus=hall&x=-1.03&z=15.9',
  hallGym: 'focus=hall&x=-1.03&z=32.1',
  hallLink: 'focus=hall&x=.3&z=24.3',
  hallPlan: 'focus=hall&x=-22&z=21&span=60&az=0&el=89&empty',
  corner: 'focus=class&x=-1.8&z=5.78&span=6.8&az=35',
  class: 'focus=class',
  middle: 'focus=class&seat=8',
  desk: 'focus=desk&seat=0',
  seat: 'focus=seat&seat=8&layout=groups',
  hall: 'focus=hall',
  yard: 'focus=yard',
  return: 'focus=return',
  door: 'focus=door',
  board: 'focus=board',
  drawer: 'focus=class&x=1.1&z=4.96&span=4',
  schooldesk: 'focus=class&x=2.428&z=.304&span=4',
  front: 'focus=class&x=1.21&z=-5.135&span=4',
  side: 'focus=class&x=5.154&z=.03&span=4',
  mirror: 'focus=mirror',
  shelf: 'focus=shelf',
  shelf5: 'focus=shelf&shows=5',
  shelf8: 'focus=shelf&shows=8',
  repeats: 'focus=shelf&shows=8&repeat=life',
  shelfAngle: 'focus=shelf&shows=8&x=-4.05&z=3.675&az=45&el=48&span=4.25',
  tv: 'focus=tv',
  slim: 'focus=tv',
  tvFull: 'focus=tv&everyone',
  tvGroups: 'focus=tv&everyone&layout=groups',
  tvSingle: 'focus=tv&everyone&layout=single',
  tvU: 'focus=tv&everyone&layout=u',
  groups: 'focus=tv&layout=groups',
  single: 'focus=tv&layout=single',
  u: 'focus=tv&layout=u',
  full: 'focus=full',
  low: 'focus=class&low&seat=8',
  quest: 'focus=desk&item=quest',
  battle: 'focus=desk&item=battle',
  explore: 'focus=desk&item=explore',
}
const requested = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
if (stage === 'catalog') {
  shots.front = 'focus=catalog'
  shots.rear = 'focus=catalog&back'
  shots.rig = 'focus=seating'
  shots.bags = 'focus=seating&back'
  shots.hands = 'focus=hands'
  shots.wrists = 'focus=hands&back'
  if (!requested.length) requested.push('front', 'rear', 'rig', 'bags', 'hands', 'wrists')
} else if (stage) {
  shots.shell = 'focus=class&empty'
  shots.hallway = 'focus=hall&empty'
  shots.storage = 'focus=class&x=-1.03&z=4.283&span=4.7&empty'
  shots.shoes = 'focus=hall&x=-1.24&z=-.11&span=4.37&empty'
  shots.windows = 'focus=class&x=-4.71&z=-.58&span=4.1&empty'
  requested.push('shell','hallway','windows','storage','shoes','desk','class','hall','slim')
}
const metrics = {}, errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', line => { if (line.type() === 'error') errors.push(line.text().slice(0, 400)) })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (['data:', 'blob:'].includes(url.protocol) || url.origin === new URL(origin).origin) return route.continue()
    return route.abort()
  })
  for (const name of requested.length ? requested : Object.keys(shots)) {
    assert.ok(shots[name], name)
    const tv = shots[name].startsWith('focus=tv')
    const gallery = stage === 'catalog'
    const compact = name === 'slim' || shots[name].includes('everyone')
    const width = name === 'hallPlan' ? 1120 : gallery ? 1728 : compact ? 876 : tv ? 912 : name === 'low' ? 1024 : 1280
    const height = name === 'hallPlan' ? 1160 : gallery ? shots[name].startsWith('focus=catalog') ? 1652 : 611 :
      compact ? 454 : tv ? 642 : name === 'low' ? 768 : 720
    await page.setViewportSize({ width, height })
    await page.goto(origin + '/school/preview.html?' + shots[name])
    await page.waitForFunction(() => document.body?.dataset.stats, null, { timeout: 20000 })
    const stats = await page.evaluate(() => JSON.parse(document.body.dataset.stats))
    const before = await page.screenshot({ path: location + name + '.png' })
    metrics[name] = { width, ...stats }
    if (gallery) {
      assert.ok(stats.results.every(s => s.triangles > 0 && s.meshes >= 1 && s.size.every(n => n > 0)))
      assert.equal(new Set(stats.results.map(s => s.id)).size, stats.count)
      if (name === 'front') {
        await mkdir(new URL('thumbnails/', directory), { recursive: true })
        await page.addStyleTag({ content: 'body > div {visibility:hidden}' })
        for (const model of stats.results) {
          assert.match(model.id, /^school-[a-z0-9-]+$/)
          model.thumbnail = 'thumbnails/' + model.id + '.png'
          await page.screenshot({ path: location + model.thumbnail, clip: model.clip })
        }
      }
      console.log(name, stats.count, '개 모델 검수')
      continue
    }
    if (['shell', 'hallway'].includes(name)) {
      metrics[name].render = await page.evaluate(() => window.measureSchool())
      console.log('정적 장면', name, metrics[name].render)
    }
    console.log(name, stats)
    if (name === 'middle') {
      const after = await page.evaluate(() => window.schoolStress(20))
      assert.equal(after.geometries, stats.geometries)
      assert.equal(after.textures, stats.textures)
      metrics.stress = after
    }
    if (name === 'slim' && !stage) {
      const frames = []
      for (const mode of ['swap', 'offline', 'shared', 'original']) {
        const ok = await page.evaluate(mode => window.checkTelevision(mode), mode)
        assert.equal(ok, true)
        const next = await page.screenshot({ path: 'evidence/school/tv-' + mode + '.png' })
        const changed = await page.evaluate(async encoded => {
          const [a, b] = await Promise.all(encoded.map(async base64 => {
            const image = new Image()
            image.src = 'data:image/png;base64,' + base64
            await image.decode()
            const c = document.createElement('canvas')
            c.width = image.width
            c.height = image.height
            const ctx = c.getContext('2d')
            ctx.drawImage(image, 0, 0)
            return ctx.getImageData(0, 0, c.width, c.height).data
          }))
          let count = 0
          // GPU의 8비트 반올림 한두 단계를 제외하고 실제로 바뀐 픽셀을 센다.
          for (let i = 0; i < a.length; i += 4) {
            if (Math.max(...[0, 1, 2].map(c => Math.abs(a[i + c] - b[i + c]))) > 2) count++
          }
          return count
        }, [before.toString('base64'), next.toString('base64')])
        assert.ok(mode === 'original' ? changed < 8 : changed > 100, 'TV ' + mode + ' 변경 픽셀 ' + changed)
        frames.push({ mode, changed })
      }
      metrics.tvChanges = frames
      console.log('TV 변경 픽셀', frames)
    }
  }
  assert.deepEqual(errors, [])
  if (stage === 'catalog' && metrics.front && metrics.rear) {
    const entries = metrics.front.results.map(({ clip, reverse, school, ...model }) => ({ ...school, ...model }))
    await writeFile(new URL('index.json', directory), JSON.stringify(entries, null, 2) + '\n')
  }
  if (!process.argv.slice(2).some(arg => !arg.startsWith('--'))) {
    await writeFile(new URL('render.json', directory), JSON.stringify(metrics, null, 2) + '\n')
  }
} finally {
  await browser.close()
  if (errors.length) console.error(errors)
}
