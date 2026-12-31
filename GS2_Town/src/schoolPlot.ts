import {esc,type Student} from './data'
import type {Link} from './sync'
import {icon} from './icons'
import {seedPacket} from './seedPocket.ts'
import {gardenSticker} from './student-art.ts'
import {crops,count,groups,stepOf,type Crop} from './field/shared/crops.ts'
import {basicSupplies,canPickSpecial,canSize,cropPlan,freshPlot,isSpecial,needs,plotCrops,shot,specialSupplies,supplies,type PlotLook,type Supply} from './field/shared/plotPlan.ts'
import {garden} from './field/shared/garden.ts'
import {closedPlace} from './districtGuide'
import {openNursery} from './nursery'
import {atPlotSite,hasPlot,noPlot,plotNumber,plotOwner,plots,plotSites,type PlotSite} from './field/shared/plotSites.ts'
import './schoolPlot.css'

const btn=(key:string,label:string,style='',off=false)=>`<button type="button" class="${style}" data-plot="${key}" ${off?'disabled':''} ${/^(path|group):/.test(key)?'aria-pressed="'+(style==='active')+'"':''}>${label}</button>`
const image=(p:PlotLook)=>`<img loading="lazy" alt="${plotCrops.get(p.crop)!.name} ${p.stage}단계" src="${shot(p)}">`
const cycle=(n:number)=>n===1?'매일':n+'일 간격'
const final=(c:Crop,path=0)=>({crop:c.id,path,stage:count(c)})
const simpleCrop=(c:Crop)=>c.paths.some((_,i)=>cropPlan(c,i).steps.every(t=>!isSpecial(t.item)))
const planView=(c:Crop,path:number,n=0)=>{
 const plan=cropPlan(c,path)
 return `<ol class="sp-plan">${plan.steps.map((t,i)=>`<li class="${n===i+1?'now':''}"><b>${i+1} → ${i+2}　${stepOf(c,i+2,path)[0]}</b><span>물 ${t.times}일${t.item?' + '+t.item:''}${isSpecial(t.item)?' <em>특수</em>':''}</span></li>`).join('')}</ol>`
}
type Page='mine'|'seeds'|'preview'|'class'|'visit'|'album'|'tap'|'toolshed'|'harvest'
type Destination=PlotSite|'garden'|'terrarium'
export function openPlot(root:HTMLElement,link:Link<Student>,pos:{x:number;z:number},travel:(id:Destination)=>void,sound:(cue:'seed'|'water'|'waterLong'|'stamp'|'pickup'|'leaf')=>void){
 const me=link.state.me.id,no=plotNumber(me)
 if(!hasPlot(me)){root.textContent=noPlot;return}
 const here=link.state.me.zone==='yard'?atPlotSite(pos)?.id:undefined
 const home:Page=here==='tap'||here==='toolshed'?here:'mine'
 let page:Page=home,group=0,crop=crops[0],path=0,visit=0,pending=false,draft:string|undefined,feedback='',key=''
 const state=()=>link.state.me.journal?.plot??freshPlot()
 const bag=()=>link.state.me.field?.terrarium?.study?.seeds??[]
 const held=(c:Crop)=>bag().includes(c.id)
 const findSeeds=()=>btn('go:terrarium',icon('pin')+'테라리움으로 길 찾기','primary')
 const day=()=>link.state.campus!.day
 const activities='정원 돌봄, 분리배출, 곤충 채집·기증, 유리장 새 관찰, 풍경 엽서, 호수공원 산책'
 function specialHint(){
  const v=state()
  if(canPickSpecial(v))return '특수 재료 한 가지를 고를 수 있어요. 쓰기 전에는 바꿔도 돼요.'
  if(v.rewardDay===day())return '오늘은 특수 재료를 썼어요. 내일 자연 활동을 하면 다시 받아요.'
  return '정원에 물을 주거나 분리배출 등 자연 활동을 한 뒤 재료대에서 하나 골라요.'
 }
 function gardenGuide(){
  if(canPickSpecial(state())||state().rewardDay===day()||closedPlace(link.state,garden))return ''
  return btn('go:garden',icon('pin')+'정원에 물 주러 가기','amber')
 }
 const navigate=(site:PlotSite,label?:string,style='')=>btn('go:'+site,icon('pin')+(label??plotSites.find(x=>x.id===site)!.name),style)
 function mine(){
  const v=state(),a=v.plant
  if(!a){
   const ready=bag().length>0
   const examples=ready?crops.filter(held).slice(0,3):[crops[2],crops[0],crops[4]]
   return `<div class="sp-split">
    <div class="sp-field sp-start">${examples.map(c=>image(final(c))).join('')}</div>
    <div class="sp-info"><small>${no<=10?'서쪽':'남쪽'} 울타리　·　${no}번 밭</small>
    ${ready?`<h3>무엇을 키워 볼까요?</h3>
     <p>내가 모은 씨앗을 운동장 남서쪽 내 밭에 심어요. 급수대에서 물도 떠 오세요.</p>
     ${here==='farm'?btn('seeds','씨앗 고르기','primary'):navigate(v.water?'farm':'tap',v.water?'내 텃밭으로':'먼저 물 뜨러 가기','primary')}
     ${here==='farm'?'':btn('seeds','내 씨앗과 성장 조건 보기')}`:
     `<h3>먼저 씨앗을 모아 볼까요?</h3>
     <p>교실 테라리움에서 ‘식물도감 · 씨앗 모으기’를 열어요. 키우고 싶은 식물을 첫 단계부터 끝까지 살펴보고 ‘기록하고 씨앗 받기’를 눌러요.</p>
     ${findSeeds()}${btn('seeds','재배 방법 미리 보기')}`}
    <small>길 안내를 켜고 Space를 길게 눌러 걸어요. 도착하면 E를 눌러요.</small></div></div>`
  }
  const {c,plan,target,remaining,done,waterDue,item}=needs(v,day())
  const [name,tip]=stepOf(c,a.stage,a.path)
  const watering=waterDue&&!remaining
  const note=v.album[0]?.note??''
  const message=!waterDue?'필요한 물을 모두 줬어요.':remaining?(v.lastWater===day()?'오늘은 물을 줬어요. ':'흙이 아직 촉촉해요. ')+(remaining===1?'내일':remaining+'일 뒤')+' 다시 주세요.':v.water?'흙이 말랐어요. 한 칸만 주세요.':'물뿌리개가 비었어요. 급수대로 가요.'
  return `<div class="sp-split"><div class="sp-field">${image(a)}
   <b>${a.stage} / ${count(c)}　${name}</b></div>
   <div class="sp-info"><small>${no}번 밭　·　${c.paths[a.path].name||c.group}　·　${cycle(plan.interval)}</small>
    <h3>${c.name}${done?' · 다 자랐어요!':''}</h3><p>${tip}</p>
    ${!done&&remaining&&!link.state.me.journal?.stamps.includes('plot')?'<small>물을 쉬는 날에도 밭에서 달라진 모습을 네 글자 이상 새로 적으면 돌봄 도장을 받아요.</small>':''}
    ${done?'':`<div class="sp-goal"><b>이번 단계에 물 준 날　${a.dates.length} / ${target.times}일</b>
     <div class="sp-bar">${Array.from({length:target.times},(_,i)=>`<i class="${a.dates[i]?'yes':''}"></i>`).join('')}</div>
     <span>${message}</span>${target.item?`<b>${a.applied?'✓ 사용 완료':v.item===item?'가져왔어요':isSpecial(item)?'필요한 특수 재료':'필요한 기본 재료'}　${gardenSticker(target.item)} ${target.item}</b><span>${supplies[target.item]}</span>`:''}
     ${isSpecial(item)&&v.item!==item?`<small>${specialHint()}</small>`:''}</div>`}
    ${here!=='farm'?navigate('farm','텃밭으로','primary'):done?btn('harvest','수확하기','primary'):
     (watering&&v.water?btn('water','물 한 칸 주기','primary'):'')+(item&&v.item===item?btn('apply',item+' 사용하기','primary'):'')}
    ${!done&&watering&&!v.water?navigate('tap','물 뜨러 가기','primary'):''}
    ${item&&v.item!==item?(isSpecial(item)&&!canPickSpecial(v)?gardenGuide():navigate('toolshed',item+' 구하러 가기','amber')):''}
    <details><summary>단계별 조건과 물 준 날짜</summary>${planView(c,a.path,a.stage)}
    <p>이번 단계에서 물 준 날　${a.dates.join(' · ')||'아직 없어요'}</p><small>날짜는 한국 시간 기준이에요. 하루 한 번만 세고, 쉬는 날에도 식물과 기록이 그대로 남아요.</small></details>
   </div></div>
   ${here==='farm'?`<div class="sp-note"><input aria-label="이번 단계 관찰 기록" maxlength="100" value="${esc(draft??note)}" placeholder="이번 단계에서 달라진 모습을 적어 봐요."><button data-plot="note">${note?'기록 수정':'일지에 저장'}</button></div>`:''}`
 }
 function seeds(){
  const list=group?crops.filter(c=>c.group===groups[group-1]):crops.filter(held)
  return `<p>내가 모은 씨앗만 심을 수 있어요. 다른 식물도 키우는 방법을 미리 볼 수 있어요.</p>
  <div class="sp-groups">${['내 씨앗 '+bag().length+'개',...groups].map((g,i)=>btn('group:'+i,g,group===i?'active':'')).join('')}</div>
  ${list.length?`<div class="sp-grid">${list.map(c=>btn('choose:'+c.id,
   seedPacket(c)+`<b>${c.name}</b><small>${held(c)?'씨앗 보유':'미리 보기'} · ${count(c)}단계</small>${simpleCrop(c)?'<small class="sp-simple">기본 재료로 가능</small>':''}`,'card')).join('')}</div>`:
   '<p>아직 씨앗이 없어요. 교실 테라리움에서 식물도감을 열어 씨앗을 모아 보세요.</p>'+findSeeds()}`
 }
 function preview(){
  const plan=cropPlan(crop,path),ready=held(crop)
  return `<div class="sp-split"><div class="sp-field">${image(final(crop,path))}<b>다 자란 모습</b></div>
  <div class="sp-info"><small>물은 ${cycle(plan.interval)}　·　${ready?'씨앗 1개 보유':'미리 보기 · 씨앗 없음'}</small>
  <h3>${crop.name}</h3>${crop.paths.length>1?`<div class="sp-groups">${crop.paths.map((p,i)=>btn('path:'+i,p.name,i===path?'active':'')).join('')}</div>`:''}
  ${planView(crop,path)}
  <small>${plan.steps.some(t=>isSpecial(t.item))?specialHint():'이 방법은 재료대의 기본 재료만 있으면 돼요.'}</small>
  ${ready?(here==='farm'?btn('sow','씨앗 1개 심기','primary'):navigate('farm','텃밭에서 심기','primary')):
    '<b>'+crop.name+' 씨앗이 필요해요. 식물도감에서 관찰해 보세요.</b>'+findSeeds()}
  ${ready?'<small>심을 때 씨앗 한 개를 써요. 수확 후 다시 심으려면 씨앗을 또 구해요.</small>':''}
  ${btn('seeds','다른 씨앗 보기')}</div></div>`
 }
 function classmates(){
  return `<p>서쪽 1~10번 · 남쪽 11~24번　 친구의 식물은 모습만 볼 수 있어요.</p><div class="sp-grid">${plots.map((_,i)=>{
   const id=plotOwner(i),a=link.state.plots?.[id]
   return btn(me===id?'mine':'visit:'+i,`<small>${i+1}번${id===me?' · 나':''}</small>${a?image(a):icon('leaf')}<b>${a?plotCrops.get(a.crop)!.name:'빈 밭'}</b>`,'card'+(id===me?' own':''),!a&&id!==me)
  }).join('')}</div>`
 }
 function friend(){
  const a=link.state.plots?.[plotOwner(visit)]
  if(!a)return classmates()
  const c=plotCrops.get(a.crop)!,step=stepOf(c,a.stage,a.path)
  return `<div class="sp-split"><div class="sp-field">${image(a)}</div><div class="sp-info">
  <small>${visit+1}번 밭　·　관찰 전용</small><h3>${c.name}</h3><b>${a.stage}단계　${step[0]}</b><p>${step[1]}</p>${btn('class','다른 밭 구경하기')}</div></div>`
 }
 function album(){
  return `<p>수확 ${state().harvests}회 · 심거나 자랄 때마다 모습이 남아요. 최근 40장은 나만 볼 수 있어요.</p>
   <div class="sp-album">${state().album.map(a=>{
    const c=plotCrops.get(a.crop)!
    return `<article>${image(a)}<div><small>${a.day}　·　${a.stage}단계</small><b>${c.name} · ${stepOf(c,a.stage,a.path)[0]}</b><p>${esc(a.note??stepOf(c,a.stage,a.path)[1])}</p></div></article>`
   }).join('')||'<p>첫 씨앗을 심어 일지를 시작해 보세요.</p>'}</div>`
 }
 function station(){
  const v=state(),item=v.plant&&needs(v,day()).item
  if(page==='tap')return `<div class="sp-tap"><h3>운동장 급수대</h3>
   <div>${Array.from({length:canSize},(_,i)=>`<i class="${i<v.water?'yes':''}"></i>`).join('')}</div>
   <p>세 칸을 채워서 세 번에 나눠 써요. 남은 물은 내일도 쓸 수 있어요.</p>
   ${btn('fill',v.water===canSize?'가득 찼어요':'물뿌리개 채우기','primary',v.water===canSize)}
   ${navigate('farm','내 텃밭으로',v.water?'primary':'')}</div>`
  const ready=canPickSpecial(v)
  const cards=(list:readonly Supply[])=>`<div class="sp-items">${list.map(k=>{
   const locked=isSpecial(k)&&!ready
   return btn('take:'+k,`${gardenSticker(k)}<b>${locked?icon('lock'):''}${k}</b>${v.item===k?'<strong>✓ 들고 있어요</strong>':item===k?'<strong>지금 필요</strong>':''}<small>${supplies[k]}</small>`,item===k?'own':'',v.item===k||locked)
  }).join('')}</div>`
  return `<section class="sp-shelf"><h4>기본 재료 <small>언제든 하나씩 가져가요</small></h4>${cards(basicSupplies)}</section>
   <section class="sp-shelf special"><h4>특수 재료 <small>${ready?'하나 고르기':v.rewardDay===day()?'오늘 사용 완료':'자연 활동 후 열려요'}</small></h4>
    ${cards(specialSupplies)}
    <p>${specialHint()}</p>
    <details><summary>어떤 활동을 하면 되나요?</summary><p>${activities} 중 하루 처음 마친 활동으로 받아요. 남은 기회 하나는 다음 날에도 쓸 수 있어요. 여러 개가 쌓이지는 않아요.</p></details>
    ${gardenGuide()}
   </section>
   <small>재료는 하나만 들고 가요. 새로 고르면 들고 있던 재료를 돌려줘요.</small>
   ${navigate('farm','내 텃밭으로','primary')}`
 }
 let viewer:ReturnType<typeof openNursery>|undefined
 function viewPlant(plant:PlotLook){
  root.innerHTML='<section id="my-nursery" aria-label="텃밭 식물 관찰"></section>'
  root.parentElement!.scrollTop=0
  viewer=openNursery(root.querySelector<HTMLElement>('#my-nursery')!,link,()=>sound('leaf'),plant,render)
 }
 function version(){
  const friends=page==='class'||page==='visit'?JSON.stringify(link.state.plots):''
  return [state().revision,day(),friends,link.state.me.field?.terrarium?.study?.seeds,link.state.closedDistricts].join('/')
 }
 function render(){
  viewer?.dispose();viewer=undefined
  const v=state()
  key=version()
  const body=page==='mine'?mine():page==='seeds'?seeds():page==='preview'?preview():page==='class'?classmates():page==='visit'?friend():page==='album'?album():page==='harvest'?
   `<div class="sp-info"><h3>수확할까요?</h3><p>수확하면 밭이 비고 성장 일지와 수확 횟수는 남아요. 다시 심으려면 씨앗이 필요해요.</p>${btn('finish','수확하기','primary')+btn('mine','계속 전시하기')}</div>`:station()
  root.innerHTML=`<div class="sp-tabs">${([['mine','내 밭'],['class','우리 반'],['album','성장 일지'],...(['tap','toolshed'].includes(home)?[[home,home==='tap'?'급수대':'재료대']]:[])]).map(([k,t])=>btn(k,t,page===k?'active':'')).join('')}
    <span>물 ${v.water}/${canSize}　·　${v.item??'재료 없음'}　·　씨앗 ${bag().length}개</span></div>
   ${feedback?`<div class="sp-ok" role="status">${feedback}</div>`:''}
   ${body}
   <div class="sp-foot"><b>길 찾기</b>${plotSites.filter(site=>site.id!==here).map(site=>navigate(site.id)).join('')}
    <a href="/plants/CREDITS.txt" target="_blank" rel="noopener">식물 자료 출처</a></div>`
  if((page==='mine'&&v.plant)||page==='visit')root.querySelector('.sp-field')?.insertAdjacentHTML('beforeend',btn('model','3D로 관찰하기'))
  if(page==='album')root.querySelectorAll('.sp-album article>div').forEach((el,i)=>el.insertAdjacentHTML('beforeend',btn('model:'+i,'3D로 보기')))
 }
 function show(next:Page){
  page=next;render()
  root.parentElement!.scrollTop=0
 }
 function back(){
  if(viewer){render();return true}
  if(page===home)return false
  feedback=''
  show(page==='visit'?'class':page==='preview'?'seeds':page==='harvest'?'mine':home)
  return true
 }
 root.oninput=e=>{if(e.target instanceof HTMLInputElement)draft=e.target.value}
 root.onclick=async e=>{
  const button=(e.target as Element).closest<HTMLButtonElement>('[data-plot]')
  if(!button||button.disabled||pending)return
  const [cmd,id]=button.dataset.plot!.split(':')
  if(cmd==='model'){
   const plant=page==='mine'?state().plant:page==='visit'?link.state.plots?.[plotOwner(visit)]:state().album[Number(id)]
   if(plant)viewPlant(plant)
   return
  }
  feedback=''
  if(cmd==='go'){travel(id as Destination);return}
  if(cmd==='seeds')group=bag().length?0:1
  if(cmd==='group'){group=Number(id);show('seeds');return}
  if(cmd==='choose'){crop=plotCrops.get(id)!;path=0;show('preview');return}
  if(cmd==='path'){path=Number(id);show('preview');return}
  if(cmd==='visit')visit=Number(id)
  if(['mine','class','album','tap','toolshed','seeds','visit','harvest'].includes(cmd)){show(cmd as Page);return}
  const v=state(),before=v.plant?.stage
  if(cmd==='sow'&&(!held(crop)||here!=='farm')){render();return}
  if(cmd==='note'&&!draft?.trim()){feedback='먼저 관찰한 모습을 적어 주세요.';render();return}
  if(['water','apply','finish'].includes(cmd)&&draft?.trim()&&draft!==v.album[0]?.note){
   feedback='쓴 글을 먼저 일지에 저장해 주세요.';render();return
  }
  pending=true
  try{
   const xp=link.state.me.journal!.xp
   const ok=await link.send('school-plot',{action:cmd==='finish'?'harvest':cmd,day:day(),owner:me,revision:v.revision,
     ...(cmd==='sow'?{crop:crop.id,path}:cmd==='take'?{item:id}:cmd==='note'?{text:draft}:{})})
   if(!root.isConnected)return
   if(!ok){render();return}
   const grew=before&&state().plant&&state().plant!.stage>before
   feedback=grew?'새 단계로 자랐어요! 성장 일지에 새 모습이 담겼어요.':
    ({fill:'물뿌리개에 세 칸을 채웠어요.',take:id+' 챙겼어요.',sow:crop.name+' 심기 성공! 첫 모습이 일지에 담겼어요.',water:'오늘 물 준 날을 기록했어요.',apply:'재료를 사용했어요.',finish:'수확했어요! 성장 일지에서 다시 볼 수 있어요.',note:'나만의 관찰 기록을 저장했어요.'} as Record<string,string>)[cmd]
   if(link.state.me.journal!.xp>xp)feedback+='　+'+(link.state.me.journal!.xp-xp)+' XP'
   if(grew||cmd==='sow'||cmd==='finish'||cmd==='note')draft=undefined
   sound(cmd==='sow'?'seed':cmd==='water'?'waterLong':cmd==='fill'?'water':
    cmd==='note'?'stamp':cmd==='take'?'pickup':'leaf')
   show(cmd==='take'||cmd==='fill'?home:'mine')
  }finally{pending=false}
 }
 render()
 return {back,sync(){if(!viewer&&!pending&&key!==version())render()},dispose(){viewer?.dispose();root.onclick=null;root.oninput=null}}
}
