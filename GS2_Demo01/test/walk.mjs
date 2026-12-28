import {harness,reset,quick,follow,depart,captureBug,displayItem,btn,read,waitState} from './driver.mjs'
const h=await harness()
const {shot,open,state}=h
let p
try{
 const [t,v]=await Promise.all([open('teacher'),open('tv')])
 await reset(t)
 p=await open('student')
 await shot(p,'title',620)
 await quick(p)
 await shot(p,'class',810)
 const start=Date.now()
 await depart(p,shot)
 await follow(p)
 console.log('총 경과',(Date.now()-start)/1000)
 await shot(p,'flowers')
 await captureBug(p,shot)
 await displayItem(p,'life',shot)
 await btn(p,'share')
 await waitState(p,s=>s.shares===1)
 await Promise.all([shot(t,'teacher-share',350),shot(v,'tv-share',350),shot(p,'student-share',350)])
 console.log('완료',JSON.stringify((await read(p)).stats))
} catch(e){
 if(p){await shot(p,'failure');console.log('마지막 상태',JSON.stringify(await read(p)).slice(0,2100))}
 throw e
} finally{await h.close()}
