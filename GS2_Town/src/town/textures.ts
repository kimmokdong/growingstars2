import {shadeAtlas} from './groundShade'
import * as THREE from 'three'
import {paintFinishes} from '../school/finishes'
import {random, TAU,fullTown} from './map'
import type {UV} from './paint'
import { architectureMap, type FacadeKey } from './facade'

export type MaterialKey=FacadeKey|'schoolwood'|'solid'|'bare'|'building'|'fascia'|'ink'|'shade'|'leaves'|'plantShade'|'grass'|'sand'|'road'|'brick'|'rubber'|'tile'|'concrete'|'planks'|'timber'
export const repeat:Partial<Record<MaterialKey,number>>={
  grass:8,sand:6,road:5,brick:2.2,rubber:3,tile:2.8,concrete:3.2,planks:2.4,roof:6.4
}
const canvas = (w:number,h=w) => {
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d',{alpha:true})!
}
function texture(context:CanvasRenderingContext2D,tile=true){
  const map=new THREE.CanvasTexture(context.canvas)
  map.colorSpace=THREE.SRGBColorSpace
  if(tile)map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.anisotropy=2
  return map
}

export class Letters {
  private ctx=canvas(2048)
  readonly map=texture(this.ctx,false)
  private keys=new Map<string,UV[]>()
  private x=4
  private y=4
  uv(title:string) {
    const old=this.keys.get(title)
    if(old)return old
    const c=this.ctx
    c.font='43px Jua, "Malgun Gothic", sans-serif'
    c.textBaseline='middle'
    const w=Math.min(1550,Math.ceil(c.measureText(title).width)+10)
    if(this.x+w>=2044){this.x=4;this.y+=62}
    if(this.y+59>=2048)throw Error('야외 간판 문자 공간 부족')
    c.fillStyle='#fff'
    c.fillText(title,this.x+5,this.y+31,w-10)
    const u=this.x/2048,v=1-(this.y+57)/2048,b=(this.x+w)/2048,t=1-this.y/2048
    const uv:UV[]=[[u,v],[b,v],[b,t],[u,t]]
    this.x+=w+4
    this.keys.set(title,uv)
    this.map.needsUpdate=true
    return uv
  }
}

/** 거칠기는 점무늬, 색층, 간격이 다른 얼룩을 겹친다. 실제 바닥 모양은 미터 좌표로 그린다. */
function surface(type:MaterialKey) {
  const n=(type==='grass'||type==='sand')?768:512
  const c=canvas(n)
  const rng=random(8045+type.charCodeAt(0))
  const fill=(color:string)=>{c.fillStyle=color;c.fillRect(0,0,n,n)}
  fill('#f2f1ee')
  function noise(count:number,size:number,dark:string,light:string,aspect=1) {
    for(let i=0;i<count;i++){
      c.fillStyle=rng()>.46?dark:light
      const v=size*(.4+rng()*.7)
      c.fillRect(n*rng(),n*rng(),v,v*aspect)
    }
  }
  function flecks(count:number,r:number,color:string,aspect=1) {
    c.fillStyle=color
    for(let i=0;i<count;i++){
      const x=n*rng(),y=n*rng(),s=r*(.35+rng()*.8),a=rng()*TAU
      for(const u of [x,...(x<r?[x+n]:x>n-r?[x-n]:[])])
        for(const v of [y,...(y<r?[y+n]:y>n-r?[y-n]:[])]){
          c.beginPath();c.ellipse(u,v,s,s*aspect,a,0,TAU);c.fill()
        }
    }
  }
  if(type==='grass'||type==='sand') {
    const grass=type==='grass'
    fill(grass?'#f1f1e1':'#faf5ef')
    for(const r of [95,48,23,11]){
      flecks(12600/r,r,grass?'#527e440b':'#9b734508',.6)
      flecks(9500/r,r,grass?'#fffde219':'#fffaea16',.65)
    }
    noise(grass?14830:5300,grass?3.8:2.1,grass?'#53763d28':'#99714239','#fffff675',.62)
    if(grass){
      for(let i=0;i<850;i++){
        const x=n*rng(),y=n*rng(),h=1+rng()*6
        c.fillStyle=rng()<.56?'#7e9d4940':'#fffacf5e'
        c.beginPath();c.moveTo(x-1,y);c.lineTo(x-h,y-h);c.lineTo(x,y-h*.3)
        c.lineTo(x+2,y-h*1.12);c.lineTo(x+1.7,y-h*.26);c.lineTo(x+h,y-h*.68);c.lineTo(x+1,y)
        c.fill()
      }
    } else {
      flecks(70,6,'#bbaa8525',.62);flecks(46,3.7,'#9a835344',.74)
      noise(1100,3,'#88654724','#fffdfa7a',.72)
      for(let i=0;i<55;i++){
        const x=25+rng()*(n-50),y=25+rng()*(n-50)
        c.strokeStyle='#a4713c10';c.lineWidth=1+rng()*2;c.beginPath()
        c.moveTo(x,y);c.quadraticCurveTo(x+6,y+5,x+13,y-2);c.stroke()
      }
    }
  } else if(type==='tile'||type==='brick'||type==='planks') {
    const brick=type==='brick',wood=type==='planks'
    fill(wood?'#7a6967':brick?'#bca699':'#bfc0b7')
    const w=n/(brick?7:wood?2:4),h=n/(brick?12:wood?11:4)
    for(let z=0;z<n-.01;z+=h)for(let x=(brick&&Math.round(z/h)%2?-w*.5:0);x<n-.01;x+=w){
      const v=fullTown&&!wood?224+Math.floor(rng()*31):238+Math.floor(rng()*17)
      c.fillStyle='rgb('+[v,v-(brick?Math.round(rng()*17):3),v-(brick?Math.round(rng()*28):6)]+')'
      c.beginPath();c.roundRect(x+1,z+1,w-2,h-2,brick?3:1);c.fill()
      c.fillStyle='#ffffffb4';c.fillRect(x+2,z+1,w-4,1.5)
      c.fillStyle='#493b351f';c.fillRect(x+2,z+h-3,w-3,1.7)
      if(wood) {
        for(let i=0;i<7;i++){
          c.fillStyle=i%2?'#6c47341f':'#fef8e9b3'
          c.fillRect(x+2,z+4+rng()*(h-8),w*.6*rng()+40,rng()*1.5+.4)
        }
      }
    }
    noise(3300,1.5,'#716b6439','#ffffffaf',.82)
  } else if(type==='road') {
    fill('#eeece9')
    if(fullTown){
      flecks(120,32,'#74807d1b',.64)
      noise(25500,1.78,'#48515a31','#f8fff58b')
    }else noise(21800,2.3,'#3e434933','#fbfff987')
    flecks(380,4,'#71767a32',.67);flecks(410,3,'#fffef66d',.83)
    flecks(96,13,'#aba6991f',.52)
  } else if(type==='rubber') {
    fill('#f8f4f3');noise(15100,2.6,'#7c639444','#fffaf6af',.85)
    flecks(390,3,'#ad77694f',.53)
  } else {
    if(fullTown&&type==='concrete'){
      flecks(460,21,'#b4967532',.56)
      flecks(580,6,'#755f4f39',.69)
    }
    flecks(134,27,'#b2998011',.62);flecks(90,17,'#f8f3dc42',.61)
    noise(14600,2.13,'#87776748','#fffcea8c',.8)
    flecks(900,3,'#bbb39f28',.61)
  }
  return texture(c)
}


/** 물가 데크용 원목 널판 8가지. 못의 반사점과 결을 묶어 한 번만 그린다. */
function timber(){
  const c=canvas(512,1024),rng=random(75771)
  for(let i=0;i<8;i++){
    c.save()
    c.translate(i*64,0)
    c.beginPath();c.rect(0,0,64,1024);c.clip()
    const tone=c.createLinearGradient(0,0,64,0)
    for(const [u,col] of [[0,'#ab9583'],[.024,'#fffffe'],[.089,'#fffefa'],[.61,'#f7f4ed'],[.956,'#eeeae0'],[1,'#ab9880']] as const)tone.addColorStop(u,col)
    c.fillStyle=tone;c.fillRect(0,0,64,1024)
    const kx=13+37*rng(),ky=141+rng()*746
    for(let j=0;j<50;j++){
      const x=j*1.287-1,strength=rng()*.1+.025
      c.strokeStyle=rng()<.36?'rgba(255,254,239,.63)':'rgba(117,81,53,'+strength+')'
      c.lineWidth=.53+rng()*2.261
      c.beginPath()
      const phi=rng()
      for(let y=0;y<1041;y+=14){
        const d=x-kx,around=Math.exp(-((y-ky)**2/1582+d*d/393))*Math.sign(d)*8.78
        const u=x+Math.sin(y*.017+phi)*1.31+Math.cos(y*.042+x*.06)*.89+around+rng()*.733
        if(y)c.lineTo(u,y)
        else c.moveTo(u,y)
      }
      c.stroke()
    }
    for(const r of [2.7,4.5,7.7]){
      c.beginPath();c.ellipse(kx,ky,r,r*3.64,-.047,0,TAU)
      c.strokeStyle='#6644293d';c.lineWidth=1.362;c.stroke()
      if(r===2.7){c.fillStyle='#6e402e5d';c.fill()}
    }
    for(let n=0;n<94;n++){
      c.fillStyle=n%2?'#fffef262':'#78463618'
      c.fillRect(3+rng()*58,rng()*1024,.74+rng()*1.575,1.44+rng()*48.462)
    }
    const side=c.createLinearGradient(0,0,0,1024)
    for(const [u,col] of [[0,'#49261c9e'],[.064,'#73452112'],[.11,'#55321d00'],[.88,'#55321d00'],[.948,'#73452115'],[1,'#49261caa']] as const)side.addColorStop(u,col)
    c.fillStyle=side;c.fillRect(0,0,64,1024)
    for(const y of [68,956])for(const x of [15,49]){
      for(const [r,dy,col] of [[5.76,.97,'#fff4dca8'],[5.21,0,'#735244'],[3.49,-.35,'#bfa68d']] as const){
        c.fillStyle=col;c.beginPath();c.ellipse(x,y+dy,r,r*.621,0,0,TAU);c.fill()
      }
      c.fillStyle='#53483c';c.fillRect(x-2.89,y-.55,5.78,.87)
      c.fillStyle='#f6e8d8';c.fillRect(x-1.661,y-1.636,3.194,.886)
    }
    c.restore()
  }
  return texture(c,false)
}

export function makeTexture(key:MaterialKey) {
  if(key==='schoolwood'){
    const atlas=canvas(1024),wood=canvas(768,240)
    paintFinishes(atlas)
    wood.drawImage(atlas.canvas,0,0,768,240,0,0,768,240)
    return texture(wood,false)
  }
  if(key==='timber')return timber()
  if(key==='windows'||key==='glass'||key==='masonry'||key==='stonework'||key==='roof')return architectureMap(key)
  if(key==='plantShade'){
    const canvasMap=canvas(1024)
    shadeAtlas(canvasMap)
    const map=texture(canvasMap,false)
    map.flipY=false
    return map
  }
  if(key==='shade'||key==='leaves') {
    const ctx=canvas(256)
    const fade=ctx.createRadialGradient(128,128,0,128,128,128)
    fade.addColorStop(0,'#fff');fade.addColorStop(.25,'#ffffffdf')
    fade.addColorStop(.64,'#ffffff60');fade.addColorStop(1,'#ffffff00')
    ctx.fillStyle=fade;ctx.fillRect(0,0,256,256)
    if (key==='leaves'){
      const rng=random(11823)
      ctx.globalCompositeOperation='source-atop'
      for(let j=0;j<290;j++) {
        ctx.fillStyle=j%2?'#fff':'#bcd0af'
        ctx.beginPath();ctx.ellipse(128+(rng()-.5)*211,128+(rng()-.5)*211,rng()*9+6,rng()*7+5,rng()*TAU,0,TAU);ctx.fill()
      }
      ctx.globalCompositeOperation='destination-out'
      for(let j=0;j<410;j++) {
        ctx.fillStyle='#0008'
        ctx.beginPath();ctx.ellipse(rng()*256,rng()*256,rng()*9+2,rng()*7+2,rng()*TAU,0,TAU);ctx.fill()
      }
    }
    return texture(ctx,false)
  }
  return surface(key)
}
