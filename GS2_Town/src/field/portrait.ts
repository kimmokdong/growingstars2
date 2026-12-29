// 생물도감과 같은 그림판을 재사용한다. 한 종마다 별도 이미지를 내려받지 않는다.
export function portrait(kind:'fish'|'insects',index:number,name:string){
 const rows=kind==='fish'?6:5
 const bg='url(/'+kind+'/portraits.webp) '+(index%10*100/9)+'% '+Math.floor(index/10)*100/(rows-1)+'% / 1000% '+rows*100+'%'
 return '<img alt="'+name+'" style="background:'+bg+';border-radius:50%" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=">'
}
