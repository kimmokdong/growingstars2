import {fullTown} from './map'
import * as THREE from 'three'
import { random, TAU } from './map'

/** 벽·창·옥상의 반복 무늬. 건물 크기와 층수만 달라져도 같은 지도 한 장을 공유한다. */
export type FacadeKey='masonry'|'stonework'|'roof'|'glass'|'windows'
type Context=CanvasRenderingContext2D

function panel(size:number,height=size) {
  const c=document.createElement('canvas')
  c.width=size;c.height=height
  return c.getContext('2d',{willReadFrequently:true})!
}
function painted(c:Context) {
  const map=new THREE.CanvasTexture(c.canvas)
  map.wrapT=map.wrapS=THREE.RepeatWrapping
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return map
}
function grain(c:Context,seed:number,range:number) {
  for(const _ of grainParts(c,seed,range)){}
}
function* grainParts(c:Context,seed:number,range:number) {
  const {width:w,height:h}=c.canvas
  const image=c.getImageData(0,0,w,h)
  const data=image.data
  const rnd=random(seed)
  for(let i=0;i<data.length;i+=4){
    if((i&0x1ffff)===0)yield
    const v=(rnd()-.5)*range
    data[i]+=v;data[i+1]+=v;data[i+2]+=v
  }
  c.putImageData(image,0,0)
}
function strip(c:Context,x:number,y:number,w:number,h:number,col:string|CanvasGradient) {
  c.fillStyle=col
  c.fillRect(x,y,w,h)
}
function fade(c:Context,x:number,y:number,w:number,h:number,from:string,to:string,lateral=false){
  const g=c.createLinearGradient(x,y,lateral?x+w:x,lateral?y:y+h)
  g.addColorStop(0,from);g.addColorStop(1,to)
  strip(c,x,y,w,h,g)
}
function masonry(brick:boolean){
  const c=panel(512,512),rnd=random(brick?4573:272)
  const h=brick?32:64,w=brick?85.3333333:128
  strip(c,0,0,512,512,brick?'#b99781':'#bcb4a9')
  for(let j=0;j<512/h;j++)for(let i=0;i<=512/w;i++){
    const x=i*w-(brick&&j%2?w/2:0),y=j*h
    const tint=Math.round(fullTown?218+37*rnd():232+23*rnd())
    const color=brick?[tint,tint-3-Math.floor(21*rnd()),tint-10-Math.floor(22*rnd())]:
      [tint,tint-Math.floor(rnd()*5),tint-Math.floor(rnd()*10)]
    c.fillStyle='rgb('+color.join(',')+')'
    c.beginPath();c.roundRect(x+1.02,y+1.28,w-2.04,h-2.22,brick?2.24:.77);c.fill()
    strip(c,x+2,y+1.2,w-4,1.3,'#ffffffbc')
    strip(c,x+1.8,y+2,1.16,h-4,'#fff9f5b1')
    strip(c,x+w-2.8,y+2,1,h-4,'#785f5545')
    strip(c,x+2,y+h-2.98,w-4,1.73,'#60493235')
    fade(c,x+2,y+3,w-4,h-7,'#fffbf436','#aa7e5b0d')
    for(let q=0;q<(brick?3:8);q++){
      const u=x+3+(w-19)*rnd(),v=y+5+(h-9)*rnd()
      strip(c,u,v,2+rnd()*11,.74+rnd()*3,q%2?'#8a654513':'#fffef835')
    }
    if(!brick&&j%2===0)for(const s of [x+7.5,x+w-7.5]) {
      c.fillStyle='#8c7c654d';c.beginPath();c.arc(s,y+7.5,1.6,0,TAU);c.fill()
    }
  }
  grain(c,brick?8762:1862,fullTown?21:brick?16:12)
  return painted(c)
}
function roofTiles(){
  const c=panel(512),rnd=random(73209)
  strip(c,0,0,512,512,'#999d9b')
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const x=128*i,y=128*j
    const t=234+Math.floor(21*rnd())
    strip(c,x+1,y+1,126,126,'rgb('+[t,t,t-1]+')')
    strip(c,x+1,y+1,125,1.2,'#fffffff3')
    strip(c,x+1,y+1,1.2,124,'#fffffcd8')
    strip(c,x+1,y+124.8,125,1.2,'#3d504f25')
    fade(c,x+2,y+2,124,124,'#ffffff25','#81928d18',i%2===0)
    strip(c,x+4,y+4,3,3,'#747f7938')
    strip(c,x+120,y+4,3,3,'#747f7938')
    if(fullTown){
      // 방수 시트 접합부와 방수 보수 자국. 고정 난수로 렌더링마다 같은 질감을 유지한다.
      strip(c,x+2,y+2,124,4,'#77848139')
      strip(c,x+6,y+3,112,1,'#faffefbf')
      for(const u of [x+6,x+121])for(const v of [y+8,y+119]){
        strip(c,u-2,v-2,4,4,'#55646166')
        strip(c,u-1,v-2,2,2,'#ffffffbf')
      }
      for(let k=0;k<19;k++)strip(c,x+7+rnd()*80,y+10+rnd()*102,1+rnd()*34,1+2*rnd(),k%2?'#ffffff29':'#56665f14')
      if((i+2*j)%7===1)strip(c,x+15,y+51,57,36,'#7e928a1e')
    }
  }
  grain(c,690,fullTown?23:14)
  return painted(c)
}

/** 8가지 유리 모듈. 건너편의 엷은 하늘색과 나무빛, 커튼 주름, 차양, 금속 틀의 명암을 그린다. */
function reflections(c:Context,w:number,h:number,index:number,apt:boolean){
  const rnd=random(index*1783+325)
  const blue=['#58809b','#688fa3','#728caa','#597990'][index%4]
  const sky=['#abd4e9','#b8d6df','#a9cce2','#95c7da'][index%4]
  const floor=['#6d978d','#73948e','#779699','#5b8687'][index%4]
  const g=c.createLinearGradient(0,0,w*.084,h)
  g.addColorStop(0,blue);g.addColorStop(.55,sky);g.addColorStop(1,floor)
  strip(c,0,0,w,h,g)
  // 하늘, 높은 건물과 수목이 비치는 깊이.
  for(let k=0;k<13;k++){
    const x=w*rnd(),y=h*(.46+rnd()*.36),dx=w*(.045+rnd()*.11)
    strip(c,x,y,dx,h,'#3f697b1f')
    for(let j=1;j<6;j++)strip(c,x+2,y+6+j*11,dx-4,4,'#fbffed24')
  }
  for(let j=0;j<40;j++){
    const x=w*rnd(),y=h*(.71+rnd()*.39),r=.072*h+rnd()*.138*h
    c.beginPath();c.arc(x,y,r,0,TAU)
    c.fillStyle=j%3?'#376e673c':'#90b38242';c.fill()
  }
  const columns=index%3===0?3:4
  for(let j=0;j<columns;j++){
    const x=w*j/columns
    strip(c,x,0,w/columns,h,j%2?'#d4f4fc0f':'#244f6b12')
    if(apt&&j===1&&index%2===0){
      strip(c,x,0,w/columns,h,'#4f70856d')
      for(let k=1;k<13;k++)strip(c,x,k*h/13,w/columns,2.3,'#e9e6d460')
    }
  }
  if(index%4!==2) {
    const curtain=['#f4dda9','#dbebe2','#f6eac8','#c8dedc'][index%4]
    for(const side of [-1,1]) {
      if(index%4===3&&side===1)continue
      const r=w*(side<0?.089+rnd()*.113:.069+rnd()*.054)
      const n=7
      for(let j=0;j<n;j++){
        const width=r/n+(index%2)*1.08
        const x=side>0?w-(j+1)*width:j*width
        fade(c,x,0,width,h,curtain+'c7','#fff8d8c5',true)
        fade(c,x,0,width,h,'#5f524a47','#ffffff1a',true)
      }
    }
  }
  // 유리 안쪽에 보이는 작은 화분.
  if(!apt&&index%3===1){
    const x=w*(.35+.29*rnd()),y=.902*h
    c.fillStyle='#506f68be';c.beginPath();c.moveTo(x-20,y);c.lineTo(x+20,y)
    c.lineTo(x+16,y+27);c.lineTo(x-15,y+27);c.fill()
    c.fillStyle='#527d67b3'
    for(let i=-2;i<=2;i++){
      c.beginPath();c.ellipse(x+i*9,y-22+Math.abs(i)*4,7,19,i*.59,0,TAU);c.fill()
    }
  }
  for(const [y,dy,opacity] of [[.44,.173,.131],[.665,.056,.095],[.22,.048,.083]]){
    c.fillStyle='rgba(247,254,255,'+opacity+')'
    const top=h*y+index%3*11
    c.beginPath();c.moveTo(0,top+.49*h);c.lineTo(w,top-.14*h)
    c.lineTo(w,top+(dy-.14)*h);c.lineTo(0,top+(.49+dy)*h);c.fill()
  }
  // 창틀 안쪽 그림자와 실링.
  fade(c,0,0,w,h*.224,'#17364b97','#18455b00')
  fade(c,0,0,w*.055,h,'#16344977','#294e5f00',true)
  fade(c,0,h*.79,w,h*.21,'#204e5f00','#183b4989')
  c.strokeStyle='#314a577c';c.lineWidth=7.5;c.strokeRect(0,0,w,h)
  strip(c,4,5,w-8,3,'#ffffff5e')
}

function apartmentBay(c:Context,index:number) {
  const tint=index%2?'#f9f4e8':'#f0ede5'
  strip(c,0,0,384,384,tint)
  fade(c,0,0,384,51,'#634d3e54','#64534a00')
  strip(c,0,45,384,1.4,'#6f5b4734')
  strip(c,0,48,384,1.46,'#ffffffcc')
  const gap=index===3?63:34
  const x=gap,y=58,w=384-gap*2,h=213
  strip(c,x-9,y-8,w+18,h+19,'#b3a28f')
  strip(c,x-7,y-6,w+14,h+13,'#fbf4df')
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y)
  reflections(c,w,h,index,true)
  c.restore()
  const n=index%3===0?3:4
  for(let j=0;j<=n;j++){
    const u=x+w*j/n
    strip(c,u-1,y,7,h,'#344d5862')
    strip(c,u-3,y,4,h,'#fffdf2')
    strip(c,u-.4,y,1,h,'#dedfd5')
  }
  strip(c,x,y+73,w,9,'#283e4963');strip(c,x,y+70,w,6,'#f7f3e9')
  strip(c,x-12,277,w+24,7,'#fffdf8')
  fade(c,x-7,284,w+22,26,'#4e464451','#594f4600')
  if(index%4!==1) {
    strip(c,x-5,185,w+13,91,'#233d4b19')
    for(let j=0;j<=18;j++){
      const u=x-3+(w+6)*j/18
      strip(c,u,199,3,77,'#4c5a60')
      strip(c,u-.3,199,1,77,'#e8e6d5')
    }
    for(const v of [193,261]){
      strip(c,x-5,v,w+12,7,'#44545a')
      strip(c,x-5,v,w+12,2,'#ebf2f1')
    }
  } else {
    strip(c,x-5,y+135,w+11,74,'#d7e6de49')
    for(const v of [195,268])strip(c,x-8,v,w+17,4,'#eeefe6')
  }
  if(index===2||index===5){
    strip(c,w-69,221,94,54,'#51636857')
    strip(c,w-76,216,94,54,'#edebdc')
    for(let j=0;j<7;j++)strip(c,w-18,224+j*5,27,2.1,'#77827f')
    c.fillStyle='#849391';c.beginPath();c.arc(w-48,243,20,0,TAU);c.fill()
    c.strokeStyle='#f8e7cf';c.lineWidth=1.2
    for(let j=0;j<6;j++){
      c.beginPath();c.arc(w-48,243,3+j*3,0,TAU);c.stroke()
    }
  }
  strip(c,0,329,384,3,'#ddd7ca')
  strip(c,0,334,384,3,'#fffdee')
  strip(c,0,374,384,5,'#ccc3b4')
}
export function* paneParts(apt:boolean) {
  const w=384,h=apt?384:256,c=panel(w*4,h*2)
  for(let k=0;k<8;k++){
    yield
    c.save();c.translate((k%4)*w,Math.floor(k/4)*h)
    c.beginPath();c.rect(0,0,w,h);c.clip()
    if(apt)apartmentBay(c,k)
    else reflections(c,w,h,k,false)
    c.restore()
  }
  yield* grainParts(c,17,apt?6:5)
  return painted(c)
}

export function architectureMap(type:FacadeKey){
  if(type==='roof')return roofTiles()
  if(type==='glass'||type==='windows'){
    const parts=paneParts(type==='windows')
    let item=parts.next()
    while(!item.done)item=parts.next()
    return item.value
  }
  return masonry(type==='masonry')
}
