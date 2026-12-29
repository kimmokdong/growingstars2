import {random,TAU} from './map.ts'

// 기존 소나무 정원과 전역 수목이 같은 솔잎을 쓴다.
export function paintNeedles(c:CanvasRenderingContext2D){
 const rng=random(561137)
 c.lineCap='round'
 c.fillStyle='rgba(243,245,217,.08)'
 c.fillRect(0,0,256,256)
 for(let i=0;i<58;i++){
   const angle=i*2.4,r=Math.sqrt(rng())*83
   const x=128+Math.cos(angle)*r,y=135+Math.sin(angle)*r
   const a=-Math.PI/2+(x-128)*.018+rng()-.5
   c.save();c.translate(x,y);c.rotate(a)
   const tone=146+68*i/57+29*rng()
   c.fillStyle='rgb('+[tone*.68,tone*.78,tone*.72]+')'
   c.beginPath();c.ellipse(9,0,17,9,0,0,TAU);c.fill()
   for(let j=0;j<8;j++){
     const h=20+24*rng(),t=tone+39*rng()
     for(const side of [-1,1]){
       const b=side*(.14+1.11*j/8+rng()*.18)
       c.strokeStyle='rgb('+[t*1.01,t,t*.91]+')'
       c.lineWidth=2.6+2.1*rng()
       c.beginPath();c.moveTo(0,0);c.lineTo(h*Math.cos(b),h*Math.sin(b));c.stroke()
     }
   }
   c.strokeStyle='#fcf6cc';c.lineWidth=3;c.beginPath();c.moveTo(10,0);c.lineTo(28,0);c.stroke()
   c.restore()
 }
}

// 왼쪽 절반은 기존 잎·수피·바위, 오른쪽은 솔잎과 초화, 수생식물 전용이다.
export function paintGroundPlants(c:CanvasRenderingContext2D){
 const tile=(i:number,draw:()=>void)=>{
  c.save();c.translate((2+i%2)*256,Math.floor(i/2)*256)
  c.beginPath();c.rect(0,0,256,256);c.clip();c.clearRect(0,0,256,256)
  draw();c.restore()
 }
 tile(0,()=>paintNeedles(c))
 for(const reed of [false,true])tile(reed?2:1,()=>{
  const rand=random(reed?5315:148)
  c.lineCap='round'
  for(let i=0;i<(reed?23:31);i++){
   const side=rand()*2-1,x=128+side*31,y=228+rand()*22
   const tip=x+side*73+rand()*14-7,top=10+rand()*74+Math.abs(side)*(reed?34:69)
   const mid=x+(tip-x)*.27,k=(reed?5:9)+rand()*7
   const light=Math.round(97+rand()*63)
   c.fillStyle='rgb('+light+','+(light+4)+','+(light-14)+')'
   c.beginPath();c.moveTo(x-k*.6,y);c.quadraticCurveTo(mid-k,top+24,tip,top)
   c.quadraticCurveTo(mid+k,top+43,x+k*.6,y);c.fill()
   c.strokeStyle='#d2d19b';c.lineWidth=1.65
   c.beginPath();c.moveTo(x+.7,y-14);c.quadraticCurveTo(mid+1,top+38,tip,top);c.stroke()
  }
 })
 tile(3,()=>{
  c.translate(128,128)
  c.beginPath();c.moveTo(0,0);c.arc(0,0,119,.15,TAU-.15);c.closePath()
  const pad=c.createRadialGradient(-21,-17,4,0,0,121)
  pad.addColorStop(0,'#b3b788');pad.addColorStop(.7,'#80876a');pad.addColorStop(1,'#697662')
  c.fillStyle=pad;c.fill()
  for(let j=1;j<22;j++){
   c.save();c.rotate(TAU*j/22);c.strokeStyle='#bbc494';c.lineWidth=j%2?2:3
   c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(46,6,111,0);c.stroke();c.restore()
  }
 })
 // 원경의 작은 잎은 축소될 때도 알파가 남도록 크기와 각도가 다른 잔가지를 겹친다.
 tile(4,()=>{
  for(let j=0;j<5;j++){
   c.save();c.translate(128,128);c.rotate(j*2.4)
   c.drawImage(c.canvas,(j%2)*256,Math.floor(j%4/2)*256,256,256,-120,-122,240,240)
   c.restore()
  }
 })
 tile(5,()=>{
  c.translate(128,128)
  for(let i=0;i<9;i++){
   c.rotate(TAU/9)
   c.fillStyle=i%2?'#8c8582':'#a69985'
   c.beginPath();c.ellipse(59,0,58,30,0,0,TAU);c.fill()
   c.strokeStyle='#b3aca2';c.lineWidth=3;c.beginPath();c.moveTo(23,0);c.lineTo(98,0);c.stroke()
  }
  c.fillStyle='#ae8b46';c.beginPath();c.arc(0,0,31,0,TAU);c.fill()
 })
}
