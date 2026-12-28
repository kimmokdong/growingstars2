import {mountSpecimen,specimenMeter,type SpecimenView} from './index'
import {specimenKeys} from './models'
import {creatureNames} from '../creatures'
import {fishBook} from '../river/species'

const area=document.querySelector('section')!,selector=document.querySelector('select')!
const opts=new URLSearchParams(location.search)
const label=[...fishBook.map(q=>q.name),'햇살무늬 나비','하늘빛 날개나비','구깃이',...Object.values(creatureNames)]
for(const [i,key] of specimenKeys.entries())selector.add(new Option(label[i],key))
let active:SpecimenView|undefined, canvas:HTMLCanvasElement
function close() {
  active?.dispose()
  active=undefined
  area.replaceChildren()
}
function open(key:string,fresh=false){
  selector.value=key
  if(fresh||!canvas||!canvas.isConnected) {
    canvas=document.createElement('canvas')
    area.replaceChildren(canvas)
  }
  active=mountSpecimen(canvas,key)
}
function size(w:number,h:number){
  area.style.width=w+'px';area.style.height=h+'px'
}
const button=(name:string,click:()=>void)=>document.getElementById(name)!.onclick=click
button('exit',close)
button('left',()=>active?.turn(-1))
button('right',()=>active?.turn(1))
button('play',()=>active?.play())
selector.onchange=()=>open(selector.value)
open(opts.get('item')||'creature-owl')
if(opts.has('qa'))Object.assign(window,{__specimen:{
  keys:specimenKeys,open,size,close,
  remove:()=>area.replaceChildren(),
  hide:(v:boolean)=>area.hidden=v,
  status:()=>specimenMeter(canvas)??null,
  abort:()=>{
    const previous=active
    close()
    previous?.dispose();previous?.turn(1);previous?.play()
  },
}})
