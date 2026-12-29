import {build} from 'vite'
import {createReadStream} from 'node:fs'
import {mkdir,open,readFile,readdir,rename,unlink} from 'node:fs/promises'
import {pipeline} from 'node:stream/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {oceanZones} from '../src/field/terrarium/ocean.ts'
import {canopyZones} from '../src/field/terrarium/canopy.ts'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
// 스크립트, 글꼴, 재질 생성 코드를 한 파일로 묶어 file://에서도 바로 동작한다.
const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{
 write:false,emptyOutDir:false,target:'es2022',minify:true,cssCodeSplit:false,
 lib:{entry:resolve('tools/nature-preview.js'),formats:['iife'],name:'HabitatPreview'}
}})
const files=(Array.isArray(result)?result:[result]).flatMap(v=>v.output)
const script=files.find(a=>a.type==='chunk').code
const css=files.find(a=>a.fileName.endsWith('.css')).source
const licenses=await Promise.all(['three','@fontsource/jua'].map(pkg=>readFile('node_modules/'+pkg+'/LICENSE','utf8')))
licenses.push(await readFile('public/fish/LICENSE.txt','utf8'))
licenses.push(await readFile('public/insects/LICENSE.txt','utf8'))
const fish=(await readdir('public/fish')).filter(name=>/^\d{4}\.glb$/.test(name)).sort()
const insects=(await readdir('public/insects')).filter(name=>/^[\w-]+\.glb$/.test(name)).sort()

// 파일마다 읽기 스트림이 3바이트 단위의 나머지를 처리해 중간에 패딩이 생기지 않는다.
async function* embed(id,path){
 yield '<script type="application/octet-stream" id="'+id+'">'
 yield* createReadStream(path,{encoding:'base64'})
 yield '</script>\n'
}
async function* page(){
 yield `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>그로잉스타즈 2 · 우리 반 생물도감 · 물고기 ${new Set(oceanZones.flatMap(z=>z.cards.map(c=>c.latin))).size}종과 곤충 ${canopyZones.flatMap(z=>z.cards).length}종, 식물</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#123c3b}
.gs-icon{display:inline-block;fill:none;stroke:currentColor;stroke-width:1.85;stroke-linecap:round;stroke-linejoin:round}
${css}
.bio .bio-top h2 small{font:700 12px 'Malgun Gothic',sans-serif;background:#0c27276b;border-radius:14px;padding:5px 11px}
.bio .bio-actions{display:none}
.bio .bio-top .bio-tools [data-pick=close] span{display:inline}
@media(max-width:680px){.bio .bio-top h2 small,.bio .bio-tools [data-pick=close] svg{display:none}}
@media(max-width:390px){.bio .bio-top h2{font-size:16px}.bio .bio-tools button{min-width:31px;padding:5px}}
</style></head><body>
<!--${licenses.join('\n').replaceAll('--','—')}-->
<script type="text/plain" id="sea-credit">${(await readFile('public/licenses/sea.txt','utf8')).replaceAll('</script','<\\/script')}</script>
<script type="text/plain" id="forest-credit">${(await readFile('public/licenses/forest.txt','utf8')).replaceAll('</script','<\\/script')}</script>
`
 for(const name of fish)yield* embed('fish-'+name.slice(0,-4),'public/fish/'+name)
 yield* embed('portraits','public/fish/portraits.webp')
 for(const name of insects)yield* embed('insect-'+name.slice(0,-4),'public/insects/'+name)
 yield* embed('insect-portraits','public/insects/portraits.webp')
 for(const name of await readdir('public/habitats'))if(name.endsWith('.webp'))yield* embed('place-'+name.slice(0,-5),'public/habitats/'+name)
 yield `<script>${script.replaceAll('</script','<\\/script')}</script></body></html>`
}

// 모든 파일이 온전히 들어간 뒤에만 이전 검수본을 교체한다.
await mkdir('evidence/nature',{recursive:true})
const output='evidence/nature/생물도감_3D.html'
const temp=output+'.'+process.pid+'.tmp'
const writer=(await open(temp,'wx')).createWriteStream()
try{
 await pipeline(page(),writer)
 await rename(temp,output)
}catch(error){
 await unlink(temp).catch(()=>{})
 throw error
}
console.log('3D 생물도감 검수본',Math.ceil(writer.bytesWritten/1024),'KiB')
