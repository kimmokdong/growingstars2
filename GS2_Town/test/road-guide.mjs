// node test/one.mjs road-guide --source. 독립 시험 학급에서 키보드로 양쪽 연석에 바짝 붙은 뒤 건넌다.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Walking} from '../src/town/walk.ts'
import {gameCrossings,gateWalks} from '../src/town/crossings.ts'
import {base,room,harness,quick,read,depart,waitState,walk,hold,delay,choose,follow} from './driver.mjs'

const origin=new URL(base)
assert.ok(process.env.GS2_URL&&room==='test'&&process.env.GS2_ROOM==='test'&&origin.hostname==='127.0.0.1'&&
 origin.protocol==='http:'&&+origin.port>5500&&process.argv.some(s=>s==='--source'||s==='--stable'))
const health=await fetch(base+'/api/health').then(r=>r.json())
assert.ok(!health.dev&&health.app==='gs2-town'&&health.port===+origin.port)
const map=async name=>JSON.parse(await readFile(new URL('../public/map/'+name+'.json',import.meta.url),'utf8'))
const [core,outer,links]=await Promise.all(['town','outer','links'].map(map))
const floor=new Walking({...core,features:[...core.features,...outer.features],trails:[...core.trails,...links.trails]})
const crossing=gameCrossings[0],{a,b,width}=crossing
const point=([x,z])=>({x,z})
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const valid=(p,r=.20)=>floor.walkable(p.x,p.z,r)
const h=await harness('renewal/road-guide')
const report={chrome:h.browser.version(),health,room,crossing,steps:[],errors:h.errors,passed:false}
let p
const go=(xy)=>walk(p,point(xy),.29,13500)
async function held(keys,fn){
 const release=await hold(p,keys)
 try{return await fn()}finally{await release()}
}
async function testGuide(toEast){
 const id=toEast?'east':'west',target=point(toEast?b:a),from=point(toEast?a:b)
 const input=toEast?['d','s']:['w','a'],along=toEast?['a','s']:['w','d']
 const requested=toEast?'life':'desk'
 await choose(p,requested)
 const original=await waitState(p,s=>s.goal&&s.nav===requested)
 await go(toEast?[62,-16.55]:[71.65,-12.01])
 await held(input,()=>delay(1050))
 await held(['Shift',...input],()=>delay(490))
 // 도로가 미세하게 기울어져 있다. 연석을 따라 걸어 폭 2cm인 시작점 구간에 실제로 발을 딛는다.
 const near=await held(along,()=>waitState(p,s=>!valid(s.hero,.22)&&valid(s.hero)&&s.prompt==='횡단보도 안내',5200))
 await held(input,()=>delay(350))
 const denied=await read(p)
 const step={id,requested,from,target,original:original.goal.key,x:denied.hero.x,z:denied.hero.z,
  prompt:denied.prompt,hint:denied.field.road,valid20:valid(denied.hero),valid22:valid(denied.hero,.22)}
 report.steps.push(step)
 assert.equal(denied.prompt,'횡단보도 안내')
 assert.ok(denied.field.road.includes('횡단보도까지')&&denied.field.road.includes(' m'))
 assert.ok(!denied.field.crossing&&step.valid20&&!step.valid22)
 assert.ok(distance(near.hero,denied.hero)<.56&&denied.hero.z< -10.57,'흰 띠 바깥은 차도로 진입하지 않음')
 await h.shot(p,id+'-blocked',0)
 await p.keyboard.press('e')
 const guided=await waitState(p,s=>s.field.crossing&&s.goal?.key==='cross'&&s.path.length>0,3600)
 assert.equal(guided.nav,requested)
 assert.ok(distance(guided.field.crossing,target)<.001&&distance(guided.goal,target)<.001)
 assert.ok(guided.field.road.includes('반대편 보도'))
 step.path=guided.path
 let last=guided.hero,samples=0
 for(const node of guided.path){
   const n=Math.ceil(distance(last,node)/.012)
   for(let i=1;i<=n;i++){
     const x=last.x+(node.x-last.x)*i/n,z=last.z+(node.z-last.z)*i/n
     assert.ok(valid({x,z}),'경로가 보행 구역을 벗어남 '+x+' '+z)
     samples++
   }
   last=node
 }
 step.probes=samples
 assert.ok(distance(guided.hero,guided.path[0])<=.37&&valid(guided.path[0],.22))
 await h.shot(p,id+'-guide',70)
 await held(['Space'],async()=>{
   const mid=await waitState(p,s=>Math.abs(s.hero.x-(a[0]+b[0])/2)<.98&&s.field.crossing,10000)
   const center=a[1]+(b[1]-a[1])*(mid.hero.x-a[0])/(b[0]-a[0])
   assert.ok(Math.abs(mid.hero.z-center)<width/2-.19,'흰 띠 안으로 횡단')
   step.middle={x:mid.hero.x,z:mid.hero.z}
   await h.shot(p,id+'-middle',0)
   const arrived=await waitState(p,s=>!s.field.crossing&&s.nav===requested&&s.goal?.key===original.goal.key,9000)
   step.restored={goal:arrived.goal.key,x:arrived.hero.x,z:arrived.hero.z}
   assert.ok(!arrived.field.road&&arrived.path.length>0&&distance(arrived.hero,target)<1.06)
 })
 await h.shot(p,id+'-restored',100)
 console.log(id,JSON.stringify(step))
}
try{
 const state=await h.state()
 assert.ok(!state.count&&state.mode==='free')
 p=await h.open('student')
 await quick(p);await depart(p)
 await held(['Space'],()=>waitState(p,s=>s.hero.x>54.6,21000))
 await delay(165)
 await go([56.7,-1.8]);await go(gateWalks[0][0]);await go(a)
 await testGuide(true)
 await testGuide(false)
 const home=await follow(p,25000)
 assert.ok(home.zone==='yard'&&home.prompt==='현관으로')
 report.returned=home.prompt
 assert.deepEqual(h.errors,[])
 report.passed=true
}catch(e){
 report.failure=String(e)
 if(p){
  report.last=await read(p).catch(()=>null)
  await h.shot(p,'failure',0).catch(()=>{})
 }
 throw e
}finally{
 await h.save('results',report)
 await h.close()
}
