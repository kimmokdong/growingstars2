import '@fontsource/jua'
import '../src/field/terrarium/style.css'
import {observe} from '../src/field/terrarium/observation.ts'
import {icon} from '../src/icons.ts'

// 로컬 검수본은 학급 서버 없이 같은 관찰 화면을 실행한다. 발견 기록은 이 창 안에만 남긴다.
const tank={list:[],feed:null,recent:null}
const found=[]
const student={me:{field:{terrarium:{found,shared:found}}},shares:[]}
let dispose=()=>{}
function display(water){
 dispose()
 const panel=document.createElement('dialog')
 panel.className='s-tank'
 document.body.append(panel)
 panel.showModal()
 const view=observe(panel,water?'aquarium':'terrarium',{
  outside:false,gift(){},feed(){},
  async discover(name,begin){
   if(!begin&&!found.includes(name)){found.push(name);view.update(tank,student)}
   return {ok:true}
  }
 })
 view.update(tank,student)
 const flip=panel.querySelector('[data-pick=close]')
 const title=water?'곤충·식물':'수족관'
 flip.title=title+'로 이동'
 flip.setAttribute('aria-label',flip.title)
 flip.innerHTML=icon(water?'leaf':'fish')+'<span>'+title+'</span>'
 flip.onclick=()=>display(!water)
 panel.querySelector('.bio-top h2').innerHTML=icon(water?'fish':'leaf')+(water?'수족관':'테라리움')+'<small>3D 미리보기</small>'
 const tips=panel.querySelectorAll('.bio-help p')
 const credit=panel.querySelector('.bio-help a')
 const origin=document.getElementById(water?'sea-credit':'forest-credit')
 const creditUrl=URL.createObjectURL(new Blob([origin.textContent],{type:'text/plain;charset=utf-8'}))
 credit.href=creditUrl
 tips[2].textContent='F 따라보기　R 처음으로　H 화면 숨김　P 사진 저장'
 tips[tips.length-1].textContent='오른쪽 위에서 수족관과 테라리움을 바꿀 수 있어요. 탐사 기록은 이 창에서만 유지돼요.'
 panel.oncancel=e=>{e.preventDefault();if(!view.back())panel.querySelector('[data-pick=home]').click()}
 let frame
 function draw(){
  view.draw(Date.now())
  frame=requestAnimationFrame(draw)
 }
 dispose=()=>{cancelAnimationFrame(frame);URL.revokeObjectURL(creditUrl);view.dispose();panel.close();panel.remove()}
 draw()
}
display(location.hash!=='#insects')
