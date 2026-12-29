import type {Wall} from './buildings'
import {mix,shade,sun} from './paint'

const ivory=0xfff0cf,brass=0xe6b46c
const glass=new Set(['salon','glasses','studio','pharmacy'])
const timber=new Set(['book','dining','cafe'])

/** 차양은 1층 간판 아랫선에서 시작한다. 유리 반사, 접합부, 박음질은 외벽의 기존 정점 색으로 그린다. */
export function shopCanopy(w:Wall,x:number,y:number,width:number,type:string,tint:number,style:number,variant:number,detail:boolean,featured:boolean){
  if(width<.45)return
  // 같은 점포도 모퉁이를 돌면 이음매 수와 처마의 깊이가 달라진다.
  const key=(variant+Math.round(Math.abs(Math.sin(w.yaw))*5))%6
  const pane=glass.has(type)
  const wood=timber.has(type)&&(type==='book'||key%3!==2)
  const rigid=pane||wood||style===3
  const curved=style===1&&detail&&!rigid
  const height=rigid?wood?.158:.065:Math.min(featured?.172:curved?.323:.257,Math.max(.09,y-2.161))
  // 48° 시점에서 낮은 가게의 위쪽 진열품까지 남길 수 있는 깊이. 돌출 간판보다 안쪽에 둔다.
  const cap=type==='unmanned'?.368:featured?.413:pane?.477:wood?.553:curved?.645:.608
  const hem=rigid?.135:curved?.176:.149
  const reach=Math.max(.132,Math.min(cap,(y-height-hem-(featured?1.59:1.46))*.88))*(1-key%3*.036)
  const front=.204+reach
  const sunLight=w.art.sun??w.art.parent?.sun
  sunLight?.awning(...w.xy(x,front/2),width,front,w.yaw)
  const lip=y-height
  const at=(u:number,t:number,h=0)=>w.at(x+u,y-height*t+h,.204+reach*t)
  const r=width*.5
  if(rigid){
    const frame=pane?type==='salon'?0x294c51:shade(tint,.48):wood?0x634331:shade(tint,.37)
    const color=pane?mix(frame,0x91d2dd,.6):wood?mix(0xb77647,tint,.18):tint
    const edge=wood?0xebb57b:pane?brass:ivory
    const n=detail?Math.max(2,Math.min(9,Math.round(width/(pane?1.32:wood?.83:2.32)))):2
    const step=width/n
    for(let j=0;j<n;j++){
      const a=j*step-r,b=a+step
      const top=shade(color,j%2?.062:0)
      w.p.quad(at(a,1),at(b,1),at(b,0),at(a,0),top,undefined,
        [sun(top,.166),top,shade(top,.27),shade(top,.127)])
      if(!detail)continue
      if(pane){
        // 불투명한 반사색을 한 장으로 굽고 황동 접합대로 유리 칸을 나눈다.
        const mark=mix(top,0xd4f3ed,.61)
        w.p.quad(at(a+step*.18,1,.006),at(a+step*.25,1,.006),at(a+step*.51,0,.006),at(a+step*.44,0,.006),mark)
      }
      if(wood){
        for(const t of [.23,.49,.75])w.p.quad(at(a,t,.004),at(b,t,.004),at(b,t+.041,.004),at(a,t+.041,.004),frame)
      }
      if(j)w.p.quad(at(a-.022,1,.011),at(a+.022,1,.011),at(a+.022,0,.011),at(a-.022,0,.011),pane?edge:frame)
    }
    // 끝단은 세로판과 아래면만 닫아 실제 깊이를 만든다.
    w.p.quad(at(-r,1),at(r,1),at(r,1,-.115),at(-r,1,-.115),frame)
    w.p.quad(at(-r,1,-.115),at(r,1,-.115),at(r,0,-.115),at(-r,0,-.115),shade(frame))
    for(const s of [-1,1]){
      const a=s*r
      w.p.quad(at(a,1),at(a,0),at(a,0,-.115),at(a,1,-.115),frame)
      if(detail){
        const u=a-s*.125
        w.p.tri(at(u,.91,-.115),at(u,0,-.115),at(u,0,-.32),frame)
        w.p.quad(at(a,1,.012),at(a-s*.051,1,.012),at(a-s*.051,0,.012),at(a,0,.012),frame)
      }
    }
    w.panel(x,lip-.031,front+.005,width,.021,edge)
    if(detail)for(let j=0;j<n;j++){
      const u=(j+.5)*step-r
      const size=Math.min(step*(wood?.676:.44),1.08)
      w.panel(x+u,lip-.084,front+.006,size,.024,wood?color:0xffebba)
    }
    return
  }

  // 네일숍은 연분홍 단색 꽃잎, 수선집은 가는 실선, 과일·빵집은 넓은 줄무늬 천을 쓴다.
  const petal=type==='nail'||type==='flowers'
  const seam=petal||type==='tailor'||type==='laundry'||(style===0&&key%2===1)
  const pitch=petal?1.29:seam?1.1:key%2?.973:.817
  const strips=detail?Math.min(petal?11:curved&&seam?15:21,2*Math.max(1,Math.round(width/pitch))+1):5
  const step=width/strips,steps=curved?3:1
  const point=(u:number,t:number,raise=0)=>w.at(x+u,y-height*(curved?1-Math.cos(t*Math.PI/2):t)+raise,.204+reach*(curved?Math.sin(t*Math.PI/2):t))
  for(let j=0;j<strips;j++){
    const a=j*step-r,b=a+step
    const c=j%2?(seam?sun(tint,.146):style===2?sun(tint,.36):ivory):tint
    for(let k=0;k<steps;k++){
      const p=k/steps,q=(k+1)/steps
      w.p.quad(point(a,q),point(b,q),point(b,p),point(a,p),c,undefined,
        [shade(c,.108),c,sun(c,.089),shade(c,.026)])
      if(detail&&seam&&j){
        const half=Math.min(.016,step*.065)
        w.p.quad(point(a-half,q,.005),point(a+half,q,.005),point(a+half,p,.005),point(a-half,p,.005),ivory)
      }
    }
    const face=shade(c,.132)
    if(detail&&(curved||style===0&&!seam)){
      const drop=Math.min(.103,step*.281)
      const end=(k:number,h=0)=>w.at(x+a+step*k*.25,lip-.065-drop*Math.sin(k*Math.PI/4)+h,front+(h?.005:0))
      for(let k=0;k<4;k++){
        w.p.quad(end(k),end(k+1),point(a+step*(k+1)*.25,1),point(a+step*k*.25,1),face)
        if(petal)w.p.quad(end(k,.012),end(k+1,.012),end(k+1,.03),end(k,.03),ivory)
      }
    }else{
      w.panel(x+a+step/2,lip-.061,front,step,.122,face)
      w.panel(x+a+step/2,lip-.102,front+.005,step,.026,style===2||seam?ivory:brass)
    }
  }
  for(const dir of [-1,1]){
    const u=dir*r
    for(let j=0;j<steps;j++)w.p.tri(point(u,j/steps),point(u,(j+1)/steps),w.at(x+u,lip-.065,.206),shade(tint,.35))
    w.p.tri(point(u,1),w.at(x+u,lip-.065,front),w.at(x+u,lip-.065,.206),shade(tint,.35))
  }
  if(detail)w.box(x,lip-.031,front-.047,width-.018,.073,.085,shade(tint,.268))
}
