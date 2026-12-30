import type {Stage} from './stage'
import type {Greeting,Student} from './data'
import {icon} from './icons'
import './greetings.css'
import {sticker} from './student-art.ts'

export const greetings:Record<Greeting,{text:string;answer:string;hint:string;mark:string}>={
 wave:{text:'안녕!',answer:'반가워!',hint:'한 손 흔들기',mark:'wave'},
 thanks:{text:'고마워!',answer:'천만에!',hint:'두 손 모아 인사',mark:'heart'},
 cheer:{text:'힘내!',answer:'같이 힘내자!',hint:'두 팔 들어 응원',mark:'star'}
}
export function greetPanel(){
 return `<div class="hello-grid">${Object.entries(greetings).map(([key,v])=>`<button data-pick="salute:${key}">${sticker(key==='wave'?'wave':key==='thanks'?'gift':'notice')}<b>${v.text}</b><small>${v.hint}</small></button>`).join('')}</div>
 <p>같은 공간에 있는 친구에게 잠깐 보여요. 교실에서는 가까운 모의 친구도 답해 줘요.</p>`
}
// 동시 인사 때 첫째로 내 말풍선을 보장한다. 가까운 세 개까지 겹치지 않게 표시한다.
export function greetingsLayer(root:HTMLElement){
 const nodes=new Map<string,HTMLElement>()
 const held:{x:number;y:number}[]=[]
 const clear=()=>{for(const node of nodes.values())node.remove();nodes.clear()}
 return (stage:Stage,s:Student)=>{
  if(!stage.greetings.size||s.mode!=='free'||s.me.activity){
    if(nodes.size)clear()
    return
  }
  const now=performance.now()
  for(const [id,node] of nodes)if(!stage.greetings.has(id)){node.remove();nodes.delete(id)}
  held.length=0
  const own=s.me.id
  const emit=(id:string)=>{
   const g=stage.greetings.get(id)
   if(!g)return
   const age=now-g.at
   const peer=stage.peers.get(id),me=id===own
   const q=me?stage.hero:peer?.avatar.root.position
   if(!q)return
   const sit=me?s.me.sit:peer&&s.seats[peer.index].seated
   const pt=stage.screen(q.x,sit?1.55:1.85,q.z)
   let node=nodes.get(id)
   if(age<0||age>2150||!pt.inside||pt.x<52||pt.x>innerWidth-52||pt.y<65||held.length>=3){
     if(node)node.hidden=true
     return
   }
   let y=pt.y
   for(let i=0;i<3&&held.some(a=>Math.abs(a.x-pt.x)<135&&Math.abs(a.y-y)<50);i++)y-=51
   if(y<57){if(node)node.hidden=true;return}
   held.push({x:pt.x,y})
   if(!node){
    node=document.createElement('div');node.className='s-hello'+(me?' self':'')
    node.dataset.speaker=id
    root.append(node);nodes.set(id,node)
   }
   const k=g.kind+'-'+g.answer
   if(node.dataset.word!==k){
     const entry=greetings[g.kind]
     node.dataset.word=k
     node.innerHTML=icon(entry.mark)+(g.answer?entry.answer:entry.text)
   }
   node.hidden=false
   node.style.opacity=String(Math.min(1,age/120,(2150-age)/220))
   node.style.transform='translate(-50%,-100%) translate('+Math.round(pt.x)+'px,'+Math.round(y)+'px)'
  }
  emit(own)
  for(const key of stage.greetings.keys())if(key!==own)emit(key)
 }
}
