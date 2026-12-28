import { makeCreature,creatureNames,type Kind } from './index.ts'

const labels:Record<Kind,[string,string,string]>={
  eraser:['긴 귀와 종이 케이스를 지닌 토끼예요. 몸을 낮췄다가 높이 뛰어올라요.','착지 원형','양 귀 · 뒷발'],
  ink:['잉크병을 등에 지고 물방울을 세 발씩 쏘는 달팽이예요.','전방 잉크 방울','잉크 입 · 유리병'],
  ruler:['등 뒤 줄자를 길게 뽑아 꼬리로 넓은 부채꼴을 그려요.','꼬리 부채꼴','줄자 감개 · 줄자 끝'],
  clip:['강철 고리가 달린 두 집게를 벌리고 재빠르게 달려와요.','연속 돌진과 양쪽 집게','금속 고리 · 집게 턱'],
  owl:['금테 안경을 쓴 서가의 주인이 책 날개로 종이 돌풍을 만들어요.','전방 종이 돌풍','책등 · 양쪽 책 날개'],
}

export const creatureAssets=(Object.keys(labels) as Kind[]).map(kind=>{
  const [notes,collision,attachment]=labels[kind]
  return {
    id:'creature-'+kind,name:creatureNames[kind],group:kind==='owl'?'미니 보스':'학용품 방해꾼',notes,
    source:'그로잉스타즈 2 · 자체 제작',
    create(){
      const actor=makeCreature(kind)
      const root=actor.root
      actor.pose({time:.211,phase:'watch',progress:0,hit:0,speed:0})
      root.updateMatrixWorld(true)
      root.userData={module:'src/creatures/'+kind+'.ts',pivot:'발밑 중심',collision,attachment,
        license:'프로젝트 자체 제작 형상 및 질감',usage:'동네 전투',lod:'한 관절 메시 · 전투 구역에서만 생성',
        assetDispose:actor.dispose}
      return root
    }
  }
})
