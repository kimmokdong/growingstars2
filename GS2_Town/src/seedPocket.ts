import {crops,count,groups,type Crop} from './field/shared/crops.ts'
import {canSize,freshPlot,isSpecial,shot,supplies,type Supply} from './field/shared/plotPlan.ts'
import {gardenSticker,sticker} from './student-art.ts'
import {action} from './student-action.ts'
import type {Student} from './data'

// 같은 식물도 성장 단계와 갈림길에 따라 그림이 다르다. 씨앗 표지에는 첫 경로의 완성 모습을 쓴다.
export function seedPacket(c:Crop){
 const color=(['mint','yellow','pink','blue','mint','pink','blue'] as const)[groups.indexOf(c.group)]
 const url=shot({crop:c.id,stage:count(c),path:0})
 return `<span class="s-seed-cover">${gardenSticker(color)}<img loading="lazy" alt="" src="${url}"></span>`
}

export function seedPocket(s:Student){
 const me=s.me,plot=me.journal?.plot??freshPlot()
 const owned=me.field?.terrarium?.study?.seeds??[]
 const seeds=crops.filter(c=>owned.includes(c.id))
 const available=s.mode==='free'&&s.enabled.life&&!me.activity
 const item=plot.item
 return `<div class="s-seed-stock">
  <b>${gardenSticker('drop')} 물 ${plot.water} / ${canSize}</b>
  <b>${item?gardenSticker(item)+item:sticker('sprout')+'재료 없음'}</b>
  ${action('school-plot','학교 텃밭','leaf','s-major',available?'':'disabled')}
 </div>
 <h3>재료대 <small>한 번에 한 가지만 들고 다녀요</small></h3>
 <div class="s-supplies">${(Object.keys(supplies) as Supply[]).map(k=>
  `<div class="${k===item?'held':''}">${gardenSticker(k)}<div><b>${k}</b>
   <small>${k===item?'들고 있어요':isSpecial(k)?'특수 재료':'기본 재료'}</small></div></div>`).join('')}</div>
 <h3>내 씨앗 <small>${seeds.length} / ${crops.length}종</small></h3>
 ${seeds.length?`<div class="s-seeds">${seeds.map(c=>`<figure>${seedPacket(c)}<figcaption>${c.name}</figcaption></figure>`).join('')}</div>`:
  '<p>교실 테라리움의 식물도감에서 식물의 마지막 단계까지 관찰하고 씨앗을 모아요.</p>'}
 ${action('bag','가방으로','bag')}`
}
