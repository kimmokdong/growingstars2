import * as THREE from 'three'

export type Season='spring'|'summer'|'autumn'|'winter'
type Shades=[number,number,number]
type Palette=Record<Exclude<Season,'spring'>,Shades>
const tone:Record<string,Palette>={
  oak:{summer:[0x246546,0x468149,0x71b155],autumn:[0xa44631,0xdc7232,0xf6ac47],winter:[0x22535b,0x388275,0x89cab6]},
  birch:{summer:[0x468033,0x67a846,0xa4cc5b],autumn:[0xbf7c21,0xedb43b,0xffda6f],winter:[0x357c72,0x75bba2,0xc9e8c9]},
  apple:{summer:[0x2e723c,0x57933a,0x89b440],autumn:[0x805c2f,0xb47a2e,0xe4aa48],winter:[0x255867,0x45928b,0x71bfa3]},
  cherry:{summer:[0x29724b,0x539751,0x8cbd62],autumn:[0xa23832,0xd3583a,0xf2894c],winter:[0x4c819a,0x91bfc9,0xe7eee1]},
  sapling:{summer:[0x2b6f49,0x468e50,0x6cb05e],autumn:[0x546734,0x819341,0xbfa84d],winter:[0x1b5863,0x397c72,0x6db69a]},
  foliage:{summer:[0x307348,0x5a9e50,0xa5ce63],autumn:[0x68642e,0xa48b37,0xdbb74e],winter:[0x308073,0x62a48d,0x97c898]},
  lawn:{summer:[0x519c66,0x85c475,0xb2dc7c],autumn:[0x97aa53,0xc5c566,0xe2d680],winter:[0x619881,0x9ac9a7,0xd1e5ca]}
}
const bloom:Record<Exclude<Season,'spring'>,number[]>={
  summer:[0xffcb3b,0xf8736f,0xfff8e2,0x6da0ee],
  autumn:[0xffbd3c,0xe55d3a,0xffe8af,0xd97870],
  winter:[0xffd993,0xeb7881,0xf6fefe,0x9bb3e4]
}
const blooms=['lemon','pink','white','lilac']
const source=new WeakMap<THREE.BufferGeometry,Float32Array>()
const clamp=THREE.MathUtils.clamp

// 열매가 차지하던 삼각형을 재사용해 꽃잎을 펴고 겨울에는 가지 안으로 접는다.
const fruitSource=new WeakMap<THREE.BufferGeometry,{pos:Float32Array;normal?:Float32Array}>()
function fruit(g:THREE.BufferGeometry,season:Season,saved:Float32Array){
  const groups=g.userData.fruit as {start:number;center:number[];r:number}[]|undefined
  if(!groups?.length)return
  const pos=g.getAttribute('position'),colors=g.getAttribute('color')
  const first=groups[0].start
  const normal=g.getAttribute('normal')
  let original=fruitSource.get(g)
  if(!original){
    original={pos:new Float32Array(pos.array.slice(first*3)),normal:normal&&new Float32Array(normal.array.slice(first*3))}
    fruitSource.set(g,original)
  }
  if(normal&&original.normal){
    normal.array.set(original.normal,first*3)
    normal.needsUpdate=true
  }
  const bloom=new THREE.Color(0xffecf4).multiplyScalar(1.95),heart=new THREE.Color(0xffd058).multiplyScalar(1.55)
  const green=new THREE.Color(0xa4e458),rose=new THREE.Color(0xf64d41)
  for(const [j,{start,center:[x,y,z],r}] of groups.entries()){
    const end=groups[j+1]?.start??pos.count
    const scale=season==='winter'||season==='spring'?0:season==='summer'?.72:1
    for(let i=start;i<end;i++){
      const k=(i-first)*3
      const a=original.pos[k],b=original.pos[k+1],c=original.pos[k+2]
      if(scale===1)pos.setXYZ(i,a,b,c)
      else pos.setXYZ(i,x+(a-x)*scale,y+(b-y)*scale,z+(c-z)*scale)
      if(season==='summer'&&saved[i*3]>.5){
        const tint=green.clone().lerp(rose,clamp(.13+(b-y)/r*.76+j%3*.23,0,1))
        colors.setXYZ(i,tint.r,tint.g,tint.b)
      }else if(!scale)colors.setXYZ(i,.13,.31,.07)
    }
    if(season!=='spring')continue
    let i=start
    const petal=(angle:number,d:number,h:number,color:THREE.Color)=>{
      const u=d*Math.cos(angle),v=d*Math.sin(angle)
      pos.setXYZ(i,x+u*r*1.17,y+r*(h-.45*v+.2),z+r*(.91*v+.59))
      normal?.setXYZ(i,0,.89,.46)
      colors.setXYZ(i++,color.r,color.g,color.b)
    }
    for(let k=0;k<5;k++){
      const t=k*Math.PI*.4+j
      for(const a of [-.46,.46]){
        petal(t,0,.04,heart)
        petal(t+a,.86,.4,bloom)
        petal(t,1.22,.52,bloom)
      }
      petal(t,0,.11,heart)
      petal(t-.63,.35,.13,heart)
      petal(t+.63,.35,.13,heart)
    }
  }
  pos.needsUpdate=true
}

export function recolorTree(g:THREE.BufferGeometry,key:string,season:Season):void{
  const colors=g.getAttribute('color'),normals=g.getAttribute('normal')
  if(!colors)return
  let saved=source.get(g)
  if(!saved){
    if(season==='spring'&&!g.userData.fruit)return
    saved=new Float32Array(colors.count*3)
    for(let i=0;i<colors.count;i++){
      saved[i*3]=colors.getX(i);saved[i*3+1]=colors.getY(i);saved[i*3+2]=colors.getZ(i)
    }
    source.set(g,saved)
  }
  const tree=key in tone&&key!=='lawn'&&key!=='foliage'
  const flower=blooms.indexOf(key)
  const ramp=(tone[key]??tone.foliage)[season==='spring'?'summer':season].map(n=>new THREE.Color(n))
  const bright=new THREE.Color(0xe4f0e8),tint=new THREE.Color()
  const petal=flower<0?null:new THREE.Color(bloom[season==='spring'?'summer':season][flower])
  for(let i=0;i<colors.count;i++){
    const r=saved[i*3],v=saved[i*3+1],b=saved[i*3+2]
    if(season==='spring'){colors.setXYZ(i,r,v,b);continue}
    const green=v>=r*1.071&&v>b*1.156
    const cherry=key==='cherry'&&r>v*1.16&&b>v*1.081
    if((tree&&!green&&!cherry)||(key==='lawn'&&v<r*.91)){
      colors.setXYZ(i,r,v,b)
      continue
    }
    if(petal&&!green&&Math.max(r,b)>.306){
      const k=Math.min(1,.71+.39*Math.max(r,v,b))
      tint.copy(petal).multiplyScalar(k)
    }else{
      const l=cherry?.27*r+.54*v+.19*b:.21*r+.72*v+.07*b
      const pos=clamp(key==='lawn'?(l-.164)*1.987:cherry?(l-.154)*2.674:2.532*Math.sqrt(l)-.251,0,1.995)
      const a=Math.floor(pos)
      tint.copy(ramp[a]).lerp(ramp[a+1],pos-a)
      if(season==='winter'&&tree){
        const top=clamp(((normals?.getY(i)??0)-.271)*1.531,0,1)
        tint.lerp(bright,top*top*(.42+.285*pos))
      }
    }
    colors.setXYZ(i,tint.r,tint.g,tint.b)
  }
  if(key==='apple')fruit(g,season,saved)
  colors.needsUpdate=true
}

/** 사과나무 외에는 첫 계절 변경 때 원본 색을 보관한다. */
export function seasons(root:THREE.Group,lawns:THREE.BufferGeometry[]){
  let current:Season='spring'
  return (next:Season)=>{
    if(current===next||!['spring','summer','autumn','winter'].includes(next))return
    root.traverse(obj=>{
      if(obj instanceof THREE.Mesh&&obj.userData.flora)recolorTree(obj.geometry,obj.userData.flora,next)
    })
    for(const geo of lawns)recolorTree(geo,'lawn',next)
    current=next
  }
}
