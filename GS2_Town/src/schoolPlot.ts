import {esc,type Student} from './data'
import type {Link} from './sync'
import {icon} from './icons'
import {crops,count,groups,stepOf,type Crop} from './field/shared/crops.ts'
import {canSize,cropPlan,freeSeed,freshPlot,needs,plotCrops,shot,supplies,type PlotLook} from './field/shared/plotPlan.ts'
import {openNursery} from './nursery'
import {atPlotSite,plotNumber,plotOwner,plotSites,type PlotSite} from './field/shared/plotSites.ts'
import './schoolPlot.css'

const btn=(key:string,label:string,style='',off=false)=>`<button type="button" class="${style}" data-plot="${key}" ${off?'disabled':''} ${/^(path|group):/.test(key)?'aria-pressed="'+(style==='active')+'"':''}>${label}</button>`
const image=(p:PlotLook)=>`<img loading="lazy" alt="${plotCrops.get(p.crop)!.name} ${p.stage}단계" src="${shot(p)}">`
const cycle=(n:number)=>n===1?'매일':n+'일 간격'
const final=(c:Crop,path=0)=>({crop:c.id,path,stage:count(c)})
const planView=(c:Crop,path:number,n=0)=>{
 const plan=cropPlan(c,path)
 return `<ol class="sp-plan">${plan.steps.map((t,i)=>`<li class="${n===i+1?'now':''}"><b>${i+1} → ${i+2}　${stepOf(c,i+2,path)[0]}</b><span>물 ${t.times}일${t.item?' + '+t.item:''}</span></li>`).join('')}</ol>`
}
type Page='mine'|'seeds'|'preview'|'class'|'visit'|'album'|'tap'|'toolshed'|'harvest'
export function openPlot(root:HTMLElement,link:Link<Student>,pos:{x:number;z:number},travel:(id:PlotSite)=>void,magic:()=>void){
 const me=link.state.me.id,no=plotNumber(me)
 const here=link.state.me.zone==='yard'?atPlotSite(pos)?.id:undefined
 const home:Page=here==='tap'||here==='toolshed'?here:'mine'
 let page:Page=home,group=0,crop=crops[0],path=0,visit=0,pending=false,draft:string|undefined,feedback='',key=''
 const state=()=>link.state.me.journal?.plot??freshPlot()
 const held=(c:Crop)=>!!link.state.me.field?.terrarium?.study?.seeds.includes(c.id)
 const day=()=>link.state.campus!.day
 const navigate=(site:PlotSite,label?:string,style='')=>btn('go:'+site,icon('pin')+(label??plotSites.find(x=>x.id===site)!.name),style)
 function mine(){
  const v=state(),a=v.plant
  if(!a)return `<div class="sp-split">
   <div class="sp-field sp-start">${[crops[2],crops[0],crops[4]].map(c=>image(final(c))).join('')}</div>
   <div class="sp-info"><small>${no<=10?'서쪽':'남쪽'} 울타리　·　${no}번 밭</small><h3>무엇을 키워 볼까요?</h3>
   <p>학교 운동장 남서쪽에 내 밭이 있어요. 급수대에서 물을 떠 오고, 식물에 맞는 재료를 구해 보세요.</p>
   ${here==='farm'?btn('seeds','씨앗 고르기','primary'):navigate(v.water?'farm':'tap',v.water?'내 텃밭으로':'먼저 물 뜨러 가기','primary')}
   ${here==='farm'?'':btn('seeds','씨앗과 성장 조건 미리 보기')}
   <small>길 안내를 켜고 Space를 길게 눌러 걸어요. 도착하면 E를 눌러요.</small></div></div>`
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
     <span>${message}</span>${target.item?`<b>${a.applied?'✓ 사용 완료':v.item===item?'가져왔어요':'필요한 재료'}　${target.item}</b><span>${supplies[target.item]}</span>`:''}</div>`}
    ${here!=='farm'?navigate('farm','텃밭으로','primary'):done?btn('harvest','수확하고 새로 심기','primary'):
     (watering&&v.water?btn('water','물 한 칸 주기','primary'):'')+(item&&v.item===item?btn('apply',item+' 사용하기','primary'):'')}
    ${!done&&watering&&!v.water?navigate('tap','물 뜨러 가기','primary'):''}
    ${item&&v.item!==item?navigate('toolshed',item+' 구하러 가기','amber'):''}
    <details><summary>단계별 조건과 물 준 날짜</summary>${planView(c,a.path,a.stage)}
    <p>이번 단계에서 물 준 날　${a.dates.join(' · ')||'아직 없어요'}</p><small>날짜는 한국 시간 기준이에요. 하루 한 번만 세고, 쉬는 날에도 식물과 기록이 그대로 남아요.</small></details>
   </div></div>
   ${here==='farm'?`<div class="sp-note"><input aria-label="이번 단계 관찰 기록" maxlength="100" value="${esc(draft??note)}" placeholder="이번 단계에서 달라진 모습을 적어 봐요."><button data-plot="note">${note?'기록 수정':'일지에 저장'}</button></div>`:''}`
 }
 function seeds(){
  return `<p>기본 6종은 언제든 심어요. 다른 식물은 도감에서 얻은 씨앗이나 선택권 한 장이 필요해요.</p>
  <details><summary>선택권 받는 방법 · ${state().rewardDay===day()?'오늘 받았어요':'하루 한 장'}</summary>
  <p>정원 돌봄, 분리배출, 곤충 채집·기증, 유리장 새 관찰, 풍경 엽서, 호수공원 산책 중 하나를 마치면 받아요.</p></details>
  <div class="sp-groups">${groups.map((g,i)=>btn('group:'+i,i===0?'기본 · 보유 씨앗':g,group===i?'active':'')).join('')}</div>
  <div class="sp-grid">${crops.filter(c=>group?c.group===groups[group]:freeSeed(c)||held(c)).map(c=>btn('choose:'+c.id,
   image(final(c))+`<b>${c.name}</b><small>${held(c)?'씨앗 보유':cycle(cropPlan(c,0).interval)} · ${count(c)}단계</small>`,'card')).join('')}</div>`
 }
 function preview(){
  const plan=cropPlan(crop,path),cost=!freeSeed(crop)&&!held(crop)
  return `<div class="sp-split"><div class="sp-field">${image(final(crop,path))}<b>다 자란 모습</b></div>
  <div class="sp-info"><small>물은 ${cycle(plan.interval)}　·　${held(crop)?'관찰 씨앗 1개':cost?'선택권 1장':'기본 씨앗'}</small>
  <h3>${crop.name}</h3>${crop.paths.length>1?`<div class="sp-groups">${crop.paths.map((p,i)=>btn('path:'+i,p.name,i===path?'active':'')).join('')}</div>`:''}
  ${planView(crop,path)}
  ${here==='farm'?btn('sow',cost&&!state().seeds?'선택권이 필요해요':'이 씨앗 심기','primary',cost&&!state().seeds):navigate('farm','텃밭에서 심기','primary')}
  <small>심으면 수확할 때까지 이 밭에서 길러요. 물 준 날은 한국 날짜로 하루 한 번만 세요.</small>
  ${btn('seeds','다른 씨앗 보기')}</div></div>`
 }
 function classmates(){
  return `<p>서쪽 1~10번 · 남쪽 11~24번　 친구의 식물은 모습만 볼 수 있어요.</p><div class="sp-grid">${Array.from({length:24},(_,i)=>{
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
  return `<p>${item?'지금 필요한 재료는 <b>'+item+'</b>이에요.':'다음 단계에 필요한 재료도 미리 챙길 수 있어요.'} 한 번에 하나만 들고 가요. 바꾸면 이전 재료를 돌려줘요.</p>
   <div class="sp-items">${Object.entries(supplies).map(([k,h])=>btn('take:'+k,`<b>${k}${v.item===k?'　✓ 보유':item===k?' · 지금 필요':''}</b><small>${h}</small>`,item===k?'own':'',v.item===k)).join('')}</div>
   ${navigate('farm','내 텃밭으로','primary')}`
 }
 let viewer:ReturnType<typeof openNursery>|undefined
 function viewPlant(plant:PlotLook){
  root.innerHTML='<section id="my-nursery" aria-label="텃밭 식물 관찰"></section>'
  root.parentElement!.scrollTop=0
  viewer=openNursery(root.querySelector<HTMLElement>('#my-nursery')!,link,magic,plant,render)
 }
 function version(){
  const friends=page==='class'||page==='visit'?JSON.stringify(link.state.plots):''
  return [state().revision,day(),friends,link.state.me.field?.terrarium?.study?.seeds].join('/')
 }
 function render(){
  viewer?.dispose();viewer=undefined
  const v=state()
  key=version()
  const body=page==='mine'?mine():page==='seeds'?seeds():page==='preview'?preview():page==='class'?classmates():page==='visit'?friend():page==='album'?album():page==='harvest'?
   `<div class="sp-info"><h3>수확할까요?</h3><p>다 자란 식물은 밭에서 사라져요. 성장 일지와 수확 횟수는 그대로 남아요.</p>${btn('finish','수확하기','primary')+btn('mine','계속 전시하기')}</div>`:station()
  root.innerHTML=`<div class="sp-tabs">${([['mine','내 밭'],['class','우리 반'],['album','성장 일지'],...(['tap','toolshed'].includes(home)?[[home,home==='tap'?'급수대':'재료대']]:[])]).map(([k,t])=>btn(k,t,page===k?'active':'')).join('')}
    <span>물 ${v.water}/${canSize}　·　${v.item??'재료 없음'}　·　선택권 ${v.seeds}장</span></div>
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
  if(cmd==='go'){travel(id as PlotSite);return}
  if(cmd==='group'){group=Number(id);show('seeds');return}
  if(cmd==='choose'){crop=plotCrops.get(id)!;path=0;show('preview');return}
  if(cmd==='path'){path=Number(id);show('preview');return}
  if(cmd==='visit')visit=Number(id)
  if(['mine','class','album','tap','toolshed','seeds','visit','harvest'].includes(cmd)){show(cmd as Page);return}
  const v=state(),before=v.plant?.stage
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
    ({fill:'물뿌리개에 세 칸을 채웠어요.',take:id+' 챙겼어요.',sow:crop.name+' 심기 성공! 첫 모습이 일지에 담겼어요.',water:'오늘 물 준 날을 기록했어요.',apply:'재료를 사용했어요.',finish:'수확했어요! 새 씨앗을 골라 보세요.',note:'나만의 관찰 기록을 저장했어요.'} as Record<string,string>)[cmd]
   if(link.state.me.journal!.xp>xp)feedback+='　+'+(link.state.me.journal!.xp-xp)+' XP'
   if(grew||cmd==='sow'||cmd==='finish'||cmd==='note')draft=undefined
   magic()
   show(cmd==='take'||cmd==='fill'?home:'mine')
  }finally{pending=false}
 }
 render()
 return {back,sync(){if(!viewer&&!pending&&key!==version())render()},dispose(){viewer?.dispose();root.onclick=null;root.oninput=null}}
}
