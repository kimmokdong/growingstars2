import type {FishGroup} from './fishTraits.ts'

const missouri='https://mdc.mo.gov/discover-nature/field-guide/'
const seriously='https://www.seriouslyfish.com/species/'
const australia='https://fishesofaustralia.net.au/home/species/'
const standard='체장(꼬리 제외)'
const total='전체 길이'

// 번호로 보관된 모형 중 체형과 무늬가 가까운 것을 고른다. 학명과 생태는 관찰 대상 종을 가리킨다.
// 같은 관찰 주제로 묶은 물고기들도 실제 분포는 서로 다를 수 있어 카드마다 서식지를 적는다.
export const lagoonGroups:FishGroup[]=[
  {id:'lagoon1',name:'우리 하천과 늪',habitat:'river',fish:[
    {id:'mandarinPerch',name:'쏘가리',latin:'Siniperca scherzeri',asset:3331,sizeMm:320,measure:total,
      habitat:'우리나라 강 중상류의 큰 바위가 많은 곳',
      fact:'혼자 바위 곁에 몸을 숨겨요. 작은 물고기나 새우가 가까이 오기를 기다렸다가 덮쳐요.',
      source:'https://encykorea.aks.ac.kr/Article/E0034186',
      mode:'ambush',move:'stalk',depth:.29,speed:.63,beat:6.1,count:1,action:'기습 사냥',active:'기회를 엿보다가 튀어나오는 중'},
    {id:'snakehead',name:'가물치',latin:'Channa argus',asset:3332,sizeMm:570,measure:total,
      habitat:'동아시아의 수초가 많은 얕은 늪과 연못',
      fact:'아가미로 숨 쉬면서 공기도 마실 수 있어요. 물속 산소가 부족한 곳에서도 지낼 수 있지요.',
      source:'https://dnr.maryland.gov/fisheries/Pages/snakehead.aspx',
      mode:'ambush',move:'rise',depth:.41,speed:.87,beat:5.1,count:1,action:'공기 마시기',active:'공기를 마시러 물 위로 향하는 중'},
    {id:'paradise',name:'버들붕어',latin:'Macropodus ocellatus',asset:3347,sizeMm:55,measure:standard,
      habitat:'우리나라의 물풀이 무성한 연못과 논 물길',
      fact:'알을 낳을 때 수컷이 물에 뜬 수초 아래에 입으로 거품을 모아요. 작은 거품이 모여 둥지가 돼요.',
      source:'https://archive.nationalredlist.org/files/2016/04/3.-Red-Data-Book-of-Endangered-Fishes-in-Korea-Korean.pdf#page=95',
      mode:'hover',move:'rise',depth:.77,speed:.54,beat:8.6,count:1,action:'둥지 자리 탐색',active:'수면 가까이에서 물풀을 살피는 중'}
  ]},
  {id:'lagoon2',name:'북아메리카의 물가',habitat:'lake',fish:[
    {id:'bluegill',name:'블루길',latin:'Lepomis macrochirus',asset:3353,sizeMm:155,
      habitat:'북아메리카의 호수와 잔잔한 하천',
      fact:'느슨한 무리로 헤엄쳐요. 하루살이가 물 밖으로 나올 때는 먹이를 따라 수면으로 올라와요.',
      source:missouri+'bluegill',
      mode:'school',move:'rise',depth:.56,speed:.85,beat:7.5,count:3,action:'하루살이 찾기',active:'수면 가까이 떠오른 먹이를 찾는 중'},
    {id:'largemouth',name:'큰입배스',latin:'Micropterus nigricans',asset:3354,sizeMm:390,measure:total,
      habitat:'북아메리카의 물살이 약한 강과 호수',
      fact:'입이 커서 작은 물고기뿐 아니라 가재와 개구리도 잡아먹어요. 수초 곁에서 먹잇감이 다가오길 기다려요.',
      source:missouri+'largemouth-bass',
      mode:'ambush',move:'dash',depth:.37,speed:.96,beat:6.8,count:1,action:'먹이 낚아채기',active:'입 앞의 먹이를 향해 돌진하는 중'}
  ]},
  {id:'lagoon4',name:'열대 아시아의 강물',habitat:'jungle',fish:[
    {id:'zebrafish',name:'제브라피시',latin:'Danio rerio',asset:3389,sizeMm:25,
      habitat:'남아시아의 작은 물길과 얕은 논',
      fact:'옆구리의 줄무늬가 꼬리까지 이어져요. 여러 마리가 서로 가까이 모여 움직이는 습성이 있어요.',
      source:'https://animaldiversity.org/accounts/Danio_rerio/',
      mode:'school',move:'shoal',depth:.69,speed:1.46,beat:12.4,count:5,action:'무리 선회',active:'이웃과 간격을 맞추며 방향을 바꾸는 중'},
    {id:'asianArowana',name:'아시아아로와나',latin:'Scleropages formosus',asset:3393,sizeMm:610,
      habitat:'동남아시아 강과 호수의 수면 가까운 곳',
      fact:'수면 가까이에서 벌레와 작은 물고기를 찾아요. 수컷은 입에 알을 담아 새끼가 자랄 때까지 지켜요.',
      source:'https://www.tokyo-zoo.net/en/ueno/encyclopedia/asian-arowana/index.html',
      mode:'roam',move:'glide',depth:.86,speed:.79,beat:3.7,count:1,action:'수면 순찰',active:'수면을 스치며 떨어질 먹이를 살피는 중'},
    {id:'clownLoach',name:'크라운로치',latin:'Chromobotia macracanthus',asset:3396,sizeMm:185,measure:standard,
      habitat:'인도네시아 보르네오섬과 수마트라섬의 강',
      fact:'여럿이 모여 지내고 서로의 움직임에 반응해요. 무리 전체가 위아래로 헤엄치는 모습도 볼 수 있어요.',
      source:seriously+'chromobotia-macracanthus',
      mode:'school',move:'shoal',depth:.19,speed:.98,beat:8.4,count:3,action:'무리 따라잡기',active:'이웃과 함께 대열을 바꾸는 중'}
  ]},
  {id:'lagoon5',name:'중앙아메리카의 물길',habitat:'jungle',fish:[
    {id:'swordtail',name:'소드테일',latin:'Xiphophorus hellerii',asset:3391,sizeMm:78,measure:standard,
      habitat:'멕시코와 중앙아메리카의 개울과 샘',
      fact:'수컷은 꼬리 아래쪽이 칼처럼 길게 자라요. 짝을 고를 때 암컷은 꼬리 길이와 수컷의 동작을 살펴봐요.',
      source:seriously+'xiphophorus-hellerii',
      mode:'roam',move:'display',depth:.46,speed:1.12,beat:8.7,count:1,action:'꼬리 뽐내기',active:'옆으로 몸을 돌려 긴 꼬리를 보여 주는 중'},
    {id:'molly',name:'블랙몰리',latin:'Poecilia sphenops',asset:3392,sizeMm:61,measure:standard,
      habitat:'멕시코와 중앙아메리카의 하천 · 검은 관상 품종',
      fact:'야생에서는 바닥에 사는 작은 동물과 생물 조각을 먹어요. 검은빛은 사람이 길러 온 여러 빛깔 중 하나예요.',
      source:seriously+'poecilia-sphenops',
      mode:'roam',move:'graze',depth:.38,speed:.93,beat:8.1,count:1,action:'먹이 주워 먹기',active:'고개를 숙여 작은 먹이를 줍는 중'}
  ]},
  {id:'lagoon6',name:'아마존의 나무 그늘',habitat:'jungle',fish:[
    {id:'angelfish',name:'엔젤피시',latin:'Pterophyllum scalare',asset:3388,sizeMm:96,measure:total,
      habitat:'남아메리카의 물에 잠긴 풀밭과 늪',
      fact:'위아래 지느러미가 높고 몸은 옆으로 납작해요. 물풀이 빽빽하게 자란 곳에서 지내요.',
      source:'https://www.fishbase.se/Fieldguide/FieldGuideSummary.php?c_code=170&genusname=Pterophyllum&speciesname=scalare',
      mode:'hover',move:'cover',depth:.46,speed:.55,beat:5.2,count:1,action:'수초 사이 이동',active:'몸을 세우고 풀 그늘로 들어가는 중'},
    {id:'discus',name:'디스커스',latin:'Symphysodon aequifasciatus',asset:3387,sizeMm:127,measure:standard,
      habitat:'아마존강의 느린 지류와 물에 잠긴 숲',
      fact:'접시처럼 둥글고 납작해요. 나무뿌리나 바위가 가려 주는 깊은 곳에 여러 마리가 모여 지내요.',
      source:seriously+'symphysodon-aequifasciatus/',
      mode:'school',move:'drift',depth:.29,speed:.52,beat:4.9,count:3,action:'나란히 유영',active:'그늘에서 이웃과 천천히 움직이는 중'}
  ]},
  {id:'lagoon7',name:'아마존의 강바닥',habitat:'jungle',fish:[
    {id:'oscar',name:'오스카',latin:'Astronotus ocellatus',asset:3397,sizeMm:330,
      habitat:'남아메리카의 잔잔한 강과 물웅덩이',
      fact:'어릴 때는 바닥의 먹이를 빨아들여요. 몸이 자라면 작은 물고기도 잡아먹어요.',
      source:'https://animaldiversity.org/accounts/Astronotus_ocellatus/',
      mode:'ambush',move:'stalk',depth:.34,speed:.76,beat:5.7,count:1,action:'살금살금 사냥',active:'천천히 접근해 먹이를 낚아채는 중'},
    {id:'sailfinPleco',name:'세일핀플레코',latin:'Pterygoplichthys gibbiceps',asset:3395,sizeMm:310,measure:total,
      habitat:'남아메리카 아마존강과 오리노코강 유역',
      fact:'주로 밤에 활동하는 메기예요. 아래쪽을 향한 입으로 물속에 붙어 자라는 작은 조류를 먹어요.',
      source:'https://www.fishbase.se/FieldGuide/FieldGuideSummary.php?GenusName=Pterygoplichthys&SpeciesName=gibbiceps&print=&sps=',
      mode:'bottom',move:'graze',depth:.065,speed:.38,beat:4.8,count:1,action:'바닥 긁기',active:'바닥에 입을 대고 먹이를 긁는 중'}
  ]},
  {id:'lagoon8',name:'산호초의 깃발',habitat:'reef',fish:[
    {id:'blueDamsel',name:'블루뎀셀',latin:'Chrysiptera cyanea',asset:3359,sizeMm:65,measure:total,
      habitat:'인도양과 서태평양의 얕고 잔잔한 산호초',
      fact:'산호와 돌무더기 사이에 작은 무리를 지어요. 수컷은 바닥에 붙은 알을 지키며 물을 보내 줘요.',
      source:'https://www.fishbase.se/Fieldguide/FieldGuideSummary.php?c_code=036&genusname=Chrysiptera&speciesname=cyanea',
      mode:'school',move:'cover',depth:.38,speed:.99,beat:10.6,count:3,action:'산호 틈 숨기',active:'산호 틈으로 재빨리 숨는 중'},
    {id:'moorishIdol',name:'깃대돔',latin:'Zanclus cornutus',asset:3366,sizeMm:183,measure:total,
      habitat:'인도양과 태평양의 바위와 산호가 있는 바다',
      fact:'길게 뻗은 등지느러미 아래로 몸이 납작해요. 작은 입으로 바위에 붙어 사는 해면동물을 주로 먹어요.',
      source:australia+'1891',
      mode:'hover',move:'pick',depth:.28,speed:.63,beat:6.4,count:1,action:'해면 찾기',active:'주둥이를 내밀어 붙어 있는 먹이를 쪼는 중'}
  ]},
  {id:'lagoon9',name:'산호초에서 먹이 찾기',habitat:'reef',fish:[
    {id:'cleanerWrasse',name:'청줄청소놀래기',latin:'Labroides dimidiatus',asset:3380,sizeMm:98,measure:total,
      habitat:'인도양과 태평양의 산호초 청소 자리',
      fact:'춤추듯 움직여 큰 물고기를 불러요. 다가온 물고기의 몸에 붙은 작은 기생동물을 쪼아 먹어요.',
      source:australia+'250',
      mode:'hover',move:'display',depth:.54,speed:1.27,beat:11.7,count:1,action:'청소 춤',active:'몸을 흔들어 청소할 손님을 부르는 중'},
    {id:'unicornfish',name:'표문쥐치',latin:'Naso unicornis',asset:3368,sizeMm:450,measure:'주둥이부터 꼬리 갈림까지',
      habitat:'인도양과 태평양의 산호초 안팎',
      fact:'이마에 짧은 뿔이 튀어나와 있어요. 산호초 주변에서 크게 자란 해조류를 뜯어 먹어요.',
      source:australia+'2201',
      mode:'roam',move:'graze',depth:.45,speed:1.08,beat:5.4,count:1,action:'해조류 뜯기',active:'고개를 낮추고 해조류를 뜯는 중'},
    {id:'blueParrot',name:'블루패럿피시',latin:'Scarus coeruleus',asset:3375,sizeMm:490,
      habitat:'서대서양 카리브해의 얕은 산호초',
      fact:'이가 붙어서 앵무새 부리 같은 턱이 돼요. 이 단단한 턱으로 바위 표면의 작은 조류를 긁어 먹어요.',
      source:'https://www.marinebio.org/species/blue-parrotfishes/scarus-coeruleus/',
      mode:'roam',move:'pick',depth:.25,speed:.72,beat:5.8,count:1,action:'바위 긁기',active:'부리 같은 턱으로 바위 표면을 긁는 중'}
  ]},
  {id:'lagoon10',name:'바위 틈의 사냥꾼',habitat:'coast',fish:[
    {id:'knifejaw',name:'돌돔',latin:'Oplegnathus fasciatus',asset:3372,sizeMm:350,
      habitat:'우리나라 등 북서태평양 연안의 얕은 암초',
      fact:'어릴 때는 해초 곁에서 볼 수 있어요. 얕은 바위 지대에서 성게 같은 동물을 찾아 먹어요.',
      source:'https://www.mbris.kr/pub/marine/tsearch/tsearchDetail.do?spcTxnId=270000012286',
      mode:'roam',move:'dive',depth:.47,speed:1.07,beat:6.1,count:1,action:'성게 찾기',active:'바위 아래 먹이를 찾으러 내려가는 중'},
    {id:'lionfish',name:'점쏠배감펭',latin:'Pterois volitans',asset:3381,sizeMm:283,measure:total,
      habitat:'인도양 동부와 서태평양 산호초 동굴 입구',
      fact:'혼자 지내는 경우가 많아요. 부채처럼 넓은 가슴지느러미를 펴서 작은 물고기를 구석으로 몰아요.',
      source:'https://www.churaumi.okinawa/kr/fishbook/00000113/',
      mode:'hover',move:'stalk',depth:.36,speed:.39,beat:3.6,count:1,action:'먹이 몰기',active:'몸을 천천히 움직여 먹잇감에 접근하는 중'},
    {id:'clownTrigger',name:'파랑쥐치',latin:'Balistoides conspicillum',asset:3370,sizeMm:293,measure:total,
      habitat:'인도양과 태평양 산호초의 가파른 비탈',
      fact:'주로 바닥에 사는 성게와 게, 조개를 먹어요. 어린 물고기는 작은 동굴에 몸을 숨기기도 해요.',
      source:australia+'761',
      mode:'hover',move:'pick',depth:.33,speed:.81,beat:6.3,count:1,action:'바위 틈 쪼기',active:'바위 틈에 숨은 작은 동물을 찾는 중'}
  ]},
  {id:'lagoon11',name:'모래밭의 작은 집',habitat:'sand',fish:[
    {id:'picassoTrigger',name:'배주름쥐치',latin:'Rhinecanthus aculeatus',asset:3371,sizeMm:150,measure:total,
      habitat:'인도양과 태평양 산호초의 얕고 잔잔한 모래밭',
      fact:'얕은 바다에서 지내며 먹이 종류가 다양해요. 조개나 게도 먹고 바닥에 자라는 작은 조류도 먹어요.',
      source:'https://www.fishbase.se/country/CountrySpeciesSummary.php?c_code=410&genusname=Rhinecanthus&speciesname=aculeatus',
      mode:'roam',move:'pick',depth:.39,speed:.87,beat:7.1,count:1,action:'모래밭 쪼기',active:'얕은 곳에서 먹이를 찾아 쪼는 중'},
    {id:'watchmanGoby',name:'옐로워치맨고비',latin:'Cryptocentrus cinctus',asset:3382,sizeMm:81,measure:standard,
      habitat:'서태평양의 맑은 만과 산호초 사이 모래밭',
      fact:'모래 바닥에 난 굴에서 딱총새우와 함께 살아요. 굴 입구 가까이에서 머무르는 모습을 살펴보세요.',
      source:australia+'98',
      mode:'bottom',move:'settle',depth:.085,speed:.42,beat:7.2,count:1,action:'보초 서기',active:'모래 바닥에 내려앉아 주위를 살피는 중'}
  ]}
]
