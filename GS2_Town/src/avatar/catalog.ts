import type { Object3D } from 'three'
import { createAvatar } from './model.ts'
import { cards, defaultLook, ensembles, idle, labels, presets, type Look, type Part, type Pose } from './options.ts'
import { chair } from './set.ts'

type Asset={
  id:string
  name:string
  group:string
  source:string
  notes:string
  create:()=>Object3D|Promise<Object3D>
}

// 목록을 불러오는 시점에는 메시나 WebGL 자원을 만들지 않는다. 모든 견본은 본편의
// 관절·옷본·얼굴과 같은 구현을 쓰고, 동작은 비교하기 좋은 한 프레임으로 고정한다.
export const avatarAssets:Asset[]=[]
function add(id:string,name:string,group:string,file:string,notes:string,look:Look,pose:Partial<Pose>={},rear=false){
  avatarAssets.push({
    id:'av-'+id,name,group:'학생 · '+group,source:'src/avatar/'+file+'.ts',
    notes:notes+' · 4등신 공통 리그 · 발밑 원점 · 정면 +Z · 게임 내 이동 충돌은 본체 공용',
    create(){
      const model=createAvatar(look,{studio:true})
      const {root}=model
      model.pose({...idle,...pose})
      root.name=name
      if(rear)root.rotation.y=Math.PI
      const seat=pose.action==='sit'?chair():null
      if(seat)root.add(seat)
      root.updateMatrixWorld(true)
      let removed=false
      root.userData.assetDispose=()=>{
        if(removed)return
        removed=true
        seat?.geometry.dispose()
        seat?.material.dispose()
        model.dispose()
      }
      return root
    }
  })
}

const base=defaultLook()
const parts:[Part,string,string,string][]=[
  ['face','얼굴','face','정면의 광대·볼과 옆에서 턱 밑부터 목덜미까지 이어지는 곡면'],
  ['eyes','눈매','face','각막 위 눈동자와 눈꺼풀'],
  ['brows','눈썹','face','표정에 따라 함께 움직이는 눈썹'],
  ['nose','코','face','옆으로 돌려 콧대와 코끝 확인'],
  ['mouth','입매','face','정면의 입꼬리와 입술선'],
  ['hair','헤어','hair','가르마에서 내려오는 결, 귀 앞의 잔머리와 목덜미 끝선'],
  ['top','상의','shirt','소매와 팔꿈치, 상체 관절 · 가방 제외'],
  ['bottom','하의','wardrobe','허리와 양쪽 다리 관절'],
  ['shoes','신발','shoes','양발 운동화 관절 · 지면에 닿는 밑창'],
  ['bag','가방','bag','책가방 관절 · 후면으로 돌려 전시'],
  ['weapon','무기','tools','오른손 도구 손잡이 · 끝점 0.51m'],
]
for(const [i,title] of presets.entries())
  add('preset-'+i,title,'완성 예시','options','편집기 완성 예시와 같은 조합',defaultLook(i))
for(const [part,group,file,notes] of parts){
  for(const [i,name] of cards[part].entries()){
    // 벗기와 보관은 상태 전환이며 독립된 모델이 아니다.
    if(part==='bag'&&i===3||part==='weapon'&&i===2)continue
    const look={...base,[part]:i}
    if(part==='top')Object.assign(look,{bag:3},ensembles[i])
    const source=part==='top'&&i>=4?(i>=6?'costumes':'excursion'):file
    add(part+'-'+i,name,group,source,labels[part]+' · '+notes,look,{armed:part==='weapon'},part==='bag')
  }
}
for(const [expression,name] of [
  ['neutral','편안한 표정'],['smile','미소'],['focus','집중'],['joy','활짝 웃음'],
] as const)add('expression-'+expression,name,'표정','face','눈·눈썹·입이 함께 움직이는 표정',base,{expression})

const actions:[string,string,Partial<Pose>][]=[
  ['idle','대기',{time:.41}],
  ['walk','걷기',{action:'walk',phase:.064,move:1}],
  ['run','달리기',{action:'run',phase:.861,move:1}],
  ['sit','의자에 앉기',{action:'sit',time:.24}],
  ['gather','포충망 채집',{action:'gather',phase:.371}],
  ['attack','연필 베기',{action:'attack',phase:.296}],
  ['return','연필 되치기',{action:'attack',phase:.487,combo:1}],
  ['dodge','옆으로 회피',{action:'dodge',phase:.437,armed:true}],
  ['skill','회전 비법',{action:'skill',phase:.514}],
  ['hurt','피격',{action:'hurt',phase:.451}],
  ['happy','기쁨의 점프',{action:'happy',phase:.427}],
  ['tool','도구 사용 자세',{action:'tool',phase:.44}],
]
for(const [id,name,pose] of actions){
  const notes=id==='sit'?'좌판 0.42m 검수 의자 포함 · 가방은 등받이 고리에 부착':
    id==='gather'?'오른손에 포충망 장착 · 끝점은 망의 중심':
    id==='tool'?'모험 도구 부착용 손 뻗기 · 빈손 소켓 확인':
    '본편 동작을 한 자세로 고정'
  add('pose-'+id,name,'동작','model',notes,base,pose)
}
