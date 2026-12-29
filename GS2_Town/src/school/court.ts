import type { Group } from 'three'
import { art, panel, tau, text, type Brush } from './craft.ts'
import { GYM } from './layout.ts'
import { glow, seed, windowLight } from './surfaces.ts'

// 코트의 중심은 무대 반대쪽으로 1m 물린다. 캔버스의 1단위가 실내의 1m다.
function court(c:Brush){
  c.save()
  c.translate(0,1)
  c.fillStyle='#216880'
  c.fillRect(-8.23,-14.73,16.46,29.46)
  c.clearRect(-7.5,-14,15,28)
  c.fillStyle='#338499'
  for(const s of [-1,1])c.fillRect(-2.45,14*s,4.9,-5.8*s)
  c.strokeStyle='#fff9e6';c.lineWidth=.063
  const line=(x:number,z:number,a:number,b:number)=>{
    c.beginPath();c.moveTo(x,z);c.lineTo(a,b);c.stroke()
  }
  const circle=(x:number,z:number,r:number,fill=false)=>{
    c.beginPath();c.arc(x,z,r,0,tau);if(fill)c.fill();else c.stroke()
  }
  c.strokeRect(-7.5,-14,15,28)
  line(-7.5,0,7.5,0)
  for(const s of [-1,1]){
    c.save();c.scale(1,s)
    c.strokeRect(-2.45,-14,4.9,5.8)
    circle(0,-8.2,1.8)
    c.beginPath();c.arc(0,-12.425,1.25,0,Math.PI);c.stroke()
    const a=Math.acos(6.6/6.75)
    c.beginPath();c.moveTo(6.6,-14);c.arc(0,-12.425,6.75,a,Math.PI-a);c.lineTo(-6.6,-14);c.stroke()
    for(const side of [-1,1]){
      for(const z of [-12.23,-11.35,-10.5,-9.65,-8.8])line(side*2.45,z,side*2.625,z)
      line(side*7.5,-5.68,side*7.82,-5.68)
    }
    c.restore()
  }
  c.fillStyle='#215673';circle(0,0,1.8,true);circle(0,0,1.8);circle(0,0,1.56)
  c.fillStyle='#ffcf5b';c.beginPath()
  for(let i=0;i<10;i++){
    const a=Math.PI*i/5,r=i%2?.58:1.26
    c.lineTo(Math.sin(a)*r,-.13-Math.cos(a)*r)
  }
  c.closePath();c.fill()
  text(c,'운정초',0,.075,.41,'#174260',1.2)
  // 두 면의 배드민턴 선은 농구 라인보다 가늘고 차분하게 칠한다.
  c.strokeStyle='#b85637';c.lineWidth=.035
  for(const z of [-4.15,4.15]){
    c.strokeRect(-6.7,z-3.05,13.4,6.1)
    for(const s of [-1,1]){
      line(-6.7,z+2.59*s,6.7,z+2.59*s)
      line(1.98*s,z,6.7*s,z)
      for(const x of [1.98,5.94])line(x*s,z-3.05,x*s,z+3.05)
    }
    line(0,z-3.05,0,z+3.05)
  }
  c.restore()
}

export function mapleCourt(root:Group,scale=60) {
  const {w,d}=GYM
  const map=art(w*scale,d*scale,c=>{
    c.scale(scale,scale);c.translate(w/2,d/2)
    court(c)
    // 17cm 폭 단풍나무 마루. 도장 아래로 나뭇결이 비치도록 합성한다.
    c.globalCompositeOperation='destination-over'
    const rng=seed(7753)
    for(let i=0;i<152;i++){
      const x=-13+i*w/152
      let z=-21-rng()*1.62
      while(z<21){
        const h=.72+1.34*rng()
        c.fillStyle=['#e3ad71','#eab97b','#e4af6b','#f1c489','#e8b77c','#e9b375','#edbd83'][Math.floor(rng()*7)]
        c.fillRect(x,z,w/152-.005,h-.013)
        z+=h
      }
    }
    c.fillStyle='#b68a5d';c.fillRect(-13,-21,w,d)
    c.globalCompositeOperation='source-over'
    for(let i=0;i<19000;i++){
      c.fillStyle=i%2?'#75432415':'#fff5bd33'
      c.fillRect(rng()*w-13,rng()*d-21,.003+rng()*.01,rng()*.65)
    }
    for(let i=0;i<8;i++){
      const z=-16.8+i*4.6
      windowLight(c,13,z,3.29,12,-1)
      glow(c,-10.38,z,2.42,4,'#1f2c413a')
      glow(c,8.69,z,4.6,2.5,'#fffbe545')
    }
    for(const z of [-15.4,17.57])glow(c,0,z,1.95,2.48,'#272c3f82')
    for(const z of [4.346,8.61])glow(c,12.22,z,1.18,3.23,'#41362b77')
    for(let i=0;i<10;i++)glow(c,-10.42,-11+i*2.48,1.67,2.98,'#10293d59')
    for(const z of [-10.746,-8.245,-6.5])glow(c,12,z,1.84,2.32,'#372a2378')
    for(const z of [-16.51,20.96])glow(c,0,z,21,2.25,'#62392072')
    for(const x of [-12.91,12.91])glow(c,x,0,2.3,38,'#37242187')
  })
  panel(root,'단풍나무 마루 · 농구와 배드민턴 코트',[0,0,0],[w,d],map,[-Math.PI/2,0,0],true)
}
