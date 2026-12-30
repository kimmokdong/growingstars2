// 단일 스킨의 brush.z 재질표. 옷본의 길이는 미터 단위로 기록한다.
export const fleece=9, diamond=10, cotton=11, nylon=12, overall=13, canvas=14, leather=15,
  velvet=16, steel=17, felt=18, fur=19, twill=20, jogger=21, skirt=22, sock=23, rubber=24,
  mesh=25, strap=26, cord=27, hood=28, padding=29, braid=30, soles=31
export const clothUV=(kind:number,width:number,height:number)=>(u:number,v:number):[number,number,number,number]=>
  [(u-.5)*width,v*height,kind,v]
