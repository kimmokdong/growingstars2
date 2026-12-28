import { Brush, TAU, cos, sin, random, type V } from './gardenMesh.ts'

const leaves = {
  A: [0x498845,0x70ad46,0x85bf50,0xa0cd52,0xc1df67,0xcee96c],
  B: [0x286e2b,0x509325,0x75a929,0x93bb29,0xadce31,0xc3de40],
  C: [0x245b48,0x367956,0x518c51,0x7ead56,0xaac567,0xd2d87d],
}
const blossom=[0x914d5d,0xc96277,0xe18692,0xf7a59a,0xffc5b1,0xffd8c1]

export function grass(b:Brush,x:number,z:number,s:number,seed:number){
  const rng=random(seed)
  const light=b.style==='A' ? [0x66a947,0x95c340,0xbeda49] :
    b.style==='B' ? [0x518d29,0x79ac2e,0xa0c938] : [0x477e46,0x659b54,0xa8b954]
  const n=b.style==='A'?5:9
  for(let j=0;j<n;j++){
    const a=TAU*(j/n+rng()*.06), h=s*(.176+rng()*.144)
    const w=s*(.072+rng()*.106)
    const pos:V=[x+cos(a)*w*.53,-.014,z+sin(a)*w*.53]
    if(b.style==='A'){
      b.ball(pos[0],h*.34,pos[2],s*.048,h*.68,s*.051,light[j%3],'petal',-a,-.56)
    }else{
      b.blade(pos,a,h,w,s*(b.style==='B' ? .049 : .023),light[(j+1)%3])
    }
  }
  if(b.style==='C') for(let j=0;j<3;j++){
    const dx=(rng()-.5)*.5, dz=(rng()-.5)*.5
    b.leaf([x+dx,.002,z+dz],TAU*rng(),.034,.06,.024,0xcce588,.11)
  }
}

export function cattails(b:Brush,x:number,z:number,s:number,seed:number,spikes=true){
  const rng=random(seed)
  const greens=b.style==='C' ? [0x3b7357,0x668b4d,0x93b443,0xbecd5f] :
    [0x478421,0x689c24,0x94bf2a,0xb4d436]
  for(let j=0;j<15;j++){
    const a=TAU*(j/15+rng()*.08), w=.065+s*.25*rng()
    const foot:V=[x+cos(a)*.158*s,-.13,z+sin(a)*.158*s]
    const height=.17+s*(.364+.37*rng()-.43*w)
    b.blade(foot,a,height,w*s,.061*s,greens[j%4])
  }
  if(!spikes) return
  for(let j=0;j<3;j++){
    const dx=(j-1)*.14*s, dz=(rng()-.5)*.24*s
    const tip:V=[x+dx*1.38,(j===1?.69:.48+rng()*.14)*s,z+dz*1.6]
    b.stem([x+dx*.8,-.15,z+dz],tip,.021*s,.011*s,0x8cac29,4)
    b.ball(...tip,.049*s,.134*s,.049*s,b.style==='C' ? 0xca9343 : 0xf4be3d,
      b.style==='A'?'marble':'pebble',0,-dx,.31)
  }
}

export function daisy(b:Brush,x:number,z:number,s:number,seed:number,petal=0xfffbe6){
  const rng=random(seed)
  const h=(.17+rng()*.095)*s
  const c:V=[x+.025*s,h,z+.015*s]
  b.stem([x,-.02,z],c,.013*s,.009*s,0x568d31,4)
  for(let j=0;j<3;j++){
    const a=rng()*.54+j*2.02
    b.leaf([x,h*.22,z],a,s*(.045+rng()*.045),.13*s,.038*s,j%2?0x498b39:0x78a92f)
  }
  const n=b.style==='A'?5:b.style==='B'?6:7
  for(let j=0;j<n;j++){
    const a=TAU*j/n+seed*.34
    const l=(.066+.011*rng())*s
    const y=h+.002-.018*(cos(a)+sin(a))*s
    if(b.style!=='C'){
      b.ball(c[0]+l*cos(a),y,c[2]+l*sin(a),l*.82,.022*s,.044*s,petal,
        b.style==='A'?'petal':'jewel',-a,.10-.2*cos(a),.025)
    }else{
      b.leaf(c,a,.003-.031*(cos(a)+sin(a))*s,l*1.84,.034*s,petal,-.043,.9)
    }
  }
  b.ball(c[0]+.005,h+.022*s,c[2]+.008,.046*s,.035*s,.046*s,0xffac15,'jewel')
}

export function shrub(b:Brush,x:number,z:number,s:number,seed:number,special=false) {
  const rng=random(seed)
  const palette=leaves[b.style]
  const hero=special
  const shape=b.style==='B'?'pebble':b.style==='A'?'marble':'crown'
  const count=b.style==='C'?8:6
  for(let j=0;j<count;j++){
    const a=j*TAU/count+.1
    const rad=(.25+rng()*.12)*s
    const y=rad*.70
    const px=x+cos(a)*s*.275, pz=z+sin(a)*s*.275
    const hex=palette[1+j%3]
    b.ball(px,y,pz,rad,rad*(.9+rng()*.22),rad,hex,shape,rng()*TAU,rng()*.7,.38)
  }
  b.ball(x,.37*s,z,.41*s,.355*s,.45*s,hero?palette[2]:palette[3],shape,.42,.18,.35)
  const countLeaves=b.style==='C'?34:hero?10:4
  for(let i=0;i<countLeaves;i++){
    const a=i*2.39996
    const r=rng()*.48
    const at:V=[x+cos(a)*r*s,(.62-r*.63+rng()*.09)*s,z+sin(a)*r*s]
    const light=palette[2+i%4]
    if(b.style==='A'){
      b.ball(...at,.15*s,.034*s,.078*s,light,'petal',-a,.45,.18)
    }else b.leaf(at,a,(.06+rng()*.11)*s,.15*s,.069*s,light,.17)
  }
}

// 가지와 뿌리의 위치는 공통으로 두고 수관 밀도, 표면과 잎 뭉치를 바꾼다.
export function tree(b:Brush,x:number,z:number,s:number,seed:number,petals:boolean,far=false){
  const rng=random(seed)
  const style=b.style
  const palette=petals?blossom:leaves[style]
  const bark=style==='A'?0x935738:style==='B'?0x834730:0x694237
  const a0=seed*.78
  const side=style==='C' ? .26 : .069
  const trunk:V=[x+side*cos(a0)*s,1.06*s,z+side*sin(a0)*s]
  const base:V=[x,-.03,z]
  const ankle:V=[x+side*.2*cos(a0)*s,.35*s,z+side*.2*sin(a0)*s]
  b.stem(base,ankle,.241*s,.164*s,bark,8)
  b.stem(ankle,trunk,.164*s,.129*s,bark,8)
  for(let j=0;j<4;j++){
    const a=a0+TAU*j/4
    const toe:V=[x+cos(a)*.335*s,-.04,z+sin(a)*.335*s]
    b.stem(ankle,toe,.091*s,.047*s,bark,5)
  }
  if(style!=='C'){
    const shape=style==='A'?(far?'marble':'round'):'pebble'
    const n=style==='A'?5:6
    b.ball(trunk[0],1.57*s,trunk[2],.89*s,.66*s,.93*s,palette[1],shape,.73,.24,.25)
    for(let j=0;j<n;j++){
      const a=TAU*j/n+a0
      const r=(.57+rng()*.25)*s
      const node:V=[trunk[0]+cos(a)*r,(1.51+rng()*.41)*s,trunk[2]+sin(a)*r]
      if(j%2===0)b.stem(trunk,node,.102*s,.044*s,bark)
      const w=(.59+rng()*.18)*s
      b.ball(...node,w,w*(.82+rng()*.22),w*.94,palette[1+j%3],shape,rng()*TAU,rng()*.41,.34)
    }
    for(let j=0;j<3;j++){
      const a=a0+j*TAU/3
      const w=(.61+rng()*.24)*s
      b.ball(trunk[0]+cos(a)*.41*s,2.1*s,trunk[2]+sin(a)*.41*s,w,w*.87,w,
        palette[j+2],shape,rng()*TAU,rng()*.32,.33)
    }
    b.ball(trunk[0],2.44*s,trunk[2],.68*s,.59*s,.71*s,palette[4],shape,a0,.3,.33)
    if(style==='A'&&!far){
      for(const sign of [-1,1]){
        b.ball(trunk[0]+sign*.15*s,3.01*s,trunk[2]-sign*.06*s,
          .24*s,.081*s,.116*s,palette[sign>0 ? 3:5],'marble',.38,sign*.52)
      }
    }
    return
  }
  // C안은 기울어진 가지를 노출하고, 얇은 잎 다발로 햇빛이 통하는 틈을 만든다.
  for(let j=0;j<7;j++){
    const a=a0+j*2.39996
    const dist=j===6?.2:.76+rng()*.31
    const via:V=[trunk[0]+cos(a-.24)*dist*s*.59,(1.12+j*.14)*s,trunk[2]+sin(a-.24)*dist*s*.59]
    const tip:V=[trunk[0]+cos(a)*dist*s,(1.54+j*.17+rng()*.21)*s,trunk[2]+sin(a)*dist*s]
    b.stem(trunk,via,s*(j===6?.122:.081),.054*s,bark,6)
    b.stem(via,tip,.055*s,.02*s,bark,5)
    const w=(.49+rng()*.19)*s
    const layer=1+Math.floor(j*.45)
    b.ball(...tip,w*1.12,w*.47,w*.90,palette[layer],'crown',a-.6,.11,.49)
    const count=far ? 6 : 13
    for(let k=0;k<count;k++){
      const th=k*2.39996+a
      const radius=Math.sqrt(k/count)*.95
      const away=w*radius
      const q:V=[tip[0]+cos(th)*away,tip[1]+w*(.45-.36*radius*radius),tip[2]+sin(th)*away]
      const i=Math.min(layer+Math.floor(rng()*1.54),4)
      const amt=(.265+rng()*.24)*s
      const rise=(rng()*.12+.065-.17*radius)*s
      b.leaf(q,th-.36,rise,amt,.089*s,palette[i+1],.13,.70)
      if(!far)b.leaf(q,th+.39,rise*.83,amt*.88,.076*s,palette[i],.13,.76)
    }
  }
}
