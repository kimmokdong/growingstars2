import { createGallery,displays } from './index.ts'
import { cases,labels,exhibits,collect,type Exhibit } from './layout.ts'
import { release } from '../school/craft.ts'
import type { Item } from '../data'

const source='그로잉스타즈 2 · 자체 제작'
const group='우리 반 작은 전시관'
const license='프로젝트 자체 제작 형상 및 질감'
const rows:Exhibit[]=[
  ...['battle','arena1','arena2','arena3','arena4','arena5'].map((arena,ts)=>({item:'battle' as const,ts,arena})),
  ...['silver','sunny','loach','koi'].map((fish,ts)=>({item:'fish' as const,ts,fish})),
  {item:'life',variant:'butterfly-0',ts:0},{item:'life',variant:'stag-0',ts:1},
  ...Array.from({length:13},(_,ts)=>({item:'quest' as const,ts})),
]
const specs:Record<Item,[string,string,string]>={
  fish:['aquarium','유리 수조와 수초, 낚시에서 만나는 물고기 네 종류입니다.','수면 아래 네 높이의 타원 경로'],
  life:['garden','곤충 온실에 들꽃, 기록 수첩, 확대경을 함께 놓았습니다.','친구가 공유한 채집 표본을 전시하는 받침대'],
  battle:['shelf','두 단 진열장에 도전 장소별 학용품 모형 여섯 개를 놓습니다.','6개의 원형 받침대'],
  explore:['photos','교실 사진을 저장하지 않은 빈 틀입니다. 공개한 풍경은 네 장씩 바뀝니다.','가로 2칸 · 세로 2칸 사진 벽'],
  quest:['quest','공책 코스와 접이식 자의 축소 모형입니다. 공유한 완주 배지를 24개까지 모읍니다.','오른쪽 표찰의 24개 금속 홈'],
}
export const galleryAssets=[
  {id:'gallery-room',name:group,group,source,notes:'천창 빛이 드는 작은 전시실입니다. 견본에는 학생의 실제 전시 자료를 사용하지 않습니다.',
    create(){
      const scene=createGallery(rows)
      scene.tick(.08,scene.entry)
      const root=scene.root
      root.userData={module:'src/gallery/index.ts',pivot:'실내 마루 중심',collision:'9.72 × 8.28m · 전시대 면과 출입구',
        usage:'학급 공동 전시',license,attachment:'5개 관람 지점과 출구',lod:'공개한 종류당 모형 하나씩 · 퇴장 시 해제',assetDispose:scene.dispose}
      return root
    }},
  ...exhibits.map(id=>{
    const [part,notes,attachment]=specs[id]
    return {id:'gallery-'+id,name:labels[id],group,source,notes,create(){
      const display=displays[id](),root=display.root
      const {w,d}=cases[id]
      display.update(collect(rows));display.tick?.(.76,true)
      root.name=labels[id];root.updateMatrixWorld(true)
      let live=true
      root.userData={module:'src/gallery/'+part+'.ts',pivot:'바닥 중심 · 정면 +Z',
        collision:w.toFixed(2)+' × '+d.toFixed(2)+'m 사각형',attachment,usage:group,license,
        lod:'정적 가구 병합 · 공유 분류별 교체',assetDispose:()=>{
          if(!live)return
          live=false;display.dispose?.();release(root)
        }}
      return root
    }}
  }),
]
