const fs=require('node:fs'), path=require('node:path')
const root=path.resolve(__dirname,'..'), lab=path.resolve(root,'../GS2_QuarterView_Lab'),lib=path.resolve(root,'../../3d assets')
const req=require('node:module').createRequire(path.join(lab,'package.json'))
const esbuild=req('esbuild'),{chromium}=req('playwright')
const assets=JSON.parse(fs.readFileSync(path.join(lib,'asset_library/data.js'),'utf8').replace(/^[^=]*=/,'').trim().replace(/;$/,'')).assets
const byID=new Map(assets.map((x,i)=>[x.id,{...x,idx:i}]))
const models=[
  ['oak',1240,1230,'큰 활엽수','풍성한 그늘','tree',1],
  ['birch',1212,1180,'자작나무','밝은 줄기','tree',2],
  ['apple',1302,976,'사과나무','붉은 열매','tree',3],
  ['sapling',1241,818,'어린 활엽수','엇갈린 가지','tree',4],
  ['slate',1279,568,'얕은 판석','납작한 층','stone',5],
  ['granite',1357,352,'화강암','부서진 모서리','stone',6],
  ['river',1397,312,'물가 바위','물에 닳은 면','stone',7],
  ['split',1348,320,'갈라진 돌','가운데 틈','stone',8],
].map(([key,id,goal,name,detail,kind,seed])=>{
  const x=byID.get('m'+String(id).padStart(5,'0'))
  if(!x || x.collection!=='angular'||!x.path.startsWith('angular/angular-common-nature-'))throw Error('원본 모델 확인 필요 '+id)
  return {key,id:x.id,goal,name,detail,kind,seed,src:x.path,bytes:x.size,tris:x.triangles}
})
function raw(m){return fs.readFileSync(path.join(lib,m.src)).toString('base64')}
function read(p){return fs.readFileSync(path.resolve(root,p),'utf8')}
function save(p,v){const f=path.resolve(root,p);if(!f.startsWith(root+path.sep))throw Error(f);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,v)}
function bundle(entry){
 return esbuild.buildSync({
  entryPoints:[path.join(__dirname,entry)],bundle:true,format:'iife',platform:'browser',target:'chrome110',
  minify:true,legalComments:'inline',write:false,charset:'utf8',alias:{'gs2':path.join(lab,'src')},nodePaths:[path.join(lab,'node_modules')]
 }).outputFiles[0].text
}
async function browserJob(task,viewport={width:1280,height:720}){
 const browser=await chromium.launch({channel:'chrome',headless:true, args:['--disable-background-timer-throttling']})
 try{
 const page=await browser.newPage({offline:true, viewport})
 page.on('pageerror',e=>console.log('오류',e.message.slice(0,200)))
 page.on('console',m=>{if(m.type()==='error')console.log('콘솔',m.text().slice(0,240))})
 await task(page,browser)
 }finally{await browser.close()}
}
module.exports={fs,path,lib,root,lab,assets,byID,models,raw,read,save,bundle,browserJob}
