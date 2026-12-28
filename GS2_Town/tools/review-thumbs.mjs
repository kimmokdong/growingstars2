// 원본 플레이 캡처는 그대로 두고 오프라인 목록에 쓰는 작은 미리보기만 별도로 생성한다.
import {spawnSync} from 'node:child_process'
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {dirname,resolve,relative,isAbsolute} from 'node:path'
import {fileURLToPath} from 'node:url'
const base=dirname(fileURLToPath(new URL('../evidence/renewal/index.html',import.meta.url)))
let page=await readFile(resolve(base,'index.html'),'utf8')

async function measured(html){
 const read=async name=>JSON.parse(await readFile(resolve(base,name+'.json'),'utf8'))
 const {hash}=await read('../../dist/release')
 const report=await read('final/verified/results'),many=await read('final/pages24/results')
 const actors=await read('final/verified/class24/results'),hardware=await read('hardware/results')
 const field=await read('final/field/results'),front=await read('final/front-access')
 const editor=await read('editor84/map/results'),movie=await read('final/street-tour')
 const routes=await read('final/routes/views')
 assert.equal(routes.count,front.roads.count)
 assert.ok(routes.all.linked>0&&routes.all.separated>0)
 assert.deepEqual(routes.errors,[])
 assert.deepEqual(routes.all.failures,[])
 const paths=await read('final/discovery-paths'),choices=await read('editor84/choices/result')
 const compare=await read('compare/results')
 const load=await read('hardware/stores'),signs=await read('editor84/signs/results')
 assert.equal(load.revision,hardware.revision)
 assert.equal(signs.signs,front.shops)
 assert.equal(signs.buildings,front.buildings)
 assert.equal(signs.route.length,front.buildings)
 for(const q of [report,many,movie,load,signs,await read('final/tour-activity/results')]){
   assert.equal(q.build,hash,'이전 판 시험 기록과 구분')
   assert.equal(q.passed,true)
 }
 assert.ok(report.tests.length>0&&report.tests.every(t=>t.exit===0))
 for(const key of ['walk','road','rail','paper','dodge-battle','dodge-arena1']){
   assert.equal((await read('final/'+key+'/results')).passed,true,key)
 }
 assert.ok(paths.passed&&front.passed&&field.passed&&choices.ok&&hardware.ok&&compare.ok)
 assert.equal(hardware.revision,compare.reference)
 assert.equal(actors.metrics.yard.actors,24)
 assert.equal(many.sessions,24)
 assert.equal(many.seated,24)
 assert.equal(many.recall.students,24)
 assert.equal(many.notice.delivered,25)
 const all=many.phases.find(p=>p.count===24)
 assert.ok(all&&Number.isFinite(all.medianHz))
 assert.equal(editor.geo.signs,front.shops)
 assert.equal(editor.geo.crossings,front.roads.count)
 assert.equal(movie.sha256,createHash('sha256').update(await readFile(resolve(base,'final/street-tour.mp4'))).digest('hex'))
 const total=field.activities.reduce((t,row)=>t+row.frames,0)
 assert.equal(field.activities.length,3)
 assert.ok(field.activities.every(a=>a.frames>0&&Object.values(a.interruptions).every(c=>c===0)))
 let i=0
 html=html.replace(/data-time="[\d.]+"><b>\d\d:\d\d<\/b>/g,()=>{
    const clip=movie.clips[i++]
    return `data-time="${(clip.start/movie.fps).toFixed(3)}"><b>${clip.chapter}</b>`
 })
 assert.equal(i,movie.clips.length)
 const changes=[
   [/<span data-hz>[^<]+<\/span>/,`<span data-hz>${all.medianHz.toFixed(1)}Hz</span>`],
   [/GS2 · [0-9a-f]{14}/,'GS2 · '+hash],
   [/\d+개 건물<\/b>가게 \d+칸을 \d+개 면에 배치/,`${front.buildings}개 건물</b>가게 ${front.shops}칸을 ${front.faces}개 면에 배치`],
   [/\d+개 횡단 지점<\/b>상가 앞 \d+곳을/,`${front.roads.count}개 횡단 지점</b>상가 앞 ${front.paths.length}곳을`],
   [/\d+개 상호 후보/,editor.geo.shops+'개 상호 후보'],
   [/[\d,]+프레임<\/b>세 활동/,total.toLocaleString('ko-KR')+'프레임</b>세 활동'],
   [/<b data-fps>[^<]+<\/b>/,`<b data-fps>${actors.metrics.yard.fps.toFixed(1)} fps</b>`]
 ]
 for(const [pattern,next] of changes){assert.ok(pattern.test(html),pattern);html=html.replace(pattern,next)}
 return html
}
if(process.argv.includes('--measured'))page=await measured(page)

const directory=resolve(base,'ui/photos')
await mkdir(directory,{recursive:true})
let original=0,small=0,count=0
for(const [,name,img] of page.matchAll(/data-full="([^"]+\.png)" src="(ui\/photos\/[0-9]+\.webp)"/g)){
 const src=resolve(base,name),out=resolve(base,img)
 const part=relative(dirname(base),src)
 if(isAbsolute(part)||part.startsWith('..')||dirname(out)!==directory)throw Error('사진 경로 확인')
 const cmd=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-threads','2','-i',src,'-vf',
  'scale=332:188:force_original_aspect_ratio=increase,crop=332:188','-frames:v','1','-c:v','libwebp','-quality','84','-y',out],{windowsHide:true})
 if(cmd.status!==0)throw Error(cmd.error?.message??cmd.stderr.toString().slice(0,220))
 original+=(await stat(src)).size;small+=(await stat(out)).size;count++
}
if(!count)throw Error('목록에 원본 사진이 없습니다.')
if(process.argv.includes('--measured'))await writeFile(resolve(base,'index.html'),page)
console.log({count,original,small})
