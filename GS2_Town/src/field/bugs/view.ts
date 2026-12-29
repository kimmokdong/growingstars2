import {picture} from '../../icons.ts'
import {action} from '../../student-action.ts'
import {capacity,habits,species,variant,type Bug,type Collection} from '../shared/bugs.ts'

import {portrait} from '../portrait.ts'

const art=new Map<string,string>()
export function bugArt(b:Pick<Bug,'species'|'pattern'>){
 const key=variant(b)
 if(art.has(key))return art.get(key)!
 const info=species[b.species]
 if(info.model)return portrait('insects',info.portrait,info.name)
 if(typeof document==='undefined')return picture('life')
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=96
 const context=canvas.getContext('2d')
 if(!context)return picture('life')
 const c=context
 const i=b.pattern,wing=b.species==='butterfly',hop=b.species==='hopper'
 const ink='#3f3235'
 function oval(x:number,y:number,w:number,h:number,color:string,a=0){
  c.fillStyle=color
  c.beginPath()
  c.ellipse(x,y,w,h,a,0,Math.PI*2)
  c.fill()
 }
 function line(x:number,y:number,u:number,v:number,width=3){
  c.strokeStyle=ink;c.lineWidth=width;c.lineCap='round'
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 for(const d of [-1,1]){
  line(48+d*5,25,48+d*15,9)
  if(wing){
   oval(48+d*22,39,20,27,ink,d*.49)
   oval(48+d*22,39,17,24,'#fffdf1',d*.49)
   oval(48+d*16,68,15,17,'#e7d9ab',-d*.43)
   if(i<2){
    oval(48+d*24,37,5,5,ink)
    if(i===1)oval(48+d*16,46,4,4,ink)
   }else if(i===2)oval(48+d*24,39,4,20,'#e5ae3f',d*.46)
   else for(let j=0;j<3;j++)oval(48+d*31,29+8*j,5,4,'#496678')
  }else{
   for(let j=0;j<3;j++)line(48+d*11,36+j*13,48+d*29,33+j*17,4)
   if(hop){
    oval(48+d*22,57,8,27,'#5a9438',-d*.36)
    line(48+d*30,79,48+d*35,52)
   }else{
    line(48+d*11,35,48+d*23,14,7)
    line(48+d*23,14,48+d*15,5,5)
   }
   oval(48+d*8,59,11,24,hop?'#83bd52':'#8d4736')
   if(i===1)for(let j=0;j<3;j++)oval(48+d*9,48+10*j,3,3,ink)
   else if(i===3)oval(48+d*8,74,8,6,'#ffd457')
   else oval(48+d*8,58,i===2?4:2,16,i===2?'#ffb34f':'#ffdf9a')
  }
 }
 oval(48,48,wing?5:15,wing?27:14,hop?'#689943':ink)
 oval(48,29,wing?7:14,11,hop?'#85be48':ink)
 for(const d of [-1,1])oval(48+d*(wing?4:9),26,2,2,'#fff')
 const image='<img src="'+canvas.toDataURL()+'" alt="'+species[b.species].patterns[i]+'">'
 art.set(key,image)
 return image
}

export function bugChoices(b:Bug,donate:boolean){
 return '<div class="s-bug-actions">'+action('keepbug','가방에 두기','bag')+
  (donate?action('donatebug:'+b.id,'우리 반에 기증','star'):'')+action('releasebug:'+b.id,'놓아주기','leaf')+'</div>'
}

export function boxHTML(data?:Collection){
 const box=data?.box??[]
 return '<h3>곤충통 <small>'+box.length+' / '+capacity+'</small></h3>'+
  (box.length?'<div class="s-bug-box">'+box.map(b=>'<button data-pick="bug:'+b.id+'">'+bugArt(b)+'<span>'+species[b.species].name+'<small>'+species[b.species].patterns[b.pattern]+' · '+b.mm+'mm</small></span></button>').join('')+'</div>':
  '<p>잠자리채를 들고 곤충이 쉬는 곳에서 기다려요.</p>')
}

export function bugHTML(b:Bug,best:number,donate:boolean,desk:boolean,free:boolean){
 const info=species[b.species]
 return `<div class="fb-sheet"><div class="fb-object">
   <div class="fb-scene"><canvas tabindex="0" autofocus data-specimen="bug-${variant(b)}-${b.mm}" aria-label="${info.name} 모형"></canvas></div>
   <div class="fb-controls">${action('turn:-1','왼쪽','revert')+action('motion','움직임 보기','play')+action('turn:1','오른쪽','revert')}</div>
  </div><div class="fb-notes"><small>게임 속 모습 · ${b.place}</small><h3>${info.name}</h3>
   <div class="fb-log">${bugArt(b)} ${info.patterns[b.pattern]} · ${b.mm}mm　내 최고 ${best}mm</div>
   <p>${habits[b.habit]}<br>${info.note}</p>
   ${free?bugChoices(b,donate):''}
   ${desk?action('put:life:'+variant(b),'책상에 전시','desk','s-major'):action('home','내 책상으로 가기','home')}
   ${action('bag','곤충통으로','bag')}
  </div></div>`
}
