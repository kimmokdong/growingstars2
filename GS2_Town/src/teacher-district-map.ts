import {esc} from './data.ts'
import {districts} from './field/shared/districts.ts'
import {icon} from './icons.ts'

// public/map/unjeong.json의 area.boundary. 원본 지형을 교사 화면에 다시 가져오지 않는다.
export const districtRim='-682.1,501 -694.2,468.1 -702.1,432.2 -704.2,412.9 -704.4,375.8 -699.3,255.6 -696.3,83.9 -924.2,91.6 -924.2,44.4 -915,-215.3 -892.1,-215.3 -882.9,-327.6 -871.4,-508.3 -812.3,-504.3 -677.5,-500.3 -670.5,-703 -659.4,-858.8 -642.6,-970.9 -636.5,-1028 -622.9,-1087 -579.9,-1253 -538.1,-1374 -443.7,-1566.3 -410.8,-1623.9 -383.4,-1675.8 -374.2,-1693.2 -321.5,-1683.6 -267.3,-1677.5 -218.9,-1678.5 -158.1,-1686.4 -95.2,-1703.9 118.3,-1776 195.7,-1795.2 258.1,-1807.5 319.9,-1817 384.7,-1824.2 497.7,-1824.1 603.2,-1813.9 747.8,-1795.6 1026.8,-1753.2 1108.4,-1760.2 1108.4,-1750 1033.5,-1570 885,-1150 854.4,-1070 821.4,-970 703.5,-650 724,-630 724,-500 654.2,-430 649.8,-410 643.3,-310 639.3,501'
const titles=['운정초','새암·한빛','오름공원','야당역','호수 서·중앙','호수 동쪽','남쪽 예비']
const tones=['#126751','#9b5525','#4e672e','#92476a','#096881','#405d99','#6d6350']
const tone=(i:number)=>`style="--tone:${tones[i]}"`
const checked='<path class="tz-open" d="m-29 0 21 22 39-45" />'
const locked='<path class="tz-locked" d="M-26-6H26V30H-26ZM-16-6V-17a16 16 0 0 1 32 0V-6"/>'
const school='<path d="M-31-9 0-33 31-9M-23-14V26H23V-14M-7 26V4H7V26"/>'

function map(){
 const patches=districts.map(({id,xy,name,label:[x,y]},i)=>{
  const points=xy.map(p=>p.join(',')).join(' ')
  const width=[437,594,542,422,731,595,595][i]
  return `<g data-district="${id}" ${tone(i)} aria-label="${esc(name)}${i?'':' · 항상 열림'}" ${i?'role="switch" tabindex="0"':'role="img"'}>
   <g clip-path="url(#tz-rim)">
    <polygon class="tz-fill" points="${points}"/>
    <polygon class="tz-hatch" points="${points}" fill="url(#tz-closed)"/>
   </g>
   <g class="tz-label" transform="translate(${x} ${y})">
    <rect x="${-width/2}" y="-78" width="${width}" height="156" rx="76"/>
    <g transform="translate(${90-width/2} 0)">${i?checked+locked:school}</g>
    <text x="51" y="33">${titles[i]}</text>
   </g>
  </g>`
 }).join('')
 return `<figure class="tz-map">
  <svg data-district-map role="group" aria-label="운정초 주변 권역 지도" viewBox="-1030 -1930 2240 2520">
   <defs>
    <clipPath id="tz-rim"><polygon points="${districtRim}"/></clipPath>
    <pattern id="tz-closed" patternUnits="userSpaceOnUse" width="56" height="56">
     <path d="M-14 14 14-14M0 56 56 0M42 70 70 42" stroke="#526665" stroke-width="10" opacity=".24"/>
    </pattern>
   </defs>
   <polygon points="${districtRim}" stroke="#fff" stroke-width="34" fill="#fff4d8" stroke-linejoin="round"/>
   <image href="/map/teacher-districts.svg" x="-1030" y="-1930" width="2240" height="2520" clip-path="url(#tz-rim)"/>
   <polygon points="${districtRim}" fill="none" stroke="#537769" stroke-width="12" stroke-linejoin="round"/>
   ${patches}
   <g aria-hidden="true" transform="translate(-812 -1595)" fill="#385c55">
    <text text-anchor="middle" y="-92" font-size="75" font-weight="800">북</text>
    <path d="M0-53 65 109 0 73 -65 109Z"/><path d="M0-33 51 95 0 66Z" fill="#fff"/>
   </g>
  </svg>
  <figcaption>© OpenStreetMap contributors</figcaption>
 </figure>`
}

export function districtPanel(){
 const choices=districts.map(({name,sub,id},i)=>`
  <button type="button" data-district="${id}" ${tone(i)} ${i?'role="switch"':'disabled'} aria-label="${esc(name)}${i?'':' · 항상 열림'}" aria-describedby="tz-note-${i} tz-people-${i}">
   <span class="tz-num" aria-hidden="true">${i?i+1:icon('home')}</span>
   <span class="tz-place"><b>${esc(name)}</b><span id="tz-note-${i}">${esc(sub)}</span></span>
   <span class="tz-count" id="tz-people-${i}"></span>
   <span class="tz-switch" aria-hidden="true">${i?'<span></span><i></i>':'항상 열림'}</span>
  </button>`).join('')
 return `<div class="tz-head">
   <div class="tz-meta"><b data-district-summary></b><span>지도나 목록에서 열어 둘 곳을 고르세요.</span></div>
   <div class="tz-presets" role="group" aria-label="개방 범위">
    <button type="button" data-preset="all">전체 개방</button>
    <button type="button" data-preset="school">학교 주변만</button>
    <button type="button" data-preset="custom">${icon('pencil')}직접 선택</button>
   </div>
  </div>
  <div class="tz-main">
   ${map()}
   <div data-district-list role="group" aria-label="권역별 개방 여부">${choices}</div>
  </div>
  <div class="tz-review">
   <div data-district-preview role="status" aria-live="polite" aria-atomic="true">
    <strong></strong><span></span>
   </div>
   <div class="tz-actions">
    <button type="button" class="t-btn" data-district-cancel>취소</button>
    <button type="button" class="t-btn primary" data-district-apply>${icon('check')}<span>변경 적용</span></button>
   </div>
  </div>`
}
