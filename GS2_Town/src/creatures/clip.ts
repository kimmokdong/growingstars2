import { type Build, cream, gold, metal, plastic, rubber, ease, pi, enamel } from './rig.ts'
const red='#ed4633',vermilion='#fd783b',black='#263356',steel='#c7deef',cherry='#c73436',edge='#485574'
export const clip:Build=(t,base)=>{
  const body=t.joint('집게 등딱지',base,0,.483,0)
  t.shell([
    [-.276,.001,.001,black],[-.271,.229,.196,black],[-.254,.321,.258,black],
    [-.221,.364,.279,black],[-.17,.378,.291,black],[-.134,.382,.295,black],
    [-.132,.382,.295,edge],[-.112,.388,.299,edge],[-.109,.388,.299,black],
    [-.094,.389,.3,black],[-.091,.391,.301,cherry],[-.077,.404,.312,cherry],
    [-.056,.409,.316,red],[.059,.417,.326,red],[.132,.413,.324,'#fc5e35'],
    [.211,.397,.314,vermilion],[.258,.371,.296,vermilion],[.29,.327,.263,vermilion],
    [.307,.274,.216,'#ff8c42'],[.317,.164,.141,'#ff8c42'],[.319,.001,.001,'#ff8c42'],
  ],enamel,.675,32)
  t.ball(cream,[0,-.069,.252],[.259,.121,.118],rubber,.725,20,12)
  const mouth=t.joint('집게 입',body,0,-.049,.366)
  t.ball('#722b43',[0,0,0],[.071,.035,.012],plastic,.769,14,8)
  t.ball('#f39765',[0,-.016,.011],[.044,.014,.005],plastic,.974,10,6)
  for(const s of [-1,1])t.ball('#fffef3',[.018*s,.013,.011],[.015,.013,.005],plastic,.481,8,6)
  const mark=t.joint('등딱지 별',body,0,.076,-.318)
  mark.rotation.y=pi
  t.badge(0,0,0,.117)
  for(const s of [-1,1]){
    t.tube(cream,[[s*.15,0,.006],[s*.212,0,-.005],[s*.265,0,-.022]],.007,plastic,8)
    t.tube(gold,[[s*.145,-.028,.005],[s*.183,-.028,-.003],[s*.222,-.028,-.008]],.006,plastic,8)
  }
  t.at(body)
  t.tube(steel,[[-.191,.249,-.082],[-.151,.431,-.116],[-.113,.492,-.126],
    [-.064,.504,-.127],[.064,.504,-.127],[.113,.492,-.126],[.151,.431,-.116],[.191,.249,-.082]],.025,metal,30,8)
  for(const s of [-1,1]){
    t.ball(cherry,[s*.181,.293,-.085],[.062,.028,.055],plastic,.624,12,6)
    t.hoop(gold,[s*.181,.313,-.09],.034,.033,.007,metal,12,6,[pi/2,0,0])
  }
  const legs=[-1,1].flatMap(s=>[-1,0,1].map((k,i)=>{
    const foot=t.joint('게 다리',base,s*(.348-.038*Math.abs(k)),.061,.197*k)
    t.shell([
      [.016,.054,.053,black,k*.055,s*.119],[.108,.05,.05,black,k*.022,s*.093],
      [.124,.056,.056,edge,k*.013,s*.085],[.137,.059,.058,edge,k*.009,s*.079],
      [.14,.061,.06,vermilion,k*.007,s*.076],[.168,.071,.069,vermilion,0,s*.062],
      [.19,.072,.071,vermilion,-k*.006,s*.047],[.208,.063,.069,red,-k*.011,s*.03],
      [.211,.064,.07,black,-k*.013,s*.026],[.276,.099,.079,black,-k*.037,-s*.086],
      [.308,.086,.052,black,-k*.047,-s*.134],
    ],rubber,.941,12)
    t.ball(red,[s*.118,.004,k*.059],[.082,.065,.094],rubber,.792,12,8)
    return {k,s,foot,dir:s*(i%2?-1:1)}
  }))
  const claws=[-1,1].map(s=>{
    t.at(body)
    t.eye(body,s,[s*.142,.132,.316],.071,'#34aacc',.26,true,.121,-.014)
    t.ball('#fffba6',[s*.256,.024,.296],[.039,.018,.009],rubber,.824,10,6,[0,.323*s,.114*s])
    t.ball(cream,[s*.295,.045,.281],[.01,.01,.008],rubber,.98,8,6)
    const arm=t.joint('집게 팔',body,s*.331,.024,.06)
    t.material=rubber
    t.link(black,[0,0,0],[s*.161,.084,.149],.088,.063,10)
    t.ball(gold,[s*.139,.073,.131],[.09,.091,.089],metal,.868,12,8)
    const claw=t.joint('문구 집게',arm,s*.197,.109,.223)
    t.shell([
      [-.177,.001,.001,black],[-.164,.112,.127,black],[-.123,.14,.163,black],
      [-.101,.147,.177,black],[-.099,.147,.177,red],[-.083,.151,.185,red],
      [.081,.151,.185,red],[.098,.147,.177,red],[.101,.147,.177,cherry],
      [.114,.141,.173,cherry],[.134,.134,.168,black],[.157,.118,.15,black],
      [.17,.099,.122,black],[.173,.001,.001,black],
    ],enamel,.563,16)
    t.tube(steel,[[-.082,.103,-.052],[-.092,.243,-.106],[-.054,.286,-.126],[.054,.286,-.126],
      [.092,.243,-.106],[.082,.103,-.052]],.017,metal,24,7)
    const nut=t.joint('집게 고정 핀',claw,s*.145,0,.071)
    nut.rotation.y=s*pi/2
    t.ball(black,[0,0,0],[.061,.061,.016],rubber,.96,14,8)
    t.hoop(gold,[0,0,.012],.042,.042,.01,metal,18,6)
    t.ball(gold,[0,0,.014],[.041,.041,.011],metal,.96,12,6)
    t.link(cherry,[-.019,-.018,.025],[.019,.018,.025],.004,undefined,6)
    const jaws=[-1,1].map(d=>{
      const jaw=t.joint('집게 턱',claw,0,d*.067,.081)
      t.ball(d>0?red:vermilion,[0,d*.016,.124],[.133,.067,.17],enamel,.548,16,10)
      t.ball(black,[0,-d*.037,.218],[.134,.025,.068],rubber,.476,12,8)
      t.ball(cream,[0,-d*.051,.264],[.107,.01,.017],plastic,.45,12,6)
      t.ball(d>0?vermilion:red,[0,d*.08,.169],[.067,.005,.019],plastic,.59,10,6)
      return {jaw,d}
    })
    return {arm,claw,jaws,s}
  })
  return f=>{
    const snap=f.phase==='rush'?ease(.779,.893,f.p):f.phase==='rest'?1-ease(0,.264,f.p):0
    const sprint=f.phase==='rush'?ease(.037,.202,f.p)*(1-ease(.739,.885,f.p)):0
    body.position.y=.483+.019*f.breath-.081*f.wind-.036*sprint
    body.rotation.x=-.174+.089*f.wind+.199*sprint+.085*snap
    body.rotation.z=.048*f.step-.061*f.hit
    mouth.scale.y=.849+.236*f.breath+.446*f.wind+.156*sprint-.269*snap
    for(const {k,s,foot,dir} of legs){
      const beat=dir*(f.step+sprint*Math.sin(f.t*32))
      foot.position.y=.061+.07*Math.max(0,beat)
      foot.position.z=.197*k+.083*beat
      foot.position.x=s*(.348-.038*Math.abs(k)+.023*beat)
    }
    for(const {arm,claw,jaws,s} of claws){
      const yaw=.154+.426*f.wind-.46*sprint-.779*snap
      arm.rotation.set(-.127-.479*f.wind-.154*sprint+.209*snap,s*yaw,s*(.114*f.breath+.027*snap))
      claw.rotation.z=s*(.224+.196*f.wind+.146*f.step-.263*snap)
      for(const {jaw,d} of jaws)jaw.rotation.x=-d*(.224+.091*f.breath+.333*f.wind+.271*sprint)*(1-snap)
    }
  }
}
