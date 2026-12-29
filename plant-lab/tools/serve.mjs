// 검수용 크롬 창을 열고 묶은 코드와 재료를 건네준다. 모듈은 게임 폴더의 node_modules 를 읽기만 한다.
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const need=createRequire(path.resolve(root,'../GS2_Town/package.json'))
const {build}=need('esbuild'),{chromium}=need('playwright')
export const bundle=async contents=>(await build({stdin:{contents,resolveDir:root,loader:'ts'},bundle:true,minify:true,write:false,format:'iife',target:'es2022',nodePaths:[path.resolve(root,'../GS2_Town/node_modules')]})).outputFiles[0].text
export const assetNames=()=>readdirSync(root+'/assets').filter(f=>f.endsWith('.bin')).map(f=>f.slice(0,-4))
export async function open(code,files={}){
 const server=createServer((q,s)=>{
  const u=decodeURIComponent(q.url.split('?')[0])
  if(u==='/'){s.setHeader('content-type','text/html');s.end('<!doctype html><meta charset=utf-8><body><script src=/code.js></script>')}
  else if(u==='/code.js'){s.setHeader('content-type','text/javascript;charset=utf-8');s.end(code)}
  else if(u.startsWith('/assets/')&&/^[\w]+\.bin$/.test(u.slice(8)))s.end(readFileSync(root+'/assets/'+u.slice(8)))
  else if(files[u])s.end(files[u])
  else{s.statusCode=404;s.end()}
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']}),page=await browser.newPage({viewport:{width:1500,height:950}})
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(m.text())})
 await page.goto('http://127.0.0.1:'+server.address().port+'/')
 return {page,errors,async close(){await browser.close();server.close()}}
}
