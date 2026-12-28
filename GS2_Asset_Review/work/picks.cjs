const {byID,assets,root,lib,fs,path,save,read,lab}=require('./common.cjs')
const {pathToFileURL}=require('node:url')
const primary=JSON.parse(read('models/manifest.json'))
const perf=JSON.parse(read('test/performance.json'))
const tags=['나무와 바위','물가와 식물','학교와 공원','낚시와 채집']
const notes=[
 '굵은 줄기에서 좌우로 다른 높이의 가지가 뻗는다. 낮은 가지가 길을 가리지 않도록 돌려 다리 건너편에 둔다.',
 '밝은 수피에 짧은 검은 무늬가 있다. 진한 활엽수 사이에서 길의 굽은 지점을 표시하기 좋다.',
 '열매 15개를 입체로 분리했다. 붉은색을 수확 신호로 쓸 수 있어 잎만 보고 찾는 부담이 작다.',
 '한쪽으로 뻗은 가지 사이가 비어 있다. 시야를 확보해야 하는 다리 입구와 가로등 옆에 어울린다.',
 '윗면이 넓고 얇은 돌이 여러 겹으로 벌어진다. 경계가 뭉개지지 않도록 다른 돌보다 면을 더 남겼다.',
 '큰 면과 짧게 깨진 면이 함께 보인다. 시냇가의 큰 바위와 나무 아래의 그늘을 잇는 용도로 쓴다.',
 '모서리가 닳은 입체를 유지하고 이끼를 덜 선명하게 구웠다. 수면에 밑부분을 살짝 묻으면 물가가 자연스럽다.',
 '가운데 갈라진 선이 작은 화면에도 남는다. 물가 바위와 번갈아 써서 돌의 크기와 방향이 반복되지 않도록 한다.'
]
const extra=[
 [31289,0,'비스듬한 수관','TerraToon','32²','굽은 가지가 잘 드러난다. 비어 있는 수관 끝에 잎 카드만 보충하는 대안이다.'],
 [31316,0,'가지가 드러난 고목','TerraToon','32²','줄기와 빈 가지의 윤곽을 살려 잎이 적은 계절이나 숲 가장자리에 쓴다.'],
 [31194,0,'모서리가 꺾인 바위','Stylized Rock','32²','168면으로 큰 바위의 각이 읽힌다. 저사양 기기에서 개울가의 먼 바위로 우선 검토한다.'],
 [31160,0,'층진 암벽','Stylized Rock','32²','평평한 윗면과 단차가 있어 맵 가장자리나 낮은 언덕의 경계로 좋다.'],
 [21421,0,'잔돌 무더기','LumaGrove','1024²','돌 네 개를 한 묶음으로 놓을 수 있다. 공용 재질을 입혀 큰 바위 사이의 빈틈을 채운다.'],
 [28692,0,'이끼 낀 층암','NatureForge','2048²','밝은 이끼 띠가 어두운 면의 층을 구분한다. 텍스처를 줄여서 배경 언덕에 소수만 쓴다.'],
 [28588,0,'낮은 너럭바위','Meadow & Farm','색 지도 없음','납작하고 불규칙한 모양이 징검돌에 적합하다. 원본의 여러 메시를 합치고 공용 돌 재질을 입힌다.'],
 [28983,1,'넓은 잎 관목','NatureForge','2048²','잎이 겹치는 윤곽이 분명하다. 원본을 반복 배치하기보다 잎의 배치와 색 분리 참고용으로 좋다.'],
 [28789,1,'주홍 갓버섯','NatureForge','2048²','붉은 갓과 흰 점이 주변 풀과 구분된다. 채집 지점에 놓기 전에 텍스처 해상도를 줄인다.'],
 [8538,1,'수련잎 한 장','Aztec Jungle','1024²','삼각형 34개에 원본은 4MB가 넘는다. 무거운 내장 이미지를 떼고 수련잎 한 장의 무늬만 공용으로 쓰는 후보.'],
 [843,2,'낮은 나무 벤치','Angular','1024²','청록 다리와 널판이 교문 배색에 맞는다. 강조할 쉼터 한 곳에 맞추고 반복 사용 시 등받이 없는 간단한 구조로 줄인다.'],
 [1129,2,'두 높이의 음수대','Angular','1024²','운동장 옆에서 학교라는 장소를 알리는 물건이다. 작은 수도꼭지와 배관의 면을 줄이는 편이 좋다.'],
 [17592,2,'지붕 달린 정원등','Gravefield','색 지도 없음','남색 기둥과 크림색 유리 재질로 통일하면 산책로를 따라 반복 배치하기 좋다.'],
 [10070,2,'농구 골대','Cartoon City','1024²','옅은 판과 주황색 림이 운동장의 정체성을 살린다. 학교 외곽에 한 쌍으로 배치하기 좋다.'],
 [1284,2,'꽃 핀 화단','Angular','1024²','청록 화분과 작은 꽃의 색이 교문에 잘 맞는다. 꽃송이는 몇 가지 색을 묶은 카드로 단순화하기 좋다.'],
 [6459,3,'낚싯대와 릴','RG Poly','1024²','릴과 손잡이가 구분된다. 손의 회전축과 낚싯줄이 나가는 끝점 위치를 맞춰야 한다.'],
 [3101,3,'민물 메기','물고기','2048²','큰 도감과 낚시 성공 연출에 쓰기 좋다. 물속에서 여러 마리를 그릴 때는 별도의 작은 실루엣 모델이 유리하다.'],
 [2893,3,'과일 수확 상자','Angular','1024²','상자 속 사과와 배가 위에서 보인다. 채집 결과를 놓는 지점에 배치하고 상자와 과일의 면을 함께 줄인다.'],
 [1305,3,'허브 재배대','Angular','1024²','모둠 텃밭의 수확 가능한 구역을 나타내기 좋다. 잎 묶음을 재사용하면 여러 줄을 만들 수 있다.'],
 [959,3,'모종삽과 물뿌리개','Angular','1024²','관리 도구가 달린 계단형 원예대다. 텃밭 입구처럼 역할이 분명한 곳 한 군데에 쓴다.']
]
const doc={'p080':'p080-001.txt','p082':'p082-001.txt','p054':'p054-002.txt','p062':'p062-000.txt','p063':'p063-000.txt','p003':'p003-000.txt'}
function link(rel){
 if(!fs.existsSync(path.join(lib,rel)))throw Error('에셋 경로 없음 '+rel)
 return '../../3d%20assets/'+rel.split('/').map(encodeURIComponent).join('/')
}
function common(x){
 const file=path.join(lib,x.path),f=fs.readFileSync(file)
 const m=JSON.parse(f.subarray(20,20+f.readUInt32LE(12)))
 const tri=m.meshes.flatMap(v=>v.primitives).reduce((s,p)=>s+m.accessors[p.indices??p.attributes.POSITION].count/3,0)
 if(tri!==x.triangles||f.length!==x.size)throw Error('원본 메타데이터 확인 필요 '+x.id)
 const lic=x.pack?doc[x.pack]?'itch/asset_catalog/documents/'+doc[x.pack]:null:'LICENSE.txt'
 const state=!x.pack?'dogfooter':!lic?'사용 조건 미확인':x.pack==='p003'?'교육용 문구 확인':['p062','p063'].includes(x.pack)?'동봉 문서 확인':'게임 내 포함 허용'
 return {id:x.id,path:x.path,file:x.fileName,thumb:link(x.preview),source:link(x.path),pack:x.pack||x.collection,license:lic?link(lic):'',state,size:x.size,tri:x.triangles,sourceType:x.previewKind}
}
const selected=primary.map((m,i)=>({...common(byID.get(m.id)),key:m.key,name:m.name,note:notes[i],desc:m.detail,converted:m.conv,body:m.body,cards:m.cards,glb:m.file,bytes:m.size}))
const others=extra.map(([i,g,title,brand,map,note])=>({...common(assets[i]),name:title,category:tags[g],g,brand,map,note}))
const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"'
const csv=[['이름','구분','카탈로그 ID','소장 폴더 기준 원본','원본 삼각형','원본 바이트','원본 색상 텍스처','D안 파일','D안 삼각형','D안 바이트','리프 카드 장수','상태','근거 문서','적용 의견'],
 ...[...selected,...others].map(v=>[v.name,v.category||'장면 적용',v.id,v.path,v.tri,v.size,v.map||'1024²',v.glb,v.converted,v.bytes,v.cards,v.state,v.license?decodeURIComponent(v.license.split('3d%20assets/').pop()):'',v.note])]
save('후보_목록.csv','\ufeff'+csv.map(row=>row.map(quote).join(',')).join('\r\n'))
const bytes=primary.reduce((s,m)=>s+m.bytes,0),size=primary.reduce((s,m)=>s+m.size,0),tris=primary.reduce((s,m)=>s+m.tris,0),conv=primary.reduce((s,m)=>s+m.conv,0)
const data={selected,others,tags,perf:perf.summary,stats:{bytes,size,tris,conv},count:assets.filter(a=>a.kind==='model').length,packs:assets.filter(a=>a.kind==='pack').length}
save('work/picks.json',JSON.stringify(data,null,2))
const notices=[
 '그로잉스타즈 2 · D안 자연물 검토 파일',
 '출처 dogfooter · kArchive 3D Models',
 '소장처의 Angular 원본 8개를 사용해 검토용 경량 모델을 만들었습니다. 모델별 원본 경로는 manifest.json에 있습니다.',
 '원본 GLB, 경량 GLB 모두 AI 학습에 사용하지 마세요. 별도 팩의 후보는 도감에 로컬 경로로만 연결했습니다.',
 '본게임에 넣을 때도 dogfooter 출처를 유지하세요. 학교용 검토 자료이며 모델 단독 재배포에 관한 허가를 추가로 확인하지 않았습니다.',
 '',fs.readFileSync(path.join(lib,'LICENSE.txt'),'utf8'),
 'Three.js',fs.readFileSync(path.join(lab,'node_modules/three/LICENSE'),'utf8'),
 'meshoptimizer',fs.readFileSync(path.join(lab,'node_modules/meshoptimizer/LICENSE.md'),'utf8')].join('\n')
save('models/NOTICE.txt',notices)
console.log(selected.length,others.length,bytes,size,tris,conv)
