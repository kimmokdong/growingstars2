import type { Group } from 'three'
import { Parts, sign, type V } from './craft.ts'
import { plant } from './objects.ts'
import { HALL, HALL_BAYS, HALL_END, HALL_START, specialDoors } from './layout.ts'

const wood = 0xd19b64, oak = 0x996547, ivory = 0xfff3da, steel = 0x44636a
const books = [0x378483,0xe67850,0xefb74b,0xa2b080,0x6b94c4,0xffdaa4]
const side: V = [0, Math.PI / 2, 0]
const flat: V = [-Math.PI / 2, 0, 0]

export function classroomCorner(root: Group, p: Parts) {
  // 창가의 낮은 독서 공간. 바닥 매트의 테두리와 직조 무늬는 보행 높이 아래에 둔다.
  p.slab(0x629d90, 0x356e69, [-3.27,.005,6.91], [3.47,.01,2.94], .23, 'mat')
  p.slab(0xffdf9c, 0xe1bc7a, [-3.27,.012,6.91], [3.28,.005,2.74], .2)
  p.slab(0x83b9ab, 0x619f8a, [-3.27,.016,6.91], [3.19,.004,2.65], .18, 'mat')
  for (const s of [-1,1]) for (let i=0;i<12;i++) {
    p.box(ivory,[-3.27+s*1.405,.02,5.86+.19*i],[.104,.003,.104],[0,Math.PI/4,0])
  }
  p.box(oak,[-5.06,.18,6.9],[.64,.34,2.85],'wood')
  p.box(wood,[-5.06,.36,6.9],[.72,.07,2.85],'wood')
  for (let i=0;i<4;i++) {
    p.slab(i%2?0xe9b95f:0xffd77e,0xc4904b,[-5.04,.46,5.86+i*.694],[.67,.16,.68],.095,'mat')
    p.box(0xb87d52,[-4.73,.19,5.86+i*.694],[.03,.24,.61],'wood')
    p.box(steel,[-4.71,.22,5.86+i*.694],[.025,.04,.14])
  }
  p.slab(0xffda96,oak,[-3.38,.412,6.65],[1.25,.07,.77],.17,'wood')
  for (const x of [-3.84,-2.92]) for (const z of [6.43,6.87]) p.post(oak,[x,.2,z],.047,.4)
  for (const s of [-1,1]) {
    p.box(ivory,[-3.33+s*.132,.462,6.68],[.255,.029,.33],[0,0,s*.056])
    for (let j=0;j<5;j++) p.box(0xc7ab81,[-3.33+s*.132,.479,6.59+j*.047],[.177,.005,.01],[0,0,s*.056])
  }
  p.box(wood,[-3.95,.347,8.17],[1.24,.68,.71],'wood')
  p.box(oak,[-3.95,.47,8.17],[1.14,.52,.61])
  for(let i=0;i<12;i++) p.box(books[i%6],[-4.434+i*.088,.74,8.17],[.076,.31+.06*Math.sin(i),.42])
  // 교사용 서류 정리대와 인쇄기
  p.box(wood,[6.28,.413,-5.12],[1.65,.826,.9],'wood')
  for(let i=0;i<3;i++) for (const x of [5.88,6.68]) {
    p.box(0xe8c291,[x,.17+.25*i,-4.66],[.776,.224,.05],'wood')
    p.box(steel,[x,.217+.25*i,-4.613],[.19,.034,.052],'metal')
  }
  p.slab(ivory,oak,[6.28,.85,-5.12],[1.7,.069,.93],.035,'wood')
  for(let i=0;i<5;i++) {
    const x=5.65+i*.105
    p.box(books[i],[x,1.087,-5.22],[.095,.401,.34])
    p.box(ivory,[x,1.147,-5.045],[.069,.158,.01])
    p.post(steel,[x,.96,-5.037],.018,.012,8,[Math.PI/2,0,0])
  }
  p.slab(0xe0e7df,0xbfcac8,[6.64,1.03,-5.1],[.65,.29,.47],.04,'metal')
  p.box(steel,[6.64,1.139,-4.866],[.57,.083,.025])
  p.box(ivory,[6.64,1.121,-4.809],[.34,.009,.174])
  p.box(0x4f676c,[6.64,1.25,-5.251],[.461,.27,.063],[-.22,0,0])
  p.box(ivory,[6.64,1.304,-5.227],[.353,.29,.02],[-.22,0,0])
  sign(root,'학습 자료',[6.27,1.92,-5.63],1.18,.264,'#275e65')
  // 분리수거함
  for (let i=0;i<3;i++) {
    const x = 6.16+i*.448
    p.slab(0xe7e3d8,0xb7c8c2,[x,.312,8.14],[.412,.612,.573],.042)
    p.slab([0x508ebe,0x63ad85,0xefa948][i],steel,[x,.64,8.14],[.434,.084,.608],.048)
    p.slab(0x2c4854,steel,[x,.685,8.14],[.29,.012,.193],.041)
  }
}

export function corridorDisplays(root: Group, walls: Parts, p: Parts) {
  const x=3.45
  walls.box(0xb4cabc,[x,.257,HALL.z],[.15,.514,HALL.d],'plaster')
  for(const h of [.08,.52,.87]) walls.box(h===.52?wood:steel,[x,h,HALL.z],[.153,.067,HALL.d],'rail')
  const bay=(HALL.d-.12)/HALL_BAYS
  for(let i=0;i<=HALL_BAYS;i++){
    const z=HALL_START+.06+bay*i
    walls.box(0xe9edda,[x,.51,z],[.223,1.02,.203],'metal')
    walls.box(wood,[x,1.03,z],[.246,.066,.229],'wood')
    if(i<HALL_BAYS) for(let j=1;j<=3;j++) walls.box(steel,[x,.689,z+j*bay/4],[.045,.32,.042])
  }
  walls.box(0x90b4a7,[HALL.x,.36,HALL_END-.05],[HALL.w,.72,.105],'plaster')
  walls.box(wood,[HALL.x,.728,HALL_END-.05],[HALL.w,.059,.16],'wood')
  // 복도 갈림길에서 양방향 안내가 보이도록 바닥에 매립한다.
  for(const z of [-2.16,4.93]) {
    sign(root,'↑ 운동장    컴퓨터실 · 체육관 ↓',[.7,.015,z],3.54,.414,'#23665f','#fff9de',flat)
  }
  for(const z of [21.5,28.4]) sign(root,'↑ 교실 · 컴퓨터실     체육관 ↓',[.7,.015,z],3.54,.414,'#23665f','#fff9de',flat)
  for (const door of specialDoors) {
    sign(root,'← '+door.label,[.65,.017,door.z],1.86,.418,'#2d6275','#fff6da',flat)
  }
  // 상패장. 컵 위로 휘어진 손잡이와 명판, 유리문 레일을 따로 만든다.
  p.box(oak,[-1.94,1.07,6.88],[.1,2.07,3.13],'wood')
  for (const h of [.14,1.04,1.97]) p.box(wood,[-1.69,h,6.88],[.66,.107,3.17],'wood')
  for (const z of [5.34,6.88,8.42]) p.box(oak,[-1.69,1.035,z],[.65,1.96,.052],'wood')
  for (let i=0;i<8;i++) {
    const z=5.72+i%4*.774,h=(i<4?.192:1.094),gold=[0xe7aa33,0xbacbd2,0xecc155,0xc57e49][i%4]
    p.box(0x513d32,[-1.638,h+.07,z],[.316,.14,.325],'wood')
    p.box(0xffdb82,[-1.474,h+.074,z],[.013,.069,.2])
    p.post(gold,[-1.64,h+.269,z],.044,.29)
    p.orb(gold,[-1.64,h+.46,z],[.151,.182,.151])
    p.post(gold,[-1.64,h+.592,z],.178,.041,16)
    p.post(0xa66d29,[-1.64,h+.614,z],.151,.007,16)
    for(const s of [-1,1]) {
      p.rod(gold,[-1.64,h+.552,z+s*.155],[-1.64,h+.583,z+s*.259],.017)
      p.rod(gold,[-1.64,h+.583,z+s*.259],[-1.64,h+.4,z+s*.197],.017)
      p.rod(gold,[-1.64,h+.4,z+s*.197],[-1.64,h+.368,z+s*.087],.017)
    }
  }
  for (const h of [.226,1.131,1.9]) p.box(steel,[-1.38,h,6.88],[.039,.043,3.11],'metal')
  sign(root,'명예의 전당',[-1.89,2.358,6.88],1.98,.392,'#304d58','#ffdf91',side)
  // 우편함과 옥내 소화전
  p.box(0xbe4c38,[-1.73,.721,11.95],[.54,1.42,.674],'metal')
  p.box(0x6a3027,[-1.45,1.187,11.95],[.049,.1,.491])
  p.slab(0xfa7951,0x9a3e2f,[-1.718,1.442,11.95],[.611,.07,.759],.07)
  sign(root,'우편함',[-1.445,.944,11.95],.528,.159,'#b33c32','#f9f4e3',side)
  p.box(0xdfded0,[-1.932,.839,12.723],[.12,1.48,.69],'metal')
  p.post(0xe43822,[-1.83,1.363,12.723],.089,.101,12,[0,0,Math.PI/2])
  sign(root,'소화전',[-1.862,.958,12.723],.508,.164,'#e4e4de','#d1352c',side)
  for (const z of [9.21,10.99]) p.box(steel,[3,.21,z],[.479,.416,.063],'metal')
  for (let i=0;i<4;i++) p.box(wood,[2.79+i*.142,.445,10.1],[.126,.076,2.28],'wood')
  for(const z of [15.9,25.6,HALL_END-.6]) plant(p,3,0,z,1.73,0xc77451)
}
