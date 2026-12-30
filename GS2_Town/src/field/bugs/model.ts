import {Group} from 'three'
import {Painted,clamp,disposeAll} from '../../activities/art.ts'
import {species,type Species} from '../shared/bugs.ts'

import {wildModel} from '../wildModel.ts'

const ink='#332e38'
const wings=['#fffdf1','#fff5d8','#fffbe6','#f6ffff']
const greens=['#84bd49','#74a755','#a5ca54','#50a562']
const shells=['#834437','#624140','#9c5133','#613333']
const accents=['#f1da91','#432f37','#f7b44f','#76cdb2']

function butterfly(p:Painted,w:Painted,side:number,i:number){
 p.rod(ink,side*.027,.025,.099,.003,.087,-side*.59,.8)
 p.oval(ink,side*.047,.05,.13,.007,.009,.008)
 for(const d of [-1,1]){
  const x=side*(d===1?.115:.087),z=d*.066
  const l=d===1?.103:.079,h=d===1?.076:.066
  const a=-side*d*.42
  w.oval('#5b5150',x,0,z,l,.009,h,0,a,10)
  w.oval(wings[i],x*.97,.003,z,l*.94,.01,h*.94,0,a,10)
  w.oval(d===1?'#e6ddbe':'#e8d7ab',x*.68,.008,z,l*.54,.006,h*.67,0,a)
  if(i===2)w.box('#e4a539',x,.013,z,.021,.004,h*1.48,a)
  else if(i===3)for(let n=-1;n<=1;n++)w.oval('#496678',x+side*.055,.013,z+.025*n,.018,.004,.014)
  else if(d===1){
   w.oval(ink,x+side*.03,.014,z,.016,.004,.017)
   if(i===1)w.oval(ink,x-side*.019,.014,z+.022,.012,.004,.013)
  }
 }
}

function hopper(p:Painted,w:Painted,side:number,i:number){
 const x=side*.058
 p.rod(ink,side*.025,.077,.115,.003,.112,-side*.35,.74)
 for(const z of [.015,.068])p.rod('#52723b',side*.049,-.028,z,.006,.078,side*.85,.3)
 w.oval('#3c6c40',x,.007,-.043,.023,.036,.103,side*.56,side*.34)
 w.oval(greens[i],x,.017,-.048,.018,.031,.101,side*.56,side*.34)
 w.rod('#405438',side*.092,-.011,-.052,.008,.147,0,1.09)
 w.rod(ink,side*.092,-.047,.026,.005,.032,0,1.3)
 w.rod('#d3e886',side*.074,.044,-.06,.005,.13,0,1.21)
}

function stag(p:Painted,w:Painted,side:number,i:number){
 for(let k=-1;k<=1;k++){
  const z=k*.055
  p.rod(ink,side*.064,-.019,z,.008,.095,side*1.31,.1)
  p.rod('#573739',side*.101,-.043,z+k*.023,.006,.066,side*.34,k*.75)
 }
 p.oval('#47252a',side*.033,.009,-.064,.046,.042,.093)
 p.oval(shells[i],side*.034,.022,-.061,.041,.033,.09)
 p.oval('#bc7851',side*.03,.052,-.071,.018,.005,.059)
 p.rod('#45242a',side*.052,.014,.119,.014,.083,-side*.58,1.21,.01)
 p.rod(ink,side*.062,.029,.181,.012,.076,side*.56,1.19,.003)
 p.rod(ink,side*.051,.02,.151,.006,.035,side*.95,.83,.002)
 w.rod(ink,side*.062,.02,.086,.004,.066,-side*1.19,.72)
 w.oval('#aa6942',side*.098,.037,.103,.012,.011,.017)
}

export function createBug(kind:Species,pattern:number,mm:number){
 const info=species[kind]
 if(info.model){
  const size=clamp(.24+Math.sqrt(info.mm)*.017,.28,.44)
  const model=wildModel(info.model,info.name,size,false,pattern)
  const scale=clamp(mm/info.mm,.78,1.32)
  model.root.scale.setScalar(scale)
  return {root:model.root,scale,ready:model.ready,dispose:model.dispose,
   pose({t,mode,phase=0,speed=1}:{t:number;mode:string;phase?:number;speed?:number}){
    const active=mode==='fly'||mode==='walk'||mode==='jump'
    model.animate(t*(active?20:5)*speed,active?1:.21)
    model.shape.rotation.x=mode==='jump'?-.38*Math.sin(phase*2*Math.PI):mode==='feed'?.16:.025*Math.sin(t*4)
    model.shape.rotation.y=info.motion==='swim'?.16*Math.sin(t*6):0
   }}
 }
 const root=new Group(),p=new Painted(),parts=[new Painted(),new Painted()]
 const wing=kind==='butterfly',hop=kind==='hopper'
 const color=wing?ink:hop?greens[pattern]:'#40262e'
 p.oval(color,0,0,-.019,wing?.019:.053,wing?.019:.04,wing?.087:.119)
 p.oval(color,0,hop?.038:.009,.078,wing?.024:.053,wing?.024:.044,.043)
 if(hop){
  p.oval('#e7da99',0,-.018,-.023,.046,.03,.11)
  p.oval('#416938',0,.03,.024,.053,.024,.046)
 }else if(!wing)p.oval('#673c34',0,.025,.029,.068,.034,.048)
 for(const [i,d] of [-1,1].entries()){
  const w=parts[i]
  const eye=wing?.015:.039
  p.oval(ink,d*eye,hop?.058:.023,.093,.012,.013,.014)
  p.oval('#fffde5',d*(eye+.002),hop?.064:.031,.101,.005,.005,.005)
  if(wing)butterfly(p,w,d,pattern)
  else{
   if(hop)hopper(p,w,d,pattern)
   else stag(p,w,d,pattern)
   const x=d*(hop?.023:.037),y=hop?.034:.056
   const c=pattern===3?'#f8d053':accents[pattern]
   if(pattern===1)for(let j=0;j<3;j++)p.oval(c,x,y,-.023-j*.029,.009,.007,.009)
   else if(pattern===3)p.oval(c,x,y-.007,-.113,.025,.009,.025)
   else p.box(c,x,y,-.056,pattern===0?.012:.019,.008,.084)
  }
 }
 const body=p.build(root)
 const sides=parts.map(w=>w.build(root))
 const scale=clamp(mm/species[kind].mm,.78,1.32)
 root.scale.setScalar(scale)
 root.name=species[kind].name
 function pose({t,mode,phase=0,speed=1}:{t:number;mode:string;phase?:number;speed?:number}){
  const moving=mode==='fly'||mode==='jump'||mode==='walk'
  const beat=t*(moving?21:5)*speed
  const flap=mode==='alert'?.21+.85*Math.abs(Math.sin(phase*Math.PI*2)):moving?.57+.49*Math.sin(beat):.32+.19*Math.sin(beat)
  const bend=mode==='crouch'?phase:0
  body.position.y=hop?-.025*bend:0
  body.rotation.x=hop?.19*bend:mode==='feed'?.13:0
  sides.forEach((o,i)=>{
   const d=i?1:-1
   if(wing)o.rotation.z=d*flap
   else if(hop)o.rotation.x=-.27*bend+(mode==='jump'?.46*Math.sin(phase*Math.PI):.07*Math.sin(beat))
   else o.rotation.y=d*.17*Math.sin(beat+i)
  })
 }
 return {root,scale,pose,dispose:()=>disposeAll(root)}
}
