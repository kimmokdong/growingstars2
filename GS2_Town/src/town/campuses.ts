import {inside,segments,type Feature,type Pair} from './map.ts'

// 실제 대지 윤곽 위에서 운동장 쪽으로 통하는 게임용 출입구. 운정초는 기존 수업·활동 규칙을 유지한다.
type Field={edge:number;along:number;center:Pair;w:number;d:number;yaw:number;color:number}
const fields:Record<number,Field>={
 641490973:{edge:7,along:.6,center:[114,38],w:50,d:23,yaw:-.02,color:0x347a72},
 642080936:{edge:7,along:.4,center:[-35.5,-274],w:44,d:29,yaw:.79,color:0x417a9b},
 479402234:{edge:1,along:.2,center:[-308,-734],w:41,d:26,yaw:1.53,color:0xa85845},
 499659319:{edge:4,along:.5,center:[52,-696],w:43,d:27,yaw:-.052,color:0x3f677b},
 564594875:{edge:4,along:.5,center:[80,-569],w:49,d:26,yaw:.13,color:0x3c7664},
 1182376657:{edge:17,along:.55,center:[332,451],w:37,d:19,yaw:.64,color:0x735981}
}
export function campusGate(f:Feature){
 const field=fields[f.id]
 if(!field||f.layer!=='campus'||f.xy.length<=field.edge)return
 const a=f.xy[field.edge],b=f.xy[(field.edge+1)%f.xy.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
 if(Math.min(field.along,1-field.along)*l<4)return
 const along=(u:number):Pair=>[a[0]+dx*(field.along+u/l),a[1]+dz*(field.along+u/l)]
 const center=along(0),left=along(-3.8),right=along(3.8)
 const s=inside(f.xy,center[0]-dz/l,center[1]+dx/l)?1:-1
 const step=(r:number):Pair=>[center[0]-s*r*dz/l,center[1]+s*r*dx/l]
 const fence:[Pair,Pair][]=[]
 segments(f.xy,true,(p,q,i)=>{
   if(i===field.edge)fence.push([p,left],[right,q])
   else fence.push([p,q])
 })
 return {field,center,left,right,step,fence,along,yaw:Math.atan2(-dz,dx)+(s>0?Math.PI:0)}
}
