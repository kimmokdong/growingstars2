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

/** 1개 수형의 원본 색만 기억한다. 계절을 왕복해도 줄기·열매가 변하거나 나뭇잎의 색이 누적되지 않는다. */
export function recolorTree(g:THREE.BufferGeometry,key:string,season:Season):void{
  const colors=g.getAttribute('color'),normals=g.getAttribute('normal')
  if(!colors)return
  let saved=source.get(g)
  if(!saved){
    if(season==='spring')return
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
        tint.lerp(bright,top*top*(.19+.386*pos))
      }
    }
    colors.setXYZ(i,tint.r,tint.g,tint.b)
  }
  colors.needsUpdate=true
}

/** 기본 테마인 봄은 아무 것도 복사하지 않는다. 첫 변경 때만 색상 대상 메시를 모은다. */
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
