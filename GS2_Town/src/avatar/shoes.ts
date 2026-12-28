import { CLOTH,HARD,RIB,Tailor,mixTone,tone,type XYZ } from './shape.ts'
import { lerp,piping,sat,stitch } from './fabric.ts'
import { size } from './shirt.ts'

// 발뒤꿈치에서 앞코로 이어지는 단면마다 너비와 발등 높이를 정한다.
const sections=[
  [-.086,.004,-.023],[-.079,.042,.012],[-.061,.059,.026],[-.03,.071,.035],
  [.004,.072,.044],[.038,.072,.046],[.066,.074,.042],[.092,.074,.026],
  [.123,.073,.004],[.144,.07,-.009],[.164,.063,-.017],[.18,.048,-.022],
  [.187,.023,-.032],[.19,.002,-.049],
]
const white='#fffef9',steel='#aec3dc',honey='#ffb32a',blue='#284a76'
export function shoes(t:Tailor,id:number,side:number,dye?:string){
  const m=t.low?6:t.studio?24:12
  const high=id===1,slip=id===2
  const boot=id===3
  const upper=dye??(boot?'#ffbd31':white)
  const accent=dye?(slip?dye:tone(dye,.53)):high?'#36568f':slip?'#283b63':'#fcab29'
  const sole=slip?'#ffedd1':steel
  const a=size.ankle
  t.material=HARD
  t.rows(sole,[[-a,.069,.134,.047,0,.873],[-a+.009,.076,.143,.049],[-a+.029,.076,.143,.049]],m,.701)
  if(boot){
    t.rows(upper,[[-.062,.076,.142,.049],[-.025,.077,.142,.049],[.009,.072,.119,.029],[.038,.069,.078,0],[.133,.074,.08,-.003]],m,.84)
    t.rows(tone(upper,.57),[[.12,.076,.082,-.003],[.141,.076,.083,-.003],[.14,.051,.069,-.003]],m)
    if(!t.low)t.star(white,0,.071,.08,.022,1)
    return
  }
  if(t.low) {
    t.rows(slip?accent:upper,[[-.061,.076,.142,.049],[-.026,.074,.139,.042],[.025,.064,.074,.002]],m,.638)
    if(high)t.rows(accent,[[-.036,.077,.081],[.079,.061,.064]],m)
    return
  }
  t.rows(slip?'#fff7d8':white,[[-.074,.0765,.144,.049],[-.06,.077,.144,.049],[-.049,.076,.142,.049]],m,.689)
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
    return [x,bottom+(h-bottom)*Math.pow(sat(1-(x/w)**2),.359)+off,z]
  }
  t.material=CLOTH
  t.surface(slip?accent:upper,t.studio?16:9,sections.length-1,(u,v)=>{
    const z=sections[Math.round(v*(sections.length-1))][0],w=shape(z)[0]
    return top(-w*Math.sin((u-.5)*Math.PI),z,0)
  })
  t.material=HARD
  const heel=slip?'#375178':high?accent:'#d1e3ef'
  t.rows(heel,[[-.048,.071,.051,-.037],[-.012,.074,.058,-.033],
    [.018,.069,.064,-.023],[.033,.056,.066,-.016]],m,.763)
  if(high){
    t.rows(accent,[[-.021,.076,.086,-.006],[.016,.075,.079,-.009],[.054,.068,.07,-.003],
      [.08,.066,.063,-.001],[.087,.057,.054,-.001]],m,.731)
    t.rows(white,[[.062,.069,.069,-.002],[.074,.068,.067,-.002]],m,.787)
  }else{
    t.material=RIB
    t.rows(slip?'#fff3d5':'#cedaea',[[.009,.064,.071],[.031,.066,.069],[.041,.056,.062],[.039,.046,.049]],m,.78)
  }
  t.material=HARD
  t.surface(slip?'#ffcd65':accent,4,8,(u,v)=>{
    const z=lerp(-.054,.084,v)
    const [w]=shape(z)
    const y=-.027+.027*(1-v)**2-.003*Math.sin(Math.PI*v)+side*(u-.5)*lerp(.035,.012,v)
    return [side*(Math.max(w,.072)+.0036),y,z]
  })
  if(high)t.star(white,0,.032,-.087,.021,-1)
  t.material=CLOTH
  if(!slip){
    const tongue=high?blue:'#94afcc'
    const start=high?.066:.057
    const end=.132
    t.surface(tongue,8,8,(u,v)=>top((.5-u)*(.074-.012*v),lerp(start,end,v),.004))
    t.material=HARD
    for(let i=0;i<3;i++){
      const z=start+.016+i*.023
      const points=Array.from({length:t.studio?7:4},(_,j)=>{
        const v=j/(t.studio?6:3),x=(v-.5)*.078
        return top(x,z+.006*Math.sin(Math.PI*v),.009)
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
