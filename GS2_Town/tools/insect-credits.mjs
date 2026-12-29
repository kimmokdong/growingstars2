import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const folder='public/insects/'
const notes=[
 '그로잉스타즈 2 곤충 모형 · 3D model credits',
 '원본의 크기와 방향을 관찰 화면에 맞추고 눈금, 받침 등 부속물을 제거했습니다.',
 '일부 메시와 텍스처를 경량화하고 재질을 변환했습니다. 동작과 도감 미리보기는 게임에서 적용합니다.',
 'Blender에서 일부 표본의 촬영 바닥과 중복 개체를 제거하고 더듬이·다리를 복원했습니다. 무지개사슴벌레의 색과 광택은 재구성했습니다.',
 'Blender edits include isolating specimens, rebuilding appendages and recreating rainbow stag beetle materials.',
 '난초사마귀 · Mint · https://mint.gg/free-3d-models/orchid-mantis',
 'Adapted for real-time viewing. Changes include scale, orientation, removal of reference geometry, compression, material conversion, animation and thumbnails.',
 'Sketchfab 공개 모델의 배포본 · Objaverse 1.0 · https://huggingface.co/datasets/allenai/objaverse',
 '크기는 도감의 대표 예시이며, 모델 자체가 실측 표본이라는 뜻은 아닙니다.',''
]
const entries=[]
for(const file of readdirSync(folder).filter(f=>f.endsWith('.glb')).sort()){
 const data=readFileSync(folder+file)
 const {author,license,title,source}=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12))).asset.extras
 assert.match(license,/^(CC-BY-4.0|CC0[ -]1.0) /)
 assert.match(source,/^https:\/\/(mint\.gg|sketchfab\.com)\//)
 const key=file.slice(0,-4)
 notes.push(file+' · '+title,author,source,license,'')
 const short=author.split(' (https:')[0]
 entries.push([key,short,license.startsWith('CC0'),source])
}
const header="// tools/insect-credits.mjs가 GLB 원본 표기에서 추출. public/insects/LICENSE.txt에 전체 제목과 수정 사항 수록.\n"
writeFileSync('src/field/terrarium/meadowSources.ts',header+
 "const originals:[string,string,boolean,string][]=[\n "+entries.map(x=>JSON.stringify(x)).join(',\n ')+"\n]\n"+
 `export const specimenFiles:Record<string,string>={}
export const credits=new Map<string,{artist:string;cc0:boolean;url:string}>()
for(const [file,artist,cc0,url] of originals){
 const id=file.length===32?'ff-'+file.slice(0,8):file
 specimenFiles[id]=file
 credits.set(id,{artist,cc0,url})
}
`)
writeFileSync(folder+'LICENSE.txt',notes.join('\n'))
console.log('원본 출처',entries.length,'개')
