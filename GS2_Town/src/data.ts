import type {Look} from './avatar/options'
import type {DeskStyle} from './field/shared/deskStyle'
import type {Campus,Journal,Review} from './field/shared/garden'
import {people,type Tool,type Motion} from './field/shared/people.ts'
export {people,type Tool,type Motion}
export type {Layout as FieldLayout} from './field/shared/ground.ts'
export type Identity='teacher'|'student'|'tv'
export type Zone='class'|'hall'|'lab'|'gym'|'yard'|'town'|'gallery'|'tag'|'puzzle'
export type Season='spring'|'summer'|'autumn'|'winter'
export const seasons:Record<Season,string>={spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'}
export type Item='life'|'explore'|'quest'|'battle'|'fish'
export type BattleRecord={wins:number;fastest:number;clean:boolean;dodges:number}
export type CatchRecord={count:number;best:number}
export type Mode='free'|'recall'|'lesson'
export type Layout='pairs'|'groups'|'single'|'u'
export type Greeting='wave'|'thanks'|'cheer'
export type Gesture={id:string;zone:Zone;kind:Greeting;ts:number;epoch:string}
export type Position={x:number;z:number;yaw:number;move:boolean;zone:Zone;warp?:number;tool?:Tool;act?:Motion}
export type FieldAction=Motion
export type FieldState=Record<string,any>
export type FieldLive=FieldState & {t:number}
export type FieldResult={ok:boolean;reason?:string}&FieldState
export type Seat={id:string;name:string;online:boolean;seated?:boolean;look?: Look|null;zone?:Zone;simulation?:boolean;display:string|null;photo?:string;detail?:string;decor?:DeskStyle}
export type Pupil={
 warp?:number;decor?:DeskStyle;journal?:Journal
 empty?:boolean;id:string;name:string;online:boolean;joined:boolean;simulation:boolean;zone:Zone;role:string;checked:boolean;look:Look|null;sit:boolean;
 activity:{item:Item;started:number;id:string;site:string;shoal?:import('./field/shared/outings.ts').Shoal}|null;at:number;latest:string;returnNo:number;display:string|null;bag:Item[];exhibitPoint:string|null
}
export type Person=Pupil & {note:string;found:string[]}
export type Me=Pupil & {field?:FieldState & {tool:Tool};completedRun?:string;samples:Partial<Record<Item,string[]>>;featured:string|null;galleryFrom:'town'|'class'|null;battleLog:Record<string,BattleRecord>;catchBook:Record<string,CatchRecord>;photos:Record<string,string>;shared:Item[];position:Position|null}
export type Exhibit={item:Item;ts:number;photo?:string;point?:string;arena?:string;fish?:string;variant?:string}
export type Schedule={start:string;end:string;subject:string;bring:string}
export type Entry={id:string;ts:number;student:string|null;zone:Zone|null;kind:string;text:string;detail:string}
export interface Base{
 // 학급 없이 실행하는 전투 연습 화면에는 동네 활동이 없다.
 size?:number;field?:FieldState;layoutRev?:number;closedDistricts?:string[];campus?:Campus;persistent?:boolean
 season:Season;epoch:string;rev:number;serverTime:number;mode:Mode;layout:Layout;program:'auto'|'home'|'exhibit'|'lesson'|'terrarium';board:string;
 broadcast:{text:string;at:number}|null;until:number;returnAt:number;enabled:Record<Item,boolean>;doing:Record<Item,number>;
 timetable:Schedule[];menu:string;weather:string;count:number
}
export interface Public extends Base{seats:Seat[];shares:Exhibit[]}
export interface Student extends Public{me:Me;plots?:Record<string,import('./field/shared/plotPlan').PlotLook>}
export interface Teacher extends Base{desk:FieldState;seats:string[];pupils:Person[];shares:(Exhibit&{owner:string})[];logs:Entry[];canUndo:boolean;reviews?:Review[]}
export type State=Public|Student|Teacher
export const categories:Item[]=['life','explore','quest','battle','fish']
export const labels={life:'생활',explore:'탐험',quest:'모험',battle:'전투',fish:'낚시'}
export const activities={life:'곤충 관찰',explore:'동네 탐험',quest:'학용품 모험',battle:'방해꾼 전투',fish:'소리천 낚시'}
export const items={life:'곤충 장식',explore:'동네 엽서',quest:'완주 배지',battle:'방해꾼 모형',fish:'물결 유리병'}
export const names:Record<string,string>={...items,plant:'작은 화분',star:'별 모형',books:'책 꾸러미'}
export const zones:Record<Zone,string>={class:'우리 교실',hall:'복도와 현관',lab:'컴퓨터실',gym:'실내체육관',yard:'운동장',town:'한빛마을',gallery:'반 전시관',tag:'얼음땡',puzzle:'나만의 모험'}
export const layouts={pairs:'짝꿍 자리',groups:'4인 모둠',single:'개별 자리',u:'ㄷ자 자리'}
export const programNames={auto:'자동 전환',home:'기본 화면',exhibit:'반 전시',lesson:'수업 화면',terrarium:'테라리움'}
export const className='6학년 2반'
export const modes={free:'자유 활동',recall:'교실 복귀',lesson:'수업 중'}
export function esc(x:unknown){return String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')}
export const pad=(n:number)=>String(n).padStart(2,'0')
export const kst=(t:number)=>new Date(t+9*3600000)
export function clock(t:number,secs=false){
 const d=kst(t)
 return pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+(secs?':'+pad(d.getUTCSeconds()):'')
}
export function dateText(t:number){
 const d=kst(t);return (d.getUTCMonth()+1)+'월 '+d.getUTCDate()+'일 '+'일월화수목금토'[d.getUTCDay()]+'요일'
}
export function left(t:number,now:number){
 const v=Math.max(0,Math.ceil((t-now)/1000))
 return pad(Math.floor(v/60))+':'+pad(v%60)
}
export function timetable(t:number,rows:Schedule[]){
 const v=clock(t)
 const current=rows.findIndex(s=>s.start<=v&&s.end>v)
 const idx=rows.findIndex(s=>s.start>v)
 const after=idx===-1&&current===-1
 const next=rows[idx<0?0:idx]
 const cur=current>=0?rows[current]:null
 const name=cur?(current===4&&cur.subject==='점심'?'점심시간':lessonLabel(current)+' '+cur.subject):after?'오늘 수업 끝':idx===0?'등교 전':'쉬는 시간'
 return {current,cur,after,idx,next,name,short:cur?.subject??name}
}
export const lessonLabel=(i:number)=>i===4?'점심':(i<4?i+1:i)+'교시'
let toastTimer=0
export function toast(msg:string,duration=2300){
 const el=document.getElementById('toast')!
 el.textContent=msg;el.hidden=false;clearTimeout(toastTimer)
 toastTimer=window.setTimeout(()=>{el.hidden=true},duration)
}
export function byId<T extends HTMLElement=HTMLElement>(id:string){return document.getElementById(id)! as T}
export const online=typeof document!=='undefined'&&document.documentElement?.hasAttribute('data-online')
export const demo=!online&&!!globalThis.document?.documentElement?.dataset.demo
export const demoNote='체험용 학급이에요. 서버를 끄면 기록이 사라져요.'
export const query=new URLSearchParams(online?'room=stars':location.search)
export const room=demo?'stars':['demo','studio','neighbor','test','test2','traffic','class24','stars'].find(k=>query.get('room')===k)??'demo'
const pupil=(online?document.documentElement.dataset.slot:query.get('who'))??'s01'
export const who=people.includes(pupil)||demo&&/^s2[56]$/.test(pupil)||['class24','traffic','stars'].includes(room)&&/^s(?:0[1-9]|1\d|2[0-4])$/.test(pupil)?pupil:'s01'
export function nextStudent(s:Student){
 if(online||demo)return
 for(const id of room==='stars'?s.seats.map(p=>p.id):people){
  const seat=s.seats.find(p=>p.id===id)
  if(seat&&!seat.online&&id!==s.me.id)return seat
 }
}
