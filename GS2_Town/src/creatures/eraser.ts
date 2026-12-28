import { type Build, cream, gold, paper, rubber, ease, bell } from './rig.ts'

const sugar='#fff9e2'
export const eraser:Build=(t,base)=>{
  // 첫 구역에서 함께 뛰는 두 마리는 귀와 종이 케이스 색으로 구분한다.
  const [peach,mint,sea,rose,shade,light,paperEdge,paperShade]=(t.seed&1)
    ?['#8ce5ca','#ff8965','#b33f48','#1ba899','#0c776e','#9cebd3','#ffdb92','#e35e47']
    :['#ffae98','#1cb49e','#126b72','#fa6a5a','#c8424a','#ffb69c','#a6f1bf','#119d86']
  const pack=t.joint('지우개 케이스',base,0,.303,0)
  // 고무를 감싼 종이 띠. 진한 접힘선과 안쪽의 얇은 종이가 같은 단면에서 이어진다.
  t.shell([
    [-.157,.001,.001,sea],[-.152,.246,.181,sea],[-.146,.28,.213,sea],[-.134,.296,.227,sea],
    [-.104,.301,.232,sea],[-.102,.302,.233,sugar],[-.092,.302,.234,sugar],
    [-.09,.302,.234,mint],[.056,.307,.239,mint],[.061,.308,.24,mint],
    [.063,.309,.241,paperEdge],[.085,.309,.241,paperEdge],[.088,.309,.241,paperShade],
    [.094,.307,.239,paperShade],[.098,.29,.223,'#ddfff2'],[.099,.001,.001,cream],
  ],paper,.453,24)
  t.badge(0,-.012,.24,.079)
  t.ball(sugar,[0,-.022,-.24],[.108,.046,.009],paper,.395,16,8)
  for(let j=0;j<7;j++){
    const x=(j-3)*.021
    t.link(j===1?rose:sea,[x,-.047,-.248],[x,.004,-.248],j%3===0?.006:.0035,undefined,4)
  }
  t.ball('#fff9e9',[0,-.093,-.267],[.082,.076,.078],rubber,.901)
  const head=t.joint('지우개',pack,0,.285,.032)
  t.shell([
    [-.243,.001,.001,'#f2d0af'],[-.238,.218,.18,'#f4d1aa'],[-.225,.277,.228,'#f8d8ae'],
    [-.204,.315,.251,'#feeac9'],[-.172,.338,.267,cream],[-.13,.351,.278,cream],
    [-.066,.357,.283,sugar],[.092,.357,.283,sugar],[.109,.356,.282,cream],
    [.111,.356,.282,shade],[.12,.362,.288,rose],[.139,.362,.288,rose],[.145,.357,.284,rose],
    [.148,.356,.283,peach],[.191,.353,.281,peach],[.219,.342,.267,light],
    [.244,.317,.242,light],[.258,.279,.214,light],[.264,.211,.154,light],
    [.266,.001,.001,light],
  ],rubber,.556,32)
  t.ball(cream,[0,-.086,.271],[.111,.067,.036],rubber,.863,14,8)
  t.ball('#733541',[0,-.043,.306],[.038,.024,.02],rubber,.627,12,8)
  t.ball('#ffd3b5',[-.01,-.036,.325],[.009,.005,.003],rubber,.854,8,4)
  const lips=t.joint('뻐끔 입',head,0,-.1,.306)
  t.ball('#843640',[0,0,0],[.031,.037,.01],paper,.831,12,8)
  t.ball('#ff9581',[0,-.018,.009],[.02,.011,.004],rubber,.891,8,6)
  t.ball('#fffefa',[0,.014,.012],[.02,.016,.006],paper,.421,8,6)
  const pairs=[-1,1].map(s=>{
    t.at(pack)
    for(let j=0;j<3;j++){
      const x=s*(.111+j*.039)
      t.link(j===1?gold:sugar,[x-.016,-.026,.24-j*.003],[x+.007,.002,.24-j*.003],.005,undefined,5)
    }
    t.at(head)
    t.eye(head,s,[s*.141,.003,.277],.063,'#c06539',.063,false,.056,-.001)
    t.ball('#fb9382',[s*.225,-.075,.266],[.05,.021,.008],rubber,.833,12,6,[0,s*.259,.089*s])
    for(let j=0;j<2;j++)t.ball('#fff6cc',[s*(.207+j*.022),-.073,.277-j*.004],[.006,.006,.003],rubber,.94,7,4)
    const ear=t.joint('말랑 귀',head,s*.153,.202,-.036)
    t.shell([[-.049,.001,.001,cream],[-.022,.068,.048,cream],[.043,.086,.066,cream],
      [.215,.089,.066,cream],[.269,.087,.064,cream],[.272,.09,.067,rose],[.298,.088,.066,rose],
      [.301,.081,.06,peach],[.337,.061,.043,peach],[.351,.033,.025,peach],[.354,.001,.001,peach],
    ],rubber,.68,16)
    t.ball(peach,[0,.156,.061],[.045,.113,.013],rubber,.683,12,8)
    const arm=t.joint('앞발',pack,s*.255,.015,.046)
    t.ball(cream,[s*.065,.002,.071],[.086,.083,.109],rubber,.880)
    t.ball(peach,[s*.075,-.016,.172],[.036,.027,.009],rubber,.811,10,6)
    for(let j=-1;j<=1;j++)t.ball(peach,[s*(.076+j*.026),.019-.004*Math.abs(j),.172],[.01,.012,.005],rubber,.863,8,5)
    const foot=t.joint('뒷발',base,s*.162,.087,.052)
    t.shell([[-.087,.001,.001,peach],[-.084,.086,.124,peach],[-.076,.111,.163,rose],
      [-.058,.122,.178,peach],[-.033,.124,.18,peach],[-.031,.124,.18,cream],
      [.014,.12,.172,cream],[.05,.108,.147,cream],[.081,.077,.111,cream],[.089,.001,.001,cream],
    ],rubber,.695,16)
    return {s,ear,arm,foot}
  })
  return f=>{
    const moving=f.phase==='rush',up=moving?ease(0,.203,f.p)*(1-ease(.695,.924,f.p)):0
    const land=moving?bell(f.p,1,.071):f.phase==='rest'?1-ease(0,.22,f.p):0
    const crouch=.263*f.wind+.326*land+.101*f.hit
    const hop=Math.abs(f.step)
    const scale=1-crouch+.089*up
    pack.scale.set(1+crouch*.331,scale,1+crouch*.242)
    pack.position.y=.304+.009*f.breath+.027*hop-crouch*.158+.027*up
    head.rotation.set(-.288+.159*f.wind-.108*up+.105*land,.128*f.look,.051*f.breath+.102*f.hit)
    lips.scale.y=.72+.19*f.breath+.39*up+.32*f.wind
    for(const {s,ear,arm,foot} of pairs){
      ear.rotation.set(-.144*f.breath-.667*f.wind+.326*up-.661*land,0,
        -s*(.249+.146*Math.sin(3.68*f.t+s)+.361*f.hit+.386*land))
      const lift=Math.max(0,f.step*s)
      foot.position.y=.087+.093*up+.056*lift
      foot.position.z=.052+.106*up+.071*s*f.step
      foot.rotation.x=-.42*up-.121*lift
      arm.rotation.z=s*(.842*up-.371*f.wind+.12*f.breath)
      arm.rotation.x=-.109-.228*s*f.step
    }
  }
}
