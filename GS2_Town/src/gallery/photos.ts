import { Group } from 'three'
import { art,panel,Parts,text,tau,type Brush } from '../school/craft.ts'
import { plant } from '../school/objects.ts'
import { at } from '../town/map.ts'
import { cases,labels,type Plate } from './layout.ts'
import { brass,cabinet,caption,edge,folios,gold,ink,linen,maple,painted,palette,quarter,round,signboard,star,walnut,type Display } from './trim.ts'

const slotWidth=560,slotHeight=356
const wallWidth=3.228,wallHeight=2.04
const front=-.157,level=1.758

function blank(c:Brush,x:number,y:number,i:number) {
  round(c,x+15,y+12,530,332,4,'#e7ddbe')
  round(c,x+28,y+29,504,280,4,['#e0dbbe','#f7ebca','#deebd3','#e2ded4'][i])
  c.save();c.translate(x+280,y+161)
  c.rotate((i%2?1:-1)*.08)
  round(c,-56,-31,112,69,12,'#9cb2a0')
  round(c,-29,-43,47,19,6,'#9cb2a0')
  for(const [r,fill] of [[26,'#e7e8d4'],[18,'#90a898']] as const) {
    c.fillStyle=fill;c.beginPath();c.arc(0,2,r,0,tau);c.fill()
  }
  star(c,42,-14,6,'#fff4c5')
  c.restore()
  text(c,'풍경을 기다려요',x+280,y+246,29,'#476c66')
}
function print(c:Brush,x:number,y:number,image:HTMLImageElement,point:string) {
  round(c,x+15,y+12,530,332,4,'#fffaeb')
  const w=493,h=270
  const k=Math.max(w/image.naturalWidth,h/image.naturalHeight)
  const sw=w/k,sh=h/k
  c.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)/2,sw,sh,x+33.5,y+27,w,h)
  text(c,at(point)?.name??'우리 동네',x+280,y+321,27,'#264e51',410)
}
export function photographs():Display {
  const root=new Group(),p=new Parts(),bounds=cases.explore
  cabinet(p,bounds.w,bounds.d,.707,0x9f6345,4)
  p.box(edge,[0,level,-.253],[3.451,2.164,.154],'wood')
  p.box(gold,[0,level,-.177],[3.305,2.113,.022],'metal')
  signboard(root,p,[0,2.999,-.124],2.488,labels.explore,'#a34f39',.327)
  const note=caption(root,p,[0,.451,bounds.d/2+.012],2.713,labels.explore,.231)
  for(let i=0;i<4;i++) {
    const x=i%2===0?-wallWidth/4:wallWidth/4,y=level+(i>1?-1:1)*wallHeight/4
    for (const d of [-1,1]) {
      p.box(maple,[x+d*wallWidth/4,y,front+.013],[.036,wallHeight/2,.033],'wood')
      p.box(maple,[x,y+d*wallHeight/4,front+.013],[wallWidth/2,.04,.044],'wood')
      p.post(palette[(i+(d>0?1:0))%palette.length],[x+d*.667,y+.456,front+.03],.026,.057,9,[quarter,0,0])
    }
  }
  for (const x of [-1.546,1.546]) p.rod(brass,[x,2.761,-.198],[x,3.096,-.263],.016)
  // 사진기와 여행 수첩은 진열대 자체의 소품이다.
  p.slab(ink,walnut,[.094,.841,.158],[.437,.246,.217],.017,'metal')
  p.box(linen,[.094,.845,.158],[.444,.116,.222],'metal')
  p.box(ink,[.074,.981,.158],[.186,.053,.155])
  for (const [d,r,color] of [[.271,.097,ink],[.308,.082,brass],[.339,.059,0x164a58],[.354,.031,0x549999]]) {
    p.post(color,[.095,.847,d],r,.041,16,[quarter,0,0])
  }
  p.post(gold,[.218,.973,.14],.036,.039,10)
  folios(p,-1.367,.709,.125,4,.243)
  plant(p,1.465,.708,.079,.727,0xf6a963)
  painted(root,p,'메이플 사진틀과 필름 카메라')
  const tex=art(slotWidth*2,slotHeight*2,()=>{})
  panel(root,'공개한 탐험 사진',[0,level,front],[wallWidth,wallHeight],tex)
  let rows:Plate[]=[],page=-1,firstTime=-1
  const loading=new Set<HTMLImageElement>()
  function cancel() {
    for(const image of loading) image.onload=image.onerror=null
    loading.clear()
  }
  function show(which:number) {
    cancel();page=which
    const n=Math.ceil(rows.length/4)
    note(!rows.length?'탐험한 풍경을 이곳에 걸어요':n>1?'사진첩   '+(which+1)+' / '+n:'자세히 보며 장소를 맞혀 봐요')
    if(!tex) return
    const c=(tex.image as HTMLCanvasElement).getContext('2d')!
    c.fillStyle='#bc8655';c.fillRect(0,0,1120,712)
    const sources=new Map<string,{x:number;y:number;point:string}[]>()
    for (let i=0;i<4;i++) {
      const plate=rows[which*4+i],x=i%2*slotWidth,y=(i>1?1:0)*slotHeight
      blank(c,x,y,i)
      if(plate) {
        const slots=sources.get(plate.photo)??[]
        slots.push({x,y,point:plate.point});sources.set(plate.photo,slots)
      }
    }
    tex.needsUpdate=true
    // 최대 네 장만 해독한다. 전시 취소나 페이지 변경 뒤 늦게 완성된 사진은 다시 붙이지 않는다.
    for (const [src,slots] of sources) {
      const image=new Image()
      loading.add(image)
      image.onload=()=>{
        if(!loading.delete(image))return
        for (const {x,y,point} of slots) print(c,x,y,image,point)
        tex.needsUpdate=true
        image.onload=image.onerror=null
      }
      image.onerror=()=>{loading.delete(image);image.onload=image.onerror=null}
      image.src=src
    }
  }
  return {root,
    update({explore}){
      if(page>=0&&rows.length===explore.length&&rows.every((v,i)=>v.photo===explore[i].photo&&v.point===explore[i].point))return
      rows=explore;firstTime=-1
      show(0)
    },
    tick(t:number){
      if(rows.length<=4)return
      if(firstTime<0||t<firstTime)firstTime=t
      const next=Math.floor((t-firstTime)/8)%Math.ceil(rows.length/4)
      if(page!==next)show(next)
    },
    dispose(){cancel();rows=[]},
  }
}
