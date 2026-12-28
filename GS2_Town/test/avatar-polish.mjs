import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const phase=process.argv[2]||'after'
assert.ok(['before','after','review'].includes(phase))
const dest='evidence/avatar-polish/'+phase+'/'
if(phase==='before'&&fs.existsSync(dest+'measures.json'))throw new Error('개선 전 검증 자료는 이미 있습니다.')
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
function save(name,data){fs.writeFileSync(dest+name+'.png',Buffer.from(data.split(',')[1],'base64'))}
try{
  const p=await browser.newPage({viewport:{width:1366,height:768}})
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1300))}})
  await p.goto(host+'/test/avatar-polish.html')
  await p.waitForFunction(()=>window.polish,null,{timeout:9000})
  const views=process.argv.length>3?process.argv.slice(3):['hero','front','sides','expression','gaze','colors','top','modes','audit']
  for(const name of views){
    if(name==='audit')continue
    assert.match(name,/^(hero|front|sides|expression|gaze|colors|top|modes)$/)
    save(name,await p.evaluate(name=>window.polish.capture(name),name))
    console.log(name)
  }
  if(views.includes('audit')){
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
    fs.writeFileSync(dest+'measures.json',JSON.stringify({version:browser.version(),counts,stats,crowd,errors},null,2)+'\n')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
