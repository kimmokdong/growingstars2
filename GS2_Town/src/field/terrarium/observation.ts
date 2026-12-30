import * as T from 'three'
import {icon} from '../../icons.ts'
import {supplySticker} from '../../student-art.ts'
import type {Student} from '../../data.ts'
import {species} from '../shared/bugs.ts'
import {acceptsFood,food,cooldown,type Tank} from '../shared/terrarium.ts'
import {subjects,schoolFish,deepStart,samples,type Habitat,type Subject} from './subjects.ts'
import {observationLens,type LensMode} from './lens.ts'
import {macro} from './macro.ts'
import {fishLife} from './fishLife.ts'
import {aquaticHabitat} from './aquaticHabitat.ts'
import {forestHabitat} from './forestHabitat.ts'
import {insectLife} from './insectLife.ts'
import {canopyZones} from './canopy.ts'
import {botanyZones} from './botany.ts'
import {reefPassage} from './reefPassage.ts'
import {oceanZones} from './ocean.ts'
import {loadFish,sightLine} from './fishRig.ts'
import {loadInsects} from './meadowRig.ts'
import {saltWater} from './fishWaters.ts'
import {journal,metric,type Chapter} from './journal.ts'
import {type Zone,type Life} from './ecology.ts'
import {discoveryTime} from '../shared/discovery.ts'
import './observation.css'
import {habitatMenu} from './habitatMenu.ts'
import {residents,type Resident} from './residents.ts'
import {classLife} from './classLife.ts'
import './habitatMenu.css'

function button(key:string,label:string,symbol='',title=label){
 return '<button type="button" data-pick="'+key+'" aria-label="'+title+'" title="'+title+'">'+(symbol?icon(symbol):'')+(label?'<span>'+label+'</span>':'')+'</button>'
}
const modes:Record<LensMode,string>={home:'전체 보기',free:'자유 관찰',follow:'따라보기',tour:'안쪽으로'}
function hud(kind:Habitat,outside:boolean){
 const exit=outside?'마을로':'교실로'
 const water=kind==='aquarium'
 return `<canvas tabindex="0" aria-label="${water?'수중':'곤충'} 자유 관찰"></canvas>
 <div class="bio-hud">
  <div class="bio-top">
   <h2>${water?supplySticker('tank'):icon('leaf')}우리 반 ${water?'수족관':'테라리움'}</h2>
   <div class="bio-tools">${button('help','','help','조작 방법')+button('photo','','camera','사진 저장 P')+button('hide','','expand','화면 숨기기 H')+button('close',exit,'back',exit+' 돌아가기 Esc')}</div>
  </div>
  <div class="bio-library">
   ${button('book','생물도감','book')+button('places','서식지','compass')}<span class="bio-habitat"></span>
   <select class="bio-stop" aria-label="관찰 지점"></select>
  </div>
  <div class="bio-study">${button('info','실제 크기','leaf','생태와 실제 크기')+button('capture','탐사','camera','도감에 수집')+button('react','반응')}</div>
  <aside class="bio-detail" hidden></aside>
  <div class="bio-pages" hidden>
   <div><strong>우리 반 생물도감</strong><span class="bio-class-count"></span>${button('closebook','','back','도감 닫기')}</div>
   <div class="bio-tabs"></div><div class="bio-spreads"></div>
   <p>${icon('star')} 내가 발견　${icon('users')} 친구가 발견　·　이름을 누르면 가까이 이동해요.</p>
  </div>
  <div class="bio-bottom">
   <section class="bio-label">
    <div class="bio-pick">${button('prev','‹','','이전 생물 [')}<select aria-label="관찰할 친구"></select>${button('next','›','','다음 생물 ]')}</div>
    <b></b><p></p><small class="bio-state"></small>
   </section>
   <div class="bio-center">
    <div class="bio-help" hidden>
     <strong>카메라 조작</strong>
     <p>생물 선택 · 드래그로 시점 회전 · 휠이나 두 손가락으로 확대</p>
     <p>WASD 이동　Q 내리기　E 올리기　Shift 천천히</p>
     <p>F 따라보기　R 처음으로　H 화면 숨김　P 사진　Esc 뒤로</p>
     <p>생물도감에서 관찰할 생물을 골라요. 탐사를 누른 뒤 직접 찾아 눌러야 발견 기록이 남아요.</p>
     <p>${outside?'관찰을 마치면 원래 있던 곳으로 돌아가요.':water?'낚시 기념품을 책상에서 반에 공유하면 물고기가 한 마리씩 합류해요. 우리 반 수족관은 민물과 바다 생물을 함께 보는 전시예요.':'우리 반 유리장에서 기증한 곤충들이 함께 살아요. 별명을 고르면 쉬거나 먹는 모습을 따라보며 기록할 수 있어요.'}</p>
     ${water?'<p>관찰 주제별로 수조를 나눴어요. 실제 서식지와 모형 출처는 실제 크기 카드에서 확인해요.</p><small>도감에서 붕어와 금붕어를 각각 세요. · <a href="/licenses/sea.txt" target="_blank" style="color:inherit">물속 재료 출처</a></small>':''}
     ${water?'':'<small>관찰 주제별로 모았어요. 외국 곤충 일부는 관찰용 별칭이에요. 크기와 학명, 실제 서식지, 모형 출처는 실제 크기에서 확인해요. <a href="/licenses/forest.txt" target="_blank" style="color:inherit">숲 재료 출처</a></small>'}
    </div>
    <div class="bio-modes">${button('home','전체','revert','전체 보기 R')+button('free','자유','compass','자유 관찰')+button('follow','따라보기','pin','따라보기 F')+button('tour','안쪽으로','play',water?'유목 아치 지나기':'숲속 꽃밭으로')}</div>
   </div>
   <div class="bio-side">
    ${water?'':`<div class="bio-food" hidden><strong>관찰 먹이</strong><small></small>${(Object.keys(food) as (keyof typeof food)[]).map(k=>button('food:'+k,supplySticker(k)+food[k],'',food[k])).join('')}</div>
    <div class="bio-actions">${button('gift','기증','flower')+button('food','먹이','food')}</div>`}
    <div class="bio-zoom">${button('out','−','','축소')+button('in','＋','','확대')}</div>
   </div>
  </div>
  <div class="bio-pad" hidden>${[['Q','내림'],['W','↑'],['E','올림'],['A','←'],['S','↓'],['D','→']].map(([k,l])=>button('Key'+k,l)).join('')}</div>
  <section class="bio-destinations" aria-label="서식지 선택" hidden></section>
  <div role="status" aria-live="polite"></div>
 </div>${button('show','','expand','화면 표시 H')}`
}

function resourcesOf(scene:T.Object3D){
 const resources=new Set<{dispose:()=>void}>()
 const texture=(v:unknown)=>{if(v instanceof T.Texture)resources.add(v)}
 if(scene instanceof T.Scene){texture(scene.background);texture(scene.environment)}
 scene.traverse(o=>{
  if(o instanceof T.InstancedMesh||o instanceof T.DirectionalLight||o instanceof T.SpotLight)resources.add(o)
  if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line||o instanceof T.Sprite){
   resources.add(o.geometry)
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
    resources.add(m)
    for(const v of Object.values(m))texture(v)
    if(m instanceof T.ShaderMaterial)for(const u of Object.values(m.uniforms))texture(u.value)
   }
  }
 })
 return resources
}
function release(scene:T.Object3D,keep?:ReturnType<typeof resourcesOf>){
 resourcesOf(scene).forEach(r=>{if(!keep?.has(r))r.dispose()})
 scene.clear()
}

type ObservationActions={
 gift:()=>void;feed:(zone:string)=>void;outside:boolean
 plants?:()=>void
 discover:(name:string,begin:boolean)=>Promise<{ok:boolean;already?:boolean;reason?:string}>
}

// 배경 메시를 재사용하고 시간대에 따라 빛과 안개만 바꾼다.
function dayCycle(scene:T.Scene){
 const lights:{light:T.Light;power:number;color:T.Color}[]=[]
 const shafts:T.Object3D[]=[]
 const sky=scene.background as T.Color,fog=scene.fog!,skyColor=sky.clone(),mist=fog.color.clone()
 scene.traverse(o=>{
  if(o instanceof T.Light)lights.push({light:o,power:o.intensity,color:o.color.clone()})
  if(o.name==='나뭇잎 사이 햇살'||o.name==='햇빛에 떠다니는 꽃가루'||o.name==='나뭇잎 틈 사이')shafts.push(o)
 })
 return (night=false,place='')=>{
  for(const {light,power,color} of lights){
   light.color.copy(color)
   if(night)light.color.lerp(new T.Color(0x82bafa),.77)
   else if(place==='marsh')light.color.lerp(new T.Color(0xc5ecff),.49)
   else if(place==='meadow')light.color.lerp(new T.Color(0xffeed0),.32)
   light.intensity=power*(night?.29:1)
  }
  for(const o of shafts){
   o.visible=!night
   if(o instanceof T.Mesh&&o.material instanceof T.MeshBasicMaterial){
    o.userData.baseOpacity??=o.material.opacity
    o.material.opacity=o.userData.baseOpacity*(place==='meadow'?.46:place==='marsh'?.64:1)
   }
  }
  sky.copy(skyColor);fog.color.copy(mist)
  if(night){sky.setHex(0x173352);fog.color.setHex(0x243b68)}
  else if(place==='meadow'){sky.setHex(0xb0d4ed);fog.color.setHex(0xe1dbac)}
  else if(place==='marsh'){sky.setHex(0x95c6de);fog.color.setHex(0x97c9c3)}
 }
}
export function observe(panel:HTMLDialogElement,kind:Habitat,actions:ObservationActions){
 const water=kind==='aquarium'
 panel.classList.add('bio',water?'lagoon':'grove')
 panel.innerHTML=hud(kind,actions.outside)
 const find=<E extends HTMLElement=HTMLElement>(s:string)=>panel.querySelector<E>(s)!
 const btn=(key:string)=>find<HTMLButtonElement>('[data-pick="'+key+'"]')
 const canvas=find<HTMLCanvasElement>('canvas')
 const list=find<HTMLSelectElement>('.bio-pick select')
 const status=find('[role=status]'),help=find('.bio-help'),pad=find('.bio-pad')
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene()
 const closeup=macro(renderer)
 let loading:AbortController|undefined
 let released=false
 function cleanup(){
  if(released)return
  loading?.abort()
  released=true;closeup.dispose();release(scene);renderer.dispose();renderer.forceContextLoss()
 }
 try{
 const forest=water?null:forestHabitat(scene)
 const landscape=forest??aquaticHabitat(scene)
 const chapters:Chapter[]=water?[{family:'물고기',zones:oceanZones}]:[{family:'곤충',zones:canopyZones},{family:'식물',zones:botanyZones}]
 const sky=dayCycle(scene)
 const states=find('.bio-state')
 const actors:Life['actors']=[]
 let layer=new T.Scene()
 let community:ReturnType<typeof classLife>|undefined,inClass=false
 let members:Resident[]=[]
 let currentZone:Zone,life:Life|undefined,fish:ReturnType<typeof fishLife>|undefined,insects:ReturnType<typeof insectLife>|undefined
 let choices:Subject[]=[],current:Subject,observed=0
 let tank:Tank,student:Student,shot=false,live=0,started=0,prev=0,w=0,h=0,notice=0
 let version=0,hunting='',canShoot=0,busy=false
 const book=journal(panel,chapters,(zone,index)=>switchZone(zone,index),actions.plants)
 const places=habitatMenu(panel,water,chapters[0].zones,switchZone,book.has,()=>switchZone(chapters[0].zones[0],undefined,true))
 if(actions.outside){
  find('.bio-class').hidden=true
  find('.bio-destinations footer small').hidden=true
 }
 if(actions.plants){
  const guide=document.createElement('button')
  guide.type='button';guide.className='bio-seeds'
  guide.textContent='식물도감 · 씨앗 모으기'
  guide.onclick=actions.plants
  find('.bio-destinations footer').insertBefore(guide,find('.bio-destinations footer small'))
 }
 function nearby(actor:number){
  if(community)return actor
  if(lens.camera.position.z> -4)return actor
  if(life){
   const i=actors.findIndex(a=>a.root.position.z< -4&&a.root.userData.member===actor)
   return i<0?actor:i
  }
  if(fish){
   const at=schoolFish.indexOf(schoolFish[actor],deepStart)
   if(at>=0)return at
  }else if(actor===0&&actors[samples.length].root.visible)return samples.length
  return actor
 }
 const detail=(i:number)=>community?members[i]?.card:currentZone.cards[i]
 const card=()=>detail(current.actor)
 function checkFound(){
  if(!card())return
  const caught=book.has(card().name)
  const b=btn('capture')
  b.disabled=caught
  const field=actions.outside&&student.persistent
  b.querySelector('span')!.textContent=caught?(field?'현장 기록 완료':'발견 완료'):hunting?'탐사 중지':field?'현장 탐사':'탐사'
 }
 function cancel(){
  version++;hunting='';busy=false
  delete panel.dataset.hunting
  if(current)checkFound()
 }
 function select(row:Subject,index=nearby(row.actor),keepView=false){
  if(current&&row.actor!==current.actor)cancel()
  current=row;observed=index;list.value=row.id
  const info=card()
  book.select(community?members[row.actor].zone:currentZone,info,row.bug?.mm)
  if(community)find('.bio-habitat').textContent=(water?'우리 반 합동 수조':'우리 반 유리장')+' · '+members.length+'마리'
  panel.dataset.species=info.id
  find('.bio-label b').textContent=row.meta
  find('.bio-label p').textContent=row.note
  const action=community||insects&&row.bug?undefined:info.action
  btn('react').hidden=!action||!(life??fish??insects)?.react
  btn('react').textContent=action||''
  btn('react').setAttribute('aria-label',action||'반응')
  btn('react').title=action||''
  checkFound()
  if(insects)insects.select(row.actor,row.bug??samples[row.actor])
  if(lens.mode==='follow'){
   if(keepView)lens.retarget(index)
   else lens.setMode('follow',index)
  }
 }
 function mode(next:LensMode){
  for(const key of Object.keys(modes))btn(key).setAttribute('aria-pressed',String(key===next))
  pad.hidden=next!=='free'
  panel.dataset.mode=next
 }
 const lens=observationLens(canvas,kind,actors,index=>{
  if(panel.classList.contains('quiet')){panel.classList.remove('quiet');return}
  if(places.close()||book.close())return
  const actor=fish?schoolFish.indexOf(schoolFish[index]):insects?index%samples.length:actors[index].root.userData.member??index
  if(hunting){
   if(hunting!==detail(actor).name){say(hunting+'을 찾아보세요.');return}
   if(performance.now()<canShoot){say('잠깐 관찰하고 한 번 더 눌러 주세요.');return}
   void capture(false)
  }
  const target=current.actor===actor?current:choices.find(c=>c.actor===actor)!
  select(target,index);lens.setMode('follow',index)
 },mode)
 mode('home')
 function loadModels(){
  loading?.abort()
  const pending=actors.filter(a=>!a.root.userData.loaded)
  if(!pending.length){panel.dataset.models='ready';return}
  loading=new AbortController()
  const {signal}=loading
  panel.dataset.models='loading'
  const message=water?'물고기를 불러오고 있어요.':'곤충을 불러오고 있어요.'
  const hint=window.setTimeout(()=>{if(!signal.aborted)say(message)},650)
  void (water?loadFish:loadInsects)(pending,signal).then(failed=>{
   window.clearTimeout(hint)
   if(signal.aborted)return
   panel.dataset.models=failed.length?'error':'ready'
   if(status.textContent===message)status.textContent=''
   if(failed.length)say('일부 모형을 불러오지 못했어요. 다른 구역에 다녀오면 다시 시도해요.')
  })
 }
 function switchZone(zone:Zone,index?:number,shared=false){
  cancel()
  inClass=shared&&!actions.outside
  const together=inClass&&members.length>0
  places.close();book.close();places.select(zone)
  panel.dataset.habitat=zone.id
  panel.dataset.community=String(together)
  if(together){
   find('.bio-stop').hidden=true
   find('.bio-habitat').hidden=false
  }
  forest?.setPlace(panel.dataset.place)
  lens.setMode('home',0)
  if(currentZone!==zone||!!community!==together){
   loading?.abort()
   layer.removeFromParent();release(layer)
   layer=new T.Scene();scene.add(layer)
   currentZone=zone
   sky(zone.night,panel.dataset.place)
   const seed=Math.floor(Math.random()*0x7fffffff)
   community=together?classLife(layer,water):undefined
   life=community?undefined:zone.build?.(layer,seed)
   if(water){
    const originalSea=zone.id==='reef'||zone.id==='offshore'
    const sea=originalSea||saltWater(zone.water)
    for(const o of scene.children)if(o.userData.freshwater)o.visible=!sea
    if(originalSea&&life)life=reefPassage(layer,zone,seed,life)
    const place=panel.dataset.place
    btn('tour').title=place==='reef'?'산호 사이로':sea?'바닷속으로':place==='lake'?'연잎 아래로':place==='jungle'?'나무뿌리 사이로':'유목 아치 지나기'
   }else{
    btn('tour').title=panel.dataset.place==='marsh'?'갈대 사이로':panel.dataset.place==='meadow'?'꽃밭 안쪽으로':'숲길 안쪽으로'
   }
   if(together)btn('tour').title=water?'우리 반 수족관 둘러보기':'우리 반 유리장 둘러보기'
   btn('tour').setAttribute('aria-label',btn('tour').title)
   btn('tour').querySelector('span')!.textContent=together?'둘러보기':'안쪽으로'
   fish=!community&&!life&&water?fishLife(layer,schoolFish,seed):undefined
   insects=!community&&!life&&!water?insectLife(layer,seed):undefined
   actors.splice(0,actors.length,...(community??life??fish??insects!).actors)
   if(!community&&(water||insects||zone.id.startsWith('meadow-')))loadModels()
   else panel.dataset.models='ready'
   if(!water){
    find('.bio-actions').hidden=actions.outside||!insects&&!community
    find('.bio-food').hidden=true
   }
   started=live;choices=[]
   update(tank,student)
  }
  if(index!==undefined){
   select(choices.find(c=>c.actor===index)!,index)
   lens.setMode('follow',index)
  }
  canvas.focus({preventScroll:true})
 }
 let bookKey=''
 function update(next:Tank,s:Student){
  tank=next;student=s
  const data=s.me.field?.terrarium
  const found:string[]=(actions.outside&&s.persistent?data?.study?.field:data?.found)??[],shared:string[]=data?.shared??[]
  members=residents(water,next,s.shares)
  const count=members.length
  const key=JSON.stringify([found,shared,data?.study?.plants,data?.sharedPlants,count])
  if(bookKey!==key){
   bookKey=key;book.sync(found,shared,data?.study?.plants,data?.sharedPlants)
   places.sync(count)
   if(current)checkFound()
  }
  if(!currentZone){
   switchZone(chapters[0].zones[0],undefined,true)
   if(!actions.outside)places.open()
   return
  }
  if(inClass&&!!community!==!!count){
   const open=places.visible
   switchZone(chapters[0].zones[0],undefined,true)
   if(open)places.open()
   return
  }
  const all:Subject[]=community?members:life?currentZone.cards.map((c,actor)=>({
   id:c.id,title:c.name,actor,shared:false,meta:('example' in c&&c.example?'대표종 · ':'')+c.measure+' · '+metric(c.sizeMm),note:c.fact
  })):subjects(kind,{list:[],recent:null,feed:null},[])
  // 공유 기념품의 별명과 실제 종 이름을 구분하고, 모형과 맞는 설명을 표시한다.
  if(fish)for(const row of all){
   const c=currentZone.cards[row.actor]
   row.title=c.name
   row.note=c.fact
  }
  if(life)for(const row of all){
   const donations=water?[]:next.list.filter(b=>species[b.species].model===row.id)
   const n=water?s.shares.filter(a=>a.item==='fish'&&a.fish===row.id).length:donations.length
   if(!n)continue
   row.shared=true
   row.meta=(water?'우리 반 공유 '+n+'건':'기증 · '+donations.map(b=>b.name).join(' · '))+'　'+row.meta
  }
  const rosterChanged=all.length!==choices.length||all.some((c,i)=>c.id!==choices[i].id)
  const changed=rosterChanged||all.some((c,i)=>{
   const was=choices[i]
   return c.id!==was.id||c.title!==was.title||c.meta!==was.meta||c.note!==was.note
  })
  if(!water&&(community||insects)){
   btn('gift').disabled=!s.me.field?.bugs?.box?.length
   btn('gift').title=btn('gift').disabled?'곤충통에 있는 친구를 기증할 수 있어요.':'곤충 기증'
   const feeding=!!community&&next.list.some(acceptsFood)
   btn('food').disabled=!feeding
   btn('food').title=feeding?'유리장에 관찰 먹이 놓기':'유리장 먹이는 배추흰나비·메뚜기·사슴벌레에게 줄 수 있어요.'
  }
  if(!changed)return
  if(community&&rosterChanged){
   const gone=community.sync(members)
   if(gone.length){
    const keep=resourcesOf(layer)
    for(const root of gone)release(root,keep)
   }
   actors.splice(0,actors.length,...community.actors)
   loadModels()
  }
  choices=all
  list.replaceChildren(...all.map(c=>new Option(c.title,c.id)))
  const chosen=all.find(c=>c.id===current?.id)??all.find(c=>c.id===next.recent?.id)??all.find(c=>c.shared)??all[0]
  if(insects)samples.forEach((b,i)=>insects!.select(i,all.find(c=>c.actor===i)?.bug??b))
  select(chosen,chosen.actor,!!community&&chosen.id===current?.id)
 }
 async function capture(begin:boolean){
  if(busy)return
  const token=++version,name=card().name
  busy=true
  const result=await actions.discover(name,begin)
  if(released||token!==version)return
  busy=false
  if(!result.ok){cancel();say(result.reason??'다시 시도해 주세요.');return}
  if(result.already||!begin){
   cancel();say(name+' 발견! '+(actions.outside&&student.persistent?'내 관찰 수첩과 생물도감':'생물도감')+'에 기록했어요.');return
  }
  hunting=name;canShoot=performance.now()+discoveryTime
  panel.dataset.hunting='true'
  lens.setMode('home')
  checkFound()
  say('전체 화면에서 '+name+' 찾기 · 생물을 직접 눌러 보세요.')
 }
 function back(){
  if(places.close())return true
  if(book.close())return true
  if(!help.hidden){help.hidden=true;return true}
  if(hunting){cancel();return true}
  return false
 }
 function say(message:string){status.textContent=message;notice=performance.now()+3300}
 function run(key:string){
  if(key==='places'){
   if(places.close())return
   cancel();book.close();lens.clear();help.hidden=true
   if(!water)find('.bio-food').hidden=true
   places.open();return
  }
  places.close()
  if(key==='closebook'){book.close();return}
  if(key==='book'||key==='info'){
   cancel();lens.clear();help.hidden=true
   book.toggle(key==='book')
   return
  }
  if(key==='capture'){
   book.close()
   if(hunting)cancel()
   else void capture(true)
   return
  }
  if(key==='react'){
   if(lens.mode!=='follow')observed=nearby(current.actor)
   if(insects)observed=current.actor
   const subject=life??fish??insects
   subject?.react?.(observed)
   if(lens.mode!=='follow'||insects)lens.setMode('follow',observed)
   return
  }
  if(book.open)return
  if(hunting&&['next','prev','follow','tour'].includes(key))cancel()
  if(key==='prev'||key==='next'){
   const i=(choices.indexOf(current)+choices.length+(key==='prev'?-1:1))%choices.length
   select(choices[i]);lens.setMode('follow',observed)
  }else if(key==='gift')actions.gift()
  else if(key==='food')find('.bio-food').hidden=!find('.bio-food').hidden
  else if(key.startsWith('food:'))actions.feed(key.slice(5))
  else if(key==='in'||key==='out')lens.dolly(key==='in'?.21:-.21)
  else if(key==='photo')shot=true
  else if(key==='help')help.hidden=!help.hidden
  else if(key==='hide'||key==='show'){
   canvas.focus({preventScroll:true})
   panel.classList.toggle('quiet')
  }
  else if(Object.hasOwn(modes,key)){
   if(key==='follow'&&lens.mode!=='follow')observed=nearby(current.actor)
   lens.setMode(key==='follow'&&lens.mode==='follow'?'home':key as LensMode,observed)
  }
 }
 list.onchange=()=>{
  places.close()
  select(choices[list.selectedIndex]);lens.setMode('follow',observed)
 }
 const hot:Record<string,string>={KeyF:'follow',KeyR:'home',KeyH:'hide',KeyP:'photo',BracketLeft:'prev',BracketRight:'next',Equal:'in',Minus:'out'}
 panel.addEventListener('keydown',e=>{
  if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return
  if(book.open)return
  if(e.target instanceof HTMLSelectElement&&e.code.startsWith('Arrow'))return
  if(places.visible&&!hot[e.code])return
  if(lens.key(e.code,true)){e.preventDefault();return}
  const key=hot[e.code]
  if(key){e.preventDefault();if(!e.repeat)run(key)}
 })
 panel.addEventListener('click',e=>{
  const key=(e.target as Element).closest<HTMLButtonElement>('button')?.dataset.pick
  if(key&&key!=='close')run(key)
 })
 for(const button of pad.querySelectorAll('button')){
  const code=button.dataset.pick!
  button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);lens.key(code,true)}
  button.onlostpointercapture=()=>lens.key(code,false)
 }
 function takePhoto(){
  shot=false
  canvas.toBlob(blob=>{
   if(!blob||released)return
   const url=URL.createObjectURL(blob),link=document.createElement('a')
   link.download=(water?'우리반-수족관':'우리반-테라리움')+'-'+Date.now()+'.png'
   link.href=url;panel.append(link);link.click();link.remove()
   window.setTimeout(()=>URL.revokeObjectURL(url),3000)
   say('관찰 사진을 저장했어요.')
  })
 }
 function draw(time:number){
  if(!canvas.clientWidth||!canvas.clientHeight)return
  if(w!==canvas.clientWidth||h!==canvas.clientHeight){
   w=canvas.clientWidth;h=canvas.clientHeight
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(2350000/(w*h))))
   renderer.setSize(w,h,false)
  }
  const now=performance.now(),dt=Math.min(.1,(now-prev)*.001)
  prev=now;live+=dt
  if(status.textContent&&now>notice)status.textContent=''
  landscape(live)
  const elapsed=live-started
  life?.tick(elapsed)
  fish?.tick(elapsed)
  insects?.tick(elapsed,time,tank)
  community?.tick(time,tank.feed)
  const state=community?.state(observed)??life?.state(observed)??fish?.state(observed)??insects?.state(observed)??''
  if(states.textContent!==state)states.textContent=state
  if(hunting&&now-canShoot>117000){cancel();say('탐사 시간이 끝났어요. 다시 시작해 보세요.')}
  lens.update(dt,w/h)
  if(water)sightLine(actors,lens.camera,lens.mode==='follow'&&!hunting?observed:-1,dt)
  const zone=lens.camera.position.z< -5.7?'inner':'front'
  if(panel.dataset.zone!==zone)panel.dataset.zone=zone
  if(lens.mode==='follow'){
   const a=actors[observed]
   closeup.draw(scene,lens.camera,a.root.position,a.radius)
  }else renderer.render(scene,lens.camera)
  if(!panel.dataset.ready)panel.dataset.ready='true'
  if(shot)takePhoto()
  if(!water&&(insects||community)){
   const remain=tank.feed?Math.ceil((tank.feed.at+cooldown-time)/1000):0
   const msg=remain>0?remain+'초 뒤 다시 놓기':''
   const info=find('.bio-food small')
   if(info.textContent!==msg)info.textContent=msg
   for(const zone of Object.keys(food)){
    const button=btn('food:'+zone)
    const locked=remain>0
    if(button.disabled!==locked)button.disabled=locked
   }
  }
 }
 canvas.focus({preventScroll:true})
 return {draw,update,say,back,get watched(){return lens.mode==='follow'?current.bug:undefined},
  dispose(){lens.dispose();cleanup()}}
 }catch(e){cleanup();throw e}
}
