import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host='http://127.0.0.1:5304'
const stage=process.argv[2]
assert.ok(['before','pass1','pass2','pass3','after','style1','style2','style3','style4','style5','reference'].includes(stage))
const dest='evidence/face-refine/'+stage+'/'
if(stage==='before'&&fs.existsSync(dest+'counts.json'))throw new Error('수정 전 사본 유지')
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
function save(name,data){fs.writeFileSync(dest+name+'.png',Buffer.from(data.split(',')[1],'base64'))}
try{
  const p=await browser.newPage({viewport:{width:1366,height:768}})
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1500))}})
  await p.goto(host+'/test/avatar-polish.html')
  await p.waitForFunction(()=>window.polish,null,{timeout:9000})
  const views=process.argv.length>3?process.argv.slice(3):['hero','front','sides','expression','gaze','top','modes','profiles','audit','hud','editor']
  for(const name of views){
    if(name==='profiles'){
      await p.goto(host+'/test/avatar-preview.html?sheet=faces')
      await p.waitForFunction(()=>window.loaded)
      await p.screenshot({path:dest+'profiles.png',fullPage:true})
      await p.goto(host+'/test/avatar-polish.html')
      await p.waitForFunction(()=>window.polish)
    }else if(name==='audit'){
      const {png:cards,stats}=await p.evaluate(()=>window.polish.cards())
      save('cards',cards)
      const counts=await p.evaluate(()=>window.polish.counts())
      const {png,...crowd}=await p.evaluate(()=>window.polish.crowd())
      save('crowd',png)
      assert.equal(stats.geometry,0);assert.equal(stats.students,0)
      assert.equal(crowd.drawCalls,24);assert.equal(crowd.geometriesAfter,0);assert.equal(crowd.texturesAfter,1)
      for(const record of counts.flat()){
        assert.equal(record.drawCalls,1)
        assert.ok(record.storedTriangles<({studio:54000,world:21500,lite:5400})[record.mode])
      }
      console.log(stats,counts[0],crowd)
      fs.writeFileSync(dest+'counts.json',JSON.stringify({version:browser.version(),counts,stats,crowd,errors},null,2)+'\n')
    }else if(name==='hud'){
      // 실제 게임의 크롭·화질·CSS를 적용한다. 서버에 학생을 등록하거나 학급을 열지 않는다.
      const metrics=await p.evaluate(async()=>{
        const {defaultLook,portrait}=await import('/src/avatar/index.ts')
        const {default:css}=await import('/src/student.css?inline')
        const host=document.createElement('div')
        host.id='measure';host.style='position:fixed;inset:0 auto auto 0;z-index:1000'
        document.body.appendChild(host)
        const root=host.attachShadow({mode:'open'})
        const style=document.createElement('style')
        style.textContent=css+' .student{height:auto;padding:20px;display:grid;grid-template-columns:repeat(4,1fr);gap:14px;background:#edf8e2} .mock{display:grid;grid-template-columns:1fr auto;gap:9px;align-items:center;background:#fffdf5;padding:10px;border-radius:16px}'
        const deck=document.createElement('div');deck.className='student'
        root.append(style,deck)
        const list=[]
        for(let hair=0;hair<8;hair++){
          const look={...defaultLook([0,1,2,3,1,5,4,7][hair]),hair}
          const png=await portrait(look)
          const cell=document.createElement('div')
          cell.className='mock s-card-id'
          cell.innerHTML='<div id="s-portrait"><img/></div><div class="s-photo"><img/></div>'
          deck.appendChild(cell)
          for(const img of cell.querySelectorAll('img')){
            img.src=png
            await img.decode()
            list.push([img.width,img.height])
          }
        }
        return list
      })
      assert.equal(metrics.length,16)
      for(let i=0;i<metrics.length;i++)assert.ok(Math.abs(metrics[i][0]-(i%2?109:63))<=1)
      console.log('초상화 및 학생증',metrics.slice(0,2))
      await p.locator('#measure').screenshot({path:dest+'hud.png'})
      await p.locator('#measure').evaluate(e=>e.remove())
    }else if(name==='editor'){
      await p.goto(host+'/test/avatar-preview.html')
      await p.waitForFunction(()=>window.loaded)
      await p.locator('.gsav[data-ready=yes]').waitFor({timeout:12000})
      await p.waitForTimeout(370)
      await p.screenshot({path:dest+'editor.png'})
      await p.evaluate(()=>window.check.close())
    }else{
      assert.match(name,/^(hero|front|sides|expression|gaze|colors|top|modes)$/)
      save(name,await p.evaluate(name=>window.polish.capture(name),name))
    }
    console.log(name)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
