import { type Build, type V, cream, gold, night, metal, plastic, rubber, pi, tau, lerp, ease, paper, enamel } from './rig.ts'
const mint='#5cca8b',lime='#cef080',pine='#19775f',dark='#254d57',citrus='#ff902e',fern='#239573'
export const ruler:Build=(t,base)=>{
  const pivot=t.joint('회전 중심',base)
  const body=t.joint('도마뱀',pivot,0,.368,.018)
  t.shell([
    [-.213,.001,.001,pine],[-.2,.111,.19,pine],[-.167,.181,.292,fern],
    [-.125,.218,.364,pine],[-.052,.251,.413,pine],[.011,.255,.427,pine],
    [.014,.255,.427,fern],[.036,.252,.421,fern],[.038,.252,.42,mint],
    [.11,.229,.379,mint],[.186,.172,.287,'#77d686'],[.232,.085,.166,mint],
    [.243,.001,.001,mint],
  ],rubber,.932,24)
  t.ball(lime,[0,-.036,.284],[.176,.162,.172],rubber,.939,16,10)
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const y=.082+.029*(i%2),z=-.154+.088*i
      const x=.252*Math.sqrt(1-((y-.011)/.247)**2-(z/.453)**2)
      t.ball(i%2?pine:lime,[s*x,y,z],[.025,.019,.026],rubber,.833,8,6)
    }
  }
  const feet=[-1,1].flatMap(s=>[-1,1].map(k=>{
    const leg=t.joint('다리',pivot,s*.25,.09,k*.201)
    t.shell([
      [.005,.054,.054,pine,.019,s*.052],[.063,.068,.071,pine,.008,s*.041],
      [.125,.079,.081,pine,-k*.032,s*.038],[.131,.081,.082,fern,-k*.037,s*.037],
      [.162,.085,.086,fern,-k*.042,s*.033],[.168,.085,.087,pine,-k*.043,s*.031],
      [.209,.091,.093,pine,-k*.041,s*.012],[.261,.093,.097,pine,-k*.029,-s*.038],
      [.307,.088,.089,pine,-k*.02,-s*.076],[.334,.043,.043,pine,-k*.014,-s*.099],
    ],rubber,.942,12)
    t.ball(mint,[s*.051,-.018,.04],[.126,.072,.144],rubber,.765,12,8)
    for(let j=-1;j<=1;j++){
      const x=s*.055+j*.066,z=.139-Math.abs(j)*.021
      t.ball(lime,[x,-.043,z],[.041,.043,.073],rubber,.801,10,6,[0,j*.281,0])
    }
    return {s,k,leg}
  }))
  const head=t.joint('눈금 도마뱀',body,0,.292,.311)
  t.shell([
    [-.229,.001,.001,'#90b968',.081],[-.218,.142,.134,'#a7ce68',.081],
    [-.168,.231,.2,lime,.063],[-.11,.301,.242,lime,.041],[-.098,.314,.251,lime,.034],
    [-.096,.315,.253,fern,.032],[-.037,.348,.266,mint,.012],[.024,.36,.279,mint],
    [.104,.347,.268,mint],[.169,.311,.245,mint],[.218,.246,.197,mint],
    [.251,.164,.135,'#79d995'],[.265,.081,.07,mint],[.269,.001,.001,mint],
  ],rubber,.847,24)
  const snout=t.joint('도마뱀 입',head,0,-.066,.187)
  t.ball(lime,[0,0,0],[.314,.145,.191],rubber,.79,24,12)
  const smile:V[]=[]
  for(let i=-4;i<=4;i++){
    const q=i/4
    smile.push([q*.175,-.055+.031*q*q,.186-.012*q*q])
  }
  t.tube(dark,smile,.008,plastic,16,6)
  for(const s of [-1,1]){
    t.at(snout)
    t.ball(pine,[s*.062,.043,.185],[.016,.012,.008],plastic,.92,8,6)
    t.ball(citrus,[s*.229,.024,.139],[.03,.022,.011],rubber,.898,10,6,[0,s*.531,0])
    t.at(head)
    const turret=t.joint('도마뱀 눈',head,s*.189,.131,.113)
    t.shell([
      [-.16,.001,.001,pine],[-.125,.095,.086,pine],[-.071,.148,.14,pine,.019],
      [.002,.161,.154,pine,.019],[.056,.157,.147,fern,.018],
      [.112,.128,.118,fern,.017],[.149,.087,.08,fern,.011],
      [.163,.041,.039,fern,.012],[.167,.001,.001,fern,.01],
    ],rubber,.942,20)
    t.eye(turret,s,[.006*s,.009,.161],.088,'#e89626',0,true,.088)
    const brow=t.joint('눈금 눈썹',turret,.013*s,.141,.118)
    t.ball(dark,[0,0,0],[.086,.017,.019],rubber,.715,12,6)
    t.features.push(f=>{
      turret.rotation.y=f.look*.082
      brow.rotation.z=s*(.133+.369*f.wind+.242*f.rush-.305*f.rest)
      brow.rotation.y=s*.082
      brow.position.y=.141-.02*f.wind
      brow.position.z=.12+.023*f.wind+.009*f.rush
    })
    t.at(head)
    for(let j=0;j<3;j++)t.ball(j===1?pine:lime,[s*(.349-.011*j),.025+j*.037,-.029-j*.042],
      [.012,.015,.019],rubber,.809,8,6)
  }
  for(let j=0;j<3;j++)t.ball(j===1?citrus:gold,[0,.246-j*.047,-.081-j*.089],
    [.041,.111-j*.009,.081],rubber,.764,12,8,[.409,0,0])
  const reel=t.joint('줄자 꼬리',pivot,0,.523,-.421)
  const caseSide=t.joint('줄자 케이스',reel)
  caseSide.rotation.z=pi/2
  t.shell([
    [-.19,.001,.001,dark],[-.189,.198,.198,dark],[-.183,.238,.238,pine],
    [-.165,.256,.256,pine],[-.163,.257,.257,gold],[-.154,.265,.265,gold],
    [-.151,.266,.266,dark],[-.121,.278,.278,dark],[-.086,.283,.283,dark],
    [-.057,.283,.283,dark],[-.055,.284,.284,citrus],[-.049,.285,.285,gold],
    [.049,.285,.285,gold],[.055,.284,.284,citrus],[.057,.283,.283,dark],[.086,.283,.283,dark],
    [.121,.278,.278,dark],[.151,.266,.266,dark],[.154,.265,.265,gold],[.163,.257,.257,gold],
    [.165,.256,.256,pine],[.183,.238,.238,pine],[.189,.198,.198,dark],[.19,.001,.001,dark],
  ],rubber,.851,24)
  for(const s of [-1,1]){
    const panel=t.joint('줄자 감개',reel,s*.189,0,0)
    panel.rotation.y=s*pi/2
    t.ball(fern,[0,0,0],[.211,.211,.017],enamel,.988,20,8)
    t.hoop(cream,[0,0,.011],.195,.195,.01,paper,24)
    t.hoop(dark,[0,0,.014],.15,.15,.009,rubber,24)
    t.material=paper
    for(let j=0;j<16;j++){
      const a=tau*j/16,x=Math.cos(a),y=Math.sin(a),r=j%4?.167:.157
      t.link(j%4?cream:gold,[x*r,y*r,.017],[x*.179,y*.179,.017],.004,undefined,4)
    }
    const dial=t.joint('되감기 회전판',panel)
    const spiral:V[]=[]
    for(let i=0;i<=32;i++){
      const a=i*.315,r=.031+.0032*i
      spiral.push([Math.cos(a)*r,s*Math.sin(a)*r,.022])
    }
    t.tube(gold,spiral,.008,plastic,36,6)
    t.badge(0,0,.026,.079)
    t.features.push(f=>{
      dial.rotation.z=f.phase==='rush'?s*tau*ease(.259,.925,f.p):s*.046*f.step
    })
  }
  t.at(reel)
  t.ball(dark,[0,.006,-.269],[.139,.046,.029],rubber,.452,12,8)
  const tape=t.joint('뽑힌 줄자',reel,0,0,-.234)
  t.ball(gold,[0,0,-.56],[.102,.016,.56],plastic,.201,16,8)
  const marks=t.joint('줄자 눈금',tape)
  t.material=paper
  for(let j=0;j<22;j++){
    const z=-.066-j*.046
    t.link(j%5?night:'#af3940',[-.091,.016,z],[j%5?-.009:.056,.016,z],j%5?.004:.006,undefined,4)
  }
  const tip=t.joint('줄자 끝',reel)
  t.ball('#8491a4',[0,-.023,0],[.115,.059,.019],metal,.432,12,8)
  t.ball('#cfdee1',[0,.021,.038],[.105,.012,.054],metal,.377,12,8)
  for(const s of [-1,1])t.ball(dark,[s*.056,.033,.049],[.014,.006,.015],metal,.971,8,6)
  return f=>{
    const q=f.p,r=f.phase==='rush'
    const spin=r?(q<.45?lerp(.829,1.992,ease(0,.45,q)):q<.8?lerp(1.992,4.29,(q-.45)/.35):lerp(4.29,tau,ease(.8,1,q))):.829*f.wind
    const extend=r?ease(.282,.449,q)*(1-ease(.802,.979,q)):0
    pivot.rotation.y=spin
    body.position.y=.368+.015*f.breath-.049*f.wind
    head.rotation.set(-.183+.04*f.breath+.108*f.wind,.135*f.look-.281*f.wind,.064*f.step)
    snout.scale.y=1+.131*f.wind+.058*f.breath
    reel.rotation.x=.046*f.breath*(1-f.rush)
    tape.scale.z=.103+.897*extend
    tip.position.z=-.234-1.12*tape.scale.z
    marks.scale.y=.33+.67*ease(.13,.33,extend)
    for(const {leg,s,k} of feet){
      leg.position.y=.09+.083*Math.max(0,s*k*f.step)
      leg.position.z=k*.201+s*k*.077*f.step
    }
  }
}
