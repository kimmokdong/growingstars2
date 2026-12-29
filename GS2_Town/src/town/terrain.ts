/** 도시 평지에 대한 상대고(m). 지도 평면, 길찾기, 학생 위치 패킷의 X/Z는 그대로 둔다. */
type Input={west:number;north:number;columns:number;rows:number;step:number;samples:number[][]}
export class HeightField{
 readonly step:number
 readonly highest:number
 readonly lowest:number
 private values:Float32Array
 private prefix:Uint32Array
 private data:Input
 constructor(data:Input){
   this.data=data
   const {rows,columns,step,samples}=data
   this.step=step
   this.values=new Float32Array(rows*columns)
   this.prefix=new Uint32Array(rows*columns)
   let low=0,high=0
   for(const [i,cm] of samples){
     this.values[i]=cm*.01
     low=Math.min(low,this.values[i]);high=Math.max(high,this.values[i])
   }
   this.lowest=low;this.highest=high
   for(let z=1;z<rows;z++)for(let x=1;x<columns;x++){
     const i=z*columns+x
     this.prefix[i]=(this.values[i]>0?1:0)+this.prefix[i-1]+this.prefix[i-columns]-this.prefix[i-columns-1]
   }
 }
 // 삼각형과 교차하는 격자에 변화가 전혀 없으면 새 정점을 만들지 않는다.
 touches(x0:number,z0:number,x1:number,z1:number){
   const {step,west,north,rows,columns:c}=this.data
   const a=Math.max(0,Math.floor((x0-west)/step)-1),b=Math.min(c-1,Math.ceil((x1-west)/step))
   const u=Math.max(0,Math.floor((z0-north)/step)-1)*c,v=Math.min(rows-1,Math.ceil((z1-north)/step))*c
   return a<b&&u<v&&this.prefix[v+b]-this.prefix[u+b]-this.prefix[v+a]+this.prefix[u+a]>0
 }
 // 3D 검수용 등고선도 지표와 같은 대각선을 사용한다. 버튼을 누를 때 한 번 계산한다.
 contours(){
   const {step,west,north,rows,columns:c}=this.data,h=this.values
   const points:number[]=[]
   function slice(x:number,z:number,a:number,b:number,d:number,south:boolean){
     const v=[[x,z,a],[x+(south?0:step),z+(south?step:0),b],[x+step,z+step,d]]
     const top=Math.max(a,b,d)
     for(let y=Math.floor(Math.min(a,b,d))+1;y<=top;y++){
       for(let i=0;i<3;i++){
         const p=v[i],q=v[(i+1)%3]
         if((p[2]<y)===(q[2]<y))continue
         const t=(y-p[2])/(q[2]-p[2])
         points.push(p[0]+t*(q[0]-p[0]),y+.09,p[1]+t*(q[1]-p[1]))
       }
     }
   }
   for(let j=0;j<rows-1;j++)for(let i=0;i<c-1;i++){
     const k=j*c+i,x=west+i*step,z=north+j*step
     if(Math.max(h[k],h[k+1],h[k+c],h[k+c+1])<1)continue
     slice(x,z,h[k],h[k+1],h[k+c+1],false)
     slice(x,z,h[k],h[k+c],h[k+c+1],true)
   }
   return points
 }
 at(x:number,z:number){
   const {step,west,north,rows,columns:c}=this.data
   const u=(x-west)/step,v=(z-north)/step,i=Math.floor(u),j=Math.floor(v)
   if(i<0||j<0||i>=c-1||j>=rows-1)return 0
   const k=j*c+i,h=this.values,a=u-i,b=v-j
   // 왼쪽 위에서 오른쪽 아래로 이은 두 평면. 실제 렌더 메시와 발밑에 완전히 같은 보간식을 쓴다.
   return a>=b?h[k]*(1-a)+h[k+1]*(a-b)+h[k+c+1]*b:h[k]*(1-b)+h[k+c]*(b-a)+h[k+c+1]*a
 }
}
export let field:HeightField|undefined
export function enableTerrain(data:Input){field=new HeightField(data)}
export const riseAt=(x:number,z:number)=>field?.at(x,z)??0
export const gradeX=(x:number,z:number,r=.38)=>(riseAt(x+r,z)-riseAt(x-r,z))/(2*r)
export const gradeZ=(x:number,z:number,r=.38)=>(riseAt(x,z+r)-riseAt(x,z-r))/(2*r)
