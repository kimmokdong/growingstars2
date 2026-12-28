export type Cell={x:number;z:number}
export type Tool='ruler'|'pencil'|'eraser'
export type Piece=Cell & {tool:Tool;across?:boolean}
export type Route='left'|'right'
export const tools:Tool[]=['ruler','pencil','eraser']
export const directions:Cell[]=[{x:0,z:1},{x:1,z:0},{x:0,z:-1},{x:-1,z:0}]
export const same=(a:Cell,b:Cell)=>a.x===b.x&&a.z===b.z
export const step=(c:Cell,d:Cell,n=1)=>({x:c.x+d.x*n,z:c.z+d.z*n})

// 아래에서 위로 읽어요. 물결은 깊은 물, 쉼표는 웅덩이, 별표는 꽃밭이에요.
const rows=[
 [
  '~~...~~',
  '~.....~',
  '~~.~.~~',
  '~~~~~~~',
  '~~~~~~~',
  '~~~~~~~',
  '~~~~.~~',
  '~~...~~'
 ],
 [
  '~~...~~',
  '~.....~',
  '~,*.,*~',
  '~22222~',
  '~~222~~'
 ],
 [
  '~22222~',
  '~2#2#2~',
  '~|#|#|~',
  '~2#2#2~',
  '~##2##~',
  '~~222~~',
  '~~111~~'
 ],
 [
  '~~...~~',
  '~~...~~',
  '~~|~.~~',
  '~~.~2~~',
  '~~~~~~~',
  '~~~~~~~',
  '~~~~~~~',
  '~~.~2~~',
  '~~111~~',
  '~11111~'
 ]
]
export const sections=rows.map((rows,index)=>{
 const start={x:0,z:0}
 const end={x:0,z:rows.length-1}
 const stock={ruler:+(index===0||index===3),pencil:+(index===1||index===3),eraser:+(index>=2)}
 const cells=rows.flatMap((row,z)=>Array.from(row,(_,x)=>({x:x-3,z})))
 return {rows,start,end,stock,cells}
})
export const offsets=sections.map((_,i)=>sections.slice(0,i).reduce((z,s)=>z+s.rows.length,0))
export const tile=(index:number,c:Cell)=>sections[index].rows[c.z]?.[c.x+3]??' '
export const base=(index:number,c:Cell)=>{
 const t=tile(index,c)
 return t===' '||t==='~'?-1:t==='2'||t==='#'||t==='|'&&index===2?2:t==='1'?1:0
}
export const inside=(index:number,c:Cell)=>tile(index,c)!==' '
export const axis=(p:Piece)=>directions[p.across?1:0]
export function covers(p:Piece,c:Cell){
 return same(p,c)||p.tool==='ruler'&&(same(step(p,axis(p)),c)||same(step(p,axis(p),-1),c))
}
export const at=(pieces:Piece[],c:Cell)=>pieces.find(p=>covers(p,c))
export const remaining=(index:number,pieces:Piece[],tool:Tool)=>sections[index].stock[tool]-pieces.filter(p=>p.tool===tool).length
export function height(index:number,pieces:Piece[],c:Cell){
 const t=tile(index,c),p=at(pieces,c)
 if(t==='#'||t==='*'||t==='|'&&!p)return -2
 if(p?.tool==='ruler')return base(index,step(p,axis(p),2))
 return base(index,c)+(p?.tool==='pencil'?1:0)
}
export function walkable(index:number,pieces:Piece[],from:Cell,to:Cell){
 const a=height(index,pieces,from),b=height(index,pieces,to)
 return a>=0&&b>=0&&Math.abs(a-b)<=1&&Math.abs(from.x-to.x)+Math.abs(from.z-to.z)===1
}
export function reason(index:number,pieces:Piece[],p:Piece){
 const t=tile(index,p)
 if(t===' ')return '정원 안에서 골라요.'
 if(at(pieces,p))return ''
 if(!remaining(index,pieces,p.tool))return '놓은 도구를 먼저 거둬요.'
 if(p.tool==='eraser'){
  if(t==='#')return '이건 지워지지 않는 벽이에요.'
  return t==='|'?'':'빗금 벽을 골라요.'
 }
 if(p.tool==='pencil'){
  if(t==='~')return '먼저 땅이 필요해요.'
  if(t===',')return '웅덩이에는 그릴 수 없어요.'
  if(t==='*')return '꽃밭은 비워 둬요.'
  if(t==='|'||t==='#')return '벽에는 그릴 수 없어요.'
  if(pieces.some(v=>v.tool==='ruler'&&[-2,2].some(n=>same(p,step(v,axis(v),n)))))return '자가 받쳐진 칸이에요.'
  if(same(p,sections[index].start)||same(p,sections[index].end))return '깃발과 종 앞은 비워 둬요.'
  return ''
 }
 const d=axis(p),a=step(p,d,-2),b=step(p,d,2)
 const supports=(c:Cell)=>base(index,c)>=0&&height(index,pieces,c)===base(index,c)
 if(!supports(a)||!supports(b))return '한쪽 끝이 허공이에요.'
 if(base(index,a)!==base(index,b))return '양쪽 땅의 높이가 달라요.'
 for(const n of [-1,0,1]){
  const c=step(p,d,n)
  if(at(pieces,c))return '이미 도구가 놓여 있어요.'
  if(tile(index,c)!=='~')return '물길 세 칸을 덮어 봐요.'
 }
 return ''
}
export function change(index:number,pieces:Piece[],p:Piece){
 const old=at(pieces,p)
 if(old)return pieces.filter(v=>v!==old)
 return reason(index,pieces,p)?pieces:[...pieces,p]
}
export function reachable(index:number,pieces:Piece[],from=sections[index].start){
 const path=[from]
 for(const c of path)for(const d of directions){
  const next=step(c,d)
  if(walkable(index,pieces,c,next)&&!path.some(v=>same(v,next)))path.push(next)
 }
 return path
}
export function solve(index:number,pieces:Piece[]=[]){
 const paths=reachable(index,pieces)
 return paths.some(c=>same(c,sections[index].end))
}
export function placements(index:number,pieces:Piece[],tool:Tool){
 const options:Piece[]=[]
 if(!remaining(index,pieces,tool))return options
 for(const c of sections[index].cells)for(const across of tool==='ruler'?[false,true]:[false]){
  const p={...c,tool,across}
  if(!at(pieces,p)&&!reason(index,pieces,p))options.push(p)
 }
 return options
}

export const world=(x:number,z:number)=>({x:(x-z)*Math.SQRT1_2,z:-(x+z)*Math.SQRT1_2})
export const grid=world
export type Feet={pos:Cell;cell:Cell}
export function advance(index:number,pieces:Piece[],feet:Feet,delta:Cell,slow:boolean){
 let cell=feet.cell,high=false,fall=false
 const pos={...feet.pos}
 const count=Math.max(1,Math.ceil(Math.hypot(delta.x,delta.z)/.06))
 for(let i=0;i<count&&!fall;i++)for(const key of ['x','z'] as const){
  if(!delta[key]||fall)continue
  const sign=Math.sign(delta[key])
  const next={...cell,[key]:cell[key]+sign}
  const to=pos[key]+delta[key]/count
  const distance=(to-cell[key])*sign
  if(distance<.5){pos[key]=to;continue}
  const level=height(index,pieces,next)
  if(walkable(index,pieces,cell,next)){
   cell=next
   pos[key]=to
  }else if(level===-1&&inside(index,next)){
   if(slow)pos[key]=cell[key]+sign*.49
   else{
    pos[key]=to
    fall=distance>=.75
   }
  }else{
   pos[key]=cell[key]+sign*.49
   if(level>=0)high=true
  }
 }
 return {pos,cell,high,fall}
}
export function safe(index:number,pieces:Piece[],cell:Cell){
 return height(index,pieces,cell)>=0&&!at(pieces,cell)
}
