import {build} from 'vite'
import {resolve} from 'node:path'
import {readFile,writeFile} from 'node:fs/promises'
import {Classroom} from '../server/session.mjs'

// 새 가상 학급으로 재현 가능한 교실 한 곳만 담는다. 실행 중인 서버나 학급에 접속하지 않는다.
const scene=new Classroom(0).snapshot('student','s01')
scene.me.sit=false
scene.me.online=true
scene.me.joined=true
scene.epoch='hardware'
const {hash}=JSON.parse(await readFile('dist/release.json','utf8'))
const lib=(await readFile('public/licenses/nature.txt','utf8'))+'\n\n'+await readFile('public/licenses/libraries.txt','utf8')
const trees={}
for(const key of ['oak','birch']){
 const name='gs2-'+key+'.glb'
 trees[name]='data:model/gltf-binary;base64,'+(await readFile('public/nature/'+name)).toString('base64')
}
const font=(await readFile('node_modules/@fontsource/jua/files/jua-korean-400-normal.woff2')).toString('base64')
const icon=(await readFile('public/mark.svg')).toString('base64')
const template=await readFile('test/hardware.html','utf8')
const product=await build({
 configFile:false,publicDir:false,logLevel:'error',
 define:{__SAMPLE__:JSON.stringify(scene),__GAME_BUILD__:JSON.stringify(hash),__TREES__:JSON.stringify(trees)},
 build:{write:false,emptyOutDir:false,target:'es2022',rollupOptions:{
  input:resolve('test/hardware.ts'),output:{format:'iife',inlineDynamicImports:true}
 }}
})
const script=product.output.find(c=>c.type==='chunk'&&c.isEntry).code
const html=template.replace('%%APP%%',()=>script.replaceAll(/<\/script/gi,'<\\/script'))
 .replace('%%FONT%%',font).replaceAll('%%MARK%%',icon)
 .replace('%%NOTICE%%',()=>lib.replaceAll('&','&amp;').replaceAll('<','&lt;'))
 .replaceAll('%%HASH%%',hash)
// 측정 파일 자체에 외부 네트워크 요청을 허용하지 않는다.
const target='../학교기기_24명_성능측정.html'
await writeFile(target,html)
console.log(target,Buffer.byteLength(html),'바이트',hash)
