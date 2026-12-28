import * as T from 'three'
import {clamp,seeded} from './textures.js'

// 원본의 윗면·아랫면·네 옆면을 저폴리 모델에 다시 투영한다.
// 작은 돌의 모서리와 이끼가 지워지지 않도록 원래 GLB의 색만 256 정사각형에 굽는다.
export function projectStone(source,geo,m){
 const N=256,pad=3
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 ctx.canvas.width=N;ctx.canvas.height=N
 const out=ctx.createImageData(N,N),zBuf=new Float32Array(N*N).fill(-Infinity),rng=seeded(m.seed+96396)
 const g=source.geometry, pos=g.attributes.position,uv=g.attributes.uv
 const im=source.material.map.image
 const c=document.createElement('canvas')
 c.width=im.width;c.height=im.height
 const s=c.getContext('2d',{willReadFrequently:true})
 s.drawImage(im,0,0)
 const rgb=s.getImageData(0,0,c.width,c.height).data
 g.computeBoundingBox()
 const min=g.boundingBox.min.toArray(),size=g.boundingBox.getSize(new T.Vector3()).toArray()
 const rect=[
   [0,0,128,128,0,2,1,1],[128,0,128,128,0,2,1,-1],
   [0,128,128,64,0,1,2,1],[128,128,128,64,0,1,2,-1],
   [0,192,128,64,2,1,0,1],[128,192,128,64,2,1,0,-1]
 ]
 function coord(o,a,r){
  const [x,y,w,h,i,j,k,q]=r
  const p=[a.getX(o),a.getY(o),a.getZ(o)]
  return [x+pad+(w-pad*2)*(p[i]-min[i])/size[i],y+pad+(h-pad*2)*(p[j]-min[j])/size[j],p[k]*q]
 }
 for(const r of rect){
   const xyz=Array.from({length:pos.count},(_,i)=>coord(i,pos,r))
   for(let j=0;j<g.index.count;j+=3){
     const a=g.index.getX(j),b=g.index.getX(j+1),d=g.index.getX(j+2)
     const [x0,y0,z0]=xyz[a],[x1,y1,z1]=xyz[b],[x2,y2,z2]=xyz[d]
     const den=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
     if(Math.abs(den)<1e-8)continue
     const u0=uv.getX(a),v0=uv.getY(a),u1=uv.getX(b),v1=uv.getY(b),u2=uv.getX(d),v2=uv.getY(d)
     const xx=Math.ceil(Math.max(x0,x1,x2)),yy=Math.ceil(Math.max(y0,y1,y2))
     for(let y=Math.floor(Math.min(y0,y1,y2));y<yy;y++)for(let x=Math.floor(Math.min(x0,x1,x2));x<xx;x++){
       const w0=((y1-y2)*(x+.5-x2)+(x2-x1)*(y+.5-y2))/den
       const w1=((y2-y0)*(x+.5-x2)+(x0-x2)*(y+.5-y2))/den,w2=1-w1-w0
       if(w0<-.001||w1<-.001||w2<-.001)continue
       const z=w0*z0+w1*z1+w2*z2,k=x+y*N
       if(z<zBuf[k])continue
       zBuf[k]=z
       const px=clamp(w0*u0+w1*u1+w2*u2,0,.999999)
       const py=clamp(w0*v0+w1*v1+w2*v2,0,.999999)
       const src=4*(Math.floor(px*c.width)+Math.floor(py*c.height)*c.width)
       const rr=rgb[src],gg=rgb[src+1],bb=rgb[src+2],l=.28*rr+.55*gg+.17*bb
       const moss=clamp((gg-bb-9)/39)*clamp((gg-rr+12)/21)
       const value=clamp(143+(l-91)*.89+(rng()-.5)*10,68,210)
       const tone=m.key==='slate'?[-8,1,4]:m.key==='granite'?[5,4,-5]:[-2,4,5]
       const tint=moss*.83
       for(let h=0;h<3;h++)out.data[4*k+h]=(value+tone[h]+(rgb[src+h]-l)*.34)*(1-tint)+([135,155,82][h]+(l-90)*.65)*tint
       out.data[4*k+3]=255
     }
   }
 }
 // 외곽 색을 번져 채우면 작은 밉맵에서도 투영 경계에 검은 띠가 생기지 않는다.
 for(let j=0;j<8;j++){
   const prev=out.data.slice()
   for(const [x0,y0,w,h] of rect)for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
     const p=4*(y*N+x);if(prev[p+3])continue
     for(const off of [x>x0?-4:0,x<x0+w-1?4:0,y>y0?-4*N:0,y<y0+h-1?4*N:0]){
       if(prev[p+off+3]){for(let k=0;k<=3;k++)out.data[p+k]=prev[p+off+k];break}
     }
   }
 }
 for(let p=0;p<out.data.length;p+=4)if(!out.data[p+3])out.data.set([136,143,146,255],p)
 ctx.putImageData(out,0,0)
 const n=geo.attributes.normal,v=geo.attributes.position,uvs=geo.attributes.uv,color=geo.attributes.color
 for(let i=0;i<v.count;i+=3){
   const normal=new T.Vector3().fromBufferAttribute(n,i).add(new T.Vector3().fromBufferAttribute(n,i+1)).add(new T.Vector3().fromBufferAttribute(n,i+2)).normalize()
   const [x,y,z]=normal.toArray().map(Math.abs),k=y>=x&&y>=z?(normal.y>=0?0:1):z>=x?(normal.z>=0?2:3):(normal.x>=0?4:5)
   for(let j=0;j<3;j++){
     const o=i+j,[u,t]=coord(o,v,rect[k])
     uvs.setXY(o,u/N,1-t/N)
     const h=clamp((v.getY(o)-min[1])/size[1])
     const f=(.72+.24*clamp(h*2.47))*(.89+normal.y*.12)
     color.setXYZ(o,f,f,f)
   }
 }
 const tex=new T.CanvasTexture(ctx.canvas)
 tex.colorSpace=T.SRGBColorSpace;tex.name='GS2_Slab_'+m.key
 return tex
}
