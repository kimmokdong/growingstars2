// GS2_Town에서 node tools/content-atlas.mjs 실행. 기본 지형만 읽고 저장 학급에는 접속하지 않는다.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
globalThis.location={search:'?room=stars'}
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(readFileSync('public'+url,'utf8'))})
const {getData,landmarks,lakeWalks,brookDeck,lakeStops,reachable,inside}=await import('../src/town/map.ts')
const map=await getData()
const {districts,districtAt}=await import('../src/field/shared/districts.ts')
const {createStarsWorld}=await import('../server/world.mjs')
const world=createStarsWorld('tools/content-atlas.default.layout.json')
assert.deepEqual(world.layout.closedDistricts,[],'권역이 닫힌 학급이라면 별도 검수용 기본 배치로 실행하세요.')
const all=[...landmarks,...lakeWalks,...lakeStops,{...brookDeck,id:'brook'}].filter(reachable)
const existing=Object.fromEntries(all.map(p=>[p.id,p]))
const stops=all.filter(p=>p.id.startsWith('bus'))
const extra={
  square:[250,-55,'동그란광장 안쪽'],western:[-718,-330,'서쪽 상가 보행로'],
  woods:[-578,-362,'새암 북쪽 숲'],shelter:[-460,-553,'한빛공원 동편'],
  ridge:[-203,-663,'오름 서쪽 능선'],east:[179,-708,'오름 동쪽 숲'],
  tower:[22,-888,'북쪽 상가 앞'],four:[165,-266,'한빛 4단지 상가 앞'],
  bend:[563,-254,'소리천 중간 둔치'],theater:[486,-578,'시네마 옆 골목'],
  light:[634,-838,'빛오름공원 북단'],mill:[-452,-1191,'풍차 서쪽 풀밭'],
  fair:[96,-1572,'유비파크 남쪽'],ripple:[887,-1513,'물놀이터 북동쪽'],
  wave:[774,-1436,'물놀이터 서쪽'],bankW:[322.1,-1154.8,'장미정원 서쪽 물가'],
  bankE:[733.2,-1281.9,'억새 북쪽 물가'],northE:[774.3,-1535.5,'동쪽 호반 안쪽']
}
// 전투 상황, 곤충·식물·물고기의 대표 서식 종수, 탐험 지점. 중복 출현은 대표 구역에서만 집계한다.
const plans=[
 ['운정초와 한빛마을','길을 익히는 평화로운 동네','교실에서 친구의 전시물을 보고 밖에서 같은 생물을 찾아본다. 교문에서 바로 보이는 건 놀이터와 꽃밭이다.','교문·통학로·놀이터에 자동 교전 없음. 기존 숲 가장자리 전투는 흔적만 남기고 한빛 숲길로 옮긴다.','하트 창을 통해 본 색을 거미줄 무늬에서 다시 찾으면 개인 책상용 모빌 도안이 완성된다.',[6,5,4,3,22],[3,0,0]],
 ['새암과 한빛공원','남북으로 이어지는 첫 사냥길','시비길에서 번진 잉크를 따라 숲으로 들어간다. 편하게 걸으려면 시비와 쉼터를 잇는 산책길을 따른다.','서쪽 상권과 쉼터는 평화 구역. 주 사냥터는 새암 숲터와 북쪽 숲이다. 한빛 동편은 도전 수락 시에만 열린다.','시비의 빠진 낱말을 숲과 쉼터에서 한 줄씩 모아 우리 반 시화 엽서를 만든다.',[26,11,12,0,18],[7,3,1]],
 ['오름과 북쪽 마을','바람을 읽는 전투와 관찰','정류장 근처 바람개비가 방향을 알려 준다. 돌진을 피할 위치와 바람에 날리는 씨앗의 도착지가 같은 바람을 따른다.','마당은 연습, 서쪽은 추적, 동쪽은 선택 정예전. 학교 부지·주거지·상가에는 추격이 이어지지 않는다.','세 방향의 바람 기록을 겹쳐 종이 연의 비행 경로를 알아내고 책상에 작은 연을 건다.',[24,7,7,0,16],[6,2,1]],
 ['소리천과 야당역','낚시 명당에서 네온 골목까지','하류의 넓은 물결과 보행교 주변 잔물결을 구분한다. 물가에서 발견한 모양이 역 앞 간판과 이어진다.','낚시 데크·보행교·역전·상가는 평화 구역. 전투는 별도 둔치 두 곳과 북쪽 공원의 신청형 도전에 한정한다.','강변 반사광과 상점 색을 맞춰 야당역 파노라마를 복원한다. 낚시나 전투를 건너뛰어도 된다.',[22,5,4,18,21],[6,2,1]],
 ['호수 서쪽과 중앙','정원 사이의 긴 산책','정류장 옆 꽃회랑에서 시작한다. 서쪽 풍차와 북쪽 장터는 각각 하루의 목적지로 고른다.','장미·나비정원과 풍차 앞, 장터는 상시 평화 구역. 정원 밖에서 표시를 따라간 학생에게만 별도 도전을 연다.','세 정원의 무늬와 장터 천막을 이어 학급 전시용 정원 지도를 완성한다. 어느 순서로 돌아도 된다.',[14,9,9,9,27],[5,2,1]],
 ['호수 동쪽','물결과 소리를 따라가는 길','남쪽 억새는 조용히 머무는 장소, 북쪽 고래 광장은 물줄기와 소리를 따라 뛰어노는 장소로 나눈다.','억새 데크와 물놀이터에는 적이 없다. 바깥의 두 후보지에서만 별도 파동 전투를 시작한다.','억새, 두루미, 고래의 움직임을 기록해 소리 없이도 읽히는 물결 악보 엽서를 만든다.',[8,3,4,10,16],[3,1,1]],
 ['남쪽 예비 구역','다음 학기를 위한 여백','지도 경계 안 남쪽 길과 상권은 첫 학기 목표에서 뺀다. 기본 지도의 개방 여부와 별개다.','첫 학기에는 추가 출현 없음. 교사 구역 설정은 유지한다. 덕이도서관과 덕이근린공원은 현재 경계 밖이다.','후속 후보는 남쪽 상가의 배달 동선, 길가 화단 관찰, 짧은 물류 퍼즐이다. 먼저 도보 연결과 정류장 수요를 확인한다.',[0,0,0,0,0],[0,0,0]]
]
const regions=districts.map(({id,xy,name,label,sub},i)=>{
 const [title,tag,desc,safety,reward,quota,foes]=plans[i]
 return {id,xy,name,label,sub,title,tag,desc,safety,reward,quota,foes}
})
// 지점, 현재 근거, 전투, 생활, 탐험, 반복 규칙. 좌표는 학생의 접근점으로만 쓴다.
const rows=[
 ['gate','교실과 운동장에서 동네로 나가는 교문','평화','교실에서 오늘의 흔적 그림 한 장을 고른다.','친구의 전시물에서 마지막 관찰 장소의 풍경을 본다.','학교 안 모래 놀이터에서 교문 방향으로 사진을 맞춘다.','하루마다 다른 풍경을 소개한다. 지나쳐도 진행에 영향이 없다.'],
 ['life','꽃밭·풀밭·나무 두 곳이 모인 산책로','평화','교전 없이 나뭇가지의 종이 자국만 동쪽 길로 잇는다.','민들레와 토끼풀을 구별하고 배추흰나비가 어느 꽃에 앉는지 예측한다.','꽃 색 순서를 따라 벤치 아래 첫 그림 조각을 찾는다.','현재의 밀집 포획은 줄이고 흔한 개체 한 기회가 8~12분 간격으로 다른 포기에 나타난다.'],
 ['battle','현재 종이 적과 집게가 다시 나오는 숲 가장자리','이동','기존 자동 출현을 철수한다. 이곳은 동쪽의 한빛 숲길로 향한 발자국만 보여 준다.','나무껍질의 수액 자국을 찾아 숲 조사 수첩을 연다.','서쪽과 동쪽을 향한 두 발자국 중 겹쳐 찍힌 쪽을 읽는다.','흔적 방향이 다음 조사마다 달라진다. 산책로에서는 적이 따라오지 않는다.'],
 ['arena1','현재 지우개를 만나는 한빛 숲길','연습','세 번 끊긴 발자국을 따라 안쪽에 들어서면 지우개 착지 회피를 연습한다. 이후 종이 무리와 집게 훈련을 선택한다.','전투 경계 밖에서 나무 그늘의 사슴벌레 흔적을 찾는다.','세 나무의 긁힌 높이를 비교해 작은 우편함을 연다.','연습은 즉시 재도전한다. 야생 무리는 7~10분마다 안쪽 후보지 중 한 곳만 활성화한다.'],
 ['P1','당근 지붕이 있는 놀이터 촬영점','평화','비전투 관찰만 가능하다.','잎의 갈라진 모양을 돋보기로 비교한다.','지붕 잎 세 장과 화단 잎을 포개 첫 도형을 얻는다.','다른 방향에서 같은 도형을 촬영해 뒷면을 연다.'],
 ['P3','하트 모양 놀이시설 촬영점','평화','놀이시설 주변은 안전하게 비운다.','꽃에 다가오는 나비와 벌의 이동 방식을 비교한다.','하트 창 안에 지정된 색이 들어오도록 촬영 위치를 찾는다.','날씨에 따라 목표 색과 관찰 개체가 바뀐다.'],
 ['P4','방사형 거미줄놀이터 촬영점','평화','구역 끝에 새암 숲의 잉크 자국만 예고한다.','풀 끝의 이슬과 풀벌레가 움직이는 흔적을 구별한다.','중심에서 바깥으로 이어지는 줄의 매듭을 세어 동네 모빌의 무늬를 복원한다.','첫날은 매듭, 다음은 반대편에서 보이는 그림자를 활용한다.'],
 ['brook','기존 한빛 실개천 낚시 데크','평화','물가에서 공격과 추격을 막는다.','작은 어종 3종을 중심으로 잔물결과 미끼를 읽는 첫 낚시를 배운다.','낚시 없이도 보이는 세 물결 중 물길과 반대로 움직인 표식을 찾는다.','일반 어군은 3~5분마다 자리를 바꾼다. 한 자리에서 연속으로 같은 기록을 얻기 어렵게 한다.'],
 ['P2','비행기놀이터 촬영점','평화','바람에 날린 종이 한 장으로 오름공원을 예고한다.','잠자리의 앉는 높이와 방향을 관찰한다.','활주로와 프로펠러가 가리키는 방향에서 광장 표지를 찾는다.','풍향에 따라 다른 활주로 선을 쓴다.'],
 ['square','동그란광장 중심 근처의 접근 후보','평화','공동 모임과 감정 표현을 위한 빈 공간이다.','화단의 잎 배열을 시계 방향으로 비교한다.','비행기에서 출발한 종이비행기의 착륙 지점을 광장의 원으로 계산한다.','다음에는 배놀이터에서 역방향으로 도착하는 경로를 연다.'],
 ['P5','새암공원 시비길 촬영점','평화','먹물이 묻은 낱말 세 개가 숲터 방향으로 이어진다.','꽃꿀을 놓을 화단을 찾아 호랑나비의 이동을 기록한다.','시비에서 빠진 낱말과 같은 모양의 잎을 주변에서 찾는다.','꽃은 5~8분마다 관찰 상태가 변한다. 낱말은 여러 순서로 모을 수 있다.'],
 ['arena2','잉크와 자를 상대하는 기존 새암 숲터','명당','잉크 줄을 피한 뒤 자의 휘두르기 안쪽으로 들어간다. 원거리 적과 측면 적의 위치를 바꾼다.','싸움 바깥 나무의 수액을 조사해 장수풍뎅이를 유인한다.','먹물 웅덩이가 가리키는 세 갈래 중 번지지 않은 길을 찾는다.','한 무리가 사라지면 2~4분 뒤 다른 그늘에서 재등장한다. 나무는 4~6분마다 순환한다.'],
 ['woods','새암공원 안쪽 북편의 보행 가능 후보','명당','낙엽 방패 무리를 흩어지게 한 뒤 중심의 종이 심을 공략한다. 정예는 흔적 두 곳을 확인한 뒤 선택한다.','나무껍질·낙엽·썩은 가지 중 알맞은 곳을 조사해 하늘소와 사슴벌레류를 구별한다.','빛이 드는 틈 두 곳을 잇고 나무의 빈 둥지에 숨은 시화 조각을 찾는다.','보통 무리 3~5분, 정예는 같은 자리 대기 대신 두 방향 추적. 단서는 개인별로 남긴다.'],
 ['P6','한빛공원 기와 쉼터 촬영점','평화','전투를 끊고 잠시 머무는 합류점이다.','그늘 식물과 햇볕을 받는 잎의 형태를 비교한다.','처마 너머로 보이는 나무와 시비의 그림을 포개 시화를 복원한다.','같은 위치에서 날씨가 달라진 사진을 한 쌍으로 보관한다.'],
 ['shelter','한빛공원 쉼터 동쪽의 공원 내부 후보','도전','잉크 흔적을 따라 들어가면 지역 우두머리 먹구름 화가와 대결한다. 색칠할 바닥을 미리 보고 빈틈을 이동한다.','싸움과 분리된 화단에서 다른 빛깔의 꽃이 피는 순서를 기록한다.','쉼터에서 보이는 지붕 선과 일치하는 나무 그림자를 찾는다.','우두머리는 초대 수락 시 시작하며 실패하면 즉시 재도전한다.'],
 ['western','서쪽 씨티타워·한울프라자 주변 보행 후보','평화','전투 없이 전리품의 새 무늬를 비교하는 진열대를 둔다.','숲에서 쓰는 수액 젤과 과일 유인제의 냄새 단서를 비교한다.','두 간판 사이에서만 한 단어로 보이는 글자 퍼즐을 푼다.','간판에 비치는 글자와 진열품의 조합을 바꾼다. 상점 실내 진입은 필요 없다.'],
 ['P7','오름공원 바람개비 촬영점','평화','바람이 꺾이는 방향으로 집게가 남긴 흔적을 드러낸다.','홀씨가 흩어지는 방향을 보며 씨앗을 받는다.','바람개비 회전과 연꼬리 방향을 대조해 세 방향의 표식을 찾는다.','바람은 3~5분마다 바뀐다. 이전 방향은 리본이 남겨 기다릴 필요가 없다.'],
 ['arena3','기존 집게와 지우개를 상대하는 오름 마당','연습','처음에는 두 적이 차례로, 다음에는 착지와 돌진의 시점이 엇갈리게 공격한다.','비전투 길에서 메뚜기의 두 번째 착지 지점을 예측한다.','돌진 자국과 비슷한 모양의 길을 골라 작은 깃발을 모은다.','정류장 가까이에서는 흔적만 보인다. 따라가기로 연습을 시작하고 바로 다시 도전할 수 있다.'],
 ['ridge','오름공원 서쪽 녹지 후보','명당','돌진형 집게를 돌풍에 맞춰 유도해 뒤의 접힌 방패를 연다.','풀잎이 흔들리는 순서로 귀뚜라미 위치를 추적한다. 소리는 진동 표시와 함께 제공한다.','바람에 돌아간 풍향판의 원래 방향을 리본에서 읽는다.','2~4분 간격으로 바람을 등진 자리에서 한 무리씩 출현한다.'],
 ['east','오름공원 동쪽 공원 안 후보','도전','바람을 타고 경로를 바꾸는 연꼬리 대장을 공략한다. 끊긴 리본이 다음 돌진을 알려 준다.','씨앗이 떨어지는 마른풀과 그늘풀을 비교한다.','연꼬리 세 장을 관찰한 방향대로 놓아 비행 경로를 완성한다.','바람 방향에 따라 시작 지점이 바뀌는 선택 도전이다.'],
 ['tower','북쪽 상가와 주거지 사이 접근 후보','평화','적 출현 없이 옆 골목의 리본으로 풍향을 알려 준다.','벽면 그늘과 양지의 덩굴 모양을 비교한다.','세 간판의 리본을 이어 공원과 반대 방향으로 접힌 연을 편다.','풍향에 따라 빠른 경로와 천천히 관찰하는 경로를 바꾼다.'],
 ['four','한빛 4단지 상가 부근 접근 후보','평화','공원까지 남은 거리를 가게의 작은 연으로 알린다.','화분에서 같은 색이지만 잎이 다른 두 품종을 구별한다.','창문에 반사된 연과 실제 연을 겹쳐 북쪽 마을의 첫 사진을 만든다.','이곳에서만 끝낼 수 있는 짧은 관찰을 둔다. 북쪽 끝까지 이동할 필요는 없다.'],
 ['water','기존 소리천 체험 낚시 데크','평화','낚시 중 전투와 추격이 들어오지 않는다.','넓은 잔물결, 돌 옆 그늘, 깊은 물의 차이로 물고기와 미끼를 선택한다.','물에 비친 다리 모양을 사진 조각과 맞춘다.','3~5분마다 활성 어군이 바뀐다. 낚시 기회는 개인별로 판정한다.'],
 ['arena5','기존 소리천 둔치 연속전','명당','지우개와 잉크를 넘긴 뒤 집게와 자를 상대한다. 다음 조합은 첫 무리의 이동 흔적으로 예고한다.','경계 밖 물풀에서 왕잠자리의 휴식 행동을 관찰한다.','물가의 자갈 세 곳에서 파도 도형의 순서를 읽는다.','2~4분마다 옆 둔치로 무리가 옮겨 간다. 강변 주 보행로까지 추격하지 않는다.'],
 ['bend','둔치와 보행교 사이 남쪽 접근 후보','명당','반사된 가짜 적과 발자국을 남기는 진짜 적을 구별한다.','물가에서 수초를 관찰해 어군이 향할 다음 포인트를 예상한다.','두 종류의 물결이 교차하는 순간에만 이어지는 화살표를 찾는다.','전투 3~5분, 어군 4~6분. 낚시 상호작용과 적 활동 반경은 분리한다.'],
 ['P8','소리천 보행교 촬영점','평화','보행교와 양쪽 진입로에 적을 배치하지 않는다.','다리 위에서 상류와 하류의 물고기 그림자만 기록한다.','물에 비친 세 가지 간판 색을 기억해 시네마 골목에서 순서를 복원한다.','해 질 무렵의 색 조합도 낮에 반사경으로 재현할 수 있다.'],
 ['P11','야당역 앞 촬영점','평화','역과 대기 공간에서 추격을 끊는다.','강변 식물과 가로 화단에서 같은 잎을 찾아 비교한다.','파란 지붕을 기준으로 어긋난 파노라마 조각을 정렬한다.','반대편에서 찍은 사진으로 한 장을 더 완성한다.'],
 ['theater','삼융시네마 옆 보행 후보','평화','상가와 골목에 공격 개체를 두지 않는다.','가게 앞 화분에서 밤에 피는 꽃의 낮 단서를 찾는다.','세 간판의 색이 보행교 반사광과 맞는 위치에서 그림을 이어 본다.','간판의 순서와 글자가 달라지는 개인 퍼즐을 제공한다.'],
 ['light','빛오름공원 북단 후보','도전','선택형 지역전에서 네온 잉크괴물이 남긴 실선과 반사된 점선을 구별한다.','밝은 곳과 그늘에서 볼 수 있는 곤충의 행동을 기록한다.','아래에서 본 빛의 패턴을 북쪽 끝에서 거꾸로 읽는다.','보스는 별도 전투 공간에서 시작한다. 실외에는 반사 흔적만 돌려 쓴다.'],
 ['LakeRose','꽃회랑과 분수 산책 수첩 지점','평화','정원 안에는 장식용 바람 리본만 둔다.','꽃색만 같은 장미를 꽃잎과 잎맥으로 구분한다.','꽃시계의 그림자와 분수 사이에서 아치를 겹쳐 본다.','개화 상태를 바꿔도 앞 단계의 단서를 계속 볼 수 있다.'],
 ['bankW','장미정원 서쪽 호수 윤곽에서 약 3m 떨어진 육지 후보','평화','물가를 향한 공격을 차단한다.','낚시 후보지다. 장미 꽃잎이 모이는 잔잔한 곳과 물결이 퍼지는 곳에 다른 미끼를 쓴다.','물에 비친 꽃회랑을 기준으로 나비정원 쪽 표식을 찾는다.','수면을 3칸으로 나눠 4~6분마다 활성 포인트를 바꾼다.'],
 ['LakeButterfly','나비정원 산책 수첩 지점','평화','곤충 호텔과 정원에는 공격 개체가 없다.','곤충 호텔에서 꽃꿀에 반응하는 나비와 쉬는 나비를 구별한다. 보호 화단은 사진으로만 기록한다.','좌우의 꽃 무늬가 다르게 배치된 한 곳을 찾아 날개 도안을 얻는다.','관찰 무리는 3~5분 간격으로 꽃을 옮긴다. 여러 명이 한 개체의 행동을 함께 기록한다.'],
 ['LakeMill','바람개비언덕 풍차 관찰점','평화','서쪽 풀밭을 향한 종이 연꼬리만 보인다.','바람을 따라 이동한 꽃가루와 씨앗을 관찰한다.','연의 위치와 풍차 날개의 방향이 맞는 관찰점을 찾는다.','반대 풍향에서 보이는 다른 실루엣을 기록한다.'],
 ['mill','풍차 서쪽의 공원 내부 후보','도전','풀밭에 떨어진 연을 들어 올리면 접힌 날개 무리와 바람막이 전투를 시작한다.','주변 풀밭에서 강아지풀과 억새의 이삭을 비교한다.','날개 네 장의 방향을 맞춰 접힌 편지를 펼친다.','정원 쪽 추격은 없다. 무리 흔적은 6~9분마다 바뀌고 선택 도전은 재시도할 수 있다.'],
 ['fair','유비파크 남쪽 접근 후보','도전','떨어진 포장지를 따라가면 종이 축제의 우두머리 회전목마가 보인다. 돌아오는 색 띠 사이로 이동한다.','장터 길 옆의 작은 꽃과 곤충이 만드는 모양을 기록한다.','바람에 찢긴 장터 천막 도안을 모은다.','별도 도전으로 분리한다. 장터 직행을 막지 않는다.'],
 ['LakeFair','유비파크 주말 소풍장터 관찰점','평화','공방과 천막 안은 교류 공간이다.','관찰한 꽃과 무늬를 바탕으로 미끼 통이나 나비 표찰을 꾸민다.','처마가 서로 다른 천막을 순서대로 찾아 지도에 도장을 남긴다.','진열품이 교체돼도 미완성 도안은 보존한다. 주중에도 방문할 수 있다.'],
 ['LakeHeron','억새 물결과 두루미 전망마루','평화','데크에서 싸움이 시작되지 않는다.','억새가 흔들리는 방향과 작은 수면 파동을 비교해 잠자리와 물고기를 구분한다.','두루미 사이에서만 보이는 은빛 물결의 모양을 찾는다.','3~5분마다 관찰 위치가 바뀐다. 억새 군락 안은 채집 없이 공동 관찰한다.'],
 ['bankE','억새 북쪽 호수 윤곽에서 약 3m 떨어진 육지 후보','평화','억새를 지나온 학생이 쉬어 가는 곳이다.','물풀 옆을 지나는 작은 어군에 짧은 찌와 작은 미끼를 시도한다.','수면의 작은 점들이 억새와 같은 방향으로 흔들리는 시점을 기록한다.','낚시 후보지다. 3~5분마다 어군이 옮겨 간다. 관찰만으로도 진행한다.'],
 ['LakeSplash','고래 물놀이터 관찰점','평화','물놀이터에는 공격 개체를 두지 않는다.','물줄기 뒤의 색을 기록하고 호숫가의 수초 색과 비교한다.','고래 꼬리와 세 물줄기의 높낮이를 눈으로 읽어 물결 악보를 연다.','높낮이 순서가 바뀐다. 소리 정보를 점과 선으로도 보여 준다.'],
 ['northE','동쪽 호반의 물 경계에서 약 3m 떨어진 육지 후보','평화','보스전과 분리된 조용한 긴 낚시 코스다.','큰 물결과 반짝이는 작은 물결을 골라 깊은 물 낚시를 시도한다.','잔물결로 쓴 점선을 고래 광장의 악보와 비교한다.','일반 어군은 4~6분마다 순환한다. 특수 어군은 두 물결의 방향을 읽으면 개인별로 접근할 수 있다.'],
 ['wave','물놀이터 서쪽 공원 접근 후보','도전','물결 흔적을 따라가면 큰 고리와 작은 고리 사이로 이동하는 훈련을 시작한다.','흔들리는 풀의 끝에서 물기가 마른 자리를 찾는다.','뒤집힌 물결 무늬를 앞뒤로 맞춰 두 번째 악보를 얻는다.','선택한 학생만 훈련한다. 자유 산책 경로에는 파동이 나오지 않는다.'],
 ['ripple','물놀이터 북동쪽 공원 접근 후보','도전','악보를 지키는 메아리 고래와 별도 공간에서 대결한다. 잔물결의 고리와 점으로 안전지대를 예고한다.','공원 안쪽 날개 무늬를 억새 데크의 관찰 카드와 비교한다.','고래 꼬리 방향에서 시작해 물결 악보의 빈칸을 채운다.','한 명도 공략 가능하다. 여러 명이 참가하면 서로 다른 구역의 고리를 나눠 맡는다.']
]
const courses=[
 ['교문 밖 첫 흔적','gate life battle arena1'],
 ['서쪽 놀이터 모빌','gate P1 P3 P4'],
 ['실개천과 비행기','gate brook P2 square'],
 ['시비에서 북쪽 숲으로','bus1 P5 arena2 woods'],
 ['쉼터와 동쪽 숲','bus2 P6 shelter'],
 ['서쪽 상가 답사','bus1 western'],
 ['시비와 기와지붕 종주','bus1 P5 arena2 woods P6 bus2'],
 ['바람개비와 돌진','bus3 P7 arena3 ridge'],
 ['동쪽 연꼬리 추적','bus3 P7 east'],
 ['북쪽 풍향 리본','bus3 tower'],
 ['마을의 첫 연','bus3 four'],
 ['물고기와 두 번째 물결','bus4 water arena5 bend'],
 ['반사광과 시네마','bus5 P11 P8 theater'],
 ['북쪽의 네온 자국','bus5 light'],
 ['물가에서 역까지','bus4 water arena5 bend P8 P11'],
 ['꽃회랑과 호반','bus7 LakeRose bankW'],
 ['나비 날개와 연꼬리','bus7 LakeRose bankW LakeButterfly LakeMill mill'],
 ['유비파크 소풍','bus7 fair LakeFair'],
 ['억새 관찰과 낚시','bus8 bankE LakeHeron'],
 ['고래와 메아리','bus8 LakeSplash wave ripple northE'],
 ['은빛 데크에서 고래까지','bus8 LakeHeron LakeSplash']
]
const area=p=>districts.findIndex(d=>d===districtAt(p.x,p.z))
const sites=rows.map(([id,now,mode,battle,life,quest,again],i)=>{
 const [x,z,name]=extra[id]??[]
 const point=existing[id]??{x,z,name}
 const region=area(point)
 assert.ok(region>=0&&inside(map.boundary,point.x,point.z)&&world.walkable(point.x,point.z),id)
 return {id,region,n:i+1,x:point.x,z:point.z,name:point.name,fresh:!!extra[id],now,mode,battle,life,quest,again}
})
const allPoints=Object.fromEntries([...stops,...sites].map(p=>[p.id,p]))
assert.equal(new Set(sites.map(s=>s.id)).size,sites.length)
const totals=key=>plans[0][key].map((_,i)=>plans.reduce((a,d)=>a+d[key][i],0))
assert.deepEqual(totals(5),[100,40,40,40,120])
assert.deepEqual(totals(6),[30,10,5])
const routes=courses.map(([name,sequence])=>{
 const ids=sequence.split(' '),start=allPoints[ids[0]],region=area(start)
 const steps=[[start.x,start.z]],crossed=new Set()
 let prev=start,length=0
 for(const id of ids.slice(1)){
  const goal=allPoints[id]
  assert.ok(goal&&area(goal)===region,name+' '+id)
  const path=world.route(prev,goal)
  assert.ok(path.length,name+' 경로 없음 '+id)
  for(const next of path){
   const span=Math.hypot(prev.x-next.x,prev.z-next.z)
   for(let k=0;k<=Math.ceil(span*5);k++){
    const t=k/Math.max(1,Math.ceil(span*5))
    const x=prev.x+t*(next.x-prev.x),z=prev.z+t*(next.z-prev.z)
    assert.ok(world.walkable(x,z),name+' 장애물 '+x+','+z)
    const d=area({x,z})
    if(d!==region)crossed.add(d)
   }
   length+=span
   steps.push([next.x,next.z])
   prev=next
  }
  assert.ok(Math.hypot(goal.x-prev.x,goal.z-prev.z)<.25,id)
 }
 console.log(name,Math.round(length),...crossed)
 return {name,region,ids,steps,length:Math.round(length),crossed:[...crossed]}
})
for(const s of sites)assert.ok(routes.some(r=>r.ids.includes(s.id)),s.id)
console.log('지점',sites.length,'기존',sites.filter(s=>!s.fresh).length,'신규',sites.filter(s=>s.fresh).length)
assert.ok(routes.every(r=>!r.crossed.length),'구역 밖을 지나는 코스를 조정하세요.')
const csv=[['번호','교사 권역','근거','지점','게임 X (m)','게임 Z (m)','지형·현재 기능','운영 제안','전투 제안','생활 제안','탐험 제안','재방문·출현 제안','접근 코스 (전체 길이)'],
 ...sites.map(p=>[p.n,regions[p.region].name,p.fresh?'후보 좌표':'기존 지점',p.name,p.x,p.z,p.now,p.mode,p.battle,p.life,p.quest,p.again,
 routes.filter(r=>r.ids.includes(p.id)).map(r=>r.name+' '+r.length+'m').join(' / ')])]
writeFileSync('../map/운정_콘텐츠_배치표.csv','\ufeff'+csv.map(row=>row.map(c=>'"'+String(c).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
const line=xy=>'M'+xy.map(([x,z])=>Number(x.toFixed(1))+','+Number(z.toFixed(1))).join(' ')
let base=''
for(const [layer,fill,stroke,w] of [
 ['green','#d5e6c6','none',0],['park','#b5d9b1','#a7ce9e',1],['lake','#98d7e4','#79c0cc',2],['campus','#ffe0a6','#e3c584',1],
 ['building','#d5d3c9','#c7c5b9',1],['pitch','#b1d3b5','none',0],['playground','#efc08b','none',0],
 ['water','#83c9da','#80c8d7'],['path','none','#fffef6',2.1],['road','none','#d0ccbd'],['road','none','#fffef8',5],['rail','none','#899b9e',4]
]){
 const widths=new Map()
 for(const f of map.features)if(f.layer===layer&&f.xy.length>1){
  const size=w??Math.max(3,Math.round(f.width||0)),key=[size,f.closed?fill:'none'].join('|')
  if(!widths.has(key))widths.set(key,[])
  widths.get(key).push(line(f.xy)+(f.closed?'Z':'')+(f.holes??[]).map(h=>line(h)+'Z').join(''))
 }
 for(const [key,parts] of widths){
  const [width,color]=key.split('|')
  base+='<path fill-rule="evenodd" fill="'+color+'" stroke="'+stroke+'" stroke-width="'+width+'" d="'+parts.join('')+'"/>'
 }
}
const html=`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>운정 월드 · 한 학기 콘텐츠 기획도</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f6f7f2;color:#193c38;font:15px/1.55 system-ui,"Malgun Gothic",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:1460px;margin:auto;padding:24px 3vw 50px}
h1,h2,h3,p{margin:0;letter-spacing:-.035em}h1{font-size:clamp(23px,3vw,33px);line-height:1.24}h2{font-size:22px}h3{font-size:16px}
button,select{font:inherit;color:inherit;cursor:pointer;background:white;border:1px solid #cfdbd3;border-radius:10px;padding:8px 12px}
button:hover,select:hover{border-color:#16705b;background:#effaf4}
button:focus-visible,select:focus-visible,[role=button]:focus-visible{outline:3px solid #ef9535;outline-offset:2px}
button[aria-pressed=true]{background:#135b4d;color:white;border-color:#135b4d}
header,.row,nav,.legend,.chips{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header,.row{justify-content:space-between}
header b,.eyebrow{color:#26715e;font-size:12px;font-weight:750;letter-spacing:.07em}
small,.meta{color:#536b64;font-size:13px}nav{margin:18px 0 14px}nav button{font-size:14px;font-weight:650}
.layout{display:grid;grid-template-columns:1.32fr 1fr;gap:18px;align-items:start}
.frame,aside,details{background:white;border:1px solid #d9e2da;border-radius:18px}
.frame{position:sticky;top:10px;overflow:hidden}
.map{position:relative;background:#e5efeb;overflow:hidden;isolation:isolate}
#atlas{width:100%;height:clamp(435px,67vh,770px);display:block;touch-action:none;cursor:grab;user-select:none}
#atlas [role=button]{cursor:pointer}
#atlas text{font-family:inherit;font-weight:700;pointer-events:none}
.controls{position:absolute;right:12px;bottom:14px;display:grid;gap:5px}
.controls button{width:42px;height:42px;padding:0;font-size:20px;box-shadow:0 1px 5px #12362c19}
#fit{font-size:13px;font-weight:650}
.north{position:absolute;top:12px;right:14px;text-align:center;font-size:12px;line-height:1.2;font-weight:750;pointer-events:none}
.scale{position:absolute;bottom:12px;left:12px;pointer-events:none;background:#ffffffdd;font-size:11px;padding:4px 7px;border-radius:6px}
#meter{height:5px;border:solid #34514d;border-width:0 1px 2px}
.legend{padding:11px 15px;gap:6px 16px;font-size:13px}
.legend strong{color:#126751}.legend em{font-style:normal;color:#ae5125}
.credit{padding:0 15px 12px;color:#617870;font-size:11px}
aside{padding:21px;min-width:0}
aside p,details p{margin:6px 0 13px}
.summary{border-radius:12px;padding:13px 15px;color:#2b584d;background:#edf6f0;margin:12px 0;font-size:14px}
.summary b{display:block;margin-bottom:3px;color:#135342}
.entry{display:grid;width:100%;grid-template-columns:28px 1fr 14px;gap:10px;align-items:center;padding:10px 0;text-align:left;border:0;border-radius:0;border-top:1px solid #e5ebe6}
.entry .num{border-radius:9px;display:grid;place-items:center;height:28px;background:#e2f2ea;color:#185c49;font-weight:700;font-size:13px}
.entry small{display:block;margin-top:2px}
.entry b{font-size:15px}
select{display:block;width:100%;max-width:100%;margin:6px 0;background:#fcfdfb;text-overflow:ellipsis}
.chips{gap:5px;margin:9px 0 15px}.chips button{font-size:13px;padding:6px 9px}
.chips button span{font-weight:750;margin-right:5px}
.place{border-top:1px solid #d9e2da;padding-top:15px}
.place h3{font-size:19px}.tag{font-size:12px;font-weight:700;color:#874919;background:#fff0db;border-radius:8px;padding:4px 9px}
.task{display:grid;grid-template-columns:44px 1fr;gap:8px;margin-top:12px;font-size:14px}
.task b{align-self:start;border-radius:7px;text-align:center;font-size:13px;line-height:1.8;background:#f4e8e2;color:#963e20}
.task.life b{background:#def1e4;color:#145d40}.task.find b{background:#e3eefc;color:#245992}.task.wait b{background:#f0edf7;color:#59458e}
details{margin-top:16px;padding:13px 19px}summary{font-weight:700;cursor:pointer}
table{border-collapse:collapse;width:100%;font-size:14px;margin:13px 0}td,th{padding:9px 6px;border-bottom:1px solid #dce6df;text-align:right}th:first-child,td:first-child{text-align:left}
.table{overflow:auto}thead,tfoot{background:#f1f6f1}tfoot{font-weight:700}
#hint{position:absolute;pointer-events:none;top:12px;left:12px;border-radius:10px;background:#123e35;color:white;padding:6px 12px;font-size:13px;max-width:78%}
@media(max-width:920px){main{padding:14px}.layout{grid-template-columns:1fr}.frame{position:relative;top:auto}#atlas{height:clamp(340px,54vh,600px)}nav{gap:5px}nav button{font-size:13px;padding:6px 8px}aside{padding:16px}table{min-width:650px}.legend{font-size:12px;gap:4px 10px}.entry{padding:12px 0}}
</style>
</head>
<body><main>
<header><div><b>GROWING STARS 2　 /　운정 월드 기획안 01</b><h1>산책에서 시작하는 한 학기</h1></div><div class="meta">저장 학급 기본 지도 · 게임 적용 전<br>6개 활동 권역 + 남쪽 예비 구역</div></header>
<nav id="nav" aria-label="권역 선택"></nav>
<div class="layout">
<section class="frame" aria-label="배치 지도">
<div class="map">
<svg id="atlas" xmlns="http://www.w3.org/2000/svg" aria-label="운정초와 운정호수공원 콘텐츠 제안 지도">
<defs><clipPath id="rim"><path d="${line(map.boundary)}Z"/></clipPath></defs>
<g id="space" stroke-linejoin="round" stroke-linecap="round">
<g clip-path="url(#rim)"><rect x="-1100" y="-2050" width="2500" height="2700" fill="#f9f4e5"/>${base}<g id="areas"></g></g>
<path d="${line(map.boundary)}Z" fill="none" stroke="#658d80" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
<g id="course"></g></g><g id="labels"></g>
</svg>
<div class="north">▲<br>북</div><div id="hint" hidden></div>
<div class="scale"><div id="metres"></div><div id="meter"></div></div>
<div class="controls"><button id="plus" aria-label="확대">+</button><button id="minus" aria-label="축소">−</button><button id="fit">맞춤</button></div>
</div>
<div class="legend" id="legend"></div>
<div class="credit">게임 안 보행 경로 · 실제 길 안내용이 아닙니다.　지도 원자료 © OpenStreetMap contributors · ODbL</div>
</section>
<aside id="info" aria-live="polite"></aside>
</div>
<details open><summary>한 학기 제작 목표와 권역별 분량</summary>
<div class="table"><table><thead><tr><th>권역</th><th>전투 상황</th><th>일반 / 정예 / 보스</th><th>곤충</th><th>식물</th><th>물고기</th><th>탐험지</th></tr></thead>
<tbody id="budget"></tbody><tfoot><tr><td>합계</td><td>100</td><td>30 / 10 / 5</td><td>40</td><td>40</td><td>40</td><td>120</td></tr></tfoot></table></div>
<p class="meta">지도의 42곳은 여러 활동이 시작되는 대표 지점이다. 표는 최종 제작 목표다. 같은 종과 적은 최초 대표 서식 권역에 한 번만 센다. 전투 상황은 지형과 적의 배치, 공략법이 달라지는 조합이다.</p>
<p>100일 동안 하루 20분 중 8분은 산책, 2분은 준비와 정리, 10분은 집중 활동으로 가정했다. 전투는 100가지 상황을 평균 5회씩 2분, 생활은 핵심 80종을 발견·접근·채집 또는 촬영·행동 비교·전시 등 평균 5회씩 2분 30초, 탐험은 핵심 100곳을 다른 단서로 2회씩 5분 즐기면 각각 1,000분이다. 생활 40종과 탐험 20곳은 선택 분량이다.</p>
<p>공통 목표는 주 1회쯤 친구에게 알려 주고 싶은 장소를 새로 만나는 것이다. 한 분야만 해도 지역 기념품을 얻는다. 결석하거나 친구보다 늦게 도착해도 단서와 보상이 사라지지 않는다.</p>
</details>
<details><summary>출현 규칙 · 24명이 한곳에 모이면</summary>
<p>주 보행로와 정류장에서는 시선이 머무는 풍경을 우선한다. 탐색 도구를 들 때 가까운 꽃가루·잎 흔들림·발자국만 강조한다. 조용히 지나가면 전투는 시작되지 않는다. 다음 장소가 멀면 30~60초 간격으로 풍경이 바뀌거나 길을 읽을 수 있는 표식을 둔다.</p>
<p>명당 한 곳에 후보 지점 3~5개를 흩어 두고 1~2곳만 활성화한다. 제시한 시간은 무리나 어군의 위치가 바뀌는 주기다. 참가자가 몰리면 추가 지점을 열고 관찰과 전투는 기여한 학생별로 인정한다. 개체 소장은 한 명에게, 늦은 학생에게는 같은 종의 다른 흔적을 준다.</p>
<p>생활을 고른 24명이 하루 4회씩 조사하면 반 전체 96회다. 이 중 직접 소장할 개체는 일부로 두고 나머지는 관찰·비교·방사 기록으로 남긴다. 교실 전시는 학생당 한 자리와 하루 한 번 교체를 유지한다. 서식 환경, 행동 관찰, 여러 날의 변화를 모아 공동 정원을 키운다.</p>
<p>첫 검수는 교문과 새암 숲터, 소리천에서 각각 혼자·6명·24명으로 진행한다. 첫 단서를 발견할 때까지 걸린 시간, 아무것도 못 한 대기 시간, 20분 후 새로운 기록 수, 산책길의 강제 교전 수를 비교한다. 목표는 주 보행로 강제 교전 0회, 5분 안에 한 가지 활동 완료, 한 자리 연속 포획보다 여러 지점을 도는 편이 유리한 흐름이다.</p>
</details>
<details><summary>지도 근거와 아직 확인할 사항</summary>
<p>저장 학급의 운정 외곽선, 교사 권역, 정류장, 촬영·도전 지점, 산책 수첩 좌표와 서버 충돌 자료를 사용했다. 기본 개방 상태에서 출발점부터 표시된 순서대로 길찾기를 실행하고, 선을 최대 20cm 간격으로 검사했다. 이동 시간은 야외 최고 속도 5.32m/s의 이론값이며 정차·셔틀 탑승·관찰·귀환 시간은 제외했다.</p>
<p>지도 핀은 학생이 설 자리다. 적의 전투 반경, 카메라 시야, 낚싯줄이 닿는 수면, 꽃밭과 장식물 사이 공간은 현장에서 추가 검수해야 한다. 생물과 사건은 게임용 제안이며 실제 지역 생태 조사 자료와 구별한다. 교사 설정으로 구역을 닫거나 개인 배치를 적용한 경우 경로가 달라질 수 있다.</p>
</details>
</main>
<script>
const {regions,sites,routes,stops,rim}= ${JSON.stringify({regions,sites,routes,stops,rim:map.boundary}).replaceAll('<','\\u003c')}
const $=id=>document.getElementById(id)
const colors=['#12664e','#855223','#516833','#834667','#15647d','#48579c','#727a74']
const names=['운정초','새암·한빛','오름공원','소리천·야당','호수 서·중앙','호수 동쪽','남쪽 예비']
const anchors=[[-30,-65],[-553,-268],[-94,-797],[569,-369],[117,-1396],[790,-1524],[-45,294]]
const points=Object.fromEntries([...sites,...stops].map(p=>[p.id,p]))
const svg=$('atlas')
let region=-1,route=-1,pick=null,drag=null,ignore=false,scale=1,cx=0,cy=0
const buttons=(i,name)=>'<button data-region="'+i+'" aria-pressed="'+(i===region)+'">'+name+'</button>'
const localSites=()=>sites.filter(s=>s.region===region&&(route<0||routes[route].ids.includes(s.id)))
const localRoutes=()=>routes.filter(r=>r.region===region)
function selectRegion(i){
 region=i;route=-1;pick=localSites()[0]?.id
 render();fit()
}
function selectRoute(i){
 route=i;pick=(routes[i]?.ids.map(id=>points[id]).find(p=>p.n)??localSites()[0])?.id
 render();fit()
}
function selectPoint(id){
 pick=id
 const p=points[id]
 if(Math.abs(p.x-cx)*scale>svg.clientWidth*.42||Math.abs(p.z-cy)*scale>svg.clientHeight*.4){cx=p.x;cy=p.z}
 render();draw()
}
function card(s){
 return '<div class="place"><div class="row"><h3>'+s.n+'　'+s.name+'</h3><span class="tag">'+s.mode+'</span></div>'+
 '<div class="meta">'+(s.fresh?'◇ 신규 접근 후보':'● 기존 지점')+'　X '+s.x+'　Z '+s.z+'</div><p>'+s.now+'</p>'+
 [['전투','',s.battle],['생활','life',s.life],['탐험','find',s.quest],['반복','wait',s.again]].map(([key,cl,text])=>'<div class="task '+cl+'"><b>'+key+'</b><div>'+text+'</div></div>').join('')+'</div>'
}
function render(){
 $('nav').innerHTML=buttons(-1,'전체 지도')+names.map((name,i)=>buttons(i,name)).join('')
 $('hint').hidden=true
 const d=regions[region],r=routes[route]
 $('areas').innerHTML=regions.map((z,i)=>'<polygon points="'+z.xy.join(' ')+'" data-region="'+i+'" fill="'+colors[i]+'" fill-opacity="'+(region<0?.11:i===region?.04:.19)+'" stroke="'+colors[i]+'" stroke-width="'+(i===region?2.4:1.2)+'" vector-effect="non-scaling-stroke" stroke-dasharray="5 4"/>').join('')
 $('course').innerHTML=r?['#ffffff','#154a46'].map((color,i)=>'<polyline points="'+r.steps.join(' ')+'" stroke="'+color+'" vector-effect="non-scaling-stroke" stroke-width="'+(i?3.5:7)+'" fill="none"/>').join(''):''
 $('legend').innerHTML=region<0?'<strong>권역 이름을 누르면 상세 배치가 열립니다</strong><span>점선　교사 권역</span><span>회색　예비</span>':'<strong>● 기존 지점</strong><em>◇ 신규 후보</em><span>▣ 셔틀</span><span>실선　선택한 길</span>'
 if(!d){
  $('info').innerHTML='<span class="eyebrow">한 학기 · 하루 20분</span><h2>오늘은 어느 쪽으로 갈까?</h2><p>익숙한 길에는 풍경을, 길을 벗어난 곳에는 발견을 둔다. 적을 찾는 학생은 흔적을 쫓고 친구와 걷는 학생은 같은 길을 편안하게 지난다.</p><div class="summary"><b>기존 24곳 · 신규 후보 18곳 · 도보 코스 21개</b>번호는 접근 지점이다. 각 지점의 전투·생활·탐험과 출현 주기는 기획 제안이다.</div>'+
    regions.map((a,i)=>'<button class="entry" data-region="'+i+'"><span class="num">'+(i+1)+'</span><div><b>'+a.title+'</b><small>'+a.tag+' · '+sites.filter(s=>s.region===i).length+'곳</small></div>›</button>').join('')
  return
 }
 const entries=localSites().sort((a,b)=>r?r.ids.indexOf(a.id)-r.ids.indexOf(b.id):a.n-b.n)
 const secs=r?Math.ceil(r.length/5.32):0
 $('info').innerHTML='<span class="eyebrow">'+(region+1)+'　/　'+d.tag+'</span><h2>'+d.title+'</h2><p>'+d.desc+'</p><div class="summary"><b>길 위의 원칙</b>'+d.safety+'</div>'+
 (entries.length?'<label for="route"><b>도보 코스</b></label><select id="route"><option value="-1">권역 전체 · '+localRoutes().length+'개 코스</option>'+
 localRoutes().map(t=>'<option value="'+routes.indexOf(t)+'" '+(t===r?'selected':'')+'>'+t.name+'　'+t.length+'m</option>').join('')+'</select>'+
 (r?'<div class="meta">'+r.ids.map(id=>points[id].name+(id.startsWith('bus')?' 정류장':'')).join(' → ')+'<br>한 방향 '+r.length+'m · 최고 속도 기준 '+(secs>=60?Math.floor(secs/60)+'분 ':'')+secs%60+'초</div>':'<div class="meta">코스를 선택하면 게임 안 보행 경로가 표시됩니다.</div>')+
 '<div class="chips">'+entries.map(s=>'<button data-point="'+s.id+'" aria-pressed="'+(pick===s.id)+'"><span>'+(s.fresh?'◇ ':'')+s.n+'</span>'+s.name+'</button>').join('')+'</div>'+card(points[pick]):'')+
 '<div class="summary"><b>'+(entries.length?'권역 이야기':'후속 검토')+'</b>'+d.reward+'</div>'
 const el=$('route')
 if(el)el.onchange=()=>selectRoute(Number(el.value))
}
function fit(){
 const q=route>=0?routes[route].steps:region<0?rim:localRoutes().flatMap(r=>r.steps)
 const data=q.length?q:rim.filter(a=>a[1]>90).concat([[-649,100],[636,100]])
 const xs=data.map(a=>a[0]),zs=data.map(a=>a[1])
 const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z
 cx=x+w/2;cy=z+h/2
 const margin=region<0?38:94
 scale=Math.min((svg.clientWidth-margin)/Math.max(95,w),(svg.clientHeight-margin)/Math.max(85,h))
 draw()
}
function draw(){
 const w=svg.clientWidth,h=svg.clientHeight,tx=w/2-cx*scale,ty=h/2-cy*scale
 // 좁은 화면에서도 기준점은 고정하고 겹치는 표지만 밖으로 뺀다.
 const boxes=[[w-33,h-83,49,148],[54,h-29,100,38],[w-22,25,24,36]]
 let leaders=''
 function loc(x,z,bw,bh,clamp=false){
  const x0=tx+x*scale,y0=ty+z*scale
  if(x0<0||x0>w||y0<0||y0>h)return 'translate('+x0+' '+y0+')'
  let a=x0,b=y0
  outer:for(let r=0;r<=180;r+=6){
   for(let i=0;i<16;i++){
    const u=x0+r*Math.cos(Math.PI*i/8),v=y0+r*Math.sin(Math.PI*i/8)
    a=clamp?Math.max(bw/2+3,Math.min(w-bw/2-3,u)):u
    b=v
    if(a<bw/2||b<bh/2||a>w-bw/2||b>h-bh/2)continue
    if(!boxes.some(([xx,yy,ww,hh])=>Math.abs(xx-a)<(ww+bw)/2+3&&Math.abs(yy-b)<(hh+bh)/2+3))break outer
   }
  }
  boxes.push([a,b,bw,bh])
  if(Math.hypot(a-x0,b-y0)>10)leaders+='<path stroke="#315450" stroke-width="1.4" d="M'+x0+' '+y0+'L'+a+' '+b+'"/><circle cx="'+x0+'" cy="'+y0+'" r="3.3" fill="#264d47" stroke="white"/>'
  return 'translate('+a+' '+b+')'
 }
 $('space').setAttribute('transform','translate('+tx+' '+ty+') scale('+scale+')')
 const dist=[1,2,5,10,20,50,100,200,500,1000].filter(m=>m*scale<92).at(-1)||1
 $('meter').style.width=(dist*scale)+'px'
 $('metres').textContent=dist+' m'
 let content=''
 if(region<0){
  content=names.map((nm,i)=>{
   const [x,z]=anchors[i],wide=w<460?13:15,a=wide*(nm.length+1)+14
   return '<g role="button" data-region="'+i+'" transform="'+loc(x,z,a,30,true)+'"><rect x="'+(-a/2)+'" y="-15" width="'+a+'" height="30" rx="11" fill="'+colors[i]+'" stroke="white" stroke-width="1.6"/><text text-anchor="middle" y="5" fill="white" font-size="'+(wide-1)+'">'+nm+'</text></g>'
  }).join('')
 }else{
  for(const s of localSites()){
   const on=s.id===pick,color=s.fresh?'#a14b1d':'#126650'
   content+='<g role="button" transform="'+loc(s.x,s.z,40,40)+'" data-point="'+s.id+'" data-name="'+s.name+'">'+
    (on?'<circle r="20" fill="#ffd464" fill-opacity=".65" stroke="#594212" stroke-width="1"/>':'')+
    (s.fresh?'<rect x="-11.3" y="-11.3" width="22.6" height="22.6" transform="rotate(45)" rx="4"':'<circle r="12.8"')+' fill="'+color+'" stroke="white" stroke-width="2"/><text y="4.1" font-size="12" fill="white" text-anchor="middle">'+s.n+'</text></g>'
  }
  for(const p of stops.filter(s=>route>=0?routes[route].ids.includes(s.id):localRoutes().some(r=>r.ids.includes(s.id)))){
   content+='<g transform="'+loc(p.x,p.z,19,19)+'" data-name="'+p.name+' 정류장"><rect x="-9" y="-9" width="18" height="18" fill="#384958" rx="4" stroke="white" stroke-width="1.5"/><text y="4" text-anchor="middle" font-size="11" fill="white">B</text></g>'
  }
 }
 $('labels').innerHTML='<g pointer-events="none">'+leaders+'</g>'+content
}
function zoom(f,x=svg.clientWidth/2,y=svg.clientHeight/2){
 const n=Math.min(9,Math.max(.07,scale*f))
 cx+=(x-svg.clientWidth/2)*(1/scale-1/n);cy+=(y-svg.clientHeight/2)*(1/scale-1/n)
 scale=n;draw()
}
document.addEventListener('click',e=>{
 if(ignore&&svg.contains(e.target))return
 const a=e.target.closest('[data-region]'),b=e.target.closest('[data-point]')
 if(a)selectRegion(Number(a.dataset.region))
 if(b)selectPoint(b.dataset.point)
})
svg.onpointerdown=e=>{ignore=false;drag={x:e.clientX,z:e.clientY,cx,cy,id:e.pointerId}}
svg.onpointermove=e=>{
 const target=e.target.closest('[data-name]')
 $('hint').hidden=!target||!!drag
 if(target)$('hint').textContent=target.dataset.name
 if(!drag||drag.id!==e.pointerId)return
 const dx=e.clientX-drag.x,dz=e.clientY-drag.z
 if(!ignore&&Math.hypot(dx,dz)<5)return
 ignore=true;svg.setPointerCapture(e.pointerId);cx=drag.cx-dx/scale;cy=drag.cy-dz/scale;draw()
}
svg.onpointerleave=()=>{$('hint').hidden=true}
window.addEventListener('pointerup',()=>{drag=null})
svg.onpointercancel=()=>{drag=null}
svg.onwheel=e=>{if(!e.ctrlKey&&!e.shiftKey)return;e.preventDefault();const b=svg.getBoundingClientRect();zoom(e.deltaY>0?.8:1.25,e.clientX-b.left,e.clientY-b.top)}
$('fit').onclick=fit;$('plus').onclick=()=>zoom(1.45);$('minus').onclick=()=>zoom(1/1.45)
$('budget').innerHTML=regions.slice(0,6).map((r,i)=>'<tr><td>'+names[i]+'</td><td>'+r.quota[0]+'</td><td>'+r.foes.join(' / ')+'</td>'+r.quota.slice(1).map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')
new ResizeObserver(fit).observe(svg)
selectRegion(-1)
</script></body></html>`
writeFileSync('../map/운정_콘텐츠_기획도.html',html)
