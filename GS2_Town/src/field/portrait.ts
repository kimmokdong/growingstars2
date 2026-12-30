import {tile} from '../student-art.ts'

// wildCards의 첫 곤충 3종과 물고기 4종은 collection.webp에 있다.
// 이후 도감 순번만 새 스티커 판에서 찾는다. 도감에 종이 더 생기면 원본 초상화를 쓴다.
export function portrait(kind:'fish'|'insects',index:number,name:string){
 const bug=kind==='insects'
 const cell=index-(bug?3:4)
 if(cell>=0&&cell<(bug?47:53)){
  return tile(cell,` s-${kind}-art`,bug?8:9,6,name)
 }
 const rows=bug?5:6
 const bg='url(/'+kind+'/portraits.webp) '+(index%10*100/9)+'% '+Math.floor(index/10)*100/(rows-1)+'% / 1000% '+rows*100+'%'
 return '<img alt="'+name+'" style="background:'+bg+';border-radius:50%" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=">'
}
