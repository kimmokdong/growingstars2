import * as THREE from 'three'
import { TownArt } from './art'
import { getData } from './map'
import { Walking } from './walk'
import { entranceSample, makeBuildings } from './buildings'
import { natureSample, type Flora } from './foliage'
import { padSample, playSample, type PlayItem } from './play'
import { bench, fence, gate, goal, lamp } from './street'

export type TownAsset = {
  id:string
  name:string
  group:string
  source:string
  notes:string
  create:()=>THREE.Object3D|Promise<THREE.Object3D>
}

type Builder=(art:TownArt)=>void|Promise<void>
const local='그로잉스타즈 2 · 자체 제작'
const osm='© OpenStreetMap contributors · ODbL'
const dog='dogfooter · kArchive 3D Models'
const quality='미확인 치수·색·방향은 게임용으로 재구성'
const center='지면 중앙 / Y 위 / +Z 앞 / m'

function item(id:string,name:string,group:string,source:string,notes:string,collision:string,build:Builder):TownAsset {
  const key='town-'+id
  return {
    id:key,name,group,source,notes:notes+' · '+collision,
    async create(){
      const data=await getData()
      const art=new TownArt(data,new Walking(data),true)
      try{
        if(document.fonts&&['건축','거리 시설'].includes(group))await document.fonts.load('64px Jua','운정초등학교')
        await build(art)
        art.bake()
        const box=new THREE.Box3().setFromObject(art.root)
        if(box.isEmpty())throw Error(name+'에 표시할 메시가 없습니다.')
        const x=(box.min.x+box.max.x)/2,z=(box.min.z+box.max.z)/2
        art.root.position.set(-x,-box.min.y,-z)
        const root=new THREE.Group()
        root.name=name
        root.add(art.root)
        root.userData={
          id:key,source,pivot:center,collision,attachment:'지면',module:'src/town/catalog.ts',
          lod:source.startsWith(dog)?'경량 GLB와 근거리 인스턴싱':'구역별 표면 병합, 시야 밖 생략',
          assetDispose:()=>art.dispose()
        }
        root.updateMatrixWorld(true)
        return root
      } catch(e) {
        art.dispose()
        throw e
      }
    }
  }
}

const flora:[Flora,string,string,string][]=[
  ['oak','활엽 큰나무','수관별 원래 크기를 살려 뾰족한 잎 끝을 다듬음','줄기 원형'],
  ['birch','자작나무','밝은 줄기와 잎 사이에 가벼운 속수관을 추가','줄기 원형'],
  ['apple','사과나무','원본 열매와 가지를 유지하고 잎 끝을 완화','줄기 원형'],
  ['sapling','어린 활엽수','가늘고 가벼운 수형을 산책로 사이에 배치','줄기 원형'],
  ['slate','납작한 판석','화단과 풀밭 경계의 평평한 돌','큰 돌만 원형'],
  ['granite','둥근 화강암','산책로 옆 둥근 바윗돌','큰 돌만 원형'],
  ['river','매끈한 조약돌','돌 모양의 이름이며 현재 동네에 물길을 만들지 않음','큰 돌만 원형'],
  ['split','갈라진 바위','낮은 바위 무리','큰 돌만 원형'],
  ['cherry','봄꽃나무','활엽 큰나무를 꽃빛으로 변형한 계절형','줄기 원형'],
  ['bush','정원 관목','둥근 잎 뭉치와 햇빛을 받는 윗잎','큰 관목만 원형'],
  ['low','낮은 관목','화단과 창가의 낮은 관목','통과'],
  ['grass','짧은 잔디','넓은 끝이 둥글게 이어지는 낮은 잔디','통과'],
  ['ferns','풀 무더기','보행로 어귀에 쓰는 키가 큰 풀','통과'],
  ['white','하얀 들꽃','작은 꽃 여섯 송이와 줄기','통과'],
  ['pink','살구빛 들꽃','현관 앞 화단의 포인트 색','통과'],
  ['lemon','노란 들꽃','산책길 풀밭의 밝은 색','통과'],
  ['lilac','보라 들꽃','수목 아래 그늘의 보라색 꽃','통과']
]
const play:[PlayItem,string,string,string][]=[
  ['sandSlide','운동장 미끄럼틀','P0 · 계단과 낮은 활강면','계단·발판·활강면'],
  ['arch','무지개 오름대','P0 · 둥근 가로대','다각형'],
  ['tower','작은 조합놀이대','P1 · 줄무늬 지붕과 미끄럼틀','계단·발판·활강면'],
  ['rockerDuck','오리 흔들기구','P1 · 코일과 발 받침','원형'],
  ['rockerRabbit','토끼 흔들기구','P1 · 코일과 손잡이','원형'],
  ['rockerBear','곰 흔들기구','P2 · 동물형 좌석','원형'],
  ['swing','두 자리 그네','P2·P3·P4 · 상단 회전축을 가진 두 좌석','양쪽 다리와 좌석'],
  ['aerial','하늘길 매달림 장치','P2 · 공중놀이기구의 실제 외형 미확인','기둥·발판·손잡이 위치'],
  ['combo','쌍둥이 조합놀이대','P3 · 두 지붕에 이어진 구름다리','계단·다리·발판·활강면'],
  ['pyramid','그물 오름대','P4 · 사선 그물과 중앙 기둥','원형']
]
const buildings:[string,string,number[],string][]=[
  ['school','운정초 교사동',[642080883],'실제 외곽을 유지하고 높이와 창 배치를 추정'],
  ['middle','운정중 교사동',[1025150432,1025150433,1025150434],'4층 두 동과 지상층이 빈 연결동'],
  ['705','한빛마을 705동',[642080927],'12층·35m 외곽 전체 보존'],
  ['707','한빛마을 707동',[642080920],'25층·71m 외곽 전체 보존'],
  ['708','한빛마을 708동',[642080919],'25층·71m 외곽 전체 보존'],
  ['716','한빛마을 716동',[642080915],'16층·46m 외곽 전체 보존'],
  ['shops-west','동서대로 낮은 상가',[1272953323],'건물 외곽은 원본, 높이와 상호·차양은 창작'],
  ['shops-corner','모퉁이 상가',[1365550349],'도로 쪽 입면, 높이와 상호는 창작']
]
const padInfo=[
  ['모래 놀이터','112㎡ · 모래, 미끄럼틀, 오르기'],
  ['두 친구 놀이터','200.1㎡ · 흔들기구 2개와 조합놀이대'],
  ['하늘길 놀이터','696.25㎡ · 흔들기구 4개, 그네, 조합놀이대, 공중놀이기구'],
  ['바람 놀이터','696.67㎡ · 그네, 조합놀이대, 넓은 여백'],
  ['오름 놀이터','489.49㎡ · 흔들기구 2개, 그네, 조합놀이대, 오르기']
]

function paving(art:TownArt,kind:'slab'|'brick'|'cross'|'rubber'|'sand'){
  const p=art.brush(0,0,'bare')
  if(kind==='cross'){
    // 300m 구역 안에 확인된 횡단보도는 없다. 이 견본은 본편 자동 배치 대상에서 제외한다.
    p.box(0,-.097,0,6.6,.194,6.3,0x6e777b)
    art.brush(0,0,'road').floor(0,.003,0,6.6,6.3,0x909da6)
    for(const side of [-1,1]){
      const z=side*3.891
      p.box(0,-.026,z,6.6,.332,1.48,0xab9f90)
      art.brush(0,0,'tile').floor(0,.142,z,6.6,1.48,0xe1ddce)
      for(const x of [-1,-.5,0,.5,1]){
        p.box(x,.158,side*3.491,.49,.035,.482,0xecbd55)
        for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)p.post(x+.124*i,side*3.491+j*.124,.173,.014,.033,0xf9d361,6)
      }
    }
    for(let j=-3;j<=3;j++)p.floor(0,.005,j*.863,3.78,.42,0xfffaed)
    return
  }
  const size=kind==='slab'||kind==='brick'?2.8:3.2
  p.box(0,-.118,0,4.2,.235,size,0xa39785)
  const key=kind==='slab'?'tile':kind
  art.brush(0,0,key).floor(0,.003,0,4.2,size,kind==='rubber'?0x78bfad:kind==='sand'?0xf6dca9:0xeee2c9)
  for(const side of [-1,1])for(let j=0;j<4;j++)p.box(-1.575+j*1.05,.016,side*(size/2-.073),1.037,.059,.144,0xdac8ac)
}

export const townAssets:TownAsset[]=[
  ...flora.map(([key,title,desc,collision],i)=>item(key,title,'조경',
    i<9?dog+' · gs2-'+(key==='cherry'?'oak':key)+'.glb':local,desc,collision,art=>natureSample(art,key))),
  item('school-entry','학교 현관','건축',local,'교명판·캐노피·유리문과 낮은 단','기둥과 화분',entranceSample),
  item('school-gate','운정초 교문','거리 시설',local,'회차부에 맞춘 가상 정문','기둥·문짝·교명석',gate),
  item('fence','교정 담장','거리 시설',local,'벽돌 받침과 철제 난간','폭 28cm 선분',art=>fence(art,[-2.75,0],[2.75,0],true)),
  item('bench','나무 벤치','거리 시설',local,'야외의 네 줄 나무 좌판과 금속 다리','좌판 외곽',art=>bench(art,0,0)),
  item('lamp','육각 가로등','거리 시설',local,'산책로 옆 작은 금속 등','기둥 원형',art=>lamp(art,0,0)),
  item('goal','축구 골대','거리 시설',local,'운동장 흰색 골대와 격자 그물','골망 외곽',art=>goal(art,1)),
  ...buildings.map(([id,title,ids,desc])=>item(id,title,'건축',osm,desc,'실제 외곽',art=>makeBuildings(art,ids))),
  ...play.map(([id,title,desc,collision])=>item(id,title,'놀이기구',local,desc,collision,art=>playSample(art,id))),
  ...padInfo.map(([title,detail],i)=>item('set-p'+i,'P'+i+' '+title,'놀이터 구성','동봉 시설 등록 자료 · 자체 제작',
    detail+' · '+quality,'기구별 충돌',art=>padSample(art,art.data.pads.find(p=>p.id==='P'+i)!))),
  item('paver','학교 보도와 경계석','거리 시설',local,'밝은 바닥 타일','보행면',art=>paving(art,'slab')),
  item('walk','단지 보행로','거리 시설',local,'엇갈림 무늬 벽돌','보행면',art=>paving(art,'brick')),
  item('sand','모래 바닥','거리 시설',local,'운동장과 P0의 모래','보행면',art=>paving(art,'sand')),
  item('rubber','탄성 바닥','거리 시설',local,'P1~P4의 포설형 바닥재','보행면',art=>paving(art,'rubber')),
  item('crossing','횡단보도 확장 견본','거리 시설',local,'본편 미배치 · 실측 도형 확인 시에만 적용','차도·보도 분리용',art=>paving(art,'cross'))
]
