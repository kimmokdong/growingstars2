import type {Wall} from './buildings'
import {shade} from './paint'

const milk=0xfff4d7,honey=0xe7b46b,cedar=0x9b5e38,leaf=0x537a43,teal=0x26736d
/** 문이 열리는 쪽을 비우고 진열창 아래 좁은 턱만 쓴다. 발밑 포장이나 길 안내는 바뀌지 않는다. */
export function windowBox(w:Wall,center:number,sign:number,width:number,type:string,style:number){
 const food=type==='cafe'||type==='snack'||type==='dining'
 const box=type==='market'||type==='fruit'||type==='bakery'
 const garden=type==='flowers'||type==='salon'||type==='nail'||type==='book'||type==='studio'
 if(!food&&!box&&!garden)return
 const s=Math.min(width*.52,type==='flowers'?1.82:1.288)
 const x=center-sign*(width*.5-s*.5-.12)
 const board=garden?teal:box?cedar:0x93503a
 const p=w.p
 const fruit=(u:number,y:number,v:number,a:number,h:number,d:number,c:number,n=6)=>{
  const [i,j]=w.xy(x+u,v)
  p.ellipsoid(i,y,j,a,h,d,c,n,3,w.yaw)
 }
 w.box(x,.534,.365,s,.059,.296,honey,cedar)
 for(const i of [-1,1])w.p.beam(w.at(x+i*s*.39,.311,.22),w.at(x+i*s*.39,.507,.46),.042,.047,board)
 if(food){
  const u=x+.28*sign
  const [i,j]=w.xy(u,.386)
  p.post(i,j,.562,.026,.168,milk,12)
  p.post(i,j,.586,.182,.084,type==='cafe'?teal:0x964d3d,12,.12)
  p.post(i,j,.752,.027,.125,milk,12)
  p.disk(i,.781,j,.099,.099,0x653325,12)
  p.rod(w.at(u+.08*sign,.629,.386),w.at(u+.176*sign,.681,.386),.024,milk,6)
  p.rod(w.at(u+.176*sign,.681,.386),w.at(u+.097*sign,.746,.386),.024,milk,6)
  const a=x-.253*sign
  w.box(a,.823,.369,.547,.541,.058,cedar)
  w.panel(a,.826,.402,.482,.47,0x294d49)
  w.text(type==='cafe'?'오늘의 차':type==='snack'?'간식':'한 끼',a,.951,.414,.401,.114,milk)
  for(let k=0;k<3;k++){
   w.panel(a-.058,.84-.076*k,.407,.217+.047*(k%2),.018,milk)
   w.panel(a+.142,.84-.076*k,.407,.065,.021,honey)
  }
  return {x:i,z:j}
 }
 w.box(x,.661,.347,s-.016,.191,.211,garden?0x654531:0x754225)
 for(let j=0;j<2;j++)w.box(x,.605+j*.089,.472,s,.077,.051,board,shade(board,.23))
 for(const i of [-1,1])w.box(x+i*(s/2-.043),.655,.362,.075,.213,.286,board)
 w.box(x,.756,.462,s+.026,.032,.081,garden?0x6caaa1:honey)
 if(box){
  const bakery=type==='bakery'
  for(let j=0;j<3;j++){
   const u=(j-1)*s*.298
   const c=bakery?0xd88b3f:[0xffae31,0x9aba46,0xd84c32][(style+j)%3]
   if(j!==1)w.box(x+u*.5,.728,.337,.029,.237,.241,honey)
   for(let k=0;k<2;k++)fruit(u+(k-.5)*.169,.791,.359,.092,bakery?.129:.091,.101,c)
   fruit(u,.896,.339,.092,bakery?.138:.088,.087,bakery?0xffbf63:c)
   if(bakery)for(let k=0;k<2;k++)w.box(x+u,.912+k*.042,.419,.105,.018,.019,milk)
   else fruit(u+.049,.99,.33,.063,.024,.031,leaf)
   w.box(x+u,.685,.508,.127,.069,.012,milk)
  }
  return
 }
 const count=Math.ceil(s/.153)
 for(let j=0;j<count;j++){
  const a=j*2.395+style,u=(j+.5-count/2)*s/count
  const h=.854+.086*Math.sin(1.412*a)
  p.rod(w.at(x+u,.712,.332),w.at(x+u+.04*Math.sin(a),h+.054,.377),.017,leaf,4)
  fruit(u-.054,h-.042,.369,.105,.077,.11,j%2?leaf:0x78a644)
  fruit(u+.039,h,.428,.092,.079,.095,j%3?0x86b750:0x3c9066)
  const c=[0xffdc74,0xff8878,0xf5b4be,milk][(style+(j%3===0?1:0))%4]
  if(type==='flowers'||j%2===0){
   for(let i=0;i<4;i++)fruit(u+.037*Math.sin(i*1.57),h+.083+.038*Math.cos(i*1.57),.434,.044,.042,.031,c,5)
   fruit(u,h+.088,.47,.027,.027,.028,0xffb03e,5)
  }
 }
}
