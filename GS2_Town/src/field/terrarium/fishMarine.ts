import type {FishGroup} from './fishTraits.ts'

const noaa='https://www.fisheries.noaa.gov/species/'
const fishBase='https://www.fishbase.se/summary/'
const mbris='https://www.mbris.kr/pub/marine/tsearch/tsearchDetail.do?spcTxnId='

// 생김새로 고른 관찰 모형이다. 에셋 번호는 원본 추적용이며 종 동정의 근거로 쓰지 않는다.
// 크기는 개체 예시다. 서식 환경이 닮은 종을 비교하며 실제 분포는 개별 카드에 표시한다.
export const marineGroups:FishGroup[]=[
 {id:'marine1',name:'찬물이 흐르는 강',habitat:'river',fish:[
  {id:'chumSalmon',name:'연어',latin:'Oncorhynchus keta',asset:3146,sizeMm:720,
   habitat:'우리나라 동해를 비롯한 북태평양과 연결된 강',
   fact:'어린 연어는 알에서 깨어난 뒤 일찍 강어귀를 거쳐 바다로 나가요. 다 자라면 알을 낳으러 고향 강에 돌아와요.',
   source:noaa+'chum-salmon',
   mode:'school',move:'shoal',depth:.36,speed:1.29,beat:7.2,count:3,action:'무리로 이동',active:'물길을 따라 이웃과 나란히 방향을 트는 중'},
  {id:'sockeye',name:'홍연어',latin:'Oncorhynchus nerka',asset:3267,sizeMm:610,
   habitat:'북태평양과 이어진 강과 호수',
   fact:'어린 홍연어는 흔히 호수에서 1~3년을 지내요. 알을 낳으러 돌아올 때 머리가 초록빛, 몸이 붉은빛으로 변해요.',
   source:noaa+'sockeye-salmon',
   mode:'roam',move:'dive',depth:.46,speed:1.16,beat:7.8,count:1,action:'강바닥 접근',active:'알을 낳을 자갈밭 쪽으로 내려가는 중'},
  {id:'rainbowTrout',name:'무지개송어',latin:'Oncorhynchus mykiss',asset:3148,sizeMm:430,
   habitat:'북태평양 주변을 비롯한 여러 지역의 찬 하천과 호수',
   fact:'서늘하고 산소가 풍부한 물을 좋아해요. 물속의 작은 동물뿐 아니라 물에 떨어진 곤충도 먹어요.',
   source:fishBase+'Oncorhynchus-mykiss.html',
   mode:'roam',move:'rise',depth:.65,speed:1.27,beat:8.9,count:1,action:'수면 먹이 찾기',active:'물 위에 떨어진 먹이를 찾아 떠오르는 중'}
 ]},
 {id:'marine3',name:'은빛 물고기 떼',habitat:'coast',fish:[
  {id:'chubMackerel',name:'고등어',latin:'Scomber japonicus',asset:3398,sizeMm:330,
   habitat:'태평양의 연안과 그 주변 바다',
   fact:'큰 물고기의 공격을 피하려고 무리를 지어요. 때로는 정어리나 전갱이 무리와 섞여 헤엄쳐요.',
   source:noaa+'pacific-mackerel',
   mode:'school',move:'shoal',depth:.62,speed:1.54,beat:10.9,count:5,action:'한꺼번에 선회',active:'이웃과 간격을 맞추며 재빨리 방향을 바꾸는 중'},
  {id:'yellowtail',name:'방어',latin:'Seriola quinqueradiata',asset:3114,sizeMm:830,
   habitat:'한반도와 일본 주변의 바다',
   fact:'어린 방어는 바다에 떠다니는 해조류 사이에서 지내요. 자라면 여러 마리가 떼를 지어 이동해요.',
   source:fishBase+'Seriola-quinqueradiata.html',
   mode:'school',move:'shoal',depth:.68,speed:1.48,beat:7.6,count:3,action:'무리 방향 전환',active:'무리의 앞쪽을 따라 크게 방향을 바꾸는 중'}
 ]},
 {id:'marine5',name:'수면을 스치는 날개',habitat:'blue',fish:[
  {id:'mahi',name:'만새기',latin:'Coryphaena hippurus',asset:3123,sizeMm:1170,
   habitat:'열대와 아열대 바다의 표층',
   fact:'낮에 수면 가까이에서 작은 물고기를 사냥해요. 어릴 때는 무리 지어 다니다가 나이가 들면 흔히 혼자 다녀요.',
   source:noaa+'pacific-mahimahi',
   mode:'cruise',move:'stalk',depth:.72,speed:1.69,beat:7.5,count:1,action:'표층 사냥',active:'수면 가까이 몸을 붙이고 먹이 쪽으로 돌진하는 중'},
  {id:'flyingFish',name:'날치',latin:'Cheilopogon agoo',asset:3253,sizeMm:245,measure:'체장(꼬리 제외)',
   habitat:'동아시아의 바다 표면 가까운 곳',
   fact:'길고 넓은 가슴지느러미를 날개처럼 펼쳐 물 위를 활공해요. 물에서는 작은 갑각류 같은 플랑크톤을 먹어요.',
   source:mbris+'270000003597',
   mode:'school',move:'glide',depth:.88,speed:1.62,beat:13.3,count:3,action:'수면 활공',active:'길게 펼친 가슴지느러미로 수면을 스치는 중'},
  {id:'sailfish',name:'돛새치',latin:'Istiophorus platypterus',asset:3133,sizeMm:2450,
   habitat:'따뜻한 대양의 섬과 해안 가까운 표층',
   fact:'등지느러미가 배의 돛처럼 높고 넓어요. 바다 위쪽을 헤엄치며 물고기와 오징어, 갑각류를 사냥해요.',
   source:fishBase+'Istiophorus-platypterus.html',
   mode:'cruise',move:'display',depth:.7,speed:1.64,beat:5.8,count:1,action:'돛 드러내기',active:'옆으로 돌아 높은 등지느러미를 드러내는 중'},
  {id:'bluefin',name:'참다랑어',latin:'Thunnus orientalis',asset:3129,sizeMm:1500,
   habitat:'북태평양의 넓은 바다',
   fact:'태평양을 가로지를 만큼 멀리 이동해요. 정어리와 멸치처럼 떼를 지어 다니는 물고기도 잡아먹어요.',
   source:noaa+'pacific-bluefin-tuna',
   mode:'cruise',move:'dash',depth:.38,speed:1.78,beat:7.3,count:1,action:'물고기 떼 추격',active:'꼬리로 물을 세게 밀며 빠르게 나아가는 중'}
 ]},
 {id:'marine7',name:'모래 바닥을 따라',habitat:'sand',fish:[
  {id:'oliveFlounder',name:'넙치(광어)',latin:'Paralichthys olivaceus',asset:3399,sizeMm:570,
   habitat:'우리나라 주변의 모래 바닥',
   fact:'광어라고도 불러요. 모래 바닥에서 작은 물고기나 갑각류를 잡아먹고 계절에 따라 먹이를 찾거나 알을 낳으러 이동해요.',
   source:'https://www.busan.go.kr/fisheries/frfishpoint05',
   mode:'flat',move:'dash',depth:.055,speed:.74,beat:6.4,count:1,action:'바닥 돌진',active:'바닥을 스치며 먹이 쪽으로 빠르게 나아가는 중'},
  {id:'pacificCod',name:'대구',latin:'Gadus macrocephalus',asset:3279,sizeMm:650,
   habitat:'북태평양의 대륙붕과 바다 비탈',
   fact:'무리 지어 살고 겨울에는 더 깊은 곳으로 이동해요. 먹이를 찾을 때는 바닥의 조개와 게, 새우도 잡아먹어요.',
   source:noaa+'pacific-cod',
   mode:'school',move:'sift',depth:.3,speed:.79,beat:5.9,count:3,action:'바닥 먹이 찾기',active:'무리와 함께 낮게 내려가 바닥을 살피는 중'}
 ]},
 {id:'marine9',name:'바위 해안의 물길',habitat:'kelp',fish:[
  {id:'redSeabream',name:'참돔',latin:'Pagrus major',asset:3152,sizeMm:360,
   habitat:'북서태평양의 암초와 바다 바닥',
   fact:'바닥의 갯지렁이나 조개, 갑각류를 찾아먹어요. 늦봄과 여름에는 알을 낳으러 비교적 얕은 곳으로 이동해요.',
   source:fishBase+'Pagrus-major.html',
   mode:'roam',move:'graze',depth:.34,speed:.89,beat:7.1,count:1,action:'바닥 쪼기',active:'머리를 숙여 바닥의 작은 먹이를 쪼는 중'},
  {id:'seaBass',name:'농어',latin:'Lateolabrax japonicus',asset:3162,sizeMm:620,
   habitat:'북서태평양의 물살이 흐르는 바위 해안',
   fact:'어릴 때 강을 거슬러 오르기도 해요. 자라면 물살이 흐르는 암초 주변에서 새우와 작은 물고기를 잡아먹어요.',
   source:fishBase+'Lateolabrax-japonicus.html',
   mode:'roam',move:'stalk',depth:.38,speed:1.13,beat:6.9,count:1,action:'먹이에 접근',active:'물살을 따라 먹이에 다가가 낚아채는 중'},
  {id:'rockfish',name:'조피볼락(우럭)',latin:'Sebastes schlegelii',asset:3177,sizeMm:325,
   habitat:'한국과 중국, 일본의 바위 해안',
   fact:'어릴 때는 바다 위를 떠가는 해조류와 함께 다녀요. 자라면 해안 가까운 바위 바닥에 살아요.',
   source:fishBase+'Sebastes-schlegelii.html',
   mode:'hover',move:'cover',depth:.15,speed:.59,beat:6.3,count:1,action:'바위 그늘로',active:'바위 아래 그늘 쪽으로 몸을 숨기는 중'}
 ]},
 {id:'marine10',name:'따뜻한 암초와 산호 비탈',habitat:'reef',fish:[
  {id:'redGrouper',name:'붉바리',latin:'Epinephelus akaara',asset:3167,sizeMm:335,
   habitat:'우리나라 남쪽 바다를 비롯한 동아시아의 암초',
   fact:'바위와 바위 사이의 좁은 틈에 즐겨 머물러요. 작은 동물을 잡아먹는 육식성 물고기예요.',
   source:mbris+'270000006145',
   mode:'ambush',move:'cover',depth:.16,speed:.67,beat:7.6,count:1,action:'돌 틈으로',active:'바위 틈 그늘로 돌아가 몸을 낮추는 중'},
  {id:'sweetlips',name:'오리엔탈 스위트립스',latin:'Plectorhinchus vittatus',asset:3176,sizeMm:380,measure:'체장(꼬리 제외)',
   habitat:'인도양과 서태평양의 얕은 산호초',
   fact:'어릴 때 몸에 있던 얼룩이 자라면서 길쭉한 줄무늬로 바뀌어요. 다 자라면 산호초에서 여럿이 모여 있기도 해요.',
   source:fishBase+'Plectorhinchus-vittatus.html',
   mode:'hover',move:'display',depth:.49,speed:.71,beat:6.7,count:2,action:'줄무늬 관찰',active:'천천히 몸을 돌려 옆구리 줄무늬가 보이는 중'},
  {id:'stripeySnapper',name:'스트라이피 스내퍼',latin:'Lutjanus carponotatus',asset:3304,sizeMm:300,
   habitat:'인도양과 서태평양의 산호초 안팎',
   fact:'노란 줄무늬를 두른 이 물고기는 잔잔한 산호초 안쪽이나 바깥 비탈에 살아요. 20~30마리씩 모여 다니기도 해요.',
   source:fishBase+'Lutjanus-carponotatus.html',
   mode:'school',move:'shoal',depth:.68,speed:1.03,beat:8.9,count:4,action:'산호초 선회',active:'옆의 물고기들을 따라 산호 위를 돌아가는 중'}
 ]}
]
