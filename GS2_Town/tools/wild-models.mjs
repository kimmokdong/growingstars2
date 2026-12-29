import {build} from 'vite'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {canopyZones} from '../src/field/terrarium/canopy.ts'
import {oceanZones} from '../src/field/terrarium/ocean.ts'
import {fishPlaces} from '../src/field/terrarium/habitatMenu.ts'
import {originals} from '../src/field/terrarium/fishTraits.ts'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const insects=canopyZones.flatMap(z=>z.cards)
const fish=oceanZones.flatMap(z=>z.cards.map(c=>({...c,asset:c.asset??originals[c.id],water:fishPlaces.find(p=>p.stops.includes(z.id)).id})))
const lines=(cards,pack)=>cards.map(c=>' '+JSON.stringify(pack(c))).join(',\n')
await writeFile('src/field/shared/wildCards.ts',`// tools/wild-models.mjs · 도감 카드 순서가 초상화의 칸 번호이다. 저장에는 고정 ID를 사용한다.
export const bugCards=[
${lines(insects,c=>[c.id,c.name,c.sizeMm,c.kind,c.move])}
] as const
export const fishCards=[
${lines(fish,c=>[c.id,c.name,c.sizeMm,c.water])}
] as const
`)
if(process.argv.includes('--cards'))process.exit()
await mkdir('public/wild',{recursive:true})
const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{
 write:false,target:'es2022',lib:{entry:resolve('tools/wild-models-browser.js'),formats:['iife'],name:'Wild'}
}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 page.on('console',m=>console.log(m.text()))
 await page.route('**/*',async route=>{
  const {pathname:path}=new URL(route.request().url())
  if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"></html>'})
  if(!/^\/(fish|insects)\/[\w-]+\.glb$/.test(path))return route.abort()
  await route.fulfill({contentType:'model/gltf-binary',body:await readFile('public'+path)})
 })
 await page.goto('http://localhost/')
 await page.addScriptTag({content:result[0].output[0].code})
 let total=0,count=0
 for(const card of [...insects.slice(3),...fish.slice(4)]){
  const packed=await page.evaluate(c=>Wild.convert(c,!!c.asset),card)
  const buf=Buffer.from(packed,'base64')
  await writeFile('public/wild/'+card.id+'.bin',buf)
  total+=buf.length;count++
 }
 console.log('야외용 모형',count,'개',total,'바이트')
}finally{await browser.close()}
