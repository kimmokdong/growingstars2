import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {isIP} from 'node:net'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {brotliCompress,constants,gzip} from 'node:zlib'
import {promisify} from 'node:util'
import {allFish} from '../src/river/species.ts'

const root=fileURLToPath(new URL('../',import.meta.url))
function stop(reason){
 console.error('온라인 학급을 열 수 없습니다. '+reason)
 process.exit(1)
}
function configure(){
 if(process.argv.includes('--demo'))stop('--online과 --demo는 함께 실행할 수 없습니다.')
 if(process.argv.slice(2).some(v=>!['--online','--reset-teacher'].includes(v)))stop('온라인에서 개발·시연 옵션을 함께 쓸 수 없습니다.')
 const {GS2_ORIGIN:origin,GS2_DATA_DIR:folder,GS2_HOST:host='127.0.0.1',GS2_TRUST_PROXY:proxy,PORT='5302'}=process.env
 let url
 try{url=new URL(origin)}catch{}
 if(!url||url.protocol!=='https:'||url.origin!==origin)stop('GS2_ORIGIN에 경로와 마지막 빗금 없이 HTTPS 주소를 지정하세요.')
 if(!isIP(host)||proxy!==undefined&&(!isIP(proxy)||['0.0.0.0','::'].includes(proxy))||!proxy&&!['127.0.0.1','::1'].includes(host))
  stop('GS2_HOST와 GS2_TRUST_PROXY에 정확한 IP 하나씩 지정하세요. 외부 수신에는 프록시 지정이 필요합니다.')
 if(!/^\d{1,5}$/.test(PORT)||+PORT<1||+PORT>65535)stop('PORT는 1~65535 사이의 숫자여야 합니다.')
 const outside=file=>{const rel=path.relative(root,file);return rel.startsWith('..'+path.sep)||path.isAbsolute(rel)}
 if(!folder||!path.isAbsolute(folder)||!outside(folder)||path.parse(folder).root===path.resolve(folder))
  stop('GS2_DATA_DIR에 배포 폴더 밖의 전용 절대 경로를 지정하세요.')
 try{
  let parent=path.resolve(folder)
  while(!fs.existsSync(parent)){
   if(path.dirname(parent)===parent)stop('GS2_DATA_DIR이 있는 디스크를 확인하세요.')
   parent=path.dirname(parent)
  }
  if(!outside(fs.realpathSync(parent)))stop('GS2_DATA_DIR이 배포 폴더 안을 가리킵니다.')
  fs.mkdirSync(folder,{recursive:true,mode:0o700})
  if(process.platform!=='win32'&&(fs.statSync(folder).mode&0o077))stop('GS2_DATA_DIR 권한을 700으로 설정하세요.')
  fs.accessSync(folder,fs.constants.R_OK|fs.constants.W_OK)
  for(const item of fs.readdirSync(folder,{withFileTypes:true}))if(item.isSymbolicLink())stop('학급 저장 폴더 안의 바로가기를 확인하세요.')
 }catch{stop('GS2_DATA_DIR의 경로와 읽기·쓰기 권한을 확인하세요.')}
 // 기본 지형 모듈도 로컬 배치 파일을 열지 않는다.
 process.env.GS2_FIELD_FILE=path.join(folder,'base.layout.json')
 return {origin,folder,host,proxy,port:+PORT,authority:url.host}
}
export const online=process.argv.includes('--online')?configure():null
export function guard(req,res){
 res.setHeader('Strict-Transport-Security','max-age=31536000')
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; media-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
 res.setHeader('X-Robots-Tag','noindex, nofollow')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 const h=req.headers,remote=req.socket.remoteAddress?.replace(/^::ffff:/,'')
 if(h.host!==online.authority||req.headersDistinct.host?.length!==1||h.origin!==undefined&&h.origin!==online.origin||
    !['GET','HEAD'].includes(req.method)&&h.origin!==online.origin||!/^\/(?!\/)/.test(req.url))return
 if(online.proxy){
  if(remote!==online.proxy||h['x-forwarded-proto']!=='https'||!isIP(h['x-forwarded-for']))return
  return h['x-forwarded-for']
 }
 if(h['x-forwarded-proto']!==undefined||h['x-forwarded-for']!==undefined)return
 return remote
}

// 배포본에는 포장 때 만든 목록이 있다. 작업 폴더에서만 원본 표를 읽는다.
let defaults
function catalogSet(pictures){
 if(pictures===undefined){
  defaults??=fs.existsSync(path.join(root,'tools/pack-online.mjs'))?
   createRequire(import.meta.url)('../tools/pack-online.mjs').catalogPictures():
   JSON.parse(fs.readFileSync(path.join(root,'dist/release.json'),'utf8')).catalog
  pictures=defaults
 }
 if(!Array.isArray(pictures)||!pictures.length)throw Error('온라인 그림 목록이 없습니다. 다시 포장해 주세요.')
 return new Set(pictures)
}
export function published(name,catalog){
 if(name.startsWith('catalog/')){
  return /^catalog\/[\w-]+\.webp$/.test(name)&&(catalog??catalogSet()).has(name)
 }
 return name==='index.html'||name==='mark.svg'||name==='launch/friends.webp'||
  /^(assets|fish|habitats|insects|map|nature|plants|sound|wild|licenses)\/[\w./-]+\.(js|css|webp|jpg|png|mp3|webm|woff2?|bin|json|glb|svg|txt)$/.test(name)&&
  !name.includes('..')&&!/^assets\/(catalog|launcher)-/.test(name)
}
export function onlineFiles(files,pictures){
 const catalog=catalogSet(pictures)
 const assets=files.filter(f=>published(f.name,catalog))
 const found=new Set(assets.map(f=>f.name))
 for(const name of [...catalog,'fish/portraits.webp']){
  if(!found.has(name))throw Error('온라인 그림이 빠졌습니다. '+name)
 }
 return assets
}
const br=promisify(brotliCompress),gz=promisify(gzip)
export function staticFiles(dist,mime){
 const {files,catalog}=JSON.parse(fs.readFileSync(path.join(dist,'release.json'),'utf8'))
 const assets=onlineFiles(files,catalog)
 const allowed=new Map(assets.map(f=>['/'+f.name,f]))
 const cache=new Map(),pending=new Map()
 // 3D 보기를 열지 못하면 한 장에 모아 둔 물고기 중 해당 칸만 보여 준다.
 let cells=''
 for(const {id,portrait} of allFish){
  if(portrait===undefined)continue
  const url='/catalog/fish-'+id+'.webp'
  allowed.set(url,allowed.get('/fish/portraits.webp'))
  const x=portrait%10,y=Math.floor(portrait/10)
  cells+='.fb-scene img[src="'+url+'"]{--w:10;--h:6;--x:'+x+';--y:'+y+';--fit:fill}'
 }
 const html=Buffer.from(fs.readFileSync(path.join(dist,'index.html'),'utf8')
  .replace('<html lang="ko">','<html lang="ko" data-online>').replace('</head>','<style>'+cells+'</style></head>'))
 const htmlHash=createHash('sha256').update(html).digest('hex')
 let used=0
 async function compress(file,encoding){
  const key=encoding+file
  if(cache.has(key))return cache.get(key)
  if(pending.has(key))return pending.get(key)
  const job=(async()=>{
   const raw=file.endsWith('.html')?html:await fs.promises.readFile(file)
   const packed=encoding==='br'?await br(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:4}}):await gz(raw)
   const bytes=packed.length<raw.length?packed:null
   used+=bytes?.length??0
   cache.set(key,bytes)
   while(used>32*1024*1024){
    const first=cache.keys().next().value
    used-=cache.get(first)?.length??0
    cache.delete(first)
   }
   return bytes
  })()
  pending.set(key,job)
  try{return await job}finally{pending.delete(key)}
 }
 return async(req,res,url)=>{
  if(url==='/robots.txt'){
   res.writeHead(200,{'Content-Type':'text/plain'});res.end('User-agent: *\nDisallow: /\n');return true
  }
  const page=['/','/teacher','/tv','/student'].includes(url.replace(/\/$/,'')||'/')
  const entry=allowed.get(page?'/index.html':url)
  if(!entry)return false
  const file=path.join(dist,entry.name),ext=path.extname(file)
  const tag='W/"online-'+(ext==='.html'?htmlHash:entry.sha256)+'"'
  res.setHeader('Content-Type',mime[ext]??'application/octet-stream')
  res.setHeader('Cache-Control',/^assets\/.+-[\w-]{8,}\./.test(entry.name)?'public, max-age=31536000, immutable':'no-cache')
  res.setHeader('Vary','Accept-Encoding')
  res.setHeader('ETag',tag)
  if(req.headers['if-none-match']?.split(/\s*,\s*/).includes(tag)){
   res.writeHead(304);res.end();return true
  }
  const accepted=(req.headers['accept-encoding']??'').split(',').map(v=>v.trim()).filter(v=>!/;\s*q=0(?:\.0*)?$/.test(v)).map(v=>v.split(';')[0].trim())
  const encoding=['br','gzip'].find(k=>accepted.includes(k))
  let bytes
  if(encoding&&/\.(html|js|css|json|svg|bin|glb|txt)$/.test(file))bytes=await compress(file,encoding)
  if(bytes)res.setHeader('Content-Encoding',encoding)
  else if(ext==='.html')bytes=html
  res.setHeader('Content-Length',bytes?.length??entry.bytes)
  if(req.method==='HEAD')res.end()
  else if(bytes)res.end(bytes)
  else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  return true
 }
}
