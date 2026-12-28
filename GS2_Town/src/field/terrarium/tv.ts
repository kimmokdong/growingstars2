import type {Public} from '../../data.ts'
import type {FieldScreen} from '../../tv-field.ts'
import {species} from '../shared/bugs.ts'
import {television,type Tank} from '../shared/terrarium.ts'
import {createView} from './view.ts'

export function terrariumScreen(now:()=>number):FieldScreen{
 let view:ReturnType<typeof createView>|undefined
 let state:Public,frame=0,last=0
 let name:HTMLElement,detail:HTMLElement,welcome:HTMLElement
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function update(s:Public){
  state=s
  const tank:Tank=s.field?.terrarium
  const screen=television(tank,now(),s.program==='terrarium')
  const bug=screen?.focus
  const title=bug?.name??'첫 친구를 기다려요'
  const line=bug?species[bug.species].name+' · 기증 '+bug.giver:''
  const end=title.charCodeAt(title.length-1)-44032
  const subject=bug?.hidden?'새 친구가':title+(end>=0&&end<11172&&end%28?'이':'가')
  const news=screen?.arrival?subject+' 우리 반에 왔어요 · 기증 '+screen.arrival.giver:''
  if(name.textContent!==title)name.textContent=title
  if(detail.textContent!==line)detail.textContent=line
  if(welcome.textContent!==news)welcome.textContent=news
  welcome.hidden=!news
 }
 function draw(time:number){
  frame=requestAnimationFrame(draw)
  if(!view||time-last<1000/30)return
  last=time
  const t=now(),tank:Tank=state.field?.terrarium
  const screen=television(tank,t,state.program==='terrarium')
  if(!screen)return
  const angle=reduced?0:.48*Math.sin(t/6400)
  // 10초는 유리장 전체를, 10초는 소개하는 친구 가까이를 비춘다.
  const close=!!screen.focus&&(!!screen.arrival||t%20000>=10000)
  view.draw(tank,t,screen.focus,close,angle,close?.62:1)
 }
 return {
  key:'terrarium',rank:0,
  active(s){
   const tank:Tank|undefined=s.field?.terrarium
   return !!tank&&!!television(tank,now(),s.program==='terrarium')
  },
  mount(el){
   el.innerHTML=`<section class="v-tank"><canvas aria-label="우리 반 유리장"></canvas>
    <div><span>우리 반 유리장</span><strong></strong><b></b></div><p></p></section>`
   name=el.querySelector('strong')!
   detail=el.querySelector('b')!
   welcome=el.querySelector('p')!
   try{view=createView(el.querySelector('canvas')!)}catch{el.querySelector('canvas')!.hidden=true}
   frame=requestAnimationFrame(draw)
  },
  update,
  unmount(){
   cancelAnimationFrame(frame)
   view?.dispose()
   view=undefined
  }
 }
}
