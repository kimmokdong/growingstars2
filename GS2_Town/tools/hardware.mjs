import {build} from 'vite'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {Classroom} from '../server/session.mjs'
import {unjeongField} from '../src/field/shared/outings.ts'

// 서버를 실행하거나 저장된 교실을 읽지 않는다. 매번 같은 예시 학급에서 출발한다.
const root=fileURLToPath(new URL('../',import.meta.url))
const read=(name,encoding)=>readFile(resolve(root,name),encoding)
const school=process.argv.includes('--school')
const opened=['school','saeam']
const region='운정초·새암 구역'
const street=process.argv.includes('--neighborhood')
if(school&&street)throw Error('측정판을 하나만 선택해 주세요.')
const room=new Classroom(0)
const scene=room.snapshot('student','s01')
scene.me.online=scene.me.joined=true
scene.epoch=school?'offline-school':'offline-900'
scene.serverTime=0
// 무작위 쓰레기는 장면에 그리지 않는다. 같은 소스에서 측정판 번호가 바뀌지 않게 뺀다.
delete scene.field.litter
if(scene.seats.length!==24)throw new Error('예시 학급 24명이 필요합니다.')
const files={}
const sources=['town','outer','links']
if(school)sources.push('unjeong')
for(const key of sources){
  const filename=key+'.json'
  files[filename]=await read('public/map/'+filename,'utf8')
}
const source=JSON.parse(files['outer.json']).sources
if(source.radius!==900||!source.timestamp)throw new Error('확장 지도 900m를 확인해 주세요.')
const trees={}
const wild={}
if(school)for(const id of ['ff-4119ac29','ff-20a41658']){
  wild[id]='data:application/octet-stream;base64,'+(await read('public/wild/'+id+'.bin')).toString('base64')
}
for(const key of ['oak','birch','apple','sapling','slate','river','split','granite']){
  const name='gs2-'+key+'.glb'
  trees[name]='data:model/gltf-binary;base64,'+(await read('public/nature/'+name)).toString('base64')
}
const notice=[
  '지도 원본과 가공 지도  © OpenStreetMap contributors · ODbL 1.0',
  source.copyright,source.license,(school?'운정 전체 지도 · 바탕 지도':'900m 지도')+' 원문 기준 '+source.timestamp,
  '이 파일에 학교, 주변 동네, 가상 연결로를 함께 넣었습니다. 건물 마감과 조경, 시설은 추정과 창작입니다.',
  '실제 통행과 낚시 안내로 사용하지 마세요.','','출처  dogfooter · kArchive 3D Models',
  await read('public/licenses/nature.txt','utf8'),
  await read('public/licenses/places.txt','utf8'),
  await read('public/licenses/libraries.txt','utf8')
].join('\n')
const font=(await read('node_modules/@fontsource/jua/files/jua-korean-400-normal.woff2')).toString('base64')
const icon=(await read('public/mark.svg')).toString('base64')
let template=await read('test/hardware.html','utf8')
if(school)template=template
  .replace('학교 기기 24명 측정',region+' · 학교 기기 24명 측정')
  .replace('학교 주변 900m',region)
  .replace('그로잉스타즈 2 · 오프라인',region+' · 오프라인')
  .replace('반경 900m 확장판',region)
  .replace('가상 학생 24명 · 약 1분','가상 학생 24명 · 11장면 · 약 110초')
  .replace('약 1분간','약 110초간')
  .replace('실제 동시 접속, 통신, 전투와 게임 메뉴','실제 동시 접속, 통신과 게임 메뉴')
  .replace('문구점 거리와 8단지 상가는 아래 목록에서 따로 볼 수 있습니다. 두 곳의 미리보기는 자동 측정 6구간에 포함되지 않습니다.',
    '운정 전체 지도를 준비하고 '+region+'을 열어 11장면을 측정합니다. 야외 9장면은 게임 기본 카메라로 봅니다. 새암 숲에서는 방해꾼이 학생을 쫓아 모인 뒤 측정을 시작합니다. TXT에는 0.2초마다 확인한 화면 안 최대 수를 기록합니다.')
  .replace('<script>%%APP%%','<div hidden id="s-hud"><div id="s-top-left"></div><div class="s-action-area"></div><div id="s-flash"></div><div id="s-dodge"><i></i></div><div id="s-skill"><i></i></div></div><script>%%APP%%')
  .replace('<select id="season"','<select hidden id="season"')
const replace=(code,from,to)=>{
  if(!code.includes(from))throw Error('오프라인 연결 코드를 확인하세요. '+from)
  return code.replace(from,to)
}
let linked=false
const product=await build({
  root,configFile:false,publicDir:false,logLevel:'error',envFile:false,
  resolve:{dedupe:['three']},
  define:{__SCHOOL__:JSON.stringify(school),__SAMPLE__:JSON.stringify(scene),__TREES__:JSON.stringify(trees),
    ...(school?{'location.search':JSON.stringify('?room=stars&who=s01'),__OPEN__:JSON.stringify(opened),__REGION__:JSON.stringify(region),
      __WILD__:JSON.stringify(wild),__BATTLE__:JSON.stringify(unjeongField(room.field.world.layout).battle)}:{})},
  // 이 출력물의 지도 모듈 안에서만 fetch를 메모리 응답으로 연결한다.
  // 브라우저의 전역 fetch와 src, dist는 변경하지 않는다.
  plugins:[{
    name:'town-hardware-map',enforce:'pre',
    transform(code,id){
      const path=id.replaceAll('\\','/')
      if(school&&path.endsWith('/src/field/index.ts')){
        return replace(code,'const registry={foes,bugs,outings,litter,finder,terrarium,puzzle,tag,neighborhood}','const registry={bugs}')
      }
      if(school&&path.endsWith('/src/field/wildModel.ts')){
        return replace(code,"fetch('/wild/'+id+'.bin')","fetch(__WILD__[id])")
      }
      if(school&&path.endsWith('/src/encounters/index.ts'))return replace(code,"import './challenge.css'",'')
      if(school&&path.endsWith('/src/field/foes/scene.ts'))return replace(code,"import './scene.css'",'')
      if(path.endsWith('/src/town/index.ts')){
        return replace(code,",import('./ambience'),",',Promise.resolve({townAmbience:()=>undefined}),')
      }
      if(!path.endsWith('/src/town/map.ts'))return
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
const out=resolve(root,'evidence/renewal/devices')
if(street)await mkdir(out,{recursive:true})
const target=street?resolve(out,'학교기기_한빛마을_성능측정.html'):
  resolve(root,school?'../학교기기_운정초새암_성능측정.html':'../학교기기_확장판_성능측정.html')
await writeFile(target,html,'utf8')
console.log(target,Buffer.byteLength(html),'바이트 · 측정판',hash)
