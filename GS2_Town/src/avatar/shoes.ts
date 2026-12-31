import * as weave from './weave.ts'
import { CLOTH,HARD,RIB,Tailor,mixTone,tone,type XYZ } from './shape.ts'
import { lerp,piping,sat,stitch } from './fabric.ts'
import { size } from './shirt.ts'
import type { Bone } from 'three'

// 발뒤꿈치에서 앞코로 이어지는 단면마다 너비와 발등 높이를 정한다.
const sections=[
  [-.086,.004,-.023],[-.079,.042,.012],[-.061,.059,.026],[-.03,.071,.035],
  [.004,.072,.044],[.038,.072,.046],[.066,.074,.042],[.092,.074,.026],
  [.123,.073,.004],[.144,.07,-.009],[.164,.063,-.017],[.18,.048,-.022],
  [.187,.023,-.032],[.19,.0001,-.055],
]
const white='#fffef9',steel='#aec3dc',honey='#ffb32a',blue='#284a76'
export function shoes(t:Tailor,foot:Bone,id:number,side:number,dye?:string){
  const m=t.low?6:t.studio?20:12
  const high=id===1,slip=id===2
  const boot=id===3
  const upper=dye??(boot?'#ffbd31':white)
  const accent=dye?(slip?dye:tone(dye,.53)):high?'#36568f':slip?'#283b63':'#fcab29'
  const sole=slip?'#ffedd1':steel
  const a=size.ankle
  t.material=HARD
  // 반 칸 회전한 팔각 단면의 앞뒤를 맞춰 발을 들 때도 굽과 갑피 사이가 벌어지지 않게 한다.
  if(t.low)t.rows(slip?'#ffe0a1':high?'#bbd2ee':'#96b4d6',
    [[-a,.077,.148,.049,0,.85],[-a+.03,.081,.153,.049]],10,.76,false,weave.soles)
  else t.rows(sole,[[-a,.069,.132,.047,0,.873],[-a+.009,.076,.143,.049],[-a+.029,.076,.143,.049]],m,.701,false,weave.soles)
  // 신발목은 발등과 따로 접힌다. 발등은 발 관절, 깃과 자수는 종아리 관절에 고정한다.
  const y=foot.position.y
  if(boot){
    const edge=tone(upper,.54)
    if(t.low)t.rows(upper,[[-.061,.079,.15,.049],[-.027,.078,.149,.048],
      [.002,.076,.13,.037],[.049,.068,.069]],10,.805,false,weave.rubber)
    else t.rows(upper,[[-.063,.076,.142,.049],[-.028,.077,.142,.049],[.003,.074,.128,.038],[.036,.072,.084,.005],[.049,.059,.059]],m,.805,false,weave.rubber)
    if(t.studio)t.rows(edge,[[-.062,.078,.145,.049],[-.053,.078,.145,.049]],m,.703)
    t.at(foot.parent as Bone)
    if(t.low)t.rows(upper,[[y-.019,.071,.072],[y+.125,.076,.081]],m,.919,false,weave.rubber)
    else t.rows(upper,[[y-.019,.061,.06],[y+.024,.074,.076],[y+.066,.071,.072],[y+.125,.076,.081]],m,.919,false,weave.rubber)
    t.rows(edge,[[y+.119,.078,.083],[y+.141,.078,.083],[y+.142,.053,.056,0,0,.53]],m,.899,false,weave.rubber)
    if(!t.low){
      t.star(white,0,y+.082,.076,.021,1)
      if(t.studio){
        t.rows(white,[[y+.124,.079,.084],[y+.13,.079,.084]],m,.899)
        t.lock(edge,[[side*.057,y+.105,-.044],[side*.068,y+.145,-.041],[side*.063,y+.152,-.026],[side*.064,y+.136,-.019]],
          [.009,.009,.009,.008],.38,[side,0,0])
      }
    }
    t.at(foot)
    return
  }
  if(t.low) {
    t.rows(slip?accent:upper,[[-.061,.079,.149,.049],[-.033,.078,.147,.048],
      [-.009,.076,.125,.031],[slip?.024:.037,.066,.081,.004]],10,.8)
    t.at(foot.parent as Bone)
    t.rows(high?accent:slip?'#fff3d5':'#cedaea',[[y-.017,.071,.076],[y+(high?.087:.043),.067,.069]],10,.8)
    t.at(foot)
    if(!slip){
      t.surface(high?blue:'#94afcc',1,2,(u,v)=>[(.5-u)*.069,.031-v*.046,.067+v*.074])
      for(const z of [.081,.108])t.surface(white,1,1,(u,v)=>[(.5-u)*.074,.035-(z-.067+v*.008)*.62,z+v*.008])
    }
    return
  }
  t.rows(slip?'#fff7d8':white,[[-.074,.0765,.144,.049],[-.06,.077,.144,.049],[-.049,.076,.142,.049]],m,.689,false,weave.soles)
  t.rows(slip?honey:high?accent:'#d3dfed',[[-.065,.0774,.1445,.049],[-.061,.0773,.1444,.049]],m,.689)
  const bottom=-.058
  function shape(z:number){
    let i=0
    while(i<sections.length-2&&sections[i+1][0]<z)i++
    const r=sections[i],s=sections[i+1],k=sat((z-r[0])/(s[0]-r[0]))
    return [lerp(r[1],s[1],k),lerp(r[2],s[2],k)*(slip?.693:1)]
  }
  function top(x:number,z:number,off:number):XYZ{
    const [w,h]=shape(z)
    return [x,bottom+(h-bottom)*Math.pow(sat(1-(x/w)**2),.359)*sat((.19-z)/.003)+off,z]
  }
  t.material=CLOTH
  t.surface(slip?accent:upper,t.studio?16:9,sections.length-1,(u,v)=>{
    const z=sections[Math.round(v*(sections.length-1))][0],w=shape(z)[0]
    return top(-w*Math.sin((u-.5)*Math.PI),z,0)
  },0,(u,v)=>[(u-.5)*.202,sections[Math.round(v*(sections.length-1))][0],slip?weave.canvas:weave.mesh,v])
  t.material=HARD
  const heel=slip?'#375178':high?accent:'#d1e3ef'
  t.rows(heel,[[-.048,.071,.051,-.037],[-.012,.074,.058,-.033],
    [.018,.069,.064,-.023],[.033,.056,.066,-.016]],m,.763,false,weave.leather)
  t.at(foot.parent as Bone)
  if(high){
    t.rows(accent,[[y-.02,.07,.075],[y+.016,.075,.079,-.004],[y+.054,.068,.07,-.003],
      [y+.08,.066,.066,-.001],[y+.087,.061,.061,-.001]],m,.731)
    t.rows(white,[[y+.062,.069,.072,-.002],[y+.074,.068,.069,-.002]],m,.735,false,weave.leather)
    t.star(white,0,y+.032,-.087,.021,-1)
  }else{
    t.rows(slip?'#fff3d5':'#cedaea',[[y-.013,.061,.064],[y+.031,.066,.069],[y+.043,.059,.062],[y+.041,.046,.049]],m,.78,false,weave.leather)
  }
  t.at(foot)
  t.material=HARD
  t.surface(slip?'#ffcd65':accent,4,8,(u,v)=>{
    const z=lerp(-.054,.084,v)
    const [w]=shape(z)
    const y=-.027+.027*(1-v)**2-.003*Math.sin(Math.PI*v)+side*(u-.5)*lerp(.035,.012,v)
    return [side*(Math.max(w,.072)+.0036),y,z]
  })
  t.material=CLOTH
  if(!slip){
    const tongue=high?blue:'#94afcc'
    const start=high?.066:.057
    const end=.132
    t.surface(tongue,8,8,(u,v)=>top((.5-u)*(.074-.012*v),lerp(start,end,v),.004),0,weave.clothUV(weave.mesh,.07,.104))
    t.material=HARD
    for(let i=0;i<3;i++){
      const z=start+.016+i*.023
      const points=Array.from({length:t.studio?7:4},(_,j)=>{
        const v=j/(t.studio?6:3),x=(v-.5)*.078
        return top(x,z+.006*Math.sin(Math.PI*v)+(t.studio?.014*(v-.5)*(i%2?1:-1):0),.009)
      })
      piping(t,white,points,.0049,[0,1,.433],.696)
      if(t.studio)for(const s of [-1,1])t.oval(tone(tongue,.546),top(.036*s,z,.006),[.006,.004,.006],6,3)
    }
    const tongueTop=top(0,start,.006)
    t.link(honey,[-.028,tongueTop[1],start],[.028,tongueTop[1],start],.006,.006,6)
  }else{
    t.surface(mixTone(accent,'#7999c8',.219),10,5,(u,v)=>top((.5-u)*.118,lerp(.076,.107,v),.004))
    t.surface('#ffdc87',10,2,(u,v)=>top((.5-u)*.119,lerp(.075,.083,v),.005))
  }
  stitch(t,slip?'#a7c3d9':steel,-.052,.052,10,x=>top(x,.142-.014*(x/.056)**2,.0015),.0011)
}
