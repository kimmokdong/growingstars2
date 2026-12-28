const {fs,raw,bundle,root,path,read,save}=require('./common.cjs')
const meta=JSON.parse(read('models/manifest.json'))
function bounds(list){
 const min=[Infinity,Infinity,Infinity],max=min.map(v=>-v)
 for(const b of list){
  const f=Buffer.from(b,'base64'),g=JSON.parse(f.subarray(20,20+f.readUInt32LE(12)))
  for(const mesh of g.meshes)for(const p of mesh.primitives){
   const acc=g.accessors[p.attributes.POSITION]
   for(let i=0;i<3;i++){min[i]=Math.min(min[i],acc.min[i]);max[i]=Math.max(max[i],acc.max[i])}
  }
 }
 return {min,max}
}
const data=Object.fromEntries(meta.map(m=>{
 const original=raw(m),d=fs.readFileSync(path.join(root,m.file)).toString('base64')
 return [m.key,{raw:original,d,bounds:bounds([original,d])}]
}))
const js=bundle('app.js').replace(/<\/script/gi,'<\\/script')
const html=read('work/layout.html').replace('/*DATA*/',()=>('window.GS2_MODELS='+JSON.stringify(data))).replace('/*APP*/',()=>js)
save('index.html',html)
const credit=read('models/NOTICE.txt').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const portable=html.replace('<title>D안 자연물 비교실','<title>학생 24명 기기 테스트')
 .replace(/<a href="\.\/catalog\.html"[^>]*>[\s\S]*?<\/a>/,'<button id="help" aria-label="조작법" title="조작법">?　조작법</button>')
 .replace('<b>자연물 비교실</b>','<b>학교 기기 테스트</b>')
 .replace('<canvas id="game"',()=>read('work/device.html').replace('<!--CREDITS-->',()=>credit)+'\n <canvas id="game"')
 .replace('</body>',()=>'<script>document.getElementById("help").onclick=()=>document.getElementById("guide").showModal()</script>\n</body>')
save('학교기기_24명_비교.html',portable)
console.log('모델',meta.length,'비교실',fs.statSync(path.join(root,'index.html')).size)
