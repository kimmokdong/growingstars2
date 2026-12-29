import * as T from 'three'
import {tint,type Biome} from './aquaticOptics.ts'
import {modest,Stage,type Relief,type Bed,type Kit,type Maps,type Stuff} from './aquaticKit.ts'
import {anemone,blades,bush,card,kelp,pad,stem} from './aquaticPlants.ts'

const {sin,abs,max}=Math
export type Stock={kit:Kit;maps:Maps;stuff:Stuff;bed:Bed;root:T.Group;arch:T.Group;cover:T.Texture;relief:Relief}
export type Shore={scene:T.Object3D;bed:Bed;stock:Promise<Stock|null>}
const shores=new WeakMap<T.Object3D,Shore>()
export const launch=(shore:Shore)=>{shores.set(shore.scene,shore)}

// 구역마다 바닥의 두 재료와 색, 물결 자국의 세기가 다르다.
type Floor={a:'sand';b:'pebble'|'rubble';tint:number;tintB:number;wave:number;tile:number}
const floors:Record<Biome,Floor>={
 river:{a:'sand',b:'pebble',tint:0xfff0d4,tintB:0xffffff,wave:.35,tile:.62},
 lake:{a:'sand',b:'pebble',tint:0xd9cba4,tintB:0xd8d4bc,wave:.2,tile:.62},
 jungle:{a:'sand',b:'pebble',tint:0xd8c094,tintB:0xc8b08c,wave:.2,tile:.62},
 reef:{a:'sand',b:'rubble',tint:0xffffff,tintB:0xb9d0e6,wave:.9,tile:.5},
 sand:{a:'sand',b:'rubble',tint:0xffffff,tintB:0xc6d8e8,wave:2.1,tile:.5},
 coast:{a:'sand',b:'pebble',tint:0xf2e3c4,tintB:0xf0f0ec,wave:.7,tile:.55},
 blue:{a:'sand',b:'rubble',tint:0xf4f4f0,tintB:0xb4c8dc,wave:1.3,tile:.5},
 kelp:{a:'sand',b:'pebble',tint:0xe4d6b0,tintB:0xc8c4b0,wave:.7,tile:.55}
}
export function settle(bed:Bed,maps:Maps,biome:Biome,cover:T.Texture|null){
 const f=floors[biome],bright=biome==='reef'||biome==='sand'||biome==='blue'?3.1:biome==='coast'||biome==='river'?1.9:1.55
 bed.bedA.value=maps[f.a];bed.bedAN.value=maps.sandN;bed.bedB.value=maps[f.b];bed.bedBN.value=f.b==='pebble'?maps.pebbleN:maps.rubbleN
 bed.bedWave.value=maps.rippleN;bed.bedTint.value.setHex(f.tint).multiplyScalar(bright);bed.bedTintB.value.setHex(f.tintB).multiplyScalar(f.b==='pebble'?1.25:2.2)
 bed.bedLook.value.set(maps.sand?1:0,f.wave,f.tile,biome==='blue'?1:0)
 if(cover)bed.seaCover.value=cover
}

// 구역의 물빛은 곧바로 바꾸고, 산호와 해조류는 재료가 준비되면 놓는다. 구역을 떠나면 강물로 되돌린다.
export function dress(layer:T.Object3D,biome:Biome,make?:(s:Stage)=>void,salt=1){
 const shore=layer.parent&&shores.get(layer.parent)
 if(!shore)return
 tint(biome,shore.scene)
 let gone=false,group:T.Group|undefined,cover:T.Texture|undefined
 layer.addEventListener('removed',()=>{
  gone=true
  tint('river',shore.scene)
  group?.removeFromParent()
  group?.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();if(o instanceof T.InstancedMesh)o.dispose()})
  cover?.dispose()
  void shore.stock.then(k=>{
   if(!k)return
   k.arch.visible=true
   if(shore.bed.seaCover.value===(cover??k.cover))settle(k.bed,k.maps,'river',k.cover)
  })
 })
 void shore.stock.then(k=>{
  if(gone||!k?.root.parent)return
  const salty=!['river','lake','jungle'].includes(biome)
  k.arch.visible=biome==='river'
  if(!make){settle(k.bed,k.maps,biome,k.cover);return}
  const s=new Stage(k.kit,salt)
  if(!salty)s.relief=k.relief
  make(s)
  group=new T.Group();group.name='구역 풍경'
  s.build(group,k.stuff,salty?'crust':'rock')
  k.root.parent.add(group)
  if(salty)cover=s.cover()
  settle(k.bed,k.maps,biome,cover??k.cover)
 }).catch(e=>console.warn('물속 풍경을 놓지 못했어요.',e))
}

// 관찰하는 물고기와 안쪽으로 가는 길을 가리지 않는 높이.
function ceiling(x:number,z:number){
 const a=abs(x)
 if(a<1.45)return z< -11?1.3:.40
 if(z>-1.7&&z<2.2&&a<2.5)return .62
 if(z<-7.8&&z>-10.9&&a<2.4)return 1.05
 return a<2.5?1.9:4.3
}
type Species=[name:string,from:number,to:number,weight:number,pairs:[number,number][]]
// 산호의 살아 있는 색. 앞은 밑동, 뒤는 새로 자라는 끝의 색이다.
const reefSpecies:Species[]=[
 ['stag0',.6,1.15,9,[[0x8a6236,0xe8cf9a],[0x8a6236,0xe8cf9a],[0x54498a,0xb2b0f0]]],
 ['stag1',.7,1.3,8,[[0x7d5a33,0xd9e0f4],[0x8f6a35,0xf0d79a]]],
 ['finger',.45,.85,9,[[0x7c5a48,0xd49be6],[0x8a5e34,0xeec48a],[0x7a7434,0xdcd47e]]],
 ['bush',.7,1.35,9,[[0x74552f,0xe0c58c],[0x74552f,0xe0c58c],[0x5c5478,0xbcaee6]]],
 ['table0',.9,1.9,7,[[0x6b5130,0xc9ab74],[0x5c6a42,0xb8c888]]],
 ['table1',.8,1.5,8,[[0x745634,0xd6b985],[0x64527a,0xb8a6e0]]],
 ['elk',.8,1.4,3,[[0x9a6a2c,0xf0cf86]]],
 ['lace',.4,.75,6,[[0x8a5a3c,0xe6b88e],[0xa04f68,0xf0a6bc]]],
 ['cauli0',.35,.7,8,[[0x9c4a66,0xf09ab4],[0x8a6a35,0xe0c27c]]],
 ['cauli1',.35,.75,9,[[0xa3566e,0xf4b0c0],[0x7f7a36,0xd2d480]]],
 ['cauli2',.35,.7,7,[[0x8b6236,0xe6bf86],[0x9a5a3c,0xf0b48c]]],
 ['brain0',.4,.95,6,[[0x7c6a30,0xc4b45e],[0x75682e,0xbcb058]]],
 ['brain1',.45,1.05,7,[[0x86622f,0xcda868],[0x6c6c34,0xb4b468]]],
 ['brain2',.4,.9,5,[[0x8c7038,0xd8be7e]]],
 ['mound',.5,1.1,6,[[0x8a7c34,0xccc068],[0x7a6848,0xbca888]]],
 ['star',.5,1.1,5,[[0x6e6838,0xb0a868],[0x8a6a44,0xccae7c]]],
 ['cactus',.5,1.0,7,[[0x8a5c2a,0xe8c078],[0x8a5c2a,0xe0b468]]],
 ['ruffle',.45,.9,5,[[0x7a4a30,0xd69a68],[0x7a4666,0xdc9ac4]]],
 ['plate',.5,1.1,5,[[0x6e4a28,0xc08e54]]],
 ['violet',.3,.55,4,[[0x6c2476,0xd884e4]]],
 ['pillar',.45,.95,5,[[0x8c8040,0xd4c678],[0x7c6a54,0xc8b496]]],
 ['fungia',.25,.42,2,[[0x9c6a3c,0xe2b47c]]]
]
// 같은 종은 가까이 모여 자란다. 자리마다 어떤 무리에 드는지 느린 무늬로 정하고 가끔 다른 종을 섞는다.
function choose(s:Stage,species:Species[],x:number,y:number,z:number){
 const total=species.reduce((v,q)=>v+q[3],0),wave=.5+.5*sin(x*1.9+sin(z*1.3+y)*1.7+s.lean)*sin(z*1.6-y*1.4+s.lean*2.3)
 let roll=(s.rng()<.36?s.rng():(wave*3.7+s.lean)%1)*total,at=0
 while((roll-=species[at][3])>0&&at<species.length-1)at++
 const pairs=species[at][4]
 return {kind:species[at],pair:pairs[Math.floor(abs(wave*7.3+x*.23)%1*pairs.length)]}
}
function scatter(s:Stage,species:Species[],tries:number,area:()=>[number,number],o:{scale?:number;rock?:boolean;pack?:number}={}){
 for(let i=0;i<tries;i++){
  const [x,z]=area(),lift=s.relief.lift(x,z)
  if(o.rock&&lift<.12&&s.rng()>.10)continue
  const {kind:[name,from,to],pair:[a,b]}=choose(s,species,x,0,z),size=s.between(from,to)*(o.scale??1)*(.86+.3*s.rng()),part=s.kit.parts.get(name)
  if(!part)continue
  const r=size*.5*max(part.size[0],part.size[2])*(o.pack??.68)
  if(!s.free(x,z,r)||s.relief.height(x,z)+size*part.size[1]*.92>ceiling(x,z))continue
  s.plant(name,x,z,size,{a,b,follow:/table|plate/.test(name)?.32:.72,sink:.07});s.claim(x,z,r)
 }
}
const outward=new T.Vector3(),straight=new T.Vector3(0,1,0)
// 바위 겉면을 산호로 덮는다. 옆면에서는 바깥으로 자라다가 빛을 향해 위로 굽는다.
function encrust(s:Stage,species:Species[],limit:number,scale:number,pack:number,colonies:number[]){
 const w=s.walls,n=w.length/6
 for(let i=0,placed=0;i<n*1.5&&placed<limit;i++){
  const at=Math.floor(s.rng()*n)*6,[x,y,z]=[w[at],w[at+1],w[at+2]]
  if(abs(x)>6.6||z>2.6&&z<10.8||!s.open(at))continue
  const steep=w[at+4]<.45,{kind:[name,from,to],pair:[a,b]}=choose(s,steep?species.filter(q=>!/bush|stag1|elk|pillar|fungia/.test(q[0])):species,x,y,z)
  const size=s.between(from,to)*scale*(steep?.82:1),part=s.kit.parts.get(name)
  if(!part||y+size*part.size[1]*.85>ceiling(x,z))continue
  const r=size*.5*max(part.size[0],part.size[2])*pack
  let clear=true
  for(let k=0;k<colonies.length&&clear;k+=4)clear=(colonies[k]-x)**2+(colonies[k+1]-y)**2+(colonies[k+2]-z)**2>(colonies[k+3]+r)**2
  if(!clear)continue
  colonies.push(x,y,z,r);placed++
  outward.set(w[at+3],w[at+4],w[at+5]).lerp(straight,/table|plate/.test(name)?.66:.34).normalize()
  s.put(name,x,y,z,size,{a,b,tilt:outward,sink:.10})
 }
}
const boulders=['rock0','rock2','rock4','rock5','rock3','rock1'] as const
// 양옆으로 솟은 암초의 뼈대. 큰 돌 위에 작은 돌을 겹쳐 틈과 턱을 만든다.
function walls(s:Stage,height:number,density=1){
 for(const side of [-1,1]){
  const spots:[number,number,number,number][]=[[3.95,-1.9,2.7,0],[4.95,.3,2.6,0],[5.0,-1.1,2.8,1.0],[3.35,-3.5,2.3,0],[5.1,-3.9,3.6,.2],[5.5,-3.2,3.2,1.5],[3.75,-5.7,3.0,0],[4.7,-6.1,3.0,1.3],[5.0,-7.4,3.6,.2],[5.9,-8.0,3.6,1.6],[3.45,-8.6,2.0,0],[3.75,-10.9,2.7,0],[4.6,-11.4,3.0,1.1],[2.5,-12.6,3.0,-.1],[4.9,-12.9,4.2,0],[4.3,6.9,2.8,0],[6.3,-1.2,4.2,.4],[7.0,-2.6,4.6,1.7],[6.6,2.9,3.4,0]]
  for(const [x,z,size,lift] of spots){
   if(s.rng()>density)continue
   const u=side*(x+s.between(-.2,.25)),w=z+s.between(-.3,.3),under=s.relief.lift(u,w)
   // 받쳐 줄 돌이 없으면 얹지 않는다.
   if(lift>.5&&under<.35)continue
   s.rock(s.pick(boulders),u,w,size*s.between(.88,1.1),{lift:lift>.5?Math.min(lift,under*.9):lift,flat:height*s.between(.85,1.2),sink:.12})
  }
  for(let i=0;i<11*density;i++){
   const x=side*s.between(3.0,5.6),z=s.between(-12.5,1.5),y=s.relief.lift(x,z)
   if(y>.3)s.rock(s.pick(boulders),x,z,s.between(.8,1.6),{lift:y*.74,flat:height,sink:.12})
  }
 }
 for(let i=0;i<4;i++)s.rock(s.pick(boulders),-2.2+i*1.5,-13.4+.5*sin(i*2.2),s.between(1.8,2.6),{flat:height*.7,sink:.15})
 // 뒤돌아봤을 때 보이는 암초. 카메라가 물러날 자리는 비워 둔다.
 for(let i=0;i<8;i++){const x=-7.2+i*2.1;s.rock(s.pick(boulders),x,13.4+.8*sin(i*2.3),s.between(2.4,3.8),{flat:height*(.75+.07*abs(x)),sink:.1})}
 // 맨 뒤를 막아서는 능선. 물빛 속으로 흐려지며 깊이를 알려 준다.
 for(let i=0;i<8;i++){const x=-8.4+i*2.4;s.rock(s.pick(boulders),x,-15.6+.7*sin(i*1.7),s.between(3.2,4.6),{flat:height*(.62+.10*abs(x)),sink:.1})}
}
function pebbles(s:Stage,n:number,a:number,b:number){
 for(let i=0;i<n*(modest?.5:1);i++){
  const x=s.between(-6,6),z=s.between(-13,7),heap=abs(x)>1.9||s.rng()<.22
  const size=(a+(b-a)*s.rng()**3)*(heap?1:.45)
  s.plant(s.pick(['stone0','stone1','stone2','stone3']),x,z,size,{sink:.22,follow:.8,b:Math.floor(s.rng()*0xffffff),a:s.pick([0xffffff,0xe6dccb,0xcfd2cf,0xd9c6ae])})
 }
}
// 부러져 하얗게 바랜 산호 조각. 산호 바다의 모래에는 돌보다 이런 부스러기가 많다.
const askew=new T.Vector3()
function fragments(s:Stage,n:number,spread=3.4){
 for(let i=0;i<n*(modest?.5:1);i++){
  const x=s.between(-spread,spread)*(1+s.rng()*.6),z=s.between(-12,5)
  if(abs(x)<1.3&&s.rng()<.6||s.relief.lift(x,z)>.1)continue
  askew.set(s.between(-1,1),s.between(-.1,.6),s.between(-1,1)).normalize()
  s.put(s.pick(['stag1','lace','finger','pillar','stag0','violet']),x,s.relief.height(x,z)+.01,z,s.between(.07,.19),{tilt:askew,sink:.12,a:s.pick([0xb9ae9a,0xd2c8b4,0x9a8f7e]),b:s.pick([0xe6decc,0xd8cdb8])})
 }
}
// 바위 겉면에 붙은 해조류. 옆면에서는 아래로 늘어지지 않게 살짝 기울여 세운다.
function seaweed(s:Stage,n:number,z1:number,grow:(x:number,y:number,z:number,room:number)=>void){
 const w=s.walls,m=w.length/6
 for(let i=0,k=0;i<n*4&&k<n;i++){
  const at=Math.floor(s.rng()*m)*6,[x,y,z]=[w[at],w[at+1],w[at+2]]
  if(abs(x)>6.6||z>z1&&z<10.8||w[at+4]<.02||!s.open(at))continue
  const room=ceiling(x,z)-y
  if(room<.22)continue
  k++;grow(x,y-.03,z,room)
 }
}
function rubble(s:Stage,weight:number){
 for(let i=0;i<46;i++){
  const x=s.between(-6.5,6.5),z=s.between(-14,8)
  s.paint(x,z,s.between(.6,1.7),weight*(abs(x)<1.9?.25:.9),1,s.between(.6,1.6))
 }
}
const reefArea=(s:Stage)=>():[number,number]=>[s.pick([-1,1])*(1.5+4.6*s.rng()**.85),s.between(-12.8,2.1)]
function shells(s:Stage,n:number){
 for(let i=0;i<n;i++){
  const x=s.between(-2.4,2.4),z=s.between(-3,3.6)
  s.plant(s.pick(['cone','cone','lambis']),x,z,s.between(.10,.17)*(1+s.rng()*.5),{sink:.1,follow:1})
 }
}
function stars(s:Stage,list:[string,number,number,number][]){
 for(const [name,x,z,size] of list)s.plant(name,x,z,size,{follow:1,sink:.03,...(name==='linckia'?{a:0x1f4fb4,b:0x3f7fe0}:{})})
}
export function reefScene(deep:boolean){
 return (s:Stage)=>{
  walls(s,deep?1.0:1.22)
  rubble(s,deep?.7:.9)
  // 블루탱이 드나드는 가지산호와 안쪽 산호 언덕, 말미잘이 붙은 바위.
  if(!deep){
   s.rock('rock2',-3.05,-.55,1.5,{flat:1.15});s.rock('rock4',2.15,-10.6,2.0,{flat:.95,sink:.05});s.rock('rock5',-2.04,.62,.72,{flat:.7,yaw:.6})
   s.plant('bush',-2.98,-.5,1.25,{a:0x74552f,b:0xe6cc94,follow:.2});s.claim(-2.98,-.5,.5)
   s.plant('stag0',1.95,-10.3,1.15,{a:0x5d4a86,b:0xc4bdf4,follow:.2});s.claim(1.95,-10.3,.45)
   anemone(s,-2.04,s.relief.height(-2.04,.62)-.10,.62,.50,modest?95:150);s.claim(-2.04,.62,.60)
   // 해마가 꼬리를 감는 모자반.
   for(let i=0;i<4;i++)stem(s,['sargas0','sargas1'],2.46+.07*i,.76-.06*i,1.95+i*.13,0xffeeb4,.8)
   s.claim(2.5,.72,.32)
  }
  s.rock('rock3',-3.3,2.3,1.5,{flat:.8});s.rock('rock5',3.5,1.9,1.4,{flat:.9})
  s.plant('table0',-3.75,-1.75,2.0,{a:0x6b5130,b:0xcfb07a,follow:.12});s.claim(-3.75,-1.75,.62)
  s.plant('table1',3.55,-2.3,1.75,{a:0x64527a,b:0xb8a6e0,follow:.15});s.claim(3.55,-2.3,.55)
  const held=s.taken.flatMap(([x,z,q])=>[x,s.relief.height(x,z)+.15,z,q])
  encrust(s,reefSpecies,modest?120:deep?190:230,.92,.62,held)
  // 바위 사이와 산호 사이의 틈은 작은 군체로 메운다.
  encrust(s,reefSpecies.filter(q=>/cauli|finger|brain|violet|lace|mound|plate/.test(q[0])),modest?60:deep?160:230,.42,.62,held)
  scatter(s,reefSpecies,500,reefArea(s),{scale:.72})
  const fans=deep?16:9
  for(let i=0;i<fans;i++){
   const side=i%2?1:-1,x=side*s.between(2.7,4.6),z=s.between(-11.5,.4),h=s.between(.65,1.35)
   if(s.relief.height(x,z)+h>ceiling(x,z))continue
   card(s,'gorgon',x,s.relief.height(x,z)-.05,z,h,s.between(-.5,.5),{tint:s.pick([0xffffff,0xff9a70,0xffd070,0xf06a90]),gain:1.5,sway:.16,thin:.35})
  }
  for(let i=0;i<14;i++){const x=s.pick([-1,1])*s.between(2.3,4.6),z=s.between(-10,1.8);bush(s,['plocam','gelid','chond0'],x,z,s.between(.14,.3),0xffffff)}
  stars(s,[['linckia',1.55,1.35,.42],['goniaster',-1.25,1.9,.30],['linckia',-3.0,1.75,.40]])
  s.plant('clam',2.05,1.75,.46,{follow:.4,a:0x7a7466,b:0x9adfe0});s.plant('clam',-1.9,-8.4,.6,{follow:.4,a:0x7a7466,b:0x86c4f0})
  shells(s,6)
  fragments(s,130)
 }
}
export function blueScene(s:Stage){
 walls(s,.62,.55)
 rubble(s,.6)
 encrust(s,reefSpecies.filter(q=>/table|plate|mound|star|brain|ruffle|stag1|violet/.test(q[0])),modest?70:130,.85,.7,[])
 for(let i=0;i<22;i++){
  const x=(i%2?1:-1)*s.between(2.8,5.6),z=s.between(-12,1.2),h=s.between(.8,1.7)
  if(s.relief.height(x,z)+h<ceiling(x,z))card(s,'gorgon',x,s.relief.height(x,z)-.05,z,h,s.between(-.5,.5),{tint:s.pick([0xff8a66,0xffc060,0xe0608a,0xffffff]),gain:1.6,sway:.18,thin:.35})
 }
 shells(s,5);fragments(s,90)
}
export function sandScene(s:Stage){
 for(const [x,z,size] of [[-4.2,-1.8,1.7],[4.6,-2.6,2.1],[-4.8,-5.8,2.4],[4.4,-7.7,2.0],[-3.4,-11.6,2.6],[2.9,-12.5,2.8],[5.5,.6,1.6],[-5.6,1.2,1.5],[-5.4,-15,4.0],[-1.6,-16,3.4],[2.2,-15.4,3.2],[5.8,-15.2,4.2],[-4.6,12.9,2.8],[1.4,13.8,2.4],[5.4,13,3.2]]){
  s.rock(s.pick(boulders),x,z,size,{flat:.62,sink:.2})
  s.rock(s.pick(boulders),x+s.between(-.8,.8),z+s.between(-.5,.7),size*.5,{flat:.7,sink:.2})
 }
 rubble(s,.42)
 encrust(s,reefSpecies.filter(q=>/mound|brain1|pillar|star|cauli2|finger/.test(q[0])),46,.55,.8,[])
 // 잘피밭. 가늘고 긴 잎이 촘촘하게 모여 한 방향으로 눕는다. 군데군데 모래가 드러난다.
 const meadow=s.lean
 for(let i=0;i<760*(modest?.45:1);i++){
  const side=i%2?1:-1,x=side*(2.15+4.6*s.rng())*(i%5?1:.8),z=s.rng()<.12?s.between(11.4,14.5):s.between(-15.5,2.1)
  if(sin(x*1.5+meadow)+sin(z*1.25+x*.6+meadow*2)<-.25+.9*max(0,2.9-abs(x))||s.relief.lift(x,z)>.12)continue
  blades(s,['val0','val1','val1'],x,z,Math.min(ceiling(x,z)+.15,s.between(.5,1.1)*(1+max(0,abs(x)-3)*.14)),3,0x8f9c62,.036,{lean:.45,sway:.42})
 }
 stars(s,[['goniaster',-1.35,1.5,.36],['linckia',1.4,1.9,.44],['goniaster',2.2,-.9,.30],['linckia',-1.9,-7.7,.5]])
 shells(s,26)
 for(let i=0;i<5;i++)s.plant('clam',s.between(-3.4,3.4),s.between(-9,1.9),s.between(.16,.3),{follow:.6})
 fragments(s,60)
}
export function coastScene(s:Stage){
 walls(s,.86,.9)
 for(let i=0;i<60;i++)s.paint(s.between(-6.5,6.5),s.between(-14,8),s.between(.7,1.9),abs(i%3-1)?.9:.6,1)
 pebbles(s,420,.06,.46)
 seaweed(s,modest?120:270,2.2,(x,y,z,room)=>{
  const kind=s.rng()
  if(kind<.20)bush(s,['undaria','costaria'],x,z,Math.min(room,s.between(.6,1.35)),0xdcc88c,{sway:.5,y})
  else if(kind<.42)stem(s,['sargas0','sargas1'],x,z,Math.min(room,s.between(.6,1.9)),0xffe9a8,1.1,y)
  else if(kind<.62)bush(s,['sargas2'],x,z,Math.min(room,s.between(.4,.9)),0xffe6a8,{y})
  else bush(s,['plocam','chond0','chond1','gelid'],x,z,Math.min(room,s.between(.2,.46)),s.pick([0xffffff,0xd8a08c]),{gain:1.2,y})
 })
 // 자갈 사이에도 짧은 풀과 홍조류가 난다.
 for(let i=0;i<70;i++){
  const x=s.pick([-1,1])*s.between(1.8,5),z=s.between(-11,2.4)
  if(s.relief.lift(x,z)>.1)continue
  if(i%3)blades(s,['val0','val2'],x,z,s.between(.3,.75),5,0x93a868,.04,{lean:.42});else bush(s,['chond0','gelid','sargas2'],x,z,s.between(.18,.36),0xffffff)
 }
 stars(s,[['goniaster',-1.7,1.5,.30],['goniaster',2.9,-.2,.34]]);shells(s,10)
}
export function kelpScene(s:Stage){
 walls(s,.68,.9)
 for(let i=0;i<40;i++)s.paint(s.between(-6.5,6.5),s.between(-14,8),s.between(.7,1.8),.75,1)
 pebbles(s,260,.06,.5)
 for(let i=0,n=0;i<220&&n<(modest?20:34);i++){
  const x=s.pick([-1,1])*(2.45+4.4*s.rng()),z=s.between(-13,1.2)
  if(!s.free(x,z,.34))continue
  s.claim(x,z,.34);n++
  const y=s.relief.height(x,z),tall=abs(x)<3.1&&z>-3?s.between(1.2,2.6):s.between(3.2,5.4)
  kelp(s,x,z,Math.min(5.5-y,tall),tall>3?modest?15:24:12)
 }
 for(let i=0;i<(modest?7:13);i++)kelp(s,-5.4+i*(modest?1.8:.9),s.between(-15,-13),s.between(2.6,4.8),14)
 for(const x of [-4.4,4.1,-6,6])kelp(s,x,7.8,4.6,14)
 for(let i=0;i<7;i++)kelp(s,-5.6+i*1.85,s.between(12,14),s.between(3,5),14)
 seaweed(s,modest?90:210,2.2,(x,y,z,room)=>{
  const kind=s.rng()
  if(kind<.16)bush(s,['undaria','costaria'],x,z,Math.min(room,s.between(.5,1.1)),0xd6c07c,{sway:.5,y})
  else if(kind<.30)stem(s,['sargas0','sargas1'],x,z,Math.min(room,s.between(.6,1.6)),0xffe6a0,1.1,y)
  else bush(s,['plocam','chond0','chond1','gelid'],x,z,Math.min(room,s.between(.18,.46)),s.pick([0xffffff,0xdc9c90,0xffc8b0]),{gain:1.2,y})
 })
 for(let i=0;i<40;i++){const x=s.pick([-1,1])*s.between(1.8,4.6),z=s.between(-11,2.3);if(s.relief.lift(x,z)<.1)bush(s,['chond0','gelid','plocam'],x,z,s.between(.16,.36))}
 scatter(s,reefSpecies.filter(q=>/violet|mound/.test(q[0])),160,reefArea(s),{rock:true,scale:.5})
 stars(s,[['goniaster',-1.8,1.4,.32],['goniaster',2.8,.4,.28],['goniaster',1.5,-7.9,.4]]);shells(s,8)
}
// 우기에 잠긴 숲. 굵은 버팀뿌리에서 갈라져 내린 잔뿌리는 물살 쪽으로 휜다.
function floodedForest(s:Stage){
 const root=(path:T.CatmullRomCurve3,r:number)=>{
  const phase=s.rng()*6,c=new T.Color(s.pick([0xc39463,0xa17453,0xb38c67]))
  s.wood.tube(path,r>.1?22:9,r>.1?12:5,(t,u)=>
   r*(.09+.91*(1-t)**.72)*(1+.16*sin(18.85*u+t*6+phase)+.08*sin(31.42*u-t*3)),
   (t,u)=>({c,ao:.77+.14*sin(18.85*u+t*6+phase)+.08*t}),phase,[1,path.getLength()*.76])
 }
 for(const side of [-1,1])for(let i=0;i<6;i++){
  const x=side*s.between(3.9,5.8),z=1.5-i*2.76+s.between(-.36,.36),bend=s.between(1.01,2.15)
  const p=(dx:number,h:number,dz:number)=>new T.Vector3(x-dx*side,h,z+dz)
  const path=new T.CatmullRomCurve3([p(.1,6.42,0),p(.62,5.46,.32),p(bend,4.63,.69),p(bend+.29,3.9,.38),p(bend-.14,2.73,.42),p(.45,1.45,.84),p(.02,-.12,.92)])
  root(path,s.between(.21,.46))
  for(let j=0;j<(modest?6:12);j++){
   const t=s.between(.14,.69),from=path.getPointAt(t),d=s.between(.58,from.y-.19)
   const dz=s.between(-.48,.41),dx=s.between(-.45,.59)
   const q=(u:number)=>from.clone().add(new T.Vector3(dx*u+.1*sin(8*u),-d*u,dz*u-u*u*.42))
   root(new T.CatmullRomCurve3([from,q(.25),q(.54),q(.8),q(1)]),s.between(.018,.068))
  }
  for(let j=0;j<6;j++){
   const a=side*s.between(2.82,4.21),b=z+s.between(-.75,.74)
   stem(s,['ludw0','ludw1','rotala0'],a,b,s.between(.57,1.66),s.pick([0xe09b66,0xf4cb96,0xffb27a]))
  }
 }
}

function lilyMargins(s:Stage){
 for(let i=0;i<36;i++){
  const x=s.pick([-1,1])*s.between(1.69,3.15),z=s.between(-11.4,-2.9)
  stem(s,['hyd0','hyd1','egeria'],x,z,s.between(.72,2.2),0xcadd84,1.25)
  if(i%4===0)pad(s,x,z,s.between(.59,1.03),0x91ad48)
 }
 // 수면 밑의 잎자루는 서너 가닥씩 묶여 자란다.
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const z=.43-i*3.12,x=side*s.between(3.26,4.47)
  for(let j=0;j<3;j++){
   const a=j*2.4+i
   pad(s,x+.79*sin(a),z+.83*Math.cos(a),s.between(.49,.81),s.pick([0x99ac39,0xc1ac49,0x6d9942]))
  }
  for(let j=0;j<9;j++){
   const q=x+s.between(-.6,.62),r=z+s.between(-1.1,1.1)
   blades(s,['val0','val1','val2'],q,r,s.between(1.26,3.14),6,0x9eb553,.083,{lean:.27,sway:.27})
  }
 }
}

// 연못과 정글 수조에는 수면을 덮은 연잎과 그 아래 줄기, 넓은 잎의 풀을 더한다.
export function pondScene(jungle:boolean){
 return (s:Stage)=>{
  if(jungle)floodedForest(s)
  else lilyMargins(s)
  for(let i=0;i<(jungle?12:17);i++){
   const z=s.between(-11,2.4),x=s.pick([-1,1])*((z>-3?2.5:1.5)+4.2*s.rng())
   if(!s.free(x,z,.55))continue
   s.claim(x,z,.55);pad(s,x,z,s.between(.42,.85),s.pick(jungle?[0x8c4a34,0x7a6a2e]:[0x7f9a34,0x9a7a3c,0x6f9440]))
  }
  s.taken=[]
  for(let i=0;i<(jungle?22:9);i++){
   const x=s.pick([-1,1])*s.between(2.2,3.9),z=s.between(-10.5,2.2),size=s.between(.6,1.25)
   if(!s.free(x,z,.35))continue
   s.claim(x,z,.35);s.plant(s.pick(['sword0','sword1','sword2']),x,z,size,{follow:.2,a:s.pick([0xffffff,0xdfeeb0]),sink:.04})
  }
 }
}
