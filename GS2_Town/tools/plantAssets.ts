import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import type {Plugin} from 'vite'

// 촬영한 같은 단계의 미리보기와 압축 부위를 개발 서버와 배포판 양쪽에서 제공한다.
// 사이트 전체에 3D 자료를 선로딩하지 않고 표시할 단계만 요청한다.
export function plantAssets():Plugin{
 const root=resolve(process.cwd(),'../plant-lab')
 const {shots,used}=JSON.parse(readFileSync(resolve(root,'tools/shots.json'),'utf8'))
 const files=new Map<string,()=>Buffer>()
 const names=[...new Set(Object.values(used as Record<string,string[]>).flat())].sort()
 files.set('index.json',()=>Buffer.from(JSON.stringify(names)))
 files.set('CREDITS.txt',()=>readFileSync(resolve(root,'CREDITS.txt')))
 for(const name of names)files.set(name+'.bin',()=>readFileSync(resolve(root,'assets',name+'.bin')))
 for(const [key,src] of Object.entries(shots as Record<string,string>)){
  files.set(key+'.webp',()=>Buffer.from(src.split(',')[1],'base64'))
 }
 return {
  name:'school-plants',
  configureServer(server){
   server.middlewares.use('/plants/',(req,res,next)=>{
    const name=req.url?.split('?')[0].replace(/^\//,'')??''
    const file=files.get(name)
    if(!file)return next()
    res.setHeader('Content-Type',name.endsWith('.webp')?'image/webp':name.endsWith('.txt')?'text/plain; charset=utf-8':name.endsWith('.json')?'application/json':'application/octet-stream')
    res.end(file())
   })
  },
  generateBundle(){
   for(const [name,read] of files)this.emitFile({type:'asset',fileName:'plants/'+name,source:read()})
  }
 }
}
