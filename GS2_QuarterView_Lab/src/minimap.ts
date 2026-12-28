import { BUSH, BENCH, CROSS_X, CROSS_Z, DISCOVERY, GATE_Z, HALF_RIVER, PATH_WIDTH, RIVER, SCHOOL_Z, type Obstacle, type Style } from './world'
import type { Simulation } from './simulation'
import type { Actor } from './motion'

const TAU = Math.PI*2
export class MiniMap {
  canvas = document.querySelector<HTMLCanvasElement>('#map')!
  ctx = this.canvas.getContext('2d')!
  base = document.createElement('canvas')
  last = -1
  style?: Style
  drawBase(style:Style,obstacles:Obstacle[]) {
    const c = this.base.getContext('2d')!
    this.base.width=this.base.height=1200
    c.setTransform(24,0,0,24,600,600)
    const rect=(color:string,x:number,z:number,w:number,d:number)=>{
      c.fillStyle=color
      c.fillRect(x-w/2,z-d/2,w,d)
    }
    const circle=(color:string,x:number,z:number,r:number)=>{
      c.fillStyle=color
      c.beginPath();c.arc(x,z,r,0,TAU);c.fill()
    }
    rect(style==='A'?'#b9de60':style==='B'?'#a0d24a':'#96bc75',0,0,51,51)
    rect('#f0c296',0,CROSS_Z,51,PATH_WIDTH+.11)
    rect('#ffdab0',0,CROSS_Z,51,PATH_WIDTH)
    rect('#ffdab0',CROSS_X,0,PATH_WIDTH,51)
    rect('#61bbbc',RIVER,0,2*HALF_RIVER+.21,51)
    rect('#14b5da',RIVER,0,2*HALF_RIVER,51)
    rect('#42caec',RIVER+.52,0,.28,51)
    rect('#9c432c',RIVER,CROSS_Z,3.33,1.66)
    rect('#ff9560',RIVER,CROSS_Z,3.25,1.26)
    for(let i=0;i<13;i++)rect('#c97349',RIVER-1.53+i*.25,CROSS_Z,.042,1.31)
    rect('#efc9ad',7,GATE_Z-6,21.5,12)
    for (const [x,w] of [[-2.87,1.81],[8.02,15.6]]) rect('#2f7860',x,GATE_Z,w,.31)
    rect('#ed9163',6.38,SCHOOL_Z-1.1,19.22,2.3)
    rect('#f67351',6.38,SCHOOL_Z-1.51,19.38,1.83)
    for(let i=0;i<17;i++)rect('#267f99',-2.49+i*1.08,SCHOOL_Z-.23,.62,.38)
    rect('#fff5dd',CROSS_X,SCHOOL_Z+.038,1.73,.76)
    rect('#97654e',BENCH.x,BENCH.z,.48,1.9)
    for(const o of obstacles) {
      if(!('r' in o) || o===BUSH) continue
      if(Math.abs(o.x-RIVER)<=1.5) {circle('#c3beb7',o.x,o.z,o.r); continue}
      circle('#508d3c',o.x+.14,o.z+.17,o.r*3.65)
      circle('#68ae32',o.x,o.z,o.r*3.73)
      circle('#93c830',o.x-.15,o.z-.15,o.r*3.07)
      circle('#bfdd4d',o.x-.34,o.z-.12,o.r*1.84)
    }
    circle('#568c2d',BUSH.x,BUSH.z,.46)
    this.style=style
  }
  update(s:Simulation,actors:Actor[],style:Style) {
    if(this.style!==style) this.drawBase(style,s.physics.obstacles)
    else if(s.time>=this.last && s.time-this.last<.066 && s.time!==0) return
    this.last=s.time
    const c=this.ctx, p=s.hero
    c.setTransform(1,0,0,1,160,160)
    c.rotate(Math.PI/4)
    c.scale(17.9,17.9)
    c.translate(-p.x,-p.z)
    c.drawImage(this.base,-25,-25,50,50)
    const dot=(x:number,z:number,color:string,r=.23)=>{
      c.fillStyle=color;c.strokeStyle='#fffde7';c.lineWidth=.095
      c.beginPath();c.arc(x,z,r,0,TAU);c.fill();c.stroke()
    }
    for(const m of s.enemies) if (m.hp>0)dot(m.x,m.z,'#782a9d',.29)
    for(const [i,a] of actors.entries()) if(i>0)dot(a.x,a.z,['','#ff5385','#235bcb','#1ba984','#914fc5'][i]??'#397095',i<5?.26:.136)
    if(!s.berryTimer)dot(BUSH.x,BUSH.z,'#f34b31',.18)
    if(!s.discovered)dot(DISCOVERY.x,DISCOVERY.z,'#ffb70a',.4)
    c.translate(p.x,p.z)
    c.rotate(-p.yaw)
    c.beginPath();c.moveTo(0,1.12);c.lineTo(-.78,-.72);c.lineTo(0,-.42);c.lineTo(.78,-.72);c.closePath()
    c.lineWidth=.48;c.lineJoin='round';c.strokeStyle='#142753';c.stroke()
    c.fillStyle='white';c.fill()
    c.strokeStyle='white';c.lineWidth=.09;c.stroke()
  }
}
