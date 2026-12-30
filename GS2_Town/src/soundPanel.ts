import {audible,type Channel,type Levels} from './sound.ts'
import {icon} from './icons.ts'
import './soundPanel.css'

const labels={music:'배경음악',effects:'효과음'}
const note='<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M9 5.5 21 3v13a4 3.2 -15 1 1-2-2.8V8L11 9.7V18a4 3.2 -15 1 1-2-2.8z"/></svg>'
function row(v:Levels,key:Channel){
 const on=audible(v,key),label=labels[key],id='s-volume-'+key
 return `<div class="gs-audio-row" data-bus="${key}">
  <button type="button" data-pick="${key==='music'?'music':'sound'}" aria-label="${label}" aria-pressed="${on}" title="${label} ${on?'끄기':'켜기'}">
   ${on?key==='music'?note:icon('audio'):icon('mute')}<span>${label}</span><b>${on?'켜짐':'꺼짐'}</b>
  </button>
  <input id="${id}" type="range" aria-label="${label} 음량" aria-valuetext="${on?v[key]+'%':'꺼짐'}" data-volume="${key}" min="0" max="100" step="1" value="${v[key]}">
  <output for="${id}">${v[key]}%</output>
 </div>`
}
export function soundPanel(v:Levels){
 return `<section class="gs-audio" aria-label="소리 설정">${row(v,'music')}${row(v,'effects')}</section>`
}
// 슬라이더를 새로 만들면 드래그 도중 포인터와 키보드 초점이 끊긴다.
export function updateSound(input:HTMLInputElement,v:Levels,key:Channel){
 const host=input.closest('.gs-audio-row')!
 const button=host.querySelector('button')!,on=audible(v,key)
 if(button.getAttribute('aria-pressed')!==String(on)){
  const source=document.createElement('template')
  source.innerHTML=row(v,key)
  button.replaceWith(source.content.querySelector('button')!)
 }
 input.setAttribute('aria-valuetext',on?v[key]+'%':'꺼짐')
 host.querySelector('output')!.value=v[key]+'%'
}
