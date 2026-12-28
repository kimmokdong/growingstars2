import {build} from 'vite'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {Classroom} from '../server/session.mjs'

// 서버를 실행하거나 저장된 교실을 읽지 않는다. 매번 같은 예시 학급에서 출발한다.
const root=fileURLToPath(new URL('../',import.meta.url))
const read=(name,encoding)=>readFile(resolve(root,name),encoding)
const scene=new Classroom(0).snapshot('student','s01')
scene.me.online=scene.me.joined=true
scene.epoch='offline-900'
scene.serverTime=0
if(scene.seats.length!==24)throw new Error('예시 학급 24명이 필요합니다.')
const files={}
const sources=['town','outer','links']
for(const key of sources){
  const filename=key+'.json'
  files[filename]=await read('public/map/'+filename,'utf8')
}
const source=JSON.parse(files['outer.json']).sources
if(source.radius!==900||!source.timestamp)throw new Error('확장 지도 900m를 확인해 주세요.')
const trees={}
for(const key of ['oak','birch','apple','sapling','slate','river','split','granite']){
  const name='gs2-'+key+'.glb'
  trees[name]='data:model/gltf-binary;base64,'+(await read('public/nature/'+name)).toString('base64')
}
const notice=[
  '지도 원본과 가공 지도  © OpenStreetMap contributors · ODbL 1.0',
  source.copyright,source.license,'900m 지도 원문 기준 '+source.timestamp,
  '이 파일에 학교, 주변 동네, 가상 연결로를 함께 넣었습니다. 건물 마감과 조경, 시설은 추정과 창작입니다.',
  '실제 통행과 낚시 안내로 사용하지 마세요.','','출처  dogfooter · kArchive 3D Models',
  await read('public/licenses/nature.txt','utf8'),
  await read('public/licenses/places.txt','utf8'),
  await read('public/licenses/libraries.txt','utf8')
].join('\n')
const font=(await read('node_modules/@fontsource/jua/files/jua-korean-400-normal.woff2')).toString('base64')
const icon=(await read('public/mark.svg')).toString('base64')
const template=await read('test/hardware.html','utf8')
let linked=false
const product=await build({
  root,configFile:false,publicDir:false,logLevel:'error',envFile:false,
  define:{__SAMPLE__:JSON.stringify(scene),__TREES__:JSON.stringify(trees)},
  // 이 출력물의 지도 모듈 안에서만 fetch를 메모리 응답으로 연결한다.
  // 브라우저의 전역 fetch와 src, dist는 변경하지 않는다.
  plugins:[{
    name:'town-hardware-map',enforce:'pre',
    transform(code,id){
      if(!id.replaceAll('\\','/').endsWith('/src/town/map.ts'))return
      if(!code.includes('await fetch('))throw Error('지도 읽기 경로가 달라졌습니다. 오프라인 연결 코드를 확인하세요.')
      linked=true
      return 'const bundledMap:Record<string,string>='+JSON.stringify(files)+'\n'+
        'const fetch=async(url:string)=>{const key=url.split("/").at(-1)!;if(!Object.hasOwn(bundledMap,key))throw Error("파일에 없는 지도 "+key);return new Response(bundledMap[key])}\n'+code
    }
  }],
  build:{write:false,emptyOutDir:false,outDir:resolve(root,'evidence/hardware'),target:'es2022',
    rollupOptions:{input:resolve(root,'test/hardware.ts'),output:{format:'iife',inlineDynamicImports:true}}}
})
const artifacts=(Array.isArray(product)?product:[product]).flatMap(v=>v.output)
if(!linked||artifacts.length!==1||!artifacts[0].isEntry)throw Error('단일 HTML에 넣을 지도와 3D 장면 구성을 확인해 주세요.')
const script=artifacts[0].code
const raw=template.replace('%%APP%%',()=>script.replaceAll(/<\/script/gi,'<\\/script'))
  .replace('%%FONT%%',font).replaceAll('%%MARK%%',icon)
  .replace('%%NOTICE%%',()=>notice.replaceAll('&','&amp;').replaceAll('<','&lt;'))
// 메인 게임의 빌드 시각에 의존하지 않는 측정 전용 버전이다.
const hash=createHash('sha256').update(raw).digest('hex').slice(0,14)
const html=raw.replaceAll('%%HASH%%',hash)
if(/%%[A-Z_]+%%/.test(html))throw Error('누락된 HTML 자리표시자가 있습니다.')
const street=process.argv.includes('--neighborhood')
const out=resolve(root,'evidence/renewal/devices')
if(street)await mkdir(out,{recursive:true})
const target=street?resolve(out,'학교기기_한빛마을_성능측정.html'):resolve(root,'../학교기기_확장판_성능측정.html')
await writeFile(target,html,'utf8')
console.log(target,Buffer.byteLength(html),'바이트 · 측정판',hash)
