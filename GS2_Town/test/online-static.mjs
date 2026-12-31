// 포장 목록과 별개로 실제 전시 렌더러와 원본 폴더에서 요청 주소를 만든다.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {allFish} from '../src/river/species.ts'
import {creatureNames} from '../src/creatures/index.ts'
import {inventoryArt,itemArt} from '../src/student-art.ts'
import {souvenirs} from '../src/field/shared/finder.ts'
import {plantAssets} from '../tools/plantAssets.ts'

export async function pictures(){
 const files=new Set()
 const collect=html=>{
  for(const [,name] of html.matchAll(/src="\/(catalog\/[^"]+)"/g))files.add(name)
 }
 globalThis.location={search:'?room=stars'}
 try{
  const {pieceInfo}=await import('../src/artworks.ts')
  const {items}=await import('../src/data.ts')
  for(const item of Object.keys(items)){
   collect(itemArt(item))
   collect(pieceInfo({item}).art)
  }
  for(const {id} of souvenirs)collect(itemArt(id))
  for(const arena of inventoryArt)collect(pieceInfo({item:'battle',arena}).art)
  for(const fish of allFish)collect(pieceInfo({item:'fish',fish:fish.id}).art)
  for(const id of Object.keys(creatureNames))files.add('catalog/creature-'+id+'.webp')
 }finally{delete globalThis.location}
 return [...files].sort()
}
export async function checkStatic(f){
 const catalog=await pictures()
 const names=['mark.svg','index.html','launch/friends.webp',...catalog]
 for(const dir of ['fish','insects','habitats','map','sound','nature','wild','licenses']){
  for(const file of readdirSync('public/'+dir,{recursive:true,withFileTypes:true})){
   if(file.isFile())names.push(file.parentPath.replaceAll('\\','/').slice('public/'.length)+'/'+file.name)
  }
 }
 // 식물 그림과 모형은 빌드할 때 생성된다.
 plantAssets().generateBundle.call({emitFile:asset=>names.push(asset.fileName)})
 assert.ok(names.includes('plants/index.json'))
 const {files}=JSON.parse(readFileSync('dist/release.json','utf8'))
 const excluded=['assets-lab','building-map.html']
 for(const {name} of files){
  if(name.startsWith('assets/'))(/^assets\/(catalog|launcher)-/.test(name)?excluded:names).push(name)
  if(/^(catalog|launch)\//.test(name)&&!names.includes(name))excluded.push(name)
 }
 const portraits=allFish.filter(fish=>fish.portrait!==undefined).map(fish=>'catalog/fish-'+fish.id+'.webp')
 const requests=[...names,...portraits,...excluded]
 const blocked=new Set(excluded)
 await Promise.all(Array.from({length:6},async()=>{
  const c=f.client()
  while(requests.length){
   const name=requests.pop()
   const r=await c.request('/'+name)
   assert.equal(r.status,blocked.has(name)?404:200,name)
   if(r.status===200&&name.endsWith('.webp')){
    assert.match(r.headers['content-type'],/^image\/webp/,name)
    assert.equal(r.data.toString('ascii',8,12),'WEBP',name)
   }
  }
 }))
 return {files:names.length,catalog:catalog.length,portraits:portraits.length,blocked:blocked.size}
}
