import type {BioCard,Zone} from './ecology.ts'
import {swimmers} from './oceanMotion.ts'
import {originals} from './fishTraits.ts'
import {reefGarden} from './oceanReef.ts'
import {fishWaters} from './fishWaters.ts'

// 하나의 실제 크기 예시와 관찰용 확대 모형을 구분한다. 체장은 꼬리지느러미를 제외한다.
const card=(id:string,name:string,latin:string,sizeMm:number,habitat:string,fact:string,source:string,action:string,measure='몸길이'):BioCard=>
  ({id,name,latin,sizeMm,habitat,fact,source,action,measure,example:['horse','clown','piranha'].includes(id)})
const mbris='https://www.mbris.kr/pub/marine/tsearch/tsearchDetail.do?spcTxnId='
const fishBase='https://www.fws.gov/sites/default/files/documents/'
const aks='https://encykorea.aks.ac.kr/Article/'

function zone(id:string,name:string,cards:BioCard[]):Zone{
  for(const c of cards)if(!originals[c.id])throw Error('연결되지 않은 물고기 '+c.name)
  if(id==='stream')return {id,name,cards}
  return {id,name,cards,build(scene,seed){
    reefGarden(scene,id,seed)
    const ids=cards.map(c=>c.id)
    // 도감 대표 개체 이외의 작은 물고기는 같은 종의 군영을 이룬다.
    for(const key of ['guppy','neon']){
      if(ids.includes(key))for(let i=0;i<(key==='guppy'?2:5);i++)ids.push(key)
    }
    const life=swimmers(scene,ids,seed)
    // 무리 뒤쪽의 개체를 눌러도 그 개체를 따라가며 같은 도감에 기록한다.
    for(let i=cards.length;i<ids.length;i++)life.actors[i].root.userData.member=ids.indexOf(ids[i])
    return life
  }}
}

export const oceanZones:Zone[]=[
  zone('stream','소리천',[
    card('koi','잉어','Cyprinus carpio',460,'느린 강과 연못','입 양옆으로 짧고 긴 수염이 한 쌍씩 있어요. 큰 비늘과 수염을 살펴보세요.','https://www.ontario.ca/page/common-carp','바닥 탐색'),
    card('sunny','붕어','Carassius auratus',220,'수초가 우거진 잔잔한 물가','옆으로 납작하고 꼬리자루가 넓어요. 잉어와 달리 입에 수염이 없어요.',aks+'E0025063','풀숲 탐색'),
    card('silver','피라미','Zacco platypus',140,'맑은 하천의 여울','무리를 지어 방향을 바꿔요. 옆구리의 가로무늬와 넓은 뒷지느러미를 찾아보세요.',aks+'E0060471','무리 이동'),
    card('loach','미꾸리','Misgurnus anguillicaudatus',150,'얕은 물의 진흙 바닥','입 주변의 수염 다섯 쌍을 움직여 바닥에 묻힌 먹이를 찾아요.','https://www.iucngisd.org/gisd/speciesname/Misgurnus%2Banguillicaudatus','모래 탐색')
  ]),
  zone('wetland','연못과 물풀',[
    card('betta','베타','Betta splendens',60,'동남아시아의 잔잔한 습지','공기 중의 산소도 받아들이는 미로 기관이 있어요. 긴 지느러미는 관상 품종의 특징이에요.','https://www.seriouslyfish.com/species/betta-splendens','공기 마시기'),
    card('catfish','메기','Silurus asotus',300,'느린 강의 바위와 나무 그늘','납작한 머리와 긴 수염을 지녔어요. 낮에는 숨어 쉬다가 주로 밤에 먹이를 찾아요.',aks+'E0018120','그늘 탐색')
  ]),
  zone('ornamental','물빛 정원',[
    card('goldfish','금붕어','Carassius auratus',150,'정원 연못 · 붕어의 관상 품종','사람들이 붕어에서 다양한 색과 모양을 길러 냈어요. 소리천 붕어와 몸 색깔을 비교해 보세요.','https://www.busan.go.kr/fisheries/frstudy03','꼬리 펼치기'),
    card('guppy','구피','Poecilia reticulata',30,'남아메리카의 따뜻한 하천','수컷은 몸집이 작고 꼬리에 다양한 무늬가 나타나요. 몸을 굽혀 꼬리색을 드러내요.',fishBase+'Ecological-Risk-Screening-Summary-Guppy.pdf#page=7','구애 동작','수컷 체장(꼬리 제외)'),
  ]),
  zone('amazon','열대 강의 그늘',[
    card('neon','네온테트라','Paracheirodon innesi',35,'남아메리카의 그늘진 물길','눈에서 꼬리까지 이어지는 푸른 줄이 각도에 따라 반짝여요. 붉은 줄은 몸 중간부터 시작해요.','https://fish.mongabay.com/species/Paracheirodon_innesi.html','무리 이동'),
    card('piranha','피라냐','Serrasalmus rhombeus',250,'남아메리카의 깊은 강과 여울','검정피라냐는 몸이 옆으로 납작하고 아래턱이 튼튼해요. 깊은 물속이나 여울 근처에서 먹이를 찾아요.','https://www.seriouslyfish.com/species/serrasalmus-rhombeus/','짧은 돌진')
  ]),
  zone('reef','산호초와 연안',[
    card('clown','흰동가리','Amphiprion ocellaris',80,'인도·태평양의 말미잘 주변','주황색 몸에 흰 띠가 세 줄 나 있어요. 말미잘의 촉수 사이를 오가며 몸을 숨겨요.','https://www.aquariumofpacific.org/onlinelearningcenter/species/clown_anemonefish','말미잘로'),
    card('tang','블루탱','Paracanthurus hepatus',250,'인도·태평양의 산호초','몸 옆 검은 무늬는 팔레트처럼 생겼어요. 꼬리는 노랗고 산호 가지 사이에 숨어요.','https://australian.museum/learn/animals/fishes/blue-tang-paracanthurus-hepatus/','산호로'),
    card('horse','해마','Hippocampus haema',85,'얕은 연안의 모자반 숲','꼬리로 해조류를 붙잡고 몸을 세워요. 가느다란 주둥이로 작은 먹이를 빨아들여요.',mbris+'270000008323','해초에 다가가기','표준 체장'),
    card('puffer','복어(복섬)','Takifugu niphobles',130,'동아시아의 얕은 연안','복섬은 몸이 달걀처럼 둥근 작은 복어예요. 등 쪽의 흰 점과 꼬리지느러미 끝의 노란빛을 찾아보세요.',mbris+'270000017540','몸 부풀리기','전체 길이')
  ]),
  zone('offshore','산호 바다와 큰 물결',[
    card('ray','가오리','Hemitrygon akajei',450,'우리나라 연안의 모래와 펄 바닥','노랑가오리는 넓은 가슴지느러미 가장자리를 물결처럼 움직여요. 눈은 등 쪽에, 입은 배 쪽에 있어요.',mbris+'270000021613','가슴지느러미 펼치기','몸통 너비'),
    card('shark','고래상어','Rhincodon typus',8000,'따뜻한 연안과 먼바다','넓은 입으로 물을 들이마시며 작은 먹이를 걸러요. 흰 점과 줄무늬의 배열은 개체마다 달라요.','https://www.georgiaaquarium.org/animal/whale-shark/','여과 섭식')
  ]),
  ...fishWaters
]
