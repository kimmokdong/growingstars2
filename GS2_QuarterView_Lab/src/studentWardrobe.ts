import { Bone } from 'three'
import { Tailor, tone } from './studentShape.ts'
import { makeHead, SKIN } from './studentHead.ts'
import type { Role, Style } from './world.ts'

// 정수리 높이는 공통 1.45m, 머리 길이와 골반·관절 위치는 스타일마다 다르게 설정한다.
const body = {
  A: { head: 1.45/3, width: .322, depth: .295, hip: .503, ankle: .092, torso: .186, shoulder: .892, arm: .191, lower: .177, foot: .156 },
  B: { head: 1.45/4, width: .252, depth: .232, hip: .582, ankle: .084, torso: .158, shoulder: .993, arm: .221, lower: .195, foot: .14 },
  C: { head: 1.45/5.5, width: .181, depth: .175, hip: .666, ankle: .075, torso: .142, shoulder: 1.082, arm: .237, lower: .216, foot: .128 }
}
type Sizes = typeof body.B
const outfits: [string,string,string][] = [
  ['#ffbf00','#08bdb3','#20335d'], ['#ff6197','#ffcaea','#373760'],
  ['#f9f7ed','#2057bf','#1f2d54'], ['#56e1ad','#a3e6f7','#245470'],
  ['#a47aff','#dcb8ff','#332e55']
]
// 부하 모드에서도 주인공의 노란 후드와 청록색 가방 조합은 한눈에 구별한다.
const classColors: [string,string,string][] = [
  ['#e9512f','#08746b','#25325d'], ['#63c0ed','#feb652','#202954'],
  ['#45876b','#f79b5a','#364254'], ['#ac3a47','#96ddf3','#3d2546'],
  ['#4d69d1','#f6bf78','#192a54'], ['#ef6182','#89d1ee','#473768'],
  ['#f8df68','#4f69ab','#493464'], ['#e37abd','#60369c','#413d5a'],
  ['#3077a0','#f9f8eb','#2a4454'], ['#47d0a2','#66367a','#244657'],
  ['#5765b8','#76e8c1','#203054'], ['#f9943a','#375b96','#263561'],
  ['#773b63','#fed998','#242a4b'], ['#fef8dd','#d04866','#3e445d'],
  ['#19a59b','#224e92','#143954'], ['#f07376','#3a697a','#25344f'],
  ['#8446be','#9bdbff','#393160'], ['#38496b','#ffd44d','#35325d'],
  ['#45afec','#485296','#253953']
]
const sock = '#fffcf5', shoe = '#fffdf9', sole = '#b8cbe7'

function makeTorso(t: Tailor, spine: Bone, role: Role, size: Sizes, coat: string, bag: string, shorts: string) {
  const low = t.low
  const h = size.shoulder-size.hip, a = size.torso, b = a*.78
  const skirt = role==='pink'||role==='violet'
  const hero = role==='hero', blue=role==='blue'
  const collar = blue ? '#275dc0' : tone(coat,.72)
  const hem = tone(coat,.66)
  const piping = tone(coat,1.23)
  const m = low ? 7 : 12
  t.rows(shorts,[[-.082,a*.9,b*.85],[0,a*.988,b*.932],[.088,a*.813,b*.864]],m,.72)
  if (skirt) {
    t.rows(shorts,[[-.13,a*1.25,b*1.33],[.02,a*.92,b]],16,.84,true)
    t.rows(tone(shorts,1.85),[[-.12,a*1.24,b*1.322],[-.106,a*1.21,b*1.29]],16,.84,true)
  }
  t.rows(hem,[[.005,a*.955,b*.935],[.041,a*1.024,b*1.004]],m,.75)
  t.rows(coat,[
    [.031,a*.99,b,0,0,.86],[.064,a*1.065,b*1.064,.008],
    [h*.56,a*.941,b*.896],[h-.048,a*1.004,b*.944],[h+.014,a*.96,b*.803],
    [h+.068,a*.413,b*.54]
  ],m,t.style==='A'?.92:.81)
  t.rows(SKIN,[[h+.015,.065,.069],[1.45-size.head-size.hip+.08,.065,.064,.016]],m)
  // 두툼한 후드와 옷깃. 뒤쪽 주름은 가방 상단을 살짝 덮는다.
  if (!blue) {
    t.rows(collar,[[h-.073,a*.68,b*.582,-.094],[h-.006,a*1.127,b,-.064],[h+.035,a*1.208,b*1.126,-.038]],m)
    t.rows(coat,[[h-.012,a*1.053,b,-.08],[h+.019,a*1.209,b*1.29,-.057],[h+.061,a*1.073,b*1.07,-.04],[h+.072,a*.75,b*.76,-.026]],m)
  } else {
    t.rows(collar,[[h+.015,a*.788,b*.776],[h+.059,a*.688,b*.708]],m)
  }
  if (!low) {
    t.link(hem,[0,.03,b+.004],[0,h-.002,b-.006],.006,.009,4)
    for (const s of [-1,1]) {
      t.link(hem,[s*.045,.147,b*1.008],[s*.108,.086,b*.968],.008,.008)
      t.link('#fff7d5',[s*.04,h+.026,b*.911],[s*.055,h-.086,b*1.035],.007,.006,5)
      t.oval('#fff7d5',[s*.055,h-.093,b*1.036],[.009,.015,.01],5,3)
      if (t.style==='C') {
        t.lock(piping,[[s*a*.958,.219,.018],[s*a*.923,.116,.065],[s*.053,.078,b+.023]],[.005,.024,.006],.35,[s,.71,.7])
        t.lock(hem,[[s*.062,.051,b+.021],[s*a*.867,.082,b*.751],[s*a,.132,.027]],[.003,.011,.004],.29,[s,.41,.94])
      }
    }
  }

  for (const s of [-1,1]) {
    const edge = tone(bag,.53)
    t.link(edge,[s*a*.86,h+.022,-.111],[s*a*.84,h+.019,b*.586],.023,.023)
    t.link(edge,[s*a*.84,h+.019,b*.586],[s*a*.754,h-.106,b*.884],.023,.022)
    t.link(edge,[s*a*.754,h-.106,b*.884],[s*a*1.01,h*.463,b*.487],.022,.017)
    t.link(edge,[s*a*1.01,h*.463,b*.487],[s*a*1.031,h*.362,-b*.32],.017,.019)
    t.link(edge,[s*a*1.031,h*.362,-b*.32],[s*a*.715,h*.229,-b*1.492],.019,.021)
    if (!low) {
      t.link(bag,[s*a*.766,h-.077,b*.813],[s*a*.777,h-.119,b*.877],.025,.024)
      t.link('#25425e',[s*a*.777,h-.119,b*.877],[s*a*.801,h-.136,b*.835],.024,.024)
    }
  }
  const pack = t.joint('책가방',spine,0,h-.016,-b-.012)
  const w = hero ? .176 : .14, l = Math.min(h*.86,.346)
  const inset = tone(bag,.562)
  const zip = tone(bag,.788)
  const power = t.style==='A'?.69:.48
  t.rows(inset,[[-l,w*.688,.058],[-l+.029,w,.086],[-.054,w,.087],[-.015,w*.863,.076],[.003,w*.592,.038]],m,power)
  t.rows(bag,[[-l+.007,w*.688,.058,-.033],[-l+.036,w,.081,-.037],[-.06,w,.081,-.037],[-.024,w*.887,.074,-.034],[-.006,w*.576,.067,-.034]],m,power)
  t.rows(zip,[[-l+.022,w*.767,.04,-.095],[-l+.047,w*.904,.048,-.097],[-l*.439,w*.91,.041,-.107],[-l*.371,w*.813,.035,-.102]],m,power)
  if (!low) {
    t.rows(tone(bag,1.19),[[-l*.438,w*.918,.043,-.106],[-l*.406,w*.904,.04,-.106]],m,power)
    t.link('#ffd163',[-w*.798,-l*.439,-.14],[-w*.77,-l*.439-.036,-.163],.009,.011,5)
    t.oval(inset,[w*.988,-l*.666,-.057],[.036,.075,.059])
    t.link('#f6f8ff',[w*.988,-l*.637,-.057],[w*.988,-l*.386,-.057],.029,.027)
    t.link('#ff9756',[w*.988,-l*.399,-.057],[w*.988,-l*.34,-.057],.028,.025)
  }
  if (hero) {
    t.star('#bb6116',0,-l*.515,-.155,.133,-1)
    t.star('#ffbd00',0,-l*.498,-.161,.121,-1)
    t.star('#ffef41',0,-l*.489,-.168,.108,-1)
    t.oval('#ffffbb',[.022,-l*.43,-.19],[.016,.016,.008],5,3)
  } else if (!low) {
    t.star('#fff0c7',0,-l*.549,-.156,.051,-1)
  }
  return pack
}

function leg(t: Tailor, pelvis: Bone, size: Sizes, side: number, shorts: string, coat: string) {
  const m = t.low ? 6 : 10
  const upper = (size.hip-size.ankle)*.51+.006
  const lower = (size.hip-size.ankle)*.49+.006
  const w = size.torso*.446
  const thigh = t.joint('허벅지',pelvis,side*(w+.006))
  t.rows(SKIN,[[-upper-.026,w*.557,w*.503],[-upper,w*.759,w*.733],[-upper*.462,w*.901,w*.888]],m)
  t.rows(shorts,[[-upper*.73,w*1.15,w*1.16],[-upper*.616,w*1.265,w*1.257],[.035,w*1.085,w*1.242]],m,.794)
  if (!t.low) {
    t.rows(tone(shorts,1.38),[[-upper*.733,w*1.152,w*1.167],[-upper*.66,w*1.256,w*1.241]],m,.794)
    t.link(tone(shorts,2.34),[side*w*1.12,-.025,.016],[side*w*1.193,-upper*.684,.019],.007,.009,5)
  }
  const shin = t.joint('종아리',thigh,0,-upper)
  t.rows(SKIN,[[-lower*.758,w*.575,w*.57],[-lower*.327,w*.716,w*.742,-.006],[.004,w*.745,w*.718],[.032,w*.411,w*.394]],m)
  t.rows(sock,[[-lower,w*.657,w*.731],[-lower*.594,w*.688,w*.71]],m)
  if (!t.low) t.rows('#9da8c9',[[-lower*.657,w*.694,w*.725],[-lower*.616,w*.696,w*.721]],m)
  const foot = t.joint('운동화',shin,0,-lower)
  const length = size.foot, width = size.foot*.533, ankle = size.ankle
  const p = t.style==='A'?.92:.64
  t.rows(sole,[[-ankle,width*.928,length*.958,length*.341],[-ankle+.016,width,length,length*.35],[-ankle+.034,width,length,length*.35]],m,p)
  t.rows(shoe,[[-ankle+.029,width*1.015,length*1.011,length*.354],[-.031,width*.999,length*.982,length*.328],[-.003,width*.951,length*.855,length*.242],[.04,width*.776,length*.526,length*.008]],m,p)
  if (!t.low) {
    t.rows('#d2def1',[[.024,width*.861,length*.611,.006],[.05,width*.709,length*.496,-.004]],m,p)
    t.link(coat,[side*width,-.013,-length*.291],[side*width*.964,-.038,length*.54],.013,.007,4)
    for (let i=0;i<2;i++) {
      t.link('#bfcbdf',[-width*.572,.015-i*.014,length*(.648+i*.203)],[width*.572,.015-i*.014,length*(.648+i*.203)],.007,.007,5)
    }
  }
  return {thigh,shin,foot,upper,lower}
}

function arm(t: Tailor, torso: Bone, size: Sizes, side: number, coat: string, role: Role) {
  const length = size.arm, forearm = size.lower
  const w = size.torso*.426, m = t.low ? 6 : 9
  const upper = t.joint('소매',torso,side*(size.torso+.021),size.shoulder-size.hip-.026)
  const short = role==='blue'||role==='mint'
  t.rows(coat,[[-length*(short?.774:1.084),w*.882,w*.923],[-length*.555,w*1.105,w*1.124],[-.005,w*1.066,w*1.124],[.034,w*.871,w*.761],[.046,w*.407,w*.445]],m)
  if (short) {
    t.rows(SKIN,[[-length-.022,w*.717,w*.731],[-length*.669,w*.819,w*.822]],m)
    t.rows(role==='blue'?'#28549c':tone(coat,.72),[[-length*.801,w*.901,w*.948],[-length*.729,w*.988,w*1.005]],m)
  } else if (!t.low) {
    t.link(tone(coat,1.54),[side*w*1.058,.003,0],[side*w*1.121,-length*.56,0],.011,.013)
  }
  const lower = t.joint('팔꿈치',upper,0,-length)
  if (short) {
    t.rows(SKIN,[[-forearm,w*.598,w*.574],[-forearm*.43,w*.711,w*.72],[.015,w*.79,w*.744]],m)
  } else {
    t.rows(coat,[[-forearm+.013,w*.711,w*.71],[-forearm+.056,w*.963,w*.946],[-forearm*.422,w*1.011,w*1.038],[.022,w*.913,w*.962]],m)
    t.rows(tone(coat,.692),[[-forearm+.005,w*.72,w*.762],[-forearm+.042,w*.831,w*.797]],m)
    if (t.style==='C' && !t.low) {
      t.link(tone(coat,.67),[side*w*.957,-forearm*.712,-.006],[side*w*.561,-forearm*.632,.052],.012,.004,4)
    }
  }
  const hand = t.joint('손',lower,0,-forearm-.027)
  t.oval(SKIN,[0,0,0],[w*.774,w*1.024,w*.918],m,4)
  if (!t.low) {
    t.oval(SKIN,[-side*w*.456,-.003,w*.535],[w*.438,w*.648,w*.584],6,4)
    t.link('#e99264',[-side*w*.694,.001,.031],[-side*w*.697,-.023,.01],.004,.003,4)
  }
  return {upper,lower,hand}
}

function tools(t: Tailor, hand: Bone, role: Role) {
  const pencil = t.joint('연필',hand)
  if (role==='hero') {
    t.link('#f3750a',[0,0,-.062],[0,0,.394],.037,.037,6,true)
    t.link('#ffdc54',[0,.031,-.059],[0,.031,.392],.009,.009,5)
    t.link('#f9e1b7',[0,0,.394],[0,0,.478],.038,.012,6,true)
    t.link('#202137',[0,0,.471],[0,0,.51],.013,.001,6,true)
    t.link('#263c60',[0,0,-.097],[0,0,-.054],.036,.036,8)
    t.link('#dce7ff',[0,0,-.087],[0,0,-.066],.038,.038,8)
    t.link('#fd5a53',[0,0,-.14],[0,0,-.093],.033,.035,8)
  }
  const pencilTip = t.joint('연필심',pencil,0,0,.51)
  const rod = t.joint('낚싯대',hand)
  if (role==='hero'||role==='blue') {
    t.link('#78432c',[0,0,-.214],[0,0,.11],.029,.026,8)
    t.link('#46324a',[0,0,.106],[0,0,.659],.022,.015)
    t.link('#b8402e',[0,0,.659],[0,-.036,1.052],.016,.011)
    t.link('#35303b',[0,-.036,1.052],[0,-.118,1.329],.011,.008)
    t.link('#ffca5e',[0,0,.106],[0,0,.145],.026,.023)
    t.link('#ffca5e',[0,0,.635],[0,0,.684],.019,.019)
    t.oval('#fff6c4',[0,-.118,1.329],[.016,.016,.017],5,3)
    t.link('#222746',[-.046,-.039,-.063],[.046,-.039,-.063],.039,.039,8)
    t.link('#ffa73b',[-.051,-.039,-.063],[-.045,-.039,-.063],.028,.028,7)
  }
  const rodTip = t.joint('낚싯대 끝',rod,0,-.118,1.329)
  return {pencil,pencilTip,rod,rodTip}
}

export function makeRig(style: Style, role: Role, index: number) {
  const t = new Tailor(style,role==='extra')
  const size = body[style]
  const [coat,bag,shorts] = role==='extra' ? classColors[index%classColors.length]
    : outfits[role==='hero'?0:role==='pink'?1:role==='blue'?2:role==='mint'?3:4]
  const pelvis = t.joint('골반',undefined,0,size.hip)
  const spine = t.joint('상체',pelvis)
  const pack = makeTorso(t,spine,role,size,coat,bag,shorts)
  const head = t.joint('머리',spine,0,1.45-size.head-size.hip+(style==='A'?.009:0),.018)
  head.scale.set(size.width,size.head,size.depth)
  const { eyes,tail } = makeHead(t,head,role,index)
  const legs = [-1,1].map(s=>leg(t,pelvis,size,s,shorts,coat))
  const arms = [-1,1].map(s=>arm(t,spine,size,s,coat,role))
  const gear = tools(t,arms[0].hand,role)
  const root = t.finish()
  root.name = '학생 · ' + role + ' ' + index
  return {root,role,size,pelvis,spine,pack,head,eyes,tail,legs,arms,...gear}
}
export type Rig = ReturnType<typeof makeRig>
