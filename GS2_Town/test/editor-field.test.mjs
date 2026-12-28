import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {runInNewContext,Script} from 'node:vm'
import {rebuild,sourceJSON} from '../tools/editor-build.mjs'

const [editor,html]=await Promise.all(['mapping/editor.html','public/building-map.html'].map(p=>readFile(new URL('../'+p,import.meta.url),'utf8')))
const raw=sourceJSON(html),data=JSON.parse(raw)
const script=editor.split('<script>')[1].split('</script>')[0]
const cut=(a,b)=>script.slice(script.indexOf(a),script.indexOf(b))
const core=cut('const key=data.schema','const map=$')+cut('function area(','function build(')+cut('// 활동 배치와 수정본의 변환','// 활동 편집기')+cut('const distance=','function path(')
const run=(code,values={})=>runInNewContext(core+'\n'+code,{data,hint:{addEventListener(){}},...values})
const copy=value=>JSON.parse(JSON.stringify(value))
const known=data.buildings[0].id
const old={schema:data.schema,baseDate:data.date,edits:{[known]:{name:'우리 상가',levels:3,front:1},u12345:{xy:[[1,1],[5,1],[1,5]],name:'새 건물'}}}
const base={
 schema:'gs2-field-1',mapVersion:'한빛마을-900',
 areas:[{id:'front',name:'산책로',open:true,xy:[[52,-14],[74,-14],[74,62],[52,62]]}],
 battle:{id:'paper-lawn',name:'숲 가장자리',xy:[[-46,63.5],[10,63.5],[10,79],[-46,79]],safe:[-8,58.6]},
 habitats:[{id:'grass',kind:'grass',center:[59.3,49],r:4}],
 bins:[{id:'gate',center:[55.6,10.5],r:.55,yaw:1.571}],
 litter:{off:[],add:[{id:'paper',x:59,z:12}]},
 digs:[{id:'seed',x:60,z:22,area:'front',place:'꽃밭'}],
 arenas:[{id:'lawn',name:'잔디 마당',xy:[[8,61.5],[56,61.5],[56,79.5],[8,79.5]]}]
}
const field={schema:base.schema,areas:[{...base.areas[0],open:false}],digs:base.digs,extra:{name:'다음 활동',values:[0,null,false]}}

test('이전 수정본은 건물과 직접 그린 도형을 유지하고 활동은 비운다',()=>{
 const result=run('unpack(old)',{old})
 assert.deepEqual(copy(result),{edits:old.edits,field:{}})
 assert.equal(run('Object.hasOwn(pack({},{}),"field")'),false)
})

test('건물과 활동을 함께 내보내고 다시 읽을 때 모르는 항목도 남긴다',()=>{
 const file={...old,field}
 const result=run('const f=unpack(file);unpack(JSON.parse(JSON.stringify(pack(f.edits,f.field))))',{file})
 assert.deepEqual(copy(result),{edits:old.edits,field})
 assert.throws(()=>run('unpack({...old,field:{areas:[{id:"front",xy:[]}]}})',{old}),/활동 구역/)
})

test('교사 화면과 지도 편집기는 같은 활동 배치 파일을 주고받는다',async t=>{
 globalThis.location={search:''}
 t.after(()=>{delete globalThis.location})
 const {editorFile,readLayoutFile}=await import('../src/teacher-zones.ts')
 const layout={...base,areas:field.areas}
 const file=editorFile({base,layout,revision:1})
 const unpacked=run('unpack(file)',{file})
 assert.deepEqual(copy(unpacked),{edits:{},field:{schema:base.schema,mapVersion:base.mapVersion,areas:field.areas}})
 const saved=run('pack(old.edits,unpack(file).field)',{file,old})
 assert.deepEqual(readLayoutFile(JSON.stringify(saved),base),file.field)
})

test('구역 이동은 해당 묶음만 교체하고 꼭짓점과 전체 이동을 구별한다',()=>{
 const result=run(`const entry=fieldItems(base)[0]
 const moved=fieldMove(entry,1,.1,-.2)
 const patch=fieldPatch(base,{extra:{a:1}},fieldChange(base,entry,moved))
 const all=fieldMove(entry,-1,1,2)
 ;({patch,all,original:entry.xy,edge:nearestEdge(entry.xy,[65,-13]).edge})`,{base})
 assert.deepEqual(copy(result.patch),{schema:base.schema,mapVersion:base.mapVersion,extra:{a:1},areas:[{...base.areas[0],xy:[[52,-14],[74.1,-14.2],[74,62],[52,62]]}]})
 assert.deepEqual(copy(result.all.xy),[[53,-12],[75,-12],[75,64],[53,64]])
 assert.deepEqual(copy(result.original),base.areas[0].xy)
 assert.equal(result.edge,0)
})

test('활동 종류별 위치와 후보 끄기를 배치 형식으로 기록한다',()=>{
 const result=run(`const items=fieldItems(base)
 const find=kind=>items.find(v=>v.kind===kind)
 ;({kinds:items.map(v=>v.kind),dig:fieldChange(base,find('digs'),{off:true}),
 litter:fieldChange(base,find('litter'),{off:true}),safe:fieldMove(find('safe'),-1,1,0),
 bin:fieldMove(find('bins'),-1,0,.1),inArea:inside(base.areas[0].xy,[60,22])})`,{base})
 assert.deepEqual(copy(result.kinds),['areas','battle','arenas','habitats','bins','digs','safe','litter'])
 assert.deepEqual(copy(result.dig.digs),[{...base.digs[0],off:true}])
 assert.deepEqual(copy(result.litter.litter),{...base.litter,off:['paper']})
 assert.deepEqual(copy(result.safe),{safe:[-7,58.6]})
 assert.deepEqual(copy(result.bin),{center:[55.6,10.6]})
 assert.ok(result.inArea)
})

test('배치 자체와 기본값·수정본을 담은 응답을 모두 읽는다',()=>{
 const wrapped={base,edits:field,layout:{...base,...field},revision:3}
 const result=run(';[getLayout(base),getLayout(wrapped)]',{base,wrapped})
 assert.deepEqual(copy(result[0].layout),base)
 assert.deepEqual(copy(result[0].edits),{})
 assert.deepEqual(copy(result[1].edits),field)
 assert.throws(()=>run('getLayout({error:"교사 전용"})'),/활동 구역/)
})

const io=cut('const params=new URLSearchParams','function switchLayer(')
test('파일은 서버 없이 열고 학생 주소와 교사 조회 실패에서는 활동을 숨긴다',async()=>{
 const opened=[],urls=[]
 const vm={URLSearchParams,saveNote(){},msg(){},$:()=>({}),switchLayer:open=>opened.push(open),
  fetch:async url=>{urls.push(url);return {ok:false,json:async()=>({error:'교사 전용'})}}}
 const location={hostname:'localhost',protocol:'http:',search:'?layer=field&as=student'}
 await run(io+'showField()',{...vm,location})
 assert.deepEqual(urls,[])
 await run(io+'showField()',{...vm,location:{...location,search:'?layer=field'}})
 assert.deepEqual(urls,['/api/field/layout?as=teacher&room=demo'])
 assert.deepEqual(opened,[])
 await run(io+'showField()',{...vm,location:{...location,protocol:'file:'}})
 assert.deepEqual(opened,[true])
 assert.equal(urls.length,1)
})

test('교사용 요청에만 활동을 열고 실패한 항목과 이유를 남긴다',async()=>{
 const calls=[],elements={},selected=[]
 const fetch=async(url,options)=>{
  calls.push([url,options])
  if(url.startsWith('/api/field/layout'))return {ok:true,json:async()=>base}
  if(url.startsWith('/api/state'))return {ok:true,json:async()=>({epoch:'학급'})}
  return {ok:false,json:async()=>({error:'차도와 겹쳐요.',at:'front'})}
 }
 const vm={URLSearchParams,fetch,crypto:{randomUUID},location:{protocol:'http:',hostname:'localhost',search:'?layer=field&room=studio'},
  $:id=>elements[id]??={},saveNote(){},msg(){},fieldPanel(){},paint(){},switchLayer(){},selectField:id=>selected.push(id),clone:copy,field}
 const result=await run(io+`;(async()=>{
  await showField()
  fieldEdits=field
  await saveField()
  return fieldError
 })()`,vm)
 assert.equal(calls[0][0],'/api/field/layout?as=teacher&room=studio')
 assert.equal(calls[1][0],'/api/state?as=teacher&room=studio&who=s01')
 assert.equal(calls[2][0],'/api/event?as=teacher&room=studio&who=s01&receipt=1')
 assert.equal(calls[2][1].method,'POST')
 const request=JSON.parse(calls[2][1].body)
 assert.deepEqual(request,{epoch:'학급',id:request.id,type:'field-layout',data:{patch:field}})
 assert.ok(request.id)
 assert.deepEqual(selected,['front'])
 assert.deepEqual(copy(result),{at:'front',text:'차도와 겹쳐요.'})
})

test('지도 원본의 건물과 틀 재생성 결과가 일치한다',()=>{
 // 건물 자료 자체는 mapping/check_blocks.py가 검사한다.
 assert.ok(data.buildings.length>400)
 assert.equal(new Set(data.buildings.map(b=>b.id)).size,data.buildings.length)
 assert.equal(rebuild(editor,html),html)
 assert.equal(rebuild(editor.replaceAll('\n','\r\n'),html),html)
 assert.equal(sourceJSON(rebuild(editor,html)),raw)
 assert.throws(()=>rebuild(editor+'__DATA__',html),/원본 위치/)
 new Script(script)
})
