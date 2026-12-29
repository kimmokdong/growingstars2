import {createViewer} from './viewer.ts'
import {Shelf} from './scene.ts'
import {crops,groups,count,stepOf,pathOf} from './crops.ts'

declare const SHOTS:Record<string,string>,ASSETS:string[],CREDITS:string
const get=<E extends HTMLElement>(s:string)=>document.querySelector<E>(s)!
const paths=crops.map(()=>0),dialog=get<HTMLDialogElement>('dialog')
let active=0,stage=1,viewer:ReturnType<typeof createViewer>|null|undefined,group=''
const shot=(i:number,n:number)=>SHOTS[[crops[i].id,n,pathOf(crops[i],n,paths[i])].join('-')]
const choices=(i:number)=>crops[i].paths.length<2?'':crops[i].paths.map((p,j)=>`<button data-p="${j}" aria-pressed="${j===paths[i]}">${p.name}</button>`).join('')

// 3D 재료는 화분을 열 때만 data 폴더에서 한 조각씩 읽는다. 파일을 바로 열어도 되도록 스크립트로 받는다.
const waiting=new Map<string,(b:Uint8Array)=>void>()
;(window as unknown as {GS:unknown}).GS=(name:string,text:string)=>{const s=atob(text),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);waiting.get(name)?.(b);waiting.delete(name)}
const read=(name:string)=>new Promise<Uint8Array>((ok,no)=>{waiting.set(name,ok);const s=document.createElement('script');s.src='data/'+name+'.js';s.onload=()=>s.remove();s.onerror=()=>{waiting.delete(name);s.remove();no(Error('data/'+name+'.js 를 읽지 못했습니다'))};document.head.append(s)})
const shelf=new Shelf(read,ASSETS)

const rows=get('#rows')
crops.forEach((c,i)=>{
 const a=document.createElement('article'),n=count(c);a.id='c-'+c.id;a.dataset.group=c.group;a.style.setProperty('--n',String(n))
 a.innerHTML=`<header><h2>${c.name}</h2><span>${n}단계</span><div class="ways" role="group" aria-label="${c.name} 키우기 방법">${choices(i)}</div></header><div class="tiles">${Array.from({length:n},(_,j)=>`<button class="tile" data-n="${j+1}"><img width="400" height="420" loading="lazy" decoding="async"><b></b></button>`).join('')}</div>`
 a.onclick=e=>{const b=(e.target as Element).closest('button');if(!b)return;if(b.dataset.p!==undefined){paths[i]=+b.dataset.p;update(i);return}active=i;stage=+b.dataset.n!;dialog.showModal();show()}
 rows.append(a);update(i)
})
function update(i:number){
 const a=get('#c-'+crops[i].id),c=crops[i]
 a.querySelectorAll('[data-p]').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===paths[i])))
 a.querySelectorAll<HTMLElement>('.tile').forEach((t,k)=>{const [name]=stepOf(c,k+1,paths[i]),m=t.querySelector('img')!;m.src=shot(i,k+1);m.alt=`${c.name} ${k+1}단계 ${name}`;t.querySelector('b')!.innerHTML=`<i>${k+1}</i>${name}`})
}
const filters=get('#filters'),find=get<HTMLInputElement>('#find')
filters.innerHTML=['',...groups].map(g=>`<button data-g="${g}" aria-pressed="${g===''}">${g||'모두'} <small>${g?crops.filter(c=>c.group===g).length:crops.length}</small></button>`).join('')
function sift(){const q=find.value.trim();let n=0;crops.forEach(c=>{const on=(!group||c.group===group)&&(!q||c.name.includes(q));get('#c-'+c.id).hidden=!on;if(on)n++});get('#none').hidden=n>0}
filters.onclick=e=>{const b=(e.target as Element).closest('button');if(!b)return;group=b.dataset.g!;filters.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));sift()}
find.oninput=sift

function show(keep=false){
 const c=crops[active],p=paths[active],n=count(c),[name,hint]=stepOf(c,stage,p)
 get('dialog h3').textContent=`${c.name} · ${stage}단계 ${name}`
 get('#hint').textContent=hint
 get('.rail').innerHTML=Array.from({length:n},(_,k)=>`<button data-n="${k+1}" aria-pressed="${k+1===stage}">${k+1} ${stepOf(c,k+1,p)[0]}</button>`).join('')
 const w=get('.paths');w.innerHTML=choices(active);w.hidden=c.paths.length<2
 const still=get<HTMLImageElement>('.model img');still.src=shot(active,stage)
 const fallback=(why:string)=>{get('canvas').hidden=true;get('.tools').hidden=true;still.hidden=false;get('#note').textContent=why;get('#note').hidden=false}
 if(viewer===undefined){try{viewer=createViewer(get<HTMLCanvasElement>('canvas'),shelf,on=>{get('.model').classList.toggle('busy',on)})}catch{viewer=null}}
 if(!viewer)return fallback('이 브라우저에서는 3D 대신 사진으로 보여 드려요.')
 get('canvas').hidden=false;get('.tools').hidden=false;still.hidden=true;get('#note').hidden=true
 const snap=get('[data-turn=snap]');snap.hidden=true
 viewer.show(c.id,stage,pathOf(c,stage,p),keep).then(()=>{snap.hidden=!viewer?.traps()}).catch(()=>fallback('3D 재료를 읽지 못해 사진으로 보여 드려요. data 폴더가 이 파일 옆에 있는지 확인해 주세요.'))
}
dialog.onclick=e=>{
 const b=(e.target as Element).closest('button');if(e.target===dialog||b?.id==='close'){dialog.close();return}
 if(!b)return
 if(b.dataset.turn){const on=viewer?.adjust(b.dataset.turn);get('[data-turn=spin]').setAttribute('aria-pressed',String(!!on));return}
 if(b.dataset.p!==undefined){paths[active]=+b.dataset.p;update(active)}
 if(b.dataset.n)stage=+b.dataset.n
 show()
}
dialog.onclose=()=>{viewer?.pause();get('[data-turn=spin]').setAttribute('aria-pressed','false')}
dialog.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const n=Math.max(1,Math.min(count(crops[active]),stage+(e.key==='ArrowLeft'?-1:1)));if(n!==stage){stage=n;show()}}}
window.addEventListener('pagehide',e=>{if(!e.persisted)viewer?.dispose()})
get('#credits').textContent=CREDITS
