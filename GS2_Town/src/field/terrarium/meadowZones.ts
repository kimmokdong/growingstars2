import type {Zone} from './ecology.ts'
import type {MeadowCard} from './meadowTypes.ts'
import {barkCards} from './meadowBark.ts'
import {grassCards} from './meadowGrass.ts'
import {atlasCards} from './meadowAtlas.ts'
import {meadowLife} from './meadowLife.ts'
import {additions} from './meadowNew.ts'

// 기증함의 세 자리는 채집 순서와 일치한다. 개체 기록과 표본 ID는 서로 분리한다.
export const groveCards:MeadowCard[]=[
 {id:'ff-e658ed42',name:'배추흰나비',latin:'Pieris rapae',sizeMm:42,measure:'날개 편 길이',
  habitat:'밭 주변과 학교 화단',fact:'흰 앞날개 끝에 검은 무늬가 있어요. 꽃에 앉아서 긴 입을 풀어 꿀을 빨아요.',
  source:'https://www.butterfliesandmoths.org/species/Pieris-rapae',
  example:false,kind:'butterfly',move:'nectar',pace:1,beat:5.5,action:'꽃꿀 놓기',active:'꽃에 내려앉는 중'},
 {id:'ff-11056cd4',name:'메뚜기',latin:'Oxya japonica',sizeMm:34,measure:'몸길이',
  habitat:'논둑과 벼가 자라는 논',fact:'앞가슴 양옆을 따라 갈색 줄이 이어져요. 벼 같은 식물의 잎을 갉아 먹고 논둑의 흙 속에 알을 낳아요.',
  source:'https://genebank.rda.go.kr/PB/st/cyberView.bo?species_id=ZE1AA0005&viewMenuList=2',
  example:true,kind:'hopper',move:'jump',pace:1,beat:0,action:'풀잎 놓기',active:'뒷다리를 펴고 점프'},
 {id:'ff-e821b058',name:'사슴벌레',latin:'Lucanus maculifemoratus',sizeMm:52,measure:'큰턱 포함 길이',
  habitat:'산지의 참나무 숲',fact:'수컷의 큰턱 안쪽에 톱니가 있어요. 나무에 흐르는 진은 부드러운 입으로 핥아요.',
  source:'https://encykorea.aks.ac.kr/Article/E0075027',
  example:false,kind:'beetle',move:'climb',pace:1,beat:0,action:'수액 놓기',active:'나무껍질을 타는 중'}
]

const familiar:MeadowCard[]=[
 {id:'ff-27c5c17d',name:'장수풍뎅이',latin:'Trypoxylus dichotomus',sizeMm:74,measure:'수컷 뿔 포함 길이',
  habitat:'한여름 참나무 숲',fact:'머리의 긴 뿔이 여러 갈래로 갈라져요. 해가 지면 나무의 진을 찾아 움직여요.',
  source:'https://encykorea.aks.ac.kr/Article/E0075030',
  example:false,kind:'beetle',move:'climb',pace:.56,beat:0,action:'나무 오르기',active:'뿔을 앞세워 나무껍질을 짚고 오르는 중'},
 {id:'ff-242c1dd3',name:'꿀벌',latin:'Apis mellifera',sizeMm:13,measure:'일벌 몸길이',
  habitat:'꽃이 핀 초지와 과수원',fact:'서양꿀벌 일벌은 꽃에서 얻은 꽃가루를 뒷다리의 바구니처럼 생긴 곳에 모아요.',
  source:'https://biokids.umich.edu/critters/Apis_mellifera/',
  example:true,kind:'bee',move:'nectar',pace:1.32,beat:9.4,action:'꽃으로 부르기',active:'꽃 가운데로 날아가 내려앉는 중'},
 {id:'ff-9b46e546',name:'칠성무당벌레',latin:'Coccinella septempunctata',sizeMm:7,measure:'몸길이',
  habitat:'진딧물이 모이는 텃밭',fact:'양쪽 딱지날개에 점이 세 개씩, 가운데 경계에 하나가 더 있어요. 진딧물을 잡아먹어요.',
  source:'https://www.wildlifetrusts.org/wildlife-explorer/invertebrates/beetles/7-spot-ladybird',
  example:true,kind:'beetle',move:'trail',pace:.91,beat:0,action:'잎사귀 살피기',active:'진딧물을 찾아 잎 가장자리를 살피는 중'}
]

const library=new Map([...familiar,...barkCards,...grassCards,...atlasCards,...additions].map(c=>[c.id,c]))
const exhibits:[string,string,boolean?][]=[
 ['햇살 꽃밭','4119ac29 20a41658 dcd767af'],
 ['꽃을 찾는 벌','242c1dd3 83a27b2b 420c247c'],
 ['텃밭의 작은 이웃','9b46e546 24e49a42'],
 ['풀숲의 위장술','3630fcff eccb69c4 d5b278d3'],
 ['한여름 숲길','a2b49d21 188f61a1 6f651650'],
 ['연못 위와 아래','64e742a4 95c3db9b 42541e22 b8b1543c'],
 ['수초 틈의 사냥꾼','fadf83bb 3f386921 aa71ef89'],
 ['밤의 풍뎅이 숲','27c5c17d 94294868 7b2b1df0',true],
 ['하늘소의 더듬이','07215be5 c682154a f2d648e6'],
 ['햇빛에 빛나는 날개','e6cf4080 83be3dfb 92d86ba2'],
 ['낙엽 밑의 보행자','b13a625c 19b10fb1 a9bffd4e'],
 ['참나무의 큰턱','b4edbf44 3a983905 70592e28'],
 ['숲 가장자리의 빛깔','ed5b0587 2671fc15 f40560b6'],
 ['꽃과 잎의 줄무늬','215c74ff 59fa1690 15790094'],
 ['흙과 낙엽 사이','b6bdf2f7 c21d4ecd 21dfbdeb'],
 ['매복하는 사마귀','8b3a11d9 orchid-mantis']
]
export const meadowZones:Zone[]=exhibits.map(([name,ids,night])=>{
 const cards=ids.split(' ').map(key=>{
  const entry=library.get('ff-'+key)??library.get(key)
  if(!entry)throw Error('연결되지 않은 곤충 표본 '+key)
  return entry
 })
 return {id:'meadow-'+cards[0].id,name,cards,night,build:(scene,seed)=>meadowLife(scene,cards,seed)}
})
