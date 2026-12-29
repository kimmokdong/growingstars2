import * as T from 'three'
import type {BioCard,Life,Zone} from './ecology.ts'
import {plant,bed,rng,tex,slowWind,type Specimen} from './botanyCraft.ts'
import {meadow,flowerbed} from './botanyField.ts'
import {vegetable,pond} from './botanyGarden.ts'
import {sensory,tropics} from './botanyGlass.ts'

// 실제 치수는 대표 표본에서 측정할 부분을 함께 표시한다. 가상 모형의 확대율은 종별로 다르다.
const data:[string,string,string,number,string,string,string,string,string][]=[
 ['dandelion','민들레','Taraxacum platycarpum',40,'꽃차례 지름','햇볕 드는 풀밭','가느다란 부리 끝의 갓털이 열매를 바람에 실어 보내요.','바람 보내기','https://ncpms.rda.go.kr/npms/WeedsInfoSearchDtlR.np?wdCode=W00000113'],
 ['whiteclover','토끼풀','Trifolium repens',20,'꽃차례 지름','잔디밭','둥근 꽃 한 송이는 작은 꽃 수십 개가 모인 꽃차례예요.','네 잎 찾기','https://projects.sare.org/media/pdf/L/i/c/Lichtenberg_Plant_Guide_02Feb2024__compressed.pdf#page=36'],
 ['foxtail','강아지풀','Setaria viridis',8,'센털 길이','길가 풀밭','작은 이삭마다 하나에서 세 가닥의 긴 센털이 나 있어요.','이삭에 돌풍 보내기','https://weedid.missouri.edu/weedinfo.cfm?weed_id=258'],
 ['morningglory','나팔꽃','Ipomoea nil',45,'꽃부리 길이','햇빛 드는 울타리','줄기가 지지대를 감고 자라요. 긴 통 끝에서 꽃부리가 나팔 모양으로 벌어져요.','아침 개화 보기','https://apps.lucidcentral.org/rainforest/text/entities/ipomoea_nil.htm'],
 ['balsam','봉선화','Impatiens balsamina',30,'꽃 길이','화단 가장자리','익은 열매를 건드리면 껍질이 말리면서 씨가 멀리 튀어나가요.','익은 열매 톡','https://plants.ces.ncsu.edu/plants/impatiens-balsamina/common-name/balsam/'],
 ['sunflower','해바라기','Helianthus annuus',210,'꽃차례 지름','햇볕 드는 들판','가운데 작은 꽃들이 촘촘한 나선을 그려요. 꽃마다 열매가 하나씩 맺혀요.','나선 따라가기','https://www.kew.org/plants/sunflower'],
 ['bean','강낭콩','Phaseolus vulgaris',140,'꼬투리 길이','텃밭','싹이 날 때 두꺼운 떡잎이 지상으로 올라와요. 꼬투리 안에는 씨가 한 줄로 자라요.','발아 과정 보기','https://ecocrop.apps.fao.org/ecocrop/srv/en/cropView?id=1668'],
 ['strawberry','딸기','Fragaria × ananassa',23,'꽃 지름','햇볕 드는 밭','길게 뻗은 기는줄기에서 새 포기가 뿌리내려요. 겉에 박힌 알갱이가 각각 열매예요.','새 포기 키우기','https://www.nparks.gov.sg/florafaunaweb/flora/6/6/6638'],
 ['cherry','방울토마토','Solanum lycopersicum var. cerasiforme',19,'열매 지름','지주가 있는 텃밭','노란 별 모양 꽃이 진 자리에서 초록 열매가 자라고, 익으면서 붉어져요.','열매 익히기','https://apps.lucidcentral.org/plants_se_nsw/text/entities/solanum_lycopersicum.htm'],
 ['cattail','부들','Typha orientalis',85,'열매 이삭 길이','얕은 물가','수꽃은 위에, 암꽃은 아래에 달려요. 갈색 이삭이 익으면 솜털이 풀려나요.','솜털 날리기','https://www.nongsaro.go.kr/portal/ps/psz/psza/contentSub.ps?cntntsNo=204977&detailSrch=&menuId=PS04103&pageIndex=14&pageSize=10&pageUnit=6&sDtlSrchText=&sText=&sType=sCntntsSj'],
 ['lotus','연꽃','Nelumbo nucifera',410,'잎 지름','진흙 바닥의 연못','물 위로 솟은 잎의 표면은 물에 잘 젖지 않아 물방울이 구슬처럼 굴러요.','이슬 굴리기','https://nas.er.usgs.gov/queries/FactSheet.aspx?lang=en&speciesID=244'],
 ['waterlily','수련','Nymphaea tetragona',63,'꽃 지름','잔잔한 연못','물에 뜬 잎에 깊은 틈이 있어요. 흰 꽃은 낮에 열리고 저녁에 오므라들어요.','낮과 밤 바꾸기','https://use.go.kr/uwf/user/bbs/BD_selectBbs.do?q_bbsDocNo=20260521112807786&q_bbsSn=2155'],
 ['barrel','선인장','Echinocactus grusonii',480,'줄기 지름','건조한 바위 지대','금호선인장의 둥근 줄기에는 굵은 주름이 있고, 가시가 자라는 자리는 줄지어 있어요.','정수리 꽃 피우기','https://media.huntington.org/ISI/ISI2013/2013-02.html'],
 ['sensitive','미모사','Mimosa pudica',11,'작은 잎 길이','열대의 햇볕 드는 풀밭','건드리면 잎자루 밑부분의 물 압력이 변해서 작은 잎이 접히고 잎자루가 처져요.','잎 건드리기','https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A313242-2/general-information'],
 ['flytrap','파리지옥','Dionaea muscipula',30,'덫 너비','영양분이 적은 습지','약 20초 안에 감각털이 두 번 자극되면 덫이 빠르게 닫혀요.','감각털 한 번 톡','https://www.huntington.org/sites/default/files/volunteer-academy/cc2flytrapbkgrnd.pdf#page=1'],
 ['pitcher','벌레잡이통풀','Nepenthes sp.',180,'벌레잡이통 길이','습한 열대 숲','잎 끝 덩굴에서 통이 자라요. 미끄러운 테두리를 따라 먹이가 빠져도 뚜껑은 열려 있어요.','미끄럼 관찰','https://plants.ces.ncsu.edu/plants/nepenthes/common-name/monkey-cups/'],
 ['victoria','빅토리아수련','Victoria amazonica',2000,'잎 지름','열대의 넓은 늪','쟁반 가장자리가 위로 서고 잎 뒷면에는 가시와 그물 같은 잎맥이 발달해요.','잎 뒷면 살펴보기','https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A605776-1/general-information'],
 ['rafflesia','라플레시아','Rafflesia arnoldi',800,'꽃 지름','수마트라 열대 숲 바닥','덩굴에 기생하며 갈색 봉오리에서 다섯 갈래의 반점 있는 큰 꽃을 피워요.','봉오리 펼치기','https://www.kew.org/plants/rafflesia-arnoldi']
]
const cards:BioCard[]=data.map(([id,name,latin,sizeMm,measure,habitat,fact,action,source])=>({id,name,latin,sizeMm,measure,habitat,fact,action,source}))
const groups:[string,string,Specimen[]][]=[
 ['meadow','운동장 풀밭',meadow],['flowerbed','학교 꽃밭',flowerbed],['vegetable','우리 반 텃밭',vegetable],
 ['pond','연못 산책길',pond],['sensory','신기한 온실',sensory],['tropics','열대 식물원',tropics],
]
function build(scene:T.Scene,seed:number,n:number):Life{
 const random=rng(seed),map=tex(random)
 const list=groups[n][2].map((spec,i)=>{
  const s=plant(scene,map,random,spec,(i-1)*2.75,1.58+(i===1?.17:0))
  bed(s,spec.bed)
  spec.grow(s)
  s.build()
  return s
 })
 const wind=slowWind(random),states:string[]=[]
 // 자극이 들어올 때만 개화와 성장 시연을 시작한다. 한쪽에서 불어오는 바람은 식물별로 조금씩 다르게 받는다.
 const local=list.map(()=>slowWind(random))
 const rates=list.map(()=>1)
 const flex=[[.037,.027,.044],[.006,.029,.017],[.008,.024,.02],[.019,.014,.002],[0,.016,.009],[.015,.003,0]][n]
 let t=0
 return {actors:list.map(({root,radius})=>({root,radius})),
  tick(seconds){
   t=seconds
   const force=wind(t)
   list.forEach((s,i)=>{
    const breeze=.78*force+.35*local[i](t)
    if(flex[i])s.body.rotation.x=breeze*flex[i]
    states[i]=s.animate(t,(t-s.start)*rates[i],breeze)
   })
  },
  state:i=>states[i]||'관찰 중',
  react(i){
   const s=list[i]
   if(!s)return
   s.trigger(t)
   // 파리지옥의 두 자극 사이 20초는 실제 관찰 시간 그대로 잰다.
   if(cards[n*3+i].id!=='flytrap')rates[i]=.89+random()*.22
   states[i]=s.animate(t,t-s.start,wind(t))
  }
 }
}
export const botanyZones:Zone[]=groups.map(([id,name],i)=>({id,name,cards:cards.slice(i*3,i*3+3),build:(scene,seed)=>build(scene,seed,i)}))
