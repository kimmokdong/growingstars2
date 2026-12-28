import {fishBook} from './species'
import {makeFish} from './fish'
import {makeRod,makeFloat} from './tackle'
export const riverAssets=[...fishBook.map(f=>({
 id:'fish-'+f.id,name:f.name,group:'소리천 물고기',notes:f.note+' 게임용 모델이며 실제 어종 분포 자료와 무관합니다.',source:'그로잉스타즈 2 · 자체 제작',
 create(){
   const {root,swim,dispose}=makeFish(f)
   swim(.84,.073)
   root.userData={module:'src/river/fish.ts',pivot:'배 아래 수직점',collision:'체험 연출 전용',attachment:'입·옆지느러미·꼬리',
     license:'프로젝트 자체 제작 형상 및 질감',usage:'낚시 중 관찰과 방류',lod:'한 묶음의 표면과 지느러미 · 관찰 시점에만 생성',assetDispose:dispose}
   return root
 }
})),...['rod','float'].map((tool,i)=>({
  id:'river-'+tool,name:i?'꼬마 등대 찌':'갈대빛 낚싯대',group:'낚시 도구',
  notes:i?'입질에 맞춰 잠기는 빨간 찌입니다.':'여섯 마디가 휘고 왼손을 따라 릴이 돌아갑니다.',
  source:'그로잉스타즈 2 · 자체 제작',
  create(){
   const root=i?makeFloat():makeRod().root
   root.userData={module:'src/river/tackle.ts',pivot:i?'수면 접점':'손바닥 중심',collision:'체험 중 전용',attachment:i?'낚싯줄':'도구 손잡이와 릴',
      license:'프로젝트 자체 제작 형상 및 질감',usage:'소리천 체험 낚시',lod:'체험 중에만 생성'}
   return root
  }
}))]
