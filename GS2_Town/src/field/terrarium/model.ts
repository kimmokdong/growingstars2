import {BoxGeometry,Group,PlaneGeometry} from 'three'
import {Painted,disposeAll,flat,mesh,tau} from '../../activities/art.ts'
import {sign} from '../../school/craft.ts'
import {createBug} from '../bugs/model.ts'
import {pose,targets,zones,visible,type Tank,type Zone} from '../shared/terrarium.ts'

const wood='#a56742',light='#efbd82',rim='#44877c',leaf='#689a44'
function cabinet(p:Painted){
 p.box(wood,0,-.375,0,1.58,.63,.51)
 p.box(light,0,-.061,0,1.66,.09,.58)
 p.box(rim,0,-.012,0,1.63,.035,.55)
 p.box('#5b4236',0,-.66,0,1.6,.078,.54)
 for(const d of [-1,1]){
  p.box('#d79559',d*.39,-.37,.26,.737,.48,.031)
  p.box(light,d*.39,-.37,.28,.65,.39,.02)
  p.rod('#78472e',d*.105,-.36,.308,.028,.04,0,Math.PI/2)
  p.rod('#f7d179',d*.105,-.36,.332,.032,.018,0,Math.PI/2)
  for(const z of [-.25,.25])p.box(rim,d*.79,.32,z,.027,.65,.026)
  p.box('#79c3b2',0,.638,d*.25,1.625,.031,.033)
  p.box(rim,d*.79,.638,0,.032,.031,.52)
 }
}

function garden(p:Painted){
 p.box('#60482f',0,.017,0,1.55,.036,.46)
 p.box('#9ab95b',0,.037,0,1.54,.015,.45)
 for(let i=0;i<24;i++){
  const x=i*.061-.7,z=.19-.022*(i%3)
  p.oval(i%2?'#c2ab88':'#e4cb96',x,.045,z,.04,.022,.031)
 }
 for(let i=0;i<6;i++){
  const x=-.67+.065*i,z=i%2?.06:-.09,y=.135+.025*(i%4)
  p.rod(leaf,x,y/2,z,.008,y)
  for(const d of [-1,1])p.oval('#549444',x+d*.025,y*.63,z,.038,.014,.017,d*.55)
  for(let k=0;k<6;k++){
   const a=k*tau/6
   p.oval(i%2?'#ffb7ac':'#fff4cb',x+.03*Math.cos(a),y,z+.03*Math.sin(a),.024,.011,.024)
  }
  p.oval('#ffcc43',x,y+.009,z,.025,.014,.025)
 }
 for(let i=0;i<13;i++){
  const x=(i%5-2)*.1,z=-.15+Math.floor(i/5)*.096
  for(let k=-2;k<=2;k++){
   const h=.07+.016*((i+k+5)%6)
   p.oval([leaf,'#a7c947','#387d47'][i%3],x+k*.013,.04+h/2,z,.012,h*.61,.015,-.31*k)
  }
 }
 p.rod('#75482c',.51,.23,-.034,.137,.39,0,0,.109)
 p.rod('#d99b60',.51,.426,-.034,.112,.016)
 p.rod('#f1cb8a',.51,.437,-.034,.079,.009)
 for(let i=0;i<8;i++){
  const a=i*tau/8
  const x=.51+.108*Math.sin(a),z=-.034+.108*Math.cos(a)
  p.oval(i%2?'#8b5a39':'#a5734a',x,.219,z,.026,.18,.022,0,a)
  p.oval('#624532',x,.074,z,.034,.037,.088,0,a)
 }
 p.oval('#483227',.54,.29,.076,.039,.05,.014)
 p.oval('#eab35a',.54,.29,.088,.023,.031,.01)
 p.oval('#ffbd38',.54,.224,.09,.014,.049,.012)
}

function snack(root:Group,zone:Zone){
 const p=new Painted(),{x,y,z}=targets[zone]
 if(zone==='grass'){
  for(const d of [-1,1])p.oval('#daf074',d*.024,.009,0,.042,.01,.02,d*.25)
 }else{
  p.oval('#ffc12c',0,0,0,.032,.031,.028)
  p.oval('#fff5a5',-.009,.017,.017,.01,.009,.009)
 }
 const item=p.build(root,true)
 item.position.set(x,y,z)
 return item
}

export function createTank(){
 const root=new Group(),p=new Painted()
 root.name='우리 반 유리장'
 cabinet(p)
 garden(p)
 p.build(root)
 const glass=mesh(root,new BoxGeometry(1.58,.62,.5),flat('#a7edee',.055),0,.315,0)
 glass.material.forceSinglePass=true
 const glint=mesh(root,new PlaneGeometry(.042,.36),flat('#fff',.19),-.69,.41,.252)
 glint.rotation.z=-.32
 const label=sign(root,'첫 친구를 기다려요',[0,.352,.254],.86,.14,'#fff8dc','#276350')
 const snacks={flowers:snack(root,'flowers'),grass:snack(root,'grass'),oak:snack(root,'oak')}
 const models=new Map<string,ReturnType<typeof createBug>>()
 let last:Tank|undefined,choice='',page=-1
 let list:Tank['list']=[]
 function update(tank:Tank,t:number,id=''){
  const slot=Math.floor(t/20000)
  if(last!==tank||choice!==id||page!==slot){
   list=visible(tank.list,t,id)
   label.visible=!list.length
   for(const [key,model] of models)if(!list.some(b=>b.id===key)){
    model.dispose()
    models.delete(key)
   }
   for(const b of list)if(!models.has(b.id)){
    const model=createBug(b.species,b.pattern,b.mm)
    model.root.scale.multiplyScalar(.35)
    models.set(b.id,model)
    root.add(model.root)
   }
   last=tank;choice=id;page=slot
  }
  const {feed}=tank
  for(const zone of Object.keys(snacks) as Zone[]){
   const item=snacks[zone]
   const event=feed?.zone===zone?feed:feed?.previous?.zone===zone?feed.previous:null
   const age=event?t-event.at:Infinity
   item.visible=age>=0&&age<10400
   if(item.visible)item.scale.setScalar(Math.min(1,.25+age/300,(10400-age)/650))
  }
  for(const b of list){
   const model=models.get(b.id)!
   const q=pose(b,t,feed)
   model.root.position.set(q.x,q.y,q.z)
   model.root.rotation.set(zones[b.species]==='oak'?-Math.PI/2:0,q.yaw,0,'YXZ')
   model.pose({t:t/1000,mode:q.mode==='eat'?'feed':q.mode,phase:q.phase})
  }
 }
 return {root,update,dispose:()=>disposeAll(root)}
}
