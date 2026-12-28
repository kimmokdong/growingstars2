// X는 동쪽, Z는 남쪽. (x,z)는 화면 아래쪽, (z,-x)는 오른쪽의 지면 방향이다.
export const elevation=48*Math.PI/180
const slope=1/Math.tan(elevation)
export const quarterView={az:Math.PI/4,x:Math.SQRT1_2,z:Math.SQRT1_2,slope}
export const northView={az:0,x:0,z:1,slope}

const directions=['오른쪽','오른쪽 아래','아래','왼쪽 아래','왼쪽','왼쪽 위','위','오른쪽 위']
export function screenSide(dx:number,dz:number,view:typeof quarterView){
 const angle=Math.atan2(dz,dx)+view.az
 return directions[(Math.round(angle*4/Math.PI)+8)%8]
}
