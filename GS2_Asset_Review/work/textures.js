import * as T from 'three'
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export function seeded(n){
 let x = n>>>0
 return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}
}
function field(n,rng){
 const t=Float32Array.from({length:n*n},()=>rng()-.5)
 const at=(u,v)=>t[((v%n+n)%n)*n+(u%n+n)%n]
 const f=x=>x*x*(3-2*x)
 return (x,y)=>{
   x*=n;y*=n
   const ix=Math.floor(x), iy=Math.floor(y),dx=f(x-ix),dy=f(y-iy)
   return (1-dy)*((1-dx)*at(ix,iy)+dx*at(ix+1,iy))+dy*((1-dx)*at(ix,iy+1)+dx*at(ix+1,iy+1))
 }
}
function canvas(n){let c=document.createElement('canvas');c.width=c.height=n;return c.getContext('2d',{willReadFrequently:true})}
function map(ctx,name,wrap){
 let tex=new T.CanvasTexture(ctx.canvas)
 tex.name=name;tex.colorSpace=T.SRGBColorSpace
 if(wrap)tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter
 return tex
}
// 높낮이·붓결을 공유하고, 모델별 색과 줄기의 세로 결은 별도로 굽는다.
export function mineralGrain(){
 const n=128,ctx=canvas(n),im=ctx.createImageData(n,n),rng=seeded(482201)
 const a=field(6,rng),b=field(18,rng),c=field(46,rng)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x/n,v=y/n,j=(y*n+x)*4
   const w=230+24*a(u,v)+26*b(u,v)+19*c(u,v)+(rng()-.5)*23
   im.data[j]=w;im.data[j+1]=w+1;im.data[j+2]=w+2;im.data[j+3]=255
 }
 ctx.putImageData(im,0,0)
 for(let i=0;i<340;i++){
   let x=rng()*n,y=rng()*n
   ctx.fillStyle=rng()<.5?'rgba(251,255,246,.38)':'rgba(123,130,138,.12)'
   ctx.beginPath();ctx.ellipse(x,y,1.2+rng()*2,.38+rng()*.7,1.85,.01,6.3);ctx.fill()
 }
 // 왼쪽 위는 잎, 왼쪽 아래는 갈색 나무껍질, 오른쪽은 자작나무의 검은 피목이다.
 const bark=canvas(128)
 bark.drawImage(ctx.canvas,0,0)
 for(let i=0;i<64;i++){
   const x=rng()*64,y=65+rng()*60
   bark.beginPath();bark.moveTo(x,y)
   bark.quadraticCurveTo(x+1.4,y+5,x-.5,y+8+rng()*14)
   bark.strokeStyle=i%3?'rgba(110,95,78,.19)':'rgba(255,252,223,.24)'
   bark.lineWidth=.46+rng()*1.52;bark.stroke()
 }
 for(let i=0;i<43;i++){
   const x=65+rng()*61,y=rng()*128,r=1.2+rng()**1.66*8
   bark.beginPath();bark.moveTo(x-r,y-.3)
   bark.lineTo(x-.5,y-r*.19);bark.lineTo(x+r,y+.67);bark.lineTo(x-1,y+r*.21)
   bark.closePath();bark.fillStyle=i%4?'rgba(74,57,57,.88)':'rgba(129,108,100,.54)';bark.fill()
 }
 return map(bark,'GS2_Grain128',false)
}
// 한 장에 네 가지 떡잎 모양을 배치한다. 실루엣은 둥근 물방울형이고 알파 경계 바깥에도 색을 남긴다.
export function leafAtlas(){
 const ctx=canvas(256),rng=seeded(1273482)
 for(let j=0;j<4;j++){
   ctx.save();ctx.translate((j%2)*128+64,Math.floor(j/2)*128+64)
   const draw=(x,y,angle,len,wide,level)=>{
     ctx.save();ctx.translate(x,y);ctx.rotate(angle)
     ctx.scale(len/29,wide/15)
     const h=(r,g,b)=>'rgb('+[r,g,b].map(t=>Math.round(clamp(t,0,255))).join(',')+')'
     const l=level
     ctx.beginPath();ctx.moveTo(-14,.2)
     ctx.bezierCurveTo(-8,-9,6,-10,15,-2)
     ctx.bezierCurveTo(18,1,9,8,2,8)
     ctx.bezierCurveTo(-7,8,-11,4,-14,.2);ctx.closePath()
     ctx.fillStyle=h(l-8,l,l-11);ctx.fill();ctx.clip()
     ctx.beginPath();ctx.moveTo(-15,0);ctx.quadraticCurveTo(-2,-1.7,17,1);ctx.lineTo(17,-10);ctx.lineTo(-16,-10);ctx.closePath()
     ctx.fillStyle=h(l+12,l+14,l+4);ctx.fill()
     ctx.beginPath();ctx.moveTo(-14,0);ctx.quadraticCurveTo(-2,-1.6,9,0)
     ctx.lineWidth=.85;ctx.strokeStyle='rgba(255,250,206,.44)';ctx.stroke()
     ctx.restore()
   }
   // 가지마다 빈 곳과 잎의 방향을 조금씩 다르게 만든다.
   let items=[]
   const n=[14,12,16,13][j]
   for(let i=0;i<n;i++){
    const a=i*2.39996+rng()*.46+j*.5,d=8+Math.sqrt((i+.1)/n)*31
    items.push({x:Math.cos(a)*d*(j===1?.83:1),y:Math.sin(a)*d*(j===3?.76:.98),a:a+(rng()-.5)*1.5,l:26+rng()*14,w:14+rng()*9,v:182+Math.round(37*rng())})
   }
   for(const l of items.reverse())draw(l.x,l.y,l.a,l.l,l.w,l.v)
   for(let i=0;i<4;i++){let a=i*2.399+j;draw(Math.cos(a)*12,Math.sin(a)*9,a+.1,22+rng()*12,13+rng()*7,226+rng()*23)}
   ctx.restore()
 }
 const p=ctx.getImageData(0,0,256,256)
 for(let i=0;i<p.data.length;i+=4)if(p.data[i+3]===0){p.data[i]=208;p.data[i+1]=226;p.data[i+2]=186}
 ctx.putImageData(p,0,0)
 return map(ctx,'GS2_Leaf256',false)
}
