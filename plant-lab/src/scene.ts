import * as T from 'three'
import {Kit,openAsset,rng,type Library} from './kit.ts'
import {models} from './models.ts'
import {hunters} from './hunters.ts'

const all={...models,...hunters}

const seed=(s:string)=>[...s].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0)|0,7)
export function plant(lib:Library,id:string,n:number,p:number){
 const k=new Kit(lib,rng(seed(id)+n*17+p*5));all[id](k,n,p);return k.build()
}
// 모델 코드가 찾는 부위를 그때그때 불러온다. 없는 이름이 나오면 받아 온 뒤 다시 조립한다.
export class Shelf{
 lib:Library=new Map();private names:Set<string>
 constructor(private read:(name:string)=>Promise<Uint8Array>,names:string[]){this.names=new Set(names)}
 // 단계를 빠르게 바꾸면 같은 재료를 동시에 찾으므로 진행 중인 요청을 함께 기다린다. 실패하면 지워 다음에 다시 받는다.
 private coming=new Map<string,Promise<void>>()
 need(name:string):Promise<void>{
  let p=this.coming.get(name)
  if(!p){p=(async()=>{const a=await openAsset(name,await this.read(name));if(a.head.tex)await this.need(a.head.tex);this.lib.set(name,a)})();this.coming.set(name,p);p.catch(()=>this.coming.delete(name))}
  return p
 }
 async build(id:string,n:number,p:number){
  const missing=new Set<string>(),lib=this.lib,names=this.names
  for(let i=0;i<12;i++){
   missing.clear()
   const spy=new Map(lib) as Library,get=spy.get.bind(spy);spy.has=(k:string)=>names.has(k);spy.get=(k:string)=>{const a=get(k);if(!a)missing.add(k);return a}
   try{const root=plant(spy,id,n,p);if(!missing.size)return root}catch(e){if(!missing.size)throw e}
   await Promise.all([...missing].map(x=>this.need(x)))
  }
  throw Error('부위를 불러오지 못했습니다: '+[...missing])
 }
}
export function box(root:T.Object3D){const b=new T.Box3();for(const o of root.children)if(o.name)b.expandByObject(o);return b}
