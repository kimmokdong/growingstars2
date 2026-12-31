import { Object3D,type Bone } from 'three'
import type { Look } from './options.ts'
import { CLOTH, HARD, METAL, Tailor, type XYZ } from './shape.ts'

const tau=Math.PI*2
const navy='#1d3856',gold='#ffbc32',cream='#fff7ce'

// 육각 연필의 양옆과 자의 앞뒷면에 공통 별 문양을 조각한다.
function mark(t:Tailor,side:number,flat:boolean,z:number,r:number){
  t.surface(cream,10,1,(u,v)=>{
    const a=tau*u,d=(Math.round(u*10)%2===0?r:r*.47)*v
    return flat?[.022-side*d*Math.sin(a),side*(.0191-.0006*v),z+d*Math.cos(a)]:
      [side*(.034-.0009*v),side*d*Math.sin(a),z+d*Math.cos(a)]
  })
}
function pencil(t:Tailor) {
  t.material=HARD
  t.link('#fb8316',[0,0,-.062],[0,0,.394],.037,.037,6,true)
  if(!t.low){
    t.link('#ffdc54',[0,.032,-.059],[0,.032,.392],.007,.007,5)
    t.material=METAL
    t.link('#217a82',[0,0,.054],[0,0,.085],.038,.038,8)
    t.link(gold,[0,0,.079],[0,0,.088],.039,.039,8)
    for(const side of [-1,1]){
      t.material=HARD
      t.surface(navy,2,5,(u,v)=>{
        const extent=v===0||v===1?.013:.032
        return [side*.03265,side*(u-.5)*extent,.114+.055*v]
      })
      mark(t,side,false,.141,.0135)
      t.surface(cream,1,1,(u,v)=>[side*.03257,side*(u-.5)*.0048,.176+.18*v])
      t.surface('#be5714',1,1,(u,v)=>[side*.03252,side*(u*.0034-.011),.176+.137*v])
    }
  }
  t.material=CLOTH
  t.link('#f9e1b7',[0,0,.394],[0,0,.478],.038,.012,6,true)
  t.link('#202137',[0,0,.471],[0,0,.51],.013,.001,6,true)
  t.material=METAL
  t.link('#263c60',[0,0,-.097],[0,0,-.054],.036,.036,8)
  t.link('#dce7ff',[0,0,-.087],[0,0,-.066],.038,.038,8)
  if(t.studio)for(const z of [-.089,-.066])t.link('#bcd0dc',[0,0,z],[0,0,z+.005],.039,.039,12)
  t.material=CLOTH
  t.link('#fd5a53',[0,0,-.14],[0,0,-.093],.033,.035,8)
}

function ruler(t:Tailor) {
  t.material=HARD
  t.link('#223e68',[0,0,-.151],[0,0,.105],.033,.033,8)
  t.link('#ffcd51',[0,0,-.15],[0,0,-.111],.038,.038,8)
  t.link('#ffbe36',[0,0,.079],[0,0,.123],.046,.048,8)
  if(t.low)t.rows('#28ccc6',[[-.017,.064,.217,.308],[.017,.064,.217,.308]],4,.108)
  else t.rows('#28ccc6',[[-.017,.056,.207,.308],[-.011,.063,.211,.306],[.012,.063,.211,.306],[.017,.057,.209,.308]],8,.108)
  t.material=METAL
  for(const s of [-1,1]){
    t.link('#167fa2',[s*.057,0,.121],[s*.057,0,.486],.018,.018,6)
    t.link('#c3fff4',[s*.048,.014,.119],[s*.048,.014,.481],.005,.005,5)
  }
  if(!t.low)for(const side of [-1,1]) {
    t.material=HARD
    for(let i=0;i<13;i++){
      const z=.152+.025*i,y=side*.01766
      t.surface(i%3===0?'#114066':'#125678',1,1,(u,v)=>[
        -.046+u*(i%3===0?.052:.029),y,z+side*(.5-v)*(i%3===0?.0067:.0043)])
    }
    t.surface('#168d9c',2,21,(u,v)=>[
      .016+.006*u+.004*Math.sin(tau*v*3),side*.0178,.152+.225*(side>0?1-v:v)])
    mark(t,side,true,.43,.018)
    t.oval('#186281',[.013,.017*side,.487],[.011,.004,.011],8,4)
    t.material=METAL
    if(t.studio)t.oval('#ffdb86',[.013,.02*side,.487],[.006,.004,.006],8,4)
  }
}

function detector(t:Tailor) {
  t.material=HARD
  t.link(navy,[0,0,-.09],[0,0,.35],.03,.019)
  t.link('#ffca52',[0,0,-.09],[0,0,-.045],.032,.032)
  t.link('#329592',[0,0,.32],[0,-.06,.45],.023,.018)
  t.rows('#ffb947',[[.016,.063,.068,.14],[.07,.068,.076,.14]],4,.35,true)
  t.surface('#173d50',1,1,(u,v)=>[(u-.5)*.096,.071,.19-v*.1])
  const bars=t.low?3:4
  for(let i=0;i<bars;i++){
    t.surface(i===bars-1?cream:'#8ef4df',1,1,(u,v)=>[(i-(bars-1)/2)*.02+(u-.5)*.012,.073,.17-v*(.02+i*.012)])
  }
  const n=t.low?8:18
  t.surface((u,v)=>v<.25?cream:v<.5?gold:'#238688',n,t.low?3:4,(u,v)=>{
    const a=tau*u,b=tau*v,r=.157+.014*Math.cos(b)
    return [Math.sin(a)*r,-.06+.014*Math.sin(b),.596+Math.cos(a)*r]
  })
}

function magnifier(t:Tailor){
  const n=t.low?8:t.studio?18:14,grip=t.studio?6:5
  t.material=HARD
  t.link('#154d50',[0,0,-.11],[0,0,.176],.033,.029,grip)
  t.link('#ffbf45',[0,0,-.09],[0,0,.095],.035,.033,grip)
  t.material=METAL
  // 유리에 묻히는 테두리 안쪽은 생략하고 앞·옆·뒷면만 잇는다.
  // 렌즈와 같은 반 칸 각도에서 시작해 팔각형인 원경에서도 틈이 없다.
  const rim=[[.149,-.006],[.187,-.014],[.187,.014],[.149,.006]]
  t.surface((_,v)=>v<.5?'#14665e':v<.9?'#31ad9c':'#ffeeac',n,3,(u,v)=>{
    const a=tau*(u+.5/n),[r,y]=rim[Math.round(v*3)]
    return [Math.sin(a)*r,y,.328+Math.cos(a)*r]
  })
  if(t.low){
    // 렌즈의 옆면은 테두리 속에 묻힌다. 같은 팔각형을 앞뒤 각각 여섯 면으로 채운다.
    for(const side of [-1,1])t.surface('#9fe8e0',3,1,(u,v)=>{
      const a=Math.PI*(.125+.75*u)
      return [-.155*Math.cos(a),side*.008,.328+side*(1-2*v)*.155*Math.sin(a)]
    })
    t.surface('#f6fffe',1,1,(u,v)=>[-.072+.052*(u+v-1),.01,.382+.019*(u-v)])
  }else{
    t.rows('#9fe8e0',[[-.008,.155,.155,.328],[.008,.155,.155,.328]],n)
    t.oval('#f6fffe',[-.072,.009,.382],[.052,.005,.019],6,3)
  }
}

function bugNet(t:Tailor) {
  t.material=CLOTH
  t.link('#a54f30',[0,0,-.113],[0,0,.174],.027,.026)
  t.link('#ffcd58',[0,0,.161],[0,0,.209],.028,.024)
  t.link('#208f90',[0,0,.204],[0,0,.624],.022,.019)
  t.link('#166568',[0,0,.607],[0,0,.661],.026,.025)
  const n=t.low?8:t.studio?18:10
  const point=(a:number,d:number):XYZ=>[Math.sin(a)*.247*(1-d*d*.743),d*.287,.876+Math.cos(a)*.247*(1-d*d*.743)]
  t.material=HARD
  t.surface((u,v)=>v>.23&&v<.367?cream:Math.round(u*n)%2?'#ffad31':'#ffd755',n,t.low?3:t.studio?8:6,(u,v)=>{
    const a=tau*u,b=tau*v,r=.247+.016*Math.cos(b)
    return [Math.sin(a)*r,.016*Math.sin(b),.876+Math.cos(a)*r]
  })
  t.material=CLOTH
  if(t.low){
    // 그물코 두 개가 한 매듭을 공유한다. 손목이 돌아가도 실의 양면이 보인다.
    const strand=(a:XYZ,b:XYZ,angle:number)=>{
      for(const side of [-1,1])t.surface('#bde9e5',1,1,(u,v)=>{
        const w=side*(u-.5)*.011
        return [a[0]+(b[0]-a[0])*v+w*Math.cos(angle),a[1]+(b[1]-a[1])*v,
          a[2]+(b[2]-a[2])*v-w*Math.sin(angle)]
      })
    }
    for(let i=0;i<n;i+=2){
      const angle=(i+.5)*tau/n,knot=point(angle,.69)
      strand(point(i*tau/n,0),knot,angle)
      strand(point((i+1)*tau/n,0),knot,angle)
      strand(knot,[0,.292,.876],angle)
    }
    return
  }
  for(let i=0;i<n;i++) {
    const a=i/n*tau,b=(i+1)/n*tau
    t.link('#bde9e5',point(a,0),point(b,.69),.004,.004,3)
    t.link('#bde9e5',point(b,.69),[0,.292,.876],.004,.003,3)
    t.link('#ecfffc',point(b,0),point(a,.69),.004,.004,3)
    t.link('#a4d8d6',point(b,.69),point(a,.69),.004,.004,3)
  }
}

export function makeTools(t:Tailor,look:Look,hand:Bone) {
  // 손목의 +Z축을 공유하되 무기 끝과 채집망의 중심은 구분한다.
  const bodyEnd=t.indexCount
  const grip=t.joint('도구 손잡이',hand)
  const finder=t.joint('보물 탐지기',grip)
  detector(t)
  const finderEnd=t.indexCount
  const weapon=t.joint(look.weapon===1?'파도 자':'혜성 연필',grip)
  if(look.weapon===1)ruler(t)
  else pencil(t)
  const weaponEnd=t.indexCount
  const net=t.joint('포충망',grip)
  bugNet(t)
  const netEnd=t.indexCount
  // 마지막 장비는 그리기 범위만으로 켜고 끌 수 있다. 손잡이와 따로 움직이는 본이 필요 없다.
  t.at(grip)
  magnifier(t)
  const tip=new Object3D()
  tip.name='도구 끝'
  tip.position.z=.51
  grip.add(tip)
  return {grip,weapon,net,finder,tip,bodyEnd,weaponEnd,finderEnd,netEnd}
}
