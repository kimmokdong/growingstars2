import {type Student,type Item} from './data'
import {icon,picture} from './icons'
import {mapView,nearestBus,stops,place,outside,explorePlaces,type Navigator} from './navigation'
import {drawMap,inPlayArea,fullTown,TOWN_RADIUS,type Point} from './town/map'
import {distance} from './activities/life'
import {creatureNames,type Kind} from './creatures'
import {expeditions,trip,stopFor,stopNotes} from './expeditions'
import {fishBy} from './river/species'
import {journal} from './fieldbook'
import type {Prize} from './game'
import {action,routesHTML,hotkey} from './student-view'
import {hatch} from './field/closed'
import type {Area} from './field/shared/ground'
import './atlas.css'

const tabs=[['map','길 찾기','compass'],['districts','셔틀','bus'],['scenes','풍경','camera'],['hunts','도전','shield'],['journal','도감','book']]
export const isAtlas=(key:string)=>tabs.some(v=>v[0]===key)
const can=(s:Student,k?:Item)=>!s.me.activity&&s.mode==='free'&&(!k||s.enabled[k])
const art=(group:string,key:string)=>`<img src="/catalog/${group}-${key}.webp" alt="">`
const monster=(k:Kind)=>art('creature',k)
export const guide=(s:Student,key:string,nav:Navigator,here:Point,stop='')=>{
 const tabbar=`<nav class="a-tabs" aria-label="동네 안내">${tabs.map(([id,word,i])=>`<button data-pick="${id}" aria-pressed="${key===id}" ${key===id?'autofocus':''}>${icon(i)}${word}</button>`).join('')}</nav>`
 switch(key){
  case 'ride':return busHTML(s,nav,here,stop)
  case 'districts':return tabbar+busHTML(s,nav,here)
  case 'scenes':return tabbar+scenes(s)
  case 'hunts':return tabbar+hunts(s)
  case 'journal':return tabbar+journal(s)
  default:return tabbar+routesHTML(s,nav.option)
 }
}
function busHTML(s:Student,nav:Navigator,p:Point,boarding=''){
 const nearest=boarding?place(boarding):nearestBus(p)
 const suggested=boarding?nav.busTo?.id:''
 return `<div class="a-regions">
 <div><canvas width="1024" height="1024" id="s-map" aria-label="정류장이 있는 동네 전도"></canvas>
 <small>© OpenStreetMap contributors · ODbL<br>횡단보도와 셔틀은 게임용이에요. 실제 교통 안내와 달라요.</small></div>
 <section><h3>${boarding?'어디로 갈까요?':'가까운 정류장 · '+nearest.name}</h3>
 <div class="a-stops">${stops.filter(inPlayArea).map((b,j)=>{
   const current=b.id===boarding,recommended=b.id===suggested
   const sub=current?'지금 여기':stopNotes[b.id]
   return `<button class="${recommended?'a-best':''}" data-pick="${boarding?'ride:':'go:'}${b.id}" ${!can(s)||current?'disabled':recommended?'autofocus':''}>
     <i>${j+1}</i><span>${b.name}<small>${sub}</small></span>${recommended?'<em>목적지</em>':current?icon('pin'):icon('arrow')}
    </button>`
  }).join('')}</div>
 ${boarding&&nav.canWalk?action('onfoot','셔틀 대신 걸어서 가기','walk'):'<small>'+(boarding?'도착하면 직접 움직일 수 있어요.':'정류장까지 걸어가서 E를 눌러요. 덕이 방면은 셔틀로만 연결돼요.')+'</small>'}
 </section></div>`
}
function scenes(s:Student){
 return `<div class="a-heading"><h3>${icon('camera')} 나의 풍경 엽서　${Object.keys(s.me.photos).length} / ${explorePlaces.length}</h3><small>마지막 길은 단서를 보고 찾아보세요.</small></div>
 <div class="a-sights">${explorePlaces.map(l=>{
  const photo=s.me.photos[l.id]
  return `<article>${photo?`<button data-pick="photo:${l.id}" aria-label="${l.name} 엽서 크게 보기"><img src="${photo}" alt=""></button>`:`<div>${icon('camera')}<span>${l.hint??'학교 서쪽 놀이터'}</span></div>`}
   <button data-pick="go:${l.id}" ${can(s,'explore')&&inPlayArea(l)?'':'disabled'}><span><small>${inPlayArea(l)?stopFor(l.id).name:'경계 밖'} · ${l.id.substring(1)}번</small>${photo||l.trail?l.name:'놀이터 찾기'}</span>${icon('compass')}</button>
   </article>`
 }).join('')}</div>`
}
function hunts(s:Student){
  return `<div class="a-heading"><h3>${icon('shield')} 방해꾼 도전　${Object.keys(s.me.battleLog).length} / ${expeditions.length}</h3><small>현장에서 방해꾼에게 바로 공격해요.</small></div>
  <div class="a-hunts">
  <button data-pick="go:battle" ${can(s,'battle')?'':'disabled'}>${picture('battle')}<span><small>숲 가장자리 · 운정초</small><strong>구깃이와 클립 대장</strong>친구와 함께 공격해요.</span>${icon('compass')}</button>
  ${expeditions.map(({id,grade,foes,title})=>{
    const record=s.me.battleLog[id]
    return `<button data-pick="go:${id}" ${can(s,'battle')&&inPlayArea(place(id))?'':'disabled'}>
    <span class="a-cast">${monster(foes[0])}${foes.length>1?monster(foes[1]):''}</span>
    <span><small>${inPlayArea(place(id))?grade:'경계 밖'} · ${place(id).name}</small><strong>${title}</strong>${record?`${record.wins}회 완료 · 최고 ${record.fastest.toFixed(1)}초`:foes.length>2?'방해꾼 네 종류':foes.map(k=>creatureNames[k]).join(' · ')}</span>
    ${record?icon('check'):icon('compass')}</button>`
  }).join('')}</div>
  <small>개인 기록은 내 도감에서 볼 수 있어요. 교실로 돌아가도 남고, 시연을 초기화하면 지워져요.</small>`
}

export function entry(s:Student,site:string){
 const q=trip(site)!
 const done=s.me.battleLog[site]
 return `<div class="a-intro">
 <div>${q.foes.map(k=>`<figure>${monster(k)}<figcaption>${creatureNames[k]}</figcaption></figure>`).join('')}</div>
 <small>${q.grade} · ${place(site).name}${done?'　최고 '+done.fastest.toFixed(1)+'초':''}</small>
 <p>${q.tip}</p></div>
 <div class="a-controls"><span>${hotkey('J')} 공격</span><span>${hotkey('K')} 회피</span><span>${hotkey('U')} 비법</span></div>
 ${can(s,'battle')?action('begin:battle:'+site,'도전 시작','play','s-major'):'<p>지금은 도전이 닫혀 있어요.</p>'}`
}
export function record(s:Student,r:Prize){
 const fish=r.fish?fishBy(r.fish):null
 const q=trip(r.arena??'')
 const log=q?s.me.battleLog[q.id]:null
 const heading=fish?fish.name+' · '+r.length+' cm':q?.title
 const about=fish?fish.note+' 물고기를 물로 돌려보냈어요.':`${r.seconds?.toFixed(1)}초 · 회피 ${r.dodges??0}번 · ${r.flawless?'피해 없이 성공':'도전 성공'}`
 const tag=fish?`관찰 ${s.me.catchBook[fish.id]?.count??1}회`:`${log?.wins??1}번째 성공`
 return `<div class="a-intro a-done"><div>${fish?art('fish',fish.id):q?.foes.map(k=>monster(k)).join('')}</div>
 <small>${tag}</small><h3>${heading}</h3><p>${about}</p></div>
 <div class="a-controls">${picture(r.item)}${r.item==='fish'?'물결 유리병':'방해꾼 모형'} · ${r.fresh?'가방에 넣었어요':'이미 가지고 있어요'}</div>
 ${action('journal','내 도감 보기','book','s-major')}
 <div class="s-grid">${action('home','내 자리로','home')+action('close',fish?'낚시터로':'더 둘러보기','compass')}</div>`
}
export function atlasCanvas(c:CanvasRenderingContext2D,key:string,p:Point,yaw:number,s:Student,nav:Navigator,boarding:string,closed:Area[]=[]){
 if(key==='map'){mapView(c,p,yaw,614,false,s,nav,closed);return}
 const n=c.canvas.width,diameter=fullTown?2450:TOWN_RADIUS*2.06,k=n/diameter
 const center=fullTown?{x:92,z:-662}:{x:0,z:0}
 const x=(v:Point)=>n/2+(v.x-center.x)*k,y=(v:Point)=>n/2+(v.z-center.z)*k
 drawMap(c,center,n,diameter)
 hatch(c,closed,v=>({x:x(v),y:y(v)}))
 c.save()
 c.beginPath();c.rect(0,0,n,n);c.arc(n/2,n/2,TOWN_RADIUS*k,0,Math.PI*2,true)
 if(!fullTown){c.fillStyle='#faf4dca8';c.fill('evenodd')}
 const disc=(a:number,b:number,r:number,color:string)=>{
  c.fillStyle=color;c.beginPath();c.arc(a,b,r,0,Math.PI*2);c.fill()
 }
 const word=(t:string,a:number,b:number,color:string,size=33)=>{
  c.font=size+'px Jua, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(t,a,b)
 }
 if(fullTown){
  word('운정호수공원',x({x:152,z:0}),y({x:0,z:-1400}),'#154760',31)
  word('이마트',x({x:-788,z:0}),y({x:0,z:-274}),'#4b3923',29)
 }
 const green='#184f46'
 const nearest=nearestBus(p)
 for(const [j,b] of stops.filter(inPlayArea).entries()){
  const a=x(b),h=y(b),on=b.id===boarding||(!boarding&&nearest===b),goal=b.id===nav.busTo?.id
  const tone=goal?'#bd5828':on?'#087a63':green
  const ww=Math.max(130,b.name.length*36+42)
  const mid=h+(j===6?65:-64)
  c.beginPath();c.roundRect(a-ww/2,mid-27,ww,54,20);c.fillStyle='#fffced';c.fill()
  c.lineWidth=4;c.strokeStyle=tone;c.stroke()
  word(b.name,a,mid+2,tone,35)
  disc(a,h,34,'#fffef4');disc(a,h,28,tone);word(''+(j+1),a,h+2,'#fffbea',39)
 }
 if(distance(nearest,p)<48){disc(x(nearest)+27,y(nearest)+15,15,'white');disc(x(nearest)+27,y(nearest)+15,11,'#ee673b')}
 else {disc(x(p),y(p),20,'white');disc(x(p),y(p),14,'#ee673b')}
 word('↑ 북',74,56,green,36);word(fullTown?'점선 · 이동 경계':'반경 900 m',n-113,n-46,green,29)
 c.restore()
}
